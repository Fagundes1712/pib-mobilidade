import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, writeFileSync, existsSync, chmodSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { Rejection } from './contract.mjs';
import { notice, edition } from '../src/commercial/catalog.mjs';

const day = 86400;
const opaque = () => randomBytes(24).toString('base64url');
const nowSeconds = () => Math.floor(Date.now() / 1000);
const invalidCode = () => {
  throw new Rejection(422, [{ campo: 'codigo', codigo: 'invalido' }]);
};

// Local-only storage. The key directory is outside the document root. Losing the key
// must never silently create a new identity for an existing database.
function localStore(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  if (!lstatSync(directory).isDirectory()) throw new Error('Diretório de dados inválido');
  chmodSync(directory, 0o700);
  const file = join(directory, 'site.sqlite');
  const keyFile = join(directory, 'site.key');
  if (!existsSync(keyFile) && !existsSync(file)) {
    writeFileSync(keyFile, randomBytes(64), { mode: 0o600, flag: 'wx' });
  }
  if (!lstatSync(keyFile).isFile() || (existsSync(file) && !lstatSync(file).isFile()))
    throw new Error('Armazenamento inválido');
  const keys = readFileSync(keyFile);
  if (keys.length !== 64) throw new Error('Chave local inválida');
  const db = new DatabaseSync(file, { enableDoubleQuotedStringLiterals: false, allowExtension: false });
  chmodSync(file, 0o600);
  const digest = (...values) =>
    createHmac('sha256', keys.subarray(32)).update(JSON.stringify(values)).digest('hex');
  function seal(id, obj) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', keys.subarray(0, 32), nonce);
    cipher.setAAD(Buffer.from(id));
    const content = Buffer.concat([cipher.update(JSON.stringify(obj), 'utf8'), cipher.final()]);
    return Buffer.concat([nonce, cipher.getAuthTag(), content]);
  }
  function unseal(id, blob) {
    const bytes = Buffer.from(blob);
    const decoder = createDecipheriv('aes-256-gcm', keys.subarray(0, 32), bytes.subarray(0, 12));
    decoder.setAAD(Buffer.from(id));
    decoder.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(Buffer.concat([decoder.update(bytes.subarray(28)), decoder.final()]).toString('utf8'));
  }
  return { db, digest, seal, unseal };
}

export function openStore(directory, clock = nowSeconds) {
  const { db, digest, seal, unseal } = localStore(directory);
  if (![0, 1].includes(db.prepare('PRAGMA user_version').get().user_version)) {
    db.close();
    throw new Error('Versão de banco incompatível. Preserve o banco e use o serviço correspondente.');
  }
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=3000;
    PRAGMA journal_mode=WAL;
    PRAGMA synchronous=FULL;
    PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, data BLOB NOT NULL,
      score INTEGER, created INTEGER NOT NULL, kind TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS by_request ON requests(fingerprint,created);
    CREATE TABLE IF NOT EXISTS submissions (id TEXT PRIMARY KEY, body TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS outbox (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, record TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0, generation INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL,
      UNIQUE(kind,record)
    );
    CREATE INDEX IF NOT EXISTS ready ON outbox(state,due);
    CREATE TABLE IF NOT EXISTS activity (event TEXT NOT NULL, record TEXT NOT NULL, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS subscribers (
      address TEXT PRIMARY KEY, cycle TEXT UNIQUE NOT NULL, data BLOB, status TEXT NOT NULL,
      confirmation TEXT UNIQUE, withdrawal TEXT UNIQUE, expires INTEGER, updated INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS delivery_blocks (id TEXT PRIMARY KEY, reason TEXT NOT NULL, updated INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS preferences (id TEXT PRIMARY KEY, version TEXT NOT NULL, granted INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY, pref TEXT REFERENCES preferences(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY, session TEXT NOT NULL, name TEXT NOT NULL, page TEXT NOT NULL,
      action TEXT NOT NULL, position TEXT NOT NULL, at INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS completed ON events(session) WHERE name='demo_complete';
    CREATE TABLE IF NOT EXISTS receipts (id TEXT PRIMARY KEY, route TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS quotas (id TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS inbox (id TEXT PRIMARY KEY, event TEXT NOT NULL, at INTEGER NOT NULL);
    PRAGMA user_version=1;
  `);
  const statements = new Map();
  function sql(query) {
    if (!statements.has(query)) statements.set(query, db.prepare(query));
    return statements.get(query);
  }
  function tx(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = fn();
      db.exec('COMMIT');
      return value;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  function audit(event, record) {
    sql('INSERT INTO activity VALUES (?,?,?)').run(event, record, clock());
  }
  function enqueue(kind, record) {
    sql('INSERT OR IGNORE INTO outbox (id,kind,record,due) VALUES (?,?,?,?)').run(
      randomUUID(),
      kind,
      record,
      clock(),
    );
  }
  function cap(key, maximum = 120, seconds = 300) {
    const id = digest('limit', key);
    const current = sql('SELECT * FROM quotas WHERE id=?').get(id);
    if (!current || current.expires <= clock()) {
      sql('INSERT OR REPLACE INTO quotas VALUES (?,1,?)').run(id, clock() + seconds);
    } else {
      if (current.count >= maximum) throw new Rejection(429, [], Math.max(1, current.expires - clock()));
      sql('UPDATE quotas SET count=count+1 WHERE id=?').run(id);
    }
  }

  function allowDelivery(email) {
    if (sql('SELECT 1 FROM delivery_blocks WHERE id=?').get(digest('delivery', email))) return false;
    try {
      cap(['mail', digest('delivery', email)], 3, day);
      return true;
    } catch (error) {
      if (error.status === 429) return false;
      throw error;
    }
  }
  function subscribe(email, source) {
    const address = digest('editorial', email);
    const prior = sql('SELECT * FROM subscribers WHERE address=?').get(address);
    if (
      prior?.status === 'active' ||
      prior?.status === 'blocked' ||
      (prior?.status === 'pending' && prior.expires > clock())
    )
      return;
    if (!allowDelivery(email)) return;
    const code = opaque(),
      cycle = randomUUID();
    const data = seal(cycle, { email, code, source, notice, edition });
    sql(`INSERT OR REPLACE INTO subscribers
         VALUES (?,?,?,'pending',?,NULL,?,?)`).run(
      address,
      cycle,
      data,
      digest('confirm', code),
      clock() + day,
      clock(),
    );
    audit('newsletter_requested', cycle);
    enqueue('newsletter_confirmation', cycle);
  }

  function confirm(code) {
    const row = sql("SELECT * FROM subscribers WHERE confirmation=? AND status='pending' AND expires>?").get(
      digest('confirm', code),
      clock(),
    );
    if (!row) invalidCode();
    const next = opaque();
    const { email, source, notice: version, edition: terms } = unseal(row.cycle, row.data);
    if (version !== notice || terms !== edition) invalidCode();
    const data = seal(row.cycle, { email, withdrawal: next, source, notice, edition });
    sql(`UPDATE subscribers SET status='active', data=?, confirmation=NULL, withdrawal=?,
         expires=NULL, updated=? WHERE cycle=?`).run(data, digest('withdraw', next), clock(), row.cycle);
    sql("UPDATE outbox SET state='cancelled' WHERE record=? AND state<>'done'").run(row.cycle);
    enqueue('newsletter_welcome', row.cycle);
    audit('newsletter_confirmed', row.cycle);
  }
  function withdraw(code) {
    const row = sql('SELECT * FROM subscribers WHERE withdrawal=?').get(digest('withdraw', code));
    if (!row) invalidCode();
    if (row.status !== 'active') return;
    sql("UPDATE subscribers SET status='withdrawn',data=NULL,updated=? WHERE cycle=?").run(
      clock(),
      row.cycle,
    );
    sql("UPDATE outbox SET state='cancelled' WHERE record=? AND state<>'done'").run(row.cycle);
    audit('newsletter_withdrawn', row.cycle);
  }
  function register(route, data) {
    const { marketing, ...record } = data;
    const fingerprint = digest(
      route,
      data.email,
      data.empresa?.toLowerCase(),
      data.tipo ?? data.prioridade ?? '',
    );
    const existing = sql('SELECT * FROM requests WHERE fingerprint=? AND created>? LIMIT 1').get(
      fingerprint,
      clock() - day,
    );
    if (existing) audit('repeat', existing.id);
    else {
      const id = randomUUID();
      const points = { 0: 0, '1-49': 10, '50-199': 25, '200+': 40 }[data.embarques_mes] ?? 0;
      const score =
        route === 'diagnosticos' ? points + (data.prioridade && data.prioridade !== 'outro' ? 20 : 0) : null;
      sql('INSERT INTO requests VALUES (?,?,?,?,?,?)').run(
        id,
        fingerprint,
        seal(id, record),
        score,
        clock(),
        route,
      );
      if (route === 'diagnosticos') {
        for (const kind of ['review', 'crm']) enqueue(kind, id);
        if (allowDelivery(data.email)) enqueue('receipt', id);
        else audit('receipt_suppressed', id);
        audit('diagnostic_received', id);
      } else {
        enqueue('privacy_review', id);
        audit('privacy_requested', id);
      }
    }
    if (marketing) subscribe(data.email, 'diagnosticos');
  }

  function submit(route, data, key, receiptPath) {
    return tx(() => {
      let known = false;
      if (key) {
        const id = digest(route, key);
        const signature = digest('body', data);
        const previous = sql('SELECT body FROM submissions WHERE id=? AND expires>?').get(id, clock());
        if (previous && previous.body !== signature) throw new Rejection(409);
        known = Boolean(previous);
        if (!known)
          sql('INSERT OR REPLACE INTO submissions VALUES (?,?,?)').run(id, signature, clock() + 2 * day);
      }
      if (!known) {
        switch (route) {
          case 'diagnosticos':
          case 'privacidade':
            register(route, data);
            break;
          case 'newsletter/inscricoes':
            subscribe(data.email, 'newsletter');
            break;
          case 'newsletter/confirmacoes':
            confirm(data.codigo);
            break;
          case 'newsletter/cancelamentos':
            withdraw(data.codigo);
            break;
          default:
            throw new Rejection(400);
        }
      }
      const receipt = opaque();
      sql('INSERT INTO receipts VALUES (?,?,?)').run(digest('receipt', receipt), receiptPath, clock() + 90);
      return receipt;
    });
  }
  function consumeReceipt(token, route) {
    return (
      sql('DELETE FROM receipts WHERE id=? AND route=? AND expires>?').run(
        digest('receipt', token),
        route,
        clock(),
      ).changes === 1
    );
  }
  function getPreference(token) {
    const row = sql('SELECT granted FROM preferences WHERE id=? AND version=? AND expires>?').get(
      digest('pref', token),
      notice,
      clock(),
    );
    return row ? Boolean(row.granted) : null;
  }
  function setPreference(token, granted) {
    return tx(() => {
      sql('DELETE FROM preferences WHERE id=?').run(digest('pref', token));
      const fresh = opaque(),
        id = digest('pref', fresh);
      sql('INSERT INTO preferences VALUES (?,?,?,?)').run(id, notice, Number(granted), clock() + 180 * day);
      audit(granted ? 'measurement_allowed' : 'measurement_denied', id);
      return fresh;
    });
  }
  function events(pref, session, entries) {
    return tx(() => {
      if (getPreference(pref) !== true) throw new Rejection(403);
      const id = digest('pref', pref);
      const found = sql('SELECT id FROM sessions WHERE id=? AND pref=? AND expires>?').get(
        digest('session', session),
        id,
        clock(),
      );
      const key = found ? session : opaque();
      const handle = digest('session', key);
      sql('INSERT OR REPLACE INTO sessions VALUES (?,?,?)').run(handle, id, clock() + 1800);
      for (const item of entries) {
        sql('INSERT OR IGNORE INTO events VALUES (?,?,?,?,?,?,?)').run(
          digest('event', item.id),
          handle,
          item.evento,
          item.rota,
          item.acao,
          item.posicao,
          clock(),
        );
      }
      return key;
    });
  }

  function sweep() {
    tx(() => {
      for (const table of ['submissions', 'quotas', 'receipts', 'sessions', 'preferences'])
        sql(`DELETE FROM ${table} WHERE expires<=?`).run(clock());
      sql("DELETE FROM subscribers WHERE status='pending' AND expires<=?").run(clock());
      sql("UPDATE subscribers SET status='review', data=NULL WHERE status='active' AND updated<?").run(
        clock() - 365 * day,
      );
      sql('DELETE FROM events WHERE at<?').run(clock() - 30 * day);
      sql('DELETE FROM requests WHERE created<?').run(clock() - 90 * day);
      sql('DELETE FROM activity WHERE at<?').run(clock() - 180 * day);
      sql('DELETE FROM inbox WHERE at<?').run(clock() - 30 * day);
      sql(
        'DELETE FROM outbox WHERE record NOT IN (SELECT id FROM requests UNION SELECT cycle FROM subscribers)',
      ).run();
    });
  }
  sweep();
  return {
    submit,
    consumeReceipt,
    cap,
    getPreference,
    setPreference,
    events,
    sweep,
    ready: () => sql('PRAGMA user_version').get().user_version === 1,
    close: () => db.close(),
    // Deliberately not exposed through HTTP. Integrations require an explicit operator.
    queue: { sql, tx, clock, unseal, digest, audit, enqueue },
  };
}
