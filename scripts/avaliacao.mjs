// Ensaio de leitura. O único destino é um novo servidor local com banco isolado.
import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { Agent, get } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { chromium, devices, webkit } from '@playwright/test';
import { createSite } from '../server/index.mjs';

const directory = mkdtempSync(join(tmpdir(), 'bordak-avaliacao-'));
const server = createSite({ directory });
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const expected = new Map();
const count = 100;

async function trace(engine, device) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ ...devices[device], locale: 'pt-BR', serviceWorkers: 'block' });
    const seen = new Set();
    const errors = [];
    await page.context().route('**/*', (route) => {
      const request = route.request();
      if (new URL(request.url()).origin === origin && request.method() === 'GET')
        return route.continue();
      errors.push('Requisição fora do ensaio');
      return route.abort();
    });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (res) => {
      const url = new URL(res.url());
      if (url.origin !== origin || res.status() >= 400) errors.push(url.pathname);
      if (res.status() === 200 && res.request().method() === 'GET' && !url.pathname.startsWith('/api/'))
        seen.add(url.pathname);
    });
    await page.goto(origin);
    await page.evaluate(() => document.fonts.ready);
    if (engine === webkit) {
      await page.locator('.mast .burger').tap();
      await page.locator('#menu .burger').tap();
    }
    const home = [...seen];
    const link = page.locator('a[href="/exemplo"][data-position="hero"]');
    if (engine === webkit) await link.tap();
    else await link.click();
    await page.waitForLoadState('load');
    await page.locator('#audit-coverage').waitFor();
    await page.locator('nav [data-act="view:3"]').click();
    await page.locator('[data-act="historycase:H-09"]').click();
    await page.locator('.pastitems').waitFor();
    assert.match(await page.locator('#dialog').innerText(), /NC-H09/);
    const example = [...seen].filter((url) => !home.includes(url));
    assert.equal(home[0], '/');
    assert(example.includes('/exemplo'));
    assert(example.some((url) => url.startsWith('/_astro/details.')));
    assert.deepEqual(errors, []);
    for (const url of seen) {
      const path = url === '/' || url === '/exemplo' ? url + '/index.html' : url;
      assert(!path.includes('..'));
      expected.set(url, readFileSync(join('dist', path)));
    }
    return { home, example };
  } finally {
    await browser.close();
  }
}

let inFlight = 0;
let peak = 0;
let responses = 0;
let bytes = 0;
async function load(agent, path) {
  const started = performance.now();
  inFlight++;
  peak = Math.max(peak, inFlight);
  try {
    const result = await new Promise((resolve, reject) => {
      const request = get(origin + path, {
        agent,
        headers: { 'Accept-Encoding': 'br' },
        signal: AbortSignal.timeout(10000),
      }, async (response) => {
        try {
          assert.equal(response.statusCode, 200, path);
          const blocks = [];
          for await (const chunk of response) blocks.push(chunk);
          const raw = Buffer.concat(blocks);
          const decoded = response.headers['content-encoding'] === 'br' ? brotliDecompressSync(raw) : raw;
          assert(decoded.equals(expected.get(path)), 'Conteúdo diferente em ' + path);
          bytes += raw.length;
          responses++;
          resolve(performance.now() - started);
        } catch (err) {
          reject(err);
        }
      });
      request.on('error', reject);
    });
    return result;
  } finally {
    inFlight--;
  }
}

async function visit(flow) {
  // Um cliente e uma fila de requisições por visitante. O cache é individual.
  const agent = new Agent({ keepAlive: true, maxSockets: 1 });
  try {
    const start = performance.now();
    const first = await load(agent, '/');
    for (const uri of flow.home.slice(1)) await load(agent, uri);
    const homepage = performance.now() - start;
    for (const uri of flow.example) await load(agent, uri);
    return { first, homepage, total: performance.now() - start };
  } finally {
    agent.destroy();
  }
}
try {
  const mobile = await trace(webkit, 'iPhone 13');
  const desktop = await trace(chromium, 'Desktop Chrome');
  const visitors = Array.from({ length: count }, (_, i) => i < 70 ? mobile : desktop);
  const results = await Promise.allSettled(visitors.map(visit));
  const failures = results.filter((v) => v.status === 'rejected');
  const times = results.filter((v) => v.status === 'fulfilled').map((v) => v.value);
  const p95 = (key) => Math.ceil(times.map((v) => v[key]).sort((x, y) => x - y)[Math.ceil(times.length * .95) - 1]);
  console.log(JSON.stringify({
    clients: count, peak, complete: times.length, errors: failures.length, responses, bytes,
    p95ms: { html: p95('first'), home: p95('homepage'), journey: p95('total') },
  }));
  if (failures.length) throw failures[0].reason;
  assert.equal(peak, count);
  assert.equal(responses, visitors.reduce((n, x) => n + x.home.length + x.example.length, 0));
} finally {
  server.close();
  server.closeAllConnections();
  await once(server, 'close');
  rmSync(directory, { recursive: true, force: true });
}
