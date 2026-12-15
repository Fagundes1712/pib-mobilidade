// Mede os corpos recebidos por navegação. O servidor usa os mesmos codecs nos ensaios e na apresentação.
import { chromium } from '@playwright/test';
import { once } from 'node:events';
import { createSite } from '../server/index.mjs';
import { mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';

const paths = readdirSync('dist', { recursive: true, encoding: 'utf8' })
  .filter((p) => p.endsWith('index.html'))
  .map((p) => '/' + p.replace(/\/?index\.html$/, ''));
const limits = {
  html: 38000,
  css: 24000,
  js: 28000,
  fonts: 88000,
  art: 116000,
  other: 16000,
  total: 310000,
  extraCode: 42000,
  extraCss: 18000,
  extraArt: 380000,
  journey: 750000,
};
const dir = mkdtempSync(join(tmpdir(), 'bordak-metricas-'));
const app = createSite({ directory: dir });
app.listen(0, '127.0.0.1');
await once(app, 'listening');
const origin = 'http://127.0.0.1:' + app.address().port;
const browser = await chromium.launch();
const sizes = new Map();
async function measure(links, codec) {
  const bytes = { html: 0, css: 0, js: 0, fonts: 0, art: 0, other: 0, total: 0 };
  for (const link of links) {
    if (new URL(link).origin !== origin) throw Error('Origem inesperada');
    const key = codec + link;
    if (!sizes.has(key)) {
      const response = await fetch(link, { headers: { 'Accept-Encoding': codec } });
      const size = Number(response.headers.get('Content-Length'));
      if (!response.ok || !size) throw Error('Falha ao medir ' + link);
      sizes.set(key, size);
      await response.arrayBuffer();
    }
    const kind =
      {
        '': 'html',
        '.html': 'html',
        '.js': 'js',
        '.mjs': 'js',
        '.css': 'css',
        '.json': 'js',
        '.woff2': 'fonts',
        '.svg': 'art',
        '.avif': 'art',
        '.webp': 'art',
        '.jpg': 'art',
        '.png': 'art',
      }[extname(new URL(link).pathname)] || 'other';
    bytes[kind] += sizes.get(key);
    bytes.total += sizes.get(key);
  }
  return bytes;
}
try {
  for (const width of [390, 1440])
    for (const path of paths) {
      const page = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 900 },
        locale: 'pt-BR',
        deviceScaleFactor: width === 390 ? 2 : 1,
      });
      const links = new Set();
      page.on('request', (r) => {
        if (r.method() === 'GET' && !r.url().startsWith('data:')) links.add(r.url());
      });
      await page.goto(origin + path, { waitUntil: 'load' });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].filter((i) => i.loading !== 'lazy').map((i) => i.decode()));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      });
      const initial = new Set(links);
      await page.evaluate(async () => {
        await Promise.all(
          [...document.images].map((i) => {
            i.loading = 'eager';
            return i.decode();
          }),
        );
      });
      if (width === 1440) {
        await page.locator('.search-open').click();
        await page.locator('#busca-desktop').fill('frete');
        await page.locator('#busca-desktop').press('Enter');
        await page
          .locator('#pesquisa a[href*="exemplo"]')
          .first()
          .or(page.locator('#pesquisa a[href*="conteudos"]').first())
          .first()
          .waitFor({ timeout: 4500 });
      }
      for (const codec of ['br', 'gzip', 'identity']) {
        const start = await measure(initial, codec);
        const later = await measure(
          [...links].filter((x) => !initial.has(x)),
          codec,
        );
        const totals = {
          ...start,
          extraCode: later.js,
          extraCss: later.css,
          extraArt: later.art,
          journey: start.total + later.total,
        };
        const failures = codec === 'identity' ? [] : Object.keys(limits).filter((k) => totals[k] > limits[k]);
        if (failures.length) process.exitCode = 1;
        console.log(
          JSON.stringify({
            width,
            path,
            codec,
            requests: initial.size,
            full: links.size,
            ...totals,
            failures,
          }),
        );
      }
      await page.close();
    }
} finally {
  await browser.close();
  app.close();
  app.closeAllConnections();
  await once(app, 'close');
  rmSync(dir, { recursive: true, force: true });
}
