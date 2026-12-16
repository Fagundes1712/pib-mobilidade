/**
 * Explicitly injected ports only. No destination, credential or transport is
 * configured by the local HTTP entry point. A worker cannot regard an
 * unconfigured service as a successful delivery.
 */
import { Rejection, retention } from './contract.mjs';

const routes = {
  crm: 'crm',
  receipt: 'mail',
  newsletter_confirmation: 'mail',
  newsletter_welcome: 'mail',
  invite: 'agenda',
  review: 'review',
  privacy_review: 'privacy',
};
const delays = [30, 120, 600, 1800, 7200, 21600];
const states = [
  'review',
  'mql',
  'sql',
  'invited',
  'booked',
  'attended',
  'opportunity',
  'pilot',
  'won',
  'closed',
];
const transitions = {
  review: ['mql', 'closed'],
  mql: ['sql', 'closed'],
  sql: ['invited', 'closed'],
  invited: ['booked', 'closed'],
  booked: ['attended', 'invited', 'closed'],
  attended: ['opportunity', 'closed'],
  opportunity: ['pilot', 'won', 'closed'],
  pilot: ['won', 'closed'],
  won: [],
  closed: ['review'],
};
const required = {
  mql: ['importer', 'relevant'],
  sql: ['contact', 'problem', 'nextStep'],
  invited: ['permission'],
  booked: ['booking'],
  attended: ['presence'],
  opportunity: ['scope', 'owner'],
  pilot: ['scope', 'permission', 'started'],
  won: ['signed'],
  closed: ['reason'],
  review: ['reopen'],
};

// Called in a restricted worker after authentication and a human review.
// The browser cannot set a stage, assign a salesperson or request an invitation.
export function transition(queue, { id, from, to, proof, operator }) {
  const { sql, tx, enqueue, audit, digest } = queue;
  return tx(() => {
    if (
      !states.includes(from) ||
      !transitions[from].includes(to) ||
      !operator ||
      !required[to].every((field) => proof?.[field] === true)
    )
      throw new Rejection(422);
    const request = sql("SELECT id FROM requests WHERE kind='diagnosticos' AND id=? AND created>?").get(
      id,
      queue.clock() - retention.request,
    );
    if (!request) throw new Rejection(404);
    const last = sql(
      "SELECT event FROM activity WHERE record=? AND event LIKE 'stage:%' ORDER BY rowid DESC LIMIT 1",
    ).get(id);
    if ((last?.event.split(':')[1] ?? 'review') !== from) throw new Rejection(409);
    const owner = digest('operator', operator);
    audit('stage:' + to + ':' + owner, id);
    if (to === 'invited') enqueue('invite', id);
  });
}

// Map only needed fields for each purpose. A historical subscription or a
// superseded job is deliberately unusable, even after a database restore.
function materialize(queue, job) {
  const { sql, clock, unseal, digest } = queue;
  const blocked = (email) =>
    Boolean(sql('SELECT 1 FROM delivery_blocks WHERE id=?').get(digest('delivery', email)));
  if (job.kind.startsWith('newsletter_')) {
    const row = sql('SELECT * FROM subscribers WHERE cycle=?').get(job.record);
    if (!row || !row.data) return;
    const optIn = job.kind === 'newsletter_confirmation';
    if (
      optIn
        ? row.status !== 'pending' || row.expires <= clock()
        : row.status !== 'active' || row.updated <= clock() - retention.subscriber
    )
      return;
    const data = unseal(row.cycle, row.data);
    if (blocked(data.email)) return;
    return { recipient: data.email, code: optIn ? data.code : data.withdrawal, template: job.kind };
  }
  const row = sql('SELECT * FROM requests WHERE id=? AND created>?').get(
    job.record,
    clock() - retention.request,
  );
  if (!row) return;
  if (job.kind === 'privacy_review') return { reference: job.record, score: null };
  const data = unseal(row.id, row.data);
  if (job.kind === 'review') {
    const points = { 0: 0, '1-49': 10, '50-199': 25, '200+': 40 }[data.embarques_mes] ?? 0;
    const score = points + (data.prioridade && data.prioridade !== 'outro' ? 20 : 0);
    return { reference: job.record, score };
  }
  if (job.kind === 'crm')
    return {
      externalId: row.id,
      person: { name: data.nome, email: data.email },
      company: data.empresa,
      role: data.funcao,
      volume: data.embarques_mes,
      priority: data.prioridade,
    };
  if (job.kind === 'receipt' && !blocked(data.email))
    return { recipient: data.email, template: 'diagnostic_receipt' };
  if (job.kind === 'invite') {
    const last = sql(
      "SELECT event FROM activity WHERE record=? AND event LIKE 'stage:%' ORDER BY rowid DESC LIMIT 1",
    ).get(row.id);
    if (last?.event.split(':')[1] === 'invited') return { reference: row.id, uses: 1, expiresInDays: 7 };
  }
}

export async function deliverNext(queue, ports) {
  const { sql, tx, clock, audit } = queue;
  const job = tx(() => {
    const kinds = Object.keys(routes).filter((kind) => typeof ports?.[routes[kind]]?.deliver === 'function');
    if (!kinds.length) return;
    const slots = kinds.map(() => '?').join(',');
    const pending = sql(`SELECT * FROM outbox WHERE kind IN (${slots}) AND due<=?
         AND state IN ('pending','leased','uncertain') ORDER BY due,rowid LIMIT 1`).get(...kinds, clock());
    if (!pending) return;
    sql("UPDATE outbox SET state='leased',generation=generation+1,due=? WHERE id=?").run(
      clock() + 60,
      pending.id,
    );
    return { ...pending, generation: pending.generation + 1 };
  });
  if (!job) return 'idle';
  const port = ports[routes[job.kind]];
  const owned = () =>
    Boolean(
      sql("SELECT 1 FROM outbox WHERE id=? AND state='leased' AND generation=? AND due>?").get(
        job.id,
        job.generation,
        clock(),
      ),
    );
  function finish(state, wait = 0) {
    return tx(() => {
      if (!owned()) return 'lost';
      sql('UPDATE outbox SET state=?,attempts=attempts+1,due=? WHERE id=? AND generation=?').run(
        state,
        clock() + wait,
        job.id,
        job.generation,
      );
      audit('integration:' + state, job.id);
      return state;
    });
  }
  const options = { effect: job.id, signal: AbortSignal.timeout(5000), kind: job.kind };
  const bounded = async (action) => {
    options.signal.throwIfAborted();
    let abort;
    const limit = new Promise((_, reject) => {
      abort = () => reject(options.signal.reason);
      options.signal.addEventListener('abort', abort, { once: true });
    });
    try {
      return await Promise.race([limit, action()]);
    } finally {
      options.signal.removeEventListener('abort', abort);
    }
  };
  let outcome;
  try {
    if (job.state !== 'pending') {
      if (typeof port.reconcile !== 'function') return finish('review');
      const previous = await bounded(() => port.reconcile(options));
      if (previous === 'confirmed') return finish('done');
      if (previous !== 'absent') return finish('review');
    }
    if (!owned()) return 'lost';
    if (options.signal.aborted) return finish('uncertain', delays[0]);
    const payload = materialize(queue, job);
    if (!payload) return finish('cancelled');
    outcome = await bounded(() => port.deliver(payload, options));
  } catch {
    outcome = { state: 'unknown' };
  }
  if (outcome?.state === 'confirmed') return finish('done');
  if (job.attempts >= delays.length || outcome?.state === 'rejected') return finish('review');
  const base = delays[job.attempts];
  const wait = Math.max(
    base + Math.floor(base * Math.random() * 0.2),
    Number.isSafeInteger(outcome?.retryAfter) ? outcome.retryAfter : 0,
  );
  return finish(outcome?.state === 'retry' ? 'pending' : 'uncertain', wait);
}

/** A verified adapter must authenticate raw bytes before extracting fields,
 * check the configured account and re-read authoritative provider state.
 * Public requests cannot supply their own verifier. No raw payload is stored. */
export async function receiveHook(queue, adapter, provider, bytes, headers) {
  if (!['mail', 'crm', 'agenda'].includes(provider)) throw new Rejection(404);
  if (bytes.byteLength > 131072) throw new Rejection(413);
  if (!adapter?.verify || !adapter?.current) throw new Rejection(503);
  if ((await adapter.verify(bytes, headers)) !== true) throw new Rejection(401);
  const event = await adapter.current(bytes);
  const allowed = {
    mail: ['accepted', 'delivered', 'complaint', 'bounced', 'unsubscribe'],
    agenda: ['booked', 'rescheduled', 'cancelled'],
    crm: ['reviewed', 'updated'],
  };
  if (!event?.id || !event?.effect || !allowed[provider].includes(event.type)) throw new Rejection(422);
  const { sql, tx, clock, digest, audit } = queue;
  tx(() => {
    const key = digest('hook', provider, event.id);
    if (sql('SELECT 1 FROM inbox WHERE id=?').get(key)) return;
    const job = sql('SELECT record,kind FROM outbox WHERE id=?').get(event.effect);
    if (!job || routes[job.kind] !== provider) throw new Rejection(422);
    sql('INSERT INTO inbox VALUES (?,?,?)').run(key, event.type, clock());
    audit(provider + ':' + event.type, job.record);
    if (provider === 'mail' && ['complaint', 'bounced'].includes(event.type)) {
      const row =
        job.kind === 'receipt'
          ? sql('SELECT data FROM requests WHERE id=?').get(job.record)
          : sql('SELECT data FROM subscribers WHERE cycle=?').get(job.record);
      if (row?.data) {
        const { email } = queue.unseal(job.record, row.data);
        sql('INSERT OR REPLACE INTO delivery_blocks VALUES (?,?,?)').run(
          digest('delivery', email),
          event.type,
          clock(),
        );
      }
    }
    if (
      provider === 'mail' &&
      ['complaint', 'bounced', 'unsubscribe'].includes(event.type) &&
      job.kind.startsWith('newsletter_')
    ) {
      const status = event.type === 'unsubscribe' ? 'withdrawn' : 'blocked';
      sql('UPDATE subscribers SET status=?,data=NULL,updated=? WHERE cycle=?').run(
        status,
        clock(),
        job.record,
      );
      sql("UPDATE outbox SET state='cancelled' WHERE record=? AND state<>'done'").run(job.record);
    }
  });
}
