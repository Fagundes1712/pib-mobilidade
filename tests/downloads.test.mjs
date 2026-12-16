import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import {
  copyFileSync, linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { verifyDownloads } from '../server/downloads.mjs';
import { createSite } from '../server/index.mjs';

const files = [
  'Bordak-Diagnostico-inicial.pdf',
  'Bordak-Baixa-bloqueada.pdf',
  'Bordak-Relatorio-EX-01.pdf',
  'Bordak-Conferencia.xlsx',
];
const source = join(import.meta.dirname, '../public');

async function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'bordak-downloads-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const root = join(temp, 'dist');
  const folder = join(root, 'downloads');
  mkdirSync(folder, { recursive: true });
  for (const name of files) copyFileSync(join(source, 'downloads', name), join(folder, name));
  const app = createSite({ root, directory: join(temp, 'private') });
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(async () => {
    app.close();
    app.closeAllConnections();
    await once(app, 'close');
  });
  const origin = 'http://127.0.0.1:' + app.address().port;
  const request = (path, options) => fetch(origin + path, { redirect: 'manual', ...options });
  return { root, folder, request };
}

test('Apenas os quatro documentos aprovados têm tipo, nome, conteúdo e cache válidos', async (t) => {
  verifyDownloads(source);
  const { root, request } = await fixture(t);
  verifyDownloads(root);
  for (const name of files) {
    const path = '/downloads/' + name;
    const data = readFileSync(join(source, path));
    const type = name.endsWith('.pdf')
      ? 'application/pdf'
      : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const res = await request(path, { headers: { 'Accept-Encoding': 'br,gzip' } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), type);
    assert.equal(res.headers.get('content-encoding'), null);
    assert.equal(res.headers.get('content-disposition'), 'attachment; filename="' + name + '"');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('content-length'), String(data.length));
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), data);
    const head = await request(path, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(head.headers.get('content-type'), type);
    assert.equal(head.headers.get('content-length'), String(data.length));
    assert.equal((await head.arrayBuffer()).byteLength, 0);
    const cached = await request(path, { headers: { 'If-None-Match': res.headers.get('etag') } });
    assert.equal(cached.status, 304);
    assert.equal((await request(path, { method: 'POST' })).status, 405);
  }
});

test('Nenhum outro nome, índice ou subdiretório é publicado', async (t) => {
  const { root, folder, request } = await fixture(t);
  mkdirSync(join(folder, 'arquivos'));
  for (const name of ['interno.pdf', 'interno.xlsx', 'index.html', 'arquivos/index.html', 'amostra.txt']) {
    writeFileSync(join(folder, name), 'restrito');
  }
  copyFileSync(join(folder, files[0]), join(root, files[0]));
  assert.throws(() => verifyDownloads(root));
  for (const path of [
    '/downloads',
    '/downloads/index.html',
    '/downloads/arquivos',
    '/downloads/interno.pdf',
    '/downloads/interno.xlsx',
    '/downloads/amostra.txt',
    '/' + files[0],
    '/downloads/' + files[0].toLowerCase(),
  ]) {
    const r = await request(path);
    assert.equal(r.status, 404, path);
    assert.equal(r.headers.get('content-disposition'), null);
    assert.doesNotMatch(await r.text(), /restrito/);
  }
});

test('Alterações, vínculos e substituições invalidam a entrega mesmo depois de uma leitura', async (t) => {
  const { root, folder, request } = await fixture(t);
  const path = '/downloads/' + files[0];
  const file = join(folder, files[0]);
  const original = join(root, 'original.pdf');
  copyFileSync(file, original);
  assert.equal((await request(path, { method: 'HEAD' })).status, 200);
  const altered = readFileSync(file);
  altered[100] ^= 1;
  for (const replace of [
    () => writeFileSync(file, altered),
    () => writeFileSync(file, Buffer.alloc(500_000)),
    () => linkSync(original, file),
    () => symlinkSync(original, file),
  ]) {
    rmSync(file);
    replace();
    assert.throws(() => verifyDownloads(root));
    const r = await request(path);
    assert.equal(r.status, 404);
    assert.equal(r.headers.get('content-disposition'), null);
  }
  rmSync(file);
  assert.throws(() => verifyDownloads(root));
  assert.equal((await request(path)).status, 404);
});
