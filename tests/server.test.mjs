import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import {
  mkdtempSync,
  rmSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  linkSync,
  symlinkSync,
  statSync,
  existsSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { once } from 'node:events';
import { createSite } from '../server/index.mjs';
import { openStore } from '../server/store.mjs';
import { parseBody, normalize } from '../server/contract.mjs';
import { notice, edition } from '../src/commercial/catalog.mjs';
import { deliverNext, transition, receiveHook } from '../server/integrations.mjs';

const valid = {
  nome: 'D’Ávila',
  email: 'exemplo+operacoes@example.com',
  empresa: 'Dados de exemplo',
  funcao: 'financeiro',
  aviso: notice,
};
const diagnostic = '/api/v1/diagnosticos';
const prefs = '/api/v1/preferencias';
const events = '/api/v1/eventos';
const subscribe = '/api/v1/newsletter/inscricoes';
const confirm = '/api/v1/newsletter/confirmacoes';
const cancel = '/api/v1/newsletter/cancelamentos';
const event = { id: randomUUID(), versao: 1, rota: '/', evento: 'page_view', acao: 'view', posicao: 'body' };
function paths(t) {
  const temp = mkdtempSync(join(tmpdir(), 'bordak-server-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  return { directory: join(temp, 'private'), root: join(temp, 'dist') };
}
async function site(t) {
  const { root, directory } = paths(t);
  mkdirSync(join(root, 'contato/recebido'), { recursive: true });
  writeFileSync(
    join(root, 'contato/index.html'),
    '<form id="form-diagnosticos"><input type="hidden" name="aviso"><input id="campo-nome"><input id="campo-email"><select id="campo-funcao"><option value="financeiro">Financeiro</option></select></form>',
  );
  writeFileSync(
    join(root, 'contato/recebido/index.html'),
    '<p data-direct>Manual</p><p data-verified hidden>Registro confirmado</p>',
  );
  writeFileSync(join(root, '404.html'), '<p>Página não encontrada</p>');
  let time = 1700000000;
  const app = createSite({ root, directory, clock: () => time });
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  const url = 'http://127.0.0.1:' + app.address().port;
  const sql = new DatabaseSync(join(directory, 'site.sqlite'), { readOnly: true });
  t.after(async () => {
    sql.close();
    app.close();
    app.closeAllConnections();
    await once(app, 'close');
  });
  const get = (route, headers) => fetch(url + route, { headers });
  const post = (route, body, headers = {}, native = false) =>
    fetch(url + route, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        Origin: url,
        ...(native
          ? { 'Content-Type': 'application/x-www-form-urlencoded' }
          : { 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() }),
        ...headers,
      },
      body: typeof body === 'string' ? body : native ? new URLSearchParams(body) : JSON.stringify(body),
    });
  const count = (table) => sql.prepare('SELECT COUNT(*) AS n FROM ' + table).get().n;
  return {
    get,
    post,
    root,
    directory,
    app,
    sql,
    count,
    advance: (s) => {
      time += s;
    },
  };
}
function repository(t) {
  const { directory } = paths(t);
  let time = 1700000000;
  const store = openStore(directory, () => time);
  t.after(() => store.close());
  return {
    store,
    queue: store.queue,
    advance: (s) => {
      time += s;
    },
  };
}
const extract = (r) => r.headers.getSetCookie()[0].split(';')[0];
const expectStatus = (code) => (error) => error.status === code;

test('Contrato estrito, normalização, e-mail e descarte de campanhas sem cadastro', () => {
  const parsed = normalize(
    'diagnosticos',
    { ...valid, nome: ' A\u0301 ', email: 'Caso+financeiro@Exâmple.com', atribuicao: { texto: 'privado' } },
    false,
  );
  assert.equal(parsed.nome, 'Á');
  assert.equal(parsed.email, 'Caso+financeiro@xn--exmple-xta.com');
  assert.equal(parsed.marketing, false);
  assert.ok(!Object.hasOwn(parsed, 'atribuicao'));
  for (const email of [
    'a@x',
    'a@x..br',
    'x@x.exemplo:443',
    'A@a-.com',
    'a@-b.com',
    'a@a.12',
    'a@a.br/b',
    'a..b@example.com',
    'a'.repeat(65) + '@example.com',
  ]) {
    assert.throws(() => normalize('diagnosticos', { ...valid, email }), expectStatus(422));
  }
  for (const raw of ['{"a":1,"a":0}', '{"a":1,"\\u0061":2}', '{"a":{"b":1,"b":2}}', Buffer.from([255])]) {
    assert.throws(() => parseBody(Buffer.from(raw), false), expectStatus(400));
  }
  for (const item of ['a=a&a=b', 'a=%XX', 'a=%FF'])
    assert.throws(() => parseBody(Buffer.from(item), true), expectStatus(400));
  assert.throws(() => normalize('diagnosticos', { ...valid, nome: 'a\rb' }), expectStatus(400));
  assert.throws(() => normalize('diagnosticos', { ...valid, financeiro: {} }), expectStatus(400));
  assert.throws(() => normalize('diagnosticos', { ...valid, funcao: 'constructor' }), expectStatus(422));
  assert.throws(() => normalize('diagnosticos', { ...valid, aviso: 'antigo' }), expectStatus(409));
});

test('Rotas estáticas, headers, isolamento de dados, cache, compressão e 404', async (t) => {
  const { get } = await site(t);
  for (const path of ['/contato', '/contato/', '/contato/index.html']) {
    const r = await get(path, { 'Accept-Encoding': 'br' });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-encoding'), 'br');
    assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.doesNotMatch(r.headers.get('content-security-policy'), /unsafe/);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.match(await r.text(), /form-diagnosticos/);
    const cached = await get(path, { 'If-None-Match': r.headers.get('etag'), 'Accept-Encoding': 'br' });
    assert.equal(cached.status, 304);
  }
  assert.equal(
    (await get('/contato', { 'Accept-Encoding': 'br;q=0, gzip' })).headers.get('content-encoding'),
    'gzip',
  );
  assert.equal((await get('/saudacao')).status, 404);
  assert.equal((await get('/server/index.mjs')).status, 404);
  assert.equal((await get('/.local/site.key')).status, 400);
  assert.equal((await get('/health/ready')).status, 200);
  assert.equal((await get('/health/live')).status, 200);
  assert.equal((await get(diagnostic)).status, 405);
  assert.equal((await get('/contato/recebido')).headers.get('cache-control'), 'private, no-store');
});

test('Validação HTTP, métodos, origem, excesso de tamanho e erro sem eco', async (t) => {
  const { post, count } = await site(t);
  for (const [data, headers, expected] of [
    [valid, { Origin: 'https://example.org' }, 403],
    [valid, { 'Content-Type': 'text/plain' }, 415],
    [valid, { 'Content-Encoding': 'gzip' }, 415],
    [valid, { 'Idempotency-Key': 'abc' }, 400],
    [{ ...valid, email: 'sem-arroba' }, {}, 422],
    [{ ...valid, marketing: 'true' }, {}, 400],
    [{ ...valid, score: 100 }, {}, 400],
    [{ ...valid, nome: 'x'.repeat(121) }, {}, 422],
    ['A'.repeat(8193), {}, 413],
    [{ ...valid, aviso: 'old' }, {}, 409],
  ]) {
    const r = await post(diagnostic, data, headers);
    assert.equal(r.status, expected);
    assert.doesNotMatch(await r.text(), /example.com|Dados de exemplo|sem-arroba/);
  }
  assert.equal(count('requests'), 0);
  assert.equal((await post('/api/v1/hooks/agenda', '{}')).status, 503);
  assert.equal((await post('/api/v1/hooks/agenda', 'x'.repeat(131073))).status, 413);
});

test('POST nativo conserva entradas escapadas, redireciona após gravação e exibe um único recibo', async (t) => {
  const { post, get, count } = await site(t);
  const bad = await post(diagnostic, { ...valid, nome: '"><div>', email: 'abc' }, {}, true);
  assert.equal(bad.status, 422);
  const markup = await bad.text();
  assert.match(markup, /&quot;&gt;&lt;div&gt;/);
  assert.match(markup, /id="campo-email"[^>]+aria-invalid="true" aria-describedby="erro-email"/);
  assert.match(markup, /id="erro-email">Confira o e-mail/);
  const select = await post(diagnostic, { ...valid, funcao: 'invalida' }, {}, true);
  const selectBody = await select.text();
  assert.match(selectBody, /href="#campo-funcao"/);
  assert.match(selectBody, /id="campo-funcao"[^>]+aria-describedby="erro-funcao"/);
  assert.match(selectBody, /id="erro-funcao">Escolha sua área/);
  assert.match(markup, /href="#campo-email"/);
  assert.equal(count('requests'), 0);
  const r = await post(diagnostic, valid, {}, true);
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/contato/recebido');
  assert.equal(count('requests'), 1);
  const headers = { Cookie: extract(r) };
  const first = await get('/contato/recebido', headers);
  assert.match(await first.text(), /data-verified>Registro confirmado/);
  assert.match(await (await get('/contato/recebido', headers)).text(), /data-verified hidden>/);
});

for (const sameKey of [true, false])
  test(
    '100 pedidos concorrentes ' +
      (sameKey ? 'com a mesma chave' : 'com chaves distintas') +
      ' geram uma solicitação',
    async (t) => {
      const { post, count, sql } = await site(t);
      const fixed = randomUUID();
      const responses = await Promise.all(
        Array.from({ length: 100 }, () =>
          post(diagnostic, valid, { 'Idempotency-Key': sameKey ? fixed : randomUUID() }),
        ),
      );
      assert.equal(responses.filter((r) => r.status === 202).length, 100);
      for (const r of responses) assert.deepEqual(await r.json(), { status: 'recebido' });
      assert.equal(count('requests'), 1);
      assert.equal(count('submissions'), sameKey ? 1 : 100);
      assert.equal(count('outbox'), 3);
      assert.equal(count("activity WHERE event='diagnostic_received'"), 1);
      assert.ok(!Buffer.from(sql.prepare('SELECT data FROM requests').get().data).includes(valid.email));
      if (sameKey)
        assert.equal(
          (await post(diagnostic, { ...valid, empresa: 'B' }, { 'Idempotency-Key': fixed })).status,
          409,
        );
    },
  );
test('Janelas independentes, expurgo e 429 com Retry-After', async (t) => {
  const { post, count, advance } = await site(t);
  const key = { 'Idempotency-Key': randomUUID() };
  assert.equal((await post(diagnostic, valid, key)).status, 202);
  await post(diagnostic, { ...valid, empresa: 'Segunda' });
  advance(86401);
  await post(diagnostic, valid, key);
  assert.equal(count('requests'), 2);
  await post(diagnostic, valid);
  assert.equal(count('requests'), 3);
  for (let i = 0; i < 118; i++) await post(diagnostic, valid);
  const limited = await post(diagnostic, valid);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '300');
  advance(301);
  assert.equal((await post(diagnostic, valid)).status, 202);
});

test('Escolha explícita, sessão, rejeição de eventos privados, revogação e proteção do recibo', async (t) => {
  const { post, get, count } = await site(t);
  const batch = { eventos: [event] };
  const forgot = await get(prefs);
  assert.deepEqual(await forgot.json(), { aviso: notice, medicao: null });
  assert.equal(forgot.headers.get('set-cookie'), null);
  assert.equal((await post(events, batch)).status, 403);
  const yes = await post(prefs, { aviso: notice, medicao: true });
  assert.equal(yes.status, 204);
  assert.match(yes.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  const consent = { Cookie: extract(yes) };
  assert.deepEqual(await (await get(prefs, consent)).json(), { aviso: notice, medicao: true });
  for (const payload of [
    { eventos: [{ ...event, email: valid.email }] },
    { eventos: [{ ...event, evento: 'diagnostic_received' }] },
    { eventos: Array(21).fill(event) },
  ]) {
    assert.equal((await post(events, payload, consent)).status, 400);
  }
  assert.equal((await post(events, batch, consent)).status, 204);
  assert.equal((await post(events, batch, consent)).status, 204);
  assert.equal(count('events'), 1);
  const no = await post(prefs, { aviso: notice, medicao: false }, consent);
  assert.equal(no.status, 204);
  assert.equal(count('sessions'), 0);
  assert.equal(count('events'), 0);
  assert.equal((await post(events, batch, consent)).status, 403);
  assert.equal((await post(events, batch, { Cookie: extract(no) })).status, 403);
  assert.equal((await post('/api/v1/privacidade', { tipo: 'acesso', email: valid.email })).status, 202);
  assert.equal((await post(diagnostic, valid, { Cookie: extract(no) })).status, 202);
  assert.equal(count('subscribers'), 0);
});

test('Assinatura independente, código inválido ou repetido e rotas sem envio efetivo', async (t) => {
  const { post, count } = await site(t);
  const data = { email: valid.email, aviso: notice, edicao: edition };
  for (let i = 0; i < 2; i++) assert.equal((await post(subscribe, data)).status, 202);
  assert.equal(count('requests'), 0);
  assert.equal(count('outbox'), 1);
  assert.equal(count("subscribers WHERE status='active'"), 0);
  for (const route of [confirm, cancel])
    assert.equal((await post(route, { codigo: 'a'.repeat(32) })).status, 422);
});

test('Consentimento editorial em duas etapas, retirada idempotente, reativação e expiração', async (t) => {
  const { store, queue, advance } = repository(t);
  let received;
  const ports = {
    mail: {
      deliver: async (payload) => {
        received = payload;
        return { state: 'confirmed' };
      },
    },
  };
  const request = () =>
    store.submit('newsletter/inscricoes', { email: valid.email }, randomUUID(), '/newsletter/confirmar');
  request();
  assert.equal(await deliverNext(queue, {}), 'idle');
  assert.equal(await deliverNext(queue, ports), 'done');
  const first = received.code;
  const action = (kind, codigo) =>
    store.submit('newsletter/' + kind, { codigo }, randomUUID(), '/newsletter/concluida');
  assert.throws(() => action('cancelamentos', first), expectStatus(422));
  action('confirmacoes', first);
  assert.throws(() => action('confirmacoes', first), expectStatus(422));
  assert.equal(await deliverNext(queue, ports), 'done');
  const second = received.code;
  assert.notEqual(second, first);
  action('cancelamentos', second);
  action('cancelamentos', second);
  request();
  assert.throws(() => action('cancelamentos', second), expectStatus(422));
  assert.equal(await deliverNext(queue, ports), 'done');
  advance(86400);
  assert.throws(() => action('confirmacoes', received.code), expectStatus(422));
  store.sweep();
  assert.equal(queue.sql('SELECT COUNT(*) n FROM subscribers').get().n, 0);
});
test('Reconciliação de efeito incerto, webhook autenticado, limites e deduplicação', async (t) => {
  const { store, queue, advance } = repository(t);
  store.submit('diagnosticos', valid, randomUUID(), '/contato/recebido');
  let attempts = 0;
  const ports = {
    crm: {
      deliver: async () => {
        attempts++;
        throw new Error('timeout');
      },
      reconcile: async () => 'confirmed',
    },
  };
  assert.equal(await deliverNext(queue, ports), 'uncertain');
  advance(40);
  assert.equal(await deliverNext(queue, ports), 'done');
  assert.equal(attempts, 1);
  const effect = queue.sql("SELECT id FROM outbox WHERE kind='crm'").get().id;
  const hook = {
    verify: async () => false,
    current: async () => ({ id: 'sample', effect, type: 'updated' }),
  };
  await assert.rejects(receiveHook(queue, hook, 'crm', Buffer.alloc(1), {}), expectStatus(401));
  hook.verify = async () => true;
  await assert.rejects(receiveHook(queue, hook, 'crm', Buffer.alloc(131073), {}), expectStatus(413));
  for (const size of [65536, 131072]) await receiveHook(queue, hook, 'crm', Buffer.alloc(size), {});
  assert.equal(queue.sql('SELECT COUNT(*) n FROM inbox').get().n, 1);
  advance(86400 * 91);
  store.sweep();
  assert.equal(queue.sql('SELECT COUNT(*) n FROM requests').get().n, 0);
  assert.equal(queue.sql('SELECT COUNT(*) n FROM outbox').get().n, 0);
});

test('Triagem exige revisão e evidências, agendamento só por convite', async (t) => {
  const { store, queue } = repository(t);
  store.submit('diagnosticos', { ...valid, marketing: true }, randomUUID(), '/contato/recebido');
  const id = queue.sql('SELECT id FROM requests').get().id;
  assert.equal(queue.sql('SELECT score FROM requests WHERE id=?').get(id).score, null);
  const apply = (from, to, proof) =>
    transition(queue, { from, to, proof, operator: 'operador-sintetico', id });
  assert.throws(() => apply('review', 'won', {}), expectStatus(422));
  assert.throws(() => apply('review', 'mql', { importer: true }), expectStatus(422));
  apply('review', 'mql', { importer: true, relevant: true });
  assert.throws(() => apply('review', 'mql', { importer: true, relevant: true }), expectStatus(409));
  apply('mql', 'sql', { contact: true, problem: true, nextStep: true });
  apply('sql', 'invited', { permission: true });
  const agenda = {
    deliver: async (payload) => {
      assert.deepEqual(payload, { reference: id, uses: 1, expiresInDays: 7 });
      return { state: 'confirmed' };
    },
  };
  assert.equal(await deliverNext(queue, { agenda }), 'done');
  assert.equal(queue.sql("SELECT COUNT(*) n FROM subscribers WHERE status='pending'").get().n, 1);
});
test('OpenAPI declara as rotas ativas e os atributos permitidos dos eventos', async () => {
  const { api } = await import('../server/openapi.mjs');
  const { endpoints } = await import('../server/contract.mjs');
  const { eventActions } = await import('../src/commercial/catalog.mjs');
  for (const [name, configuration] of Object.entries(endpoints)) {
    const post = api.paths['/api/v1/' + name].post;
    const ref = post.requestBody.content['application/json'].schema.$ref.split('/').at(-1);
    const schema = api.components.schemas[ref];
    assert.equal(schema.additionalProperties, false);
    assert.deepEqual(Object.keys(schema.properties).sort(), [...configuration.fields].sort());
    if (configuration.dest)
      assert.equal(post.responses[303].headers.Location.schema.const, configuration.dest);
  }
  assert.deepEqual(api.components.schemas.Evento.properties.evento.enum, Object.keys(eventActions));
});
test('Falha em uma ordem de entrega aborta a transação inteira', (t) => {
  const { store, queue } = repository(t);
  queue
    .sql("CREATE TRIGGER fail_test BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT,'falha controlada'); END")
    .run();
  assert.throws(() => store.submit('diagnosticos', valid, randomUUID(), '/contato/recebido'));
  for (const table of ['activity', 'outbox', 'requests', 'submissions', 'receipts']) {
    assert.equal(queue.sql('SELECT COUNT(*) n FROM ' + table).get().n, 0);
  }
});
test('Confirmações por destino são limitadas sem perder pedidos legítimos', async (t) => {
  const { store, queue, advance } = repository(t);
  for (let i = 0; i < 4; i++)
    store.submit('diagnosticos', { ...valid, empresa: 'Empresa ' + i }, randomUUID(), '/contato/recebido');
  assert.equal(queue.sql('SELECT COUNT(*) n FROM requests').get().n, 4);
  assert.equal(queue.sql("SELECT COUNT(*) n FROM outbox WHERE kind='receipt'").get().n, 3);
  let first;
  const ports = {
    mail: {
      deliver: async (_payload, options) => {
        first = options.effect;
        return { state: 'confirmed' };
      },
    },
  };
  assert.equal(await deliverNext(queue, ports), 'done');
  const adapter = {
    verify: async () => true,
    current: async () => ({ id: 'bounce', effect: first, type: 'bounced' }),
  };
  await receiveHook(queue, adapter, 'mail', Buffer.alloc(1), {});
  assert.equal(await deliverNext(queue, ports), 'cancelled');
  advance(86401);
  store.submit('diagnosticos', valid, randomUUID(), '/contato/recebido');
  assert.equal(queue.sql("SELECT COUNT(*) n FROM outbox WHERE kind='receipt'").get().n, 3);
});
test('Reabrir a base preserva o pedido, a deduplicação e a supressão de efeitos incertos', async (t) => {
  const { directory } = paths(t);
  const key = randomUUID();
  let store = openStore(directory);
  store.submit('diagnosticos', valid, key, '/contato/recebido');
  store.close();
  store = openStore(directory);
  t.after(() => store.close());
  store.submit('diagnosticos', valid, key, '/contato/recebido');
  assert.equal(store.queue.sql('SELECT COUNT(*) n FROM requests').get().n, 1);
  const ports = {
    crm: {
      deliver: async (payload) => {
        assert.equal(payload.person.email, valid.email);
        return { state: 'unknown' };
      },
    },
  };
  assert.equal(await deliverNext(store.queue, ports), 'uncertain');
  store.queue.sql("UPDATE outbox SET due=0 WHERE kind='crm'").run();
  assert.equal(await deliverNext(store.queue, ports), 'review');
});

test('Versões antigas oferecem leitura do aviso e recarga sem gravar ou tentar novamente', async (t) => {
  const { post, count } = await site(t);
  const { versionIssue } = await import('../src/commercial/catalog.mjs');
  for (const [path, values, field, back] of [
    [diagnostic, { ...valid, aviso: 'antigo' }, 'aviso', '/contato'],
    [subscribe, { email: valid.email, aviso: notice, edicao: 'antiga' }, 'edicao', '/conteudos'],
    [prefs, { aviso: 'antigo', medicao: false }, 'aviso', '/privacidade'],
  ]) {
    const response = await post(path, values);
    assert.equal(response.status, 409);
    const { erros } = await response.json();
    assert.deepEqual(erros, [{ campo: field, codigo: 'versao' }]);
    assert.match(versionIssue(response.status, erros).instructions, /recarregue o formulário/);
    const native = await post(path, values, {}, true);
    assert.equal(native.status, 409);
    const html = await native.text();
    assert.match(html, /href="\/privacidade"[^>]*>Reler o aviso/);
    if (path === diagnostic) {
      assert.match(html, /id="confirm-version" type="checkbox" required/);
      assert.match(html, /id="review-notice"/);
    } else assert.ok(html.includes('href="' + back + '">Recarregar formulário'));
    assert.doesNotMatch(html, /href="#campo-(aviso|edicao)"/);
    if (path === diagnostic) assert.ok(html.includes('value="' + valid.email + '"'));
  }
  assert.equal(versionIssue(409, []), null);
  assert.equal(count('requests'), 0);
  assert.equal(count('subscribers'), 0);
  assert.equal(count('preferences'), 0);
});

test('O servidor publica apenas artefatos reconhecidos do site, inclusive nas páginas de retorno', async (t) => {
  const { get, root, directory } = await site(t);
  const sample = join(directory, 'exemplo.svg');
  mkdirSync(join(root, 'images'));
  writeFileSync(join(root, 'images', 'logo.svg'), '<svg/>');
  writeFileSync(join(root, 'config.json'), 'interno');
  writeFileSync(sample, 'interno');
  symlinkSync(sample, join(root, 'images', 'indireto.svg'));
  linkSync(sample, join(root, 'images', 'duplicado.svg'));
  symlinkSync(directory, join(root, 'images', 'atalho'));
  assert.equal(await (await get('/images/logo.svg')).text(), '<svg/>');
  for (const path of [
    '/config.json',
    '/images/indireto.svg',
    '/images/duplicado.svg',
    '/images/atalho/exemplo.svg',
  ]) {
    const response = await get(path);
    assert.equal(response.status, 404);
    assert.doesNotMatch(await response.text(), /interno/);
  }
  rmSync(join(root, '404.html'));
  symlinkSync(sample, join(root, '404.html'));
  assert.equal(await (await get('/inexistente')).text(), 'Página não encontrada.');
});

test('Raízes físicas sobrepostas são recusadas antes de criar arquivos privados', (t) => {
  const { root, directory } = paths(t);
  mkdirSync(root);
  symlinkSync(root, directory);
  assert.throws(() => createSite({ root, directory: join(directory, 'dados') }), /diretórios separados/);
  assert.equal(existsSync(join(root, 'dados')), false);
});

test('A preferência exige origem coerente e um único cookie válido', async (t) => {
  const { get, post, app } = await site(t);
  const yes = await post(prefs, { aviso: notice, medicao: true });
  const cookie = extract(yes);
  for (const Cookie of [cookie + '; ' + cookie, 'bd_pref=; ' + cookie]) {
    assert.equal((await (await get(prefs, { Cookie })).json()).medicao, null);
  }
  for (const headers of [{ Origin: 'https://example.org' }, { 'Sec-Fetch-Site': 'same-site' }]) {
    assert.equal((await get(prefs, { ...headers, Cookie: cookie })).status, 403);
  }
  assert.equal((await get(prefs + '?campo=1')).status, 400);
  assert.equal(
    (await post(diagnostic, valid, { 'Content-Type': 'application/json;charset=latin1' })).status,
    415,
  );
  const { headers } = await get('/contato');
  assert.match(headers.get('Content-Security-Policy'), /worker-src 'none'/);
  assert.match(headers.get('Content-Security-Policy'), /frame-src 'none'/);
  assert.equal(headers.get('X-DNS-Prefetch-Control'), 'off');
  assert.ok(
    app.headersTimeout > 0 && app.headersTimeout < app.requestTimeout && app.requestTimeout <= app.timeout,
  );
  assert.ok(app.maxConnections > 0 && app.maxRequestsPerSocket > 0);
});

test('Uma base antiga com registros é preservada, vinculada à chave e protegida contra perda ou troca da chave', (t) => {
  const { directory } = paths(t);
  const path = join(directory, 'site.key');
  const initial = openStore(directory);
  initial.submit('diagnosticos', { ...valid, marketing: true }, randomUUID(), '/contato/recebido');
  // Reproduce the old schema using only this test's isolated database.
  initial.queue.sql('DROP TABLE local_identity').run();
  initial.close();
  const key = readFileSync(path);
  const other = Buffer.from(key);
  other[48] ^= 1;
  writeFileSync(path, other);
  assert.throws(() => openStore(directory), /não corresponde/);
  writeFileSync(path, key);
  const restored = openStore(directory);
  assert.ok(restored.ready());
  assert.equal(restored.queue.sql('SELECT COUNT(*) n FROM requests').get().n, 1);
  assert.equal(restored.queue.sql('SELECT COUNT(*) n FROM subscribers').get().n, 1);
  restored.close();
  assert.equal(statSync(directory).mode & 0o777, 0o700);
  for (const file of [path, join(directory, 'site.sqlite')]) assert.equal(statSync(file).mode & 0o777, 0o600);
  writeFileSync(path, other);
  assert.throws(() => openStore(directory), /não corresponde/);
  writeFileSync(path, key);
  linkSync(path, join(directory, 'segunda-via'));
  assert.throws(() => openStore(directory), /inválido/);
  rmSync(path);
  assert.throws(() => openStore(directory), /ausente/);
  assert.equal(existsSync(path), false);
});

test('Recuperação interrompida não cria base vazia sobre arquivos pendentes', (t) => {
  const { directory } = paths(t);
  mkdirSync(directory);
  writeFileSync(join(directory, 'site.sqlite-wal'), '');
  assert.throws(() => openStore(directory), /incompleto/);
  assert.equal(existsSync(join(directory, 'site.sqlite')), false);
});

test('Solicitação vencida não sai pela integração no intervalo antes da limpeza', async (t) => {
  const { store, queue, advance } = repository(t);
  store.submit('diagnosticos', valid, randomUUID(), '/contato/recebido');
  advance(90 * 86400);
  let deliveries = 0;
  const state = await deliverNext(queue, {
    crm: {
      deliver: () => {
        deliveries++;
        return { state: 'confirmed' };
      },
    },
  });
  assert.equal(state, 'cancelled');
  assert.equal(deliveries, 0);
  store.sweep();
  for (const table of ['requests', 'outbox'])
    assert.equal(queue.sql('SELECT COUNT(*) n FROM ' + table).get().n, 0);
});

test('Perda da chave em operação suspende novos registros e mantém a resposta de vitalidade', async (t) => {
  const { directory, get, post, count } = await site(t);
  assert.equal((await get('/health/ready')).status, 200);
  rmSync(join(directory, 'site.key'));
  assert.equal((await get('/health/ready')).status, 503);
  assert.equal((await get('/health/live')).status, 200);
  assert.equal((await post(diagnostic, valid)).status, 503);
  assert.equal(count('requests'), 0);
  assert.equal(count('quotas'), 0);
});

test('Uma chave sem a base correspondente não inicia um novo banco silenciosamente', (t) => {
  const { directory } = paths(t);
  const initial = openStore(directory);
  initial.close();
  const file = join(directory, 'site.sqlite');
  rmSync(file);
  assert.throws(() => openStore(directory), /ausente/);
  assert.equal(existsSync(file), false);
});

test('Esquemas incompatíveis são recusados sem reconstruir as tabelas ausentes', (t) => {
  const { directory } = paths(t);
  const initial = openStore(directory);
  initial.queue.sql('DROP TABLE quotas').run();
  initial.close();
  assert.throws(() => openStore(directory), /incompatível/);
  const db = new DatabaseSync(join(directory, 'site.sqlite'), { readOnly: true });
  t.after(() => db.close());
  assert.equal(db.prepare("SELECT COUNT(*) n FROM sqlite_schema WHERE name='quotas'").get().n, 0);
});
