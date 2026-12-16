import { DatabaseSync } from 'node:sqlite';
import { constants, mkdirSync, readFileSync, writeFileSync, chmodSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { Rejection, retention } from './contract.mjs';
import { notice, edition } from '../src/commercial/catalog.mjs';

const day = 86400;
const opaque = () => randomBytes(24).toString('base64url');
const nowSeconds = () => Math.floor(Date.now() / 1000);
const invalidCode = () => {
  throw new Rejection(422, [{ campo: 'codigo', codigo: 'invalido' }]);
};

function ownedEntry(path, directory = false) {
  const item = lstatSync(path, { throwIfNoEntry: false });
  if (!item) return false;
  if (
    (typeof process.getuid === 'function' && item.uid !== process.getuid()) ||
    (directory ? !item.isDirectory() : !item.isFile() || item.nlink !== 1)
  ) {
    throw new Error('Armazenamento local inválido.');
  }
  return true;
}

function fingerprintFor(digest, route, data) {
  return digest(route, data.email, data.empresa?.toLowerCase(), data.tipo ?? data.prioridade ?? '');
}

// Local-only storage. The key directory is outside the document root. Losing the key
// must never silently create a new identity for an existing database.
function localStore(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  if (!ownedEntry(directory, true)) throw new Error('Diretório de dados inválido');
  chmodSync(directory, 0o700);
  const file = join(directory, 'site.sqlite');
  const keyFile = join(directory, 'site.key');
  const hasFile = ownedEntry(file);
  if (hasFile && !lstatSync(file).size) throw new Error('Banco local incompleto.');
  for (const suffix of ['-journal', '-shm', '-wal']) {
    if (ownedEntry(file + suffix) && !hasFile) throw new Error('Banco local incompleto.');
  }
  const hasKey = ownedEntry(keyFile);
  if (hasKey && !hasFile) throw new Error('Banco local ausente. Restaure a base correspondente.');
  if (!hasKey) {
    if (hasFile) throw new Error('Chave ausente. Restaure a chave original.');
    writeFileSync(keyFile, randomBytes(64), { mode: 0o600, flag: 'wx', flush: true });
  }
  chmodSync(keyFile, 0o600);
  const keys = readFileSync(keyFile, { flag: constants.O_RDONLY | constants.O_NOFOLLOW });
  if (keys.length !== 64) throw new Error('Chave local inválida');
  const db = new DatabaseSync(file, { enableDoubleQuotedStringLiterals: false, allowExtension: false });
  chmodSync(file, 0o600);
  const identity = createHmac('sha256', keys).update('bordak-local-store-v1').digest('hex');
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
  // Opening a file keeps its descriptor usable even after removal. Decline new
  // data when the persistent files or their private permissions change.
  const storageId = () =>
    [directory, keyFile, file]
      .map((path, i) => {
        const stat = lstatSync(path, { bigint: true });
        if (
          (stat.mode & 0o777n) !== (i === 0 ? 0o700n : 0o600n) ||
          (i === 0 ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1n)
        )
          throw new Error('Armazenamento local inválido.');
        return [stat.uid, stat.dev, stat.ino, i === 1 ? stat.mtimeNs : ''].join('-');
      })
      .join('/');
  const initial = storageId();
  const intact = () => {
    try {
      return initial === storageId();
    } catch {
      return false;
    }
  };
  return { db, digest, seal, unseal, identity, intact };
}

export function openStore(directory, clock = nowSeconds) {
  const { db, digest, seal, unseal, identity, intact } = localStore(directory);
  try {
    return initialize(db, digest, seal, unseal, identity, intact, clock);
  } catch (error) {
    db.close();
    throw error;
  }
}

function initialize(db, digest, seal, unseal, identity, intact, clock) {
  db.exec('PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=3000;');
  const version = db.prepare('PRAGMA user_version').get().user_version;
  const tables = new Set(
    db
      .prepare("SELECT name FROM sqlite_schema WHERE type='table'")
      .all()
      .map((r) => r.name),
  );
  const schema = [
    'requests',
    'subscribers',
    'activity',
    'outbox',
    'submissions',
    'delivery_blocks',
    'preferences',
    'sessions',
    'events',
    'receipts',
    'quotas',
    'inbox',
  ];
  if (
    (version === 0 && tables.size) ||
    (version === 1 && !schema.every((name) => tables.has(name))) ||
    ![0, 1].includes(version)
  )
    throw new Error('Versão de banco incompatível. Preserve o banco e use o serviço correspondente.');
  if (db.prepare('PRAGMA quick_check(1)').get().quick_check !== 'ok')
    throw new Error('Falha de integridade. Preserve o banco para recuperação.');
  // Existing installations have no key verifier. Authenticate a prior encrypted row,
  // when present, before recording an HMAC covering both halves of the key.
  if (tables.has('local_identity')) {
    if (db.prepare('SELECT signature FROM local_identity WHERE id=1').get()?.signature !== identity)
      throw new Error('A chave não corresponde à base local.');
  } else if (version === 1) {
    const sample = db.prepare('SELECT id, kind, fingerprint, data FROM requests LIMIT 1').get();
    const subscriber = db
      .prepare('SELECT cycle, address, data FROM subscribers WHERE data IS NOT NULL LIMIT 1')
      .get();
    if (sample && fingerprintFor(digest, sample.kind, unseal(sample.id, sample.data)) !== sample.fingerprint)
      throw new Error('A chave não corresponde à base local.');
    if (
      subscriber &&
      digest('editorial', unseal(subscriber.cycle, subscriber.data).email) !== subscriber.address
    )
      throw new Error('A chave não corresponde à base local.');
  }
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA journal_mode=WAL;
    PRAGMA synchronous=FULL;
    PRAGMA secure_delete=ON;
    PRAGMA journal_size_limit=4194304;
    BEGIN IMMEDIATE;
    CREATE TABLE IF NOT EXISTS local_identity (
      id INTEGER PRIMARY KEY CHECK(id=1), signature TEXT NOT NULL
    );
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
  db.prepare('INSERT OR IGNORE INTO local_identity (id, signature) VALUES (1,?)').run(identity);
  if (db.prepare('SELECT signature FROM local_identity WHERE id=1').get()?.signature !== identity)
    throw new Error('A chave não corresponde à base local.');
  db.exec('COMMIT');
  const statements = new Map();
  function sql(query) {
    if (!statements.has(query)) statements.set(query, db.prepare(query));
    return statements.get(query);
  }
  function tx(fn) {
    if (!intact()) throw new Rejection(503);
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
    if (!intact()) throw new Rejection(503);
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
    const fingerprint = fingerprintFor(digest, route, data);
    const existing = sql('SELECT * FROM requests WHERE fingerprint=? AND created>? LIMIT 1').get(
      fingerprint,
      clock() - day,
    );
    if (existing) audit('repeat', existing.id);
    else {
      const id = randomUUID();
      sql('INSERT INTO requests VALUES (?,?,?,?,?,?)').run(
        id,
        fingerprint,
        seal(id, record),
        null, // Keep the legacy column empty. Review is computed only by the authorized adapter.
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
      const previous = digest('pref', token);
      if (!granted) {
        sql('DELETE FROM events WHERE session IN (SELECT id FROM sessions WHERE pref=?)').run(previous);
      }
      sql('DELETE FROM preferences WHERE id=?').run(previous);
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
      sql("UPDATE subscribers SET status='review', data=NULL WHERE status='active' AND updated<=?").run(
        clock() - retention.subscriber,
      );
      sql('DELETE FROM events WHERE at<=?').run(clock() - 30 * day);
      sql('DELETE FROM requests WHERE created<=?').run(clock() - retention.request);
      sql('DELETE FROM activity WHERE at<=?').run(clock() - 180 * day);
      sql('DELETE FROM inbox WHERE at<=?').run(clock() - 30 * day);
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
    ready: () =>
      intact() &&
      sql('PRAGMA user_version').get().user_version === 1 &&
      sql('SELECT signature FROM local_identity WHERE id=1').get()?.signature === identity,
    close: () => db.close(),
    // Deliberately not exposed through HTTP. Integrations require an explicit operator.
    queue: { sql, tx, clock, unseal, digest, audit, enqueue },
  };
}
