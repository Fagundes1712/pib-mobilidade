import { createServer } from 'node:http';
import { publicFile, publicForm, validateRoots } from './files.mjs';
import { approvedDownload, downloadLimit, downloadName } from './downloads.mjs';
import { createHash } from 'node:crypto';
import { resolve, extname } from 'node:path';
import { gzip, brotliCompress, constants } from 'node:zlib';
import { promisify } from 'node:util';
import { receiveHook } from './integrations.mjs';
import { openStore } from './store.mjs';
import { endpoints, normalize, parseBody, Rejection, uuid } from './contract.mjs';
import { notice, feedback, failures, versionIssue } from '../src/commercial/catalog.mjs';

const brotli = promisify(brotliCompress);
const compress = promisify(gzip);
const singleHeaders = [
  'host',
  'origin',
  'referer',
  'sec-fetch-site',
  'content-type',
  'content-encoding',
  'idempotency-key',
];
const noStore = 'private, no-store';
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
const security = {
  'Content-Security-Policy':
    "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; media-src 'self'; connect-src 'self'; worker-src 'none'; frame-src 'none'; script-src-attr 'none'; manifest-src 'self'",
  'Referrer-Policy': 'same-origin',
  'X-Permitted-Cross-Domain-Policies': 'none',
  'X-DNS-Prefetch-Control': 'off',
  'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cache-Control': noStore,
};
const cookie = (key, value, seconds) =>
  `${key}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}`;
function cookies(req) {
  const out = Object.create(null);
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const match = /^(bd_pref|bd_session|bd_receipt)=(.*)$/.exec(part.trim());
    if (match)
      out[match[1]] =
        Object.hasOwn(out, match[1]) || !/^[A-Za-z0-9_-]{32}$/.test(match[2]) ? undefined : match[2];
  }
  return out;
}
function send(res, status, data = '', type = 'text/plain; charset=utf-8') {
  if (res.destroyed) return;
  if (status !== 204 && status !== 304) {
    res.setHeader('Content-Type', type);
    res.setHeader('Content-Length', Buffer.byteLength(data));
  }
  res.writeHead(status);
  res.end(data);
}
const json = (res, status, data) =>
  send(res, status, JSON.stringify(data), 'application/json; charset=utf-8');
const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll("'", '&#39;');
const receiptPages = ['/contato/recebido', '/newsletter/confirmar', '/newsletter/concluida', '/privacidade'];

// Render a non-cacheable response for native HTML submissions. Only the previously
// generated form on the matching route can receive known, escaped field values.
async function htmlFailure(res, root, route, error, payload) {
  const routes = {
    diagnosticos: '/contato',
    preferencias: '/privacidade',
    privacidade: '/privacidade',
    'newsletter/confirmacoes': '/newsletter/confirmar',
    'newsletter/cancelamentos': '/newsletter/cancelar',
    'newsletter/inscricoes': '/conteudos',
  };
  const back = routes[route] ?? '/contato';
  const issue = versionIssue(error.status, error.errors);
  const title = issue?.title ?? failures[error.status] ?? failures[503];
  const recovery = issue
    ? '<p>' +
      issue.instructions +
      '</p><ul><li><a href="/privacidade" target="_blank" rel="noopener noreferrer">Reler o aviso de privacidade (nova aba)</a></li>' +
      '<li><a href="' +
      back +
      '">Recarregar formulário</a></li></ul>'
    : '';
  const page = await publicForm(root, back);
  const formId = 'id="form-' + route.split('/').at(-1) + '"';
  if (!page || !page.includes(formId)) {
    return send(
      res,
      error.status,
      '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>' +
        title +
        '</title><main><h1>' +
        title +
        '</h1>' +
        (recovery || '<a href="' + back + '">Voltar ao formulário</a>') +
        '</main></html>',
      mime['.html'],
    );
  }
  let html = page.replace(/<form\b[^>]*>[\s\S]*?<\/form>/g, (form) => {
    if (!form.includes(formId)) return form;
    const items = [];
    for (const { campo, codigo } of error.errors) {
      if (!Object.hasOwn(feedback, campo) || (issue && codigo === 'versao')) continue;
      const label = codigo === 'limite' ? 'Reduza o tamanho deste campo.' : feedback[campo];
      let linked = false;
      form = form.replace(/<input\b[^>]*>|<select\b[^>]*>[\s\S]*?<\/select>/g, (field) => {
        const opening = field.slice(0, field.indexOf('>') + 1);
        if (!opening.includes('id="campo-' + campo + '"') || /\s(?:hidden\b|type="hidden")/i.test(opening))
          return field;
        linked = true;
        const accessible = opening.replace(
          /\s*\/?>$/,
          ' aria-invalid="true" aria-describedby="erro-' + campo + '">',
        );
        return (
          accessible +
          field.slice(opening.length) +
          '<span class="field-error" id="erro-' +
          campo +
          '">' +
          label +
          '</span>'
        );
      });
      items.push(
        linked ? '<li><a href="#campo-' + campo + '">' + label + '</a></li>' : '<li>' + label + '</li>',
      );
    }
    const summary =
      '<div class="form-errors" role="alert" tabindex="-1" autofocus><strong>' +
      title +
      '</strong>' +
      (issue
        ? '<p>O formulário foi atualizado. Confira o aviso antes de continuar.</p>' +
          '<a id="review-notice" href="/privacidade" target="_blank" rel="noopener noreferrer">Reler o aviso de privacidade (nova aba)</a>' +
          '<label><input id="confirm-version" type="checkbox" required> Li o aviso atualizado e quero continuar.</label>'
        : '') +
      (items.length ? '<ul>' + items.join('') + '</ul>' : '') +
      '</div>';
    return form.replace(/<form\b[^>]*>/, (tag) => tag + summary);
  });
  if (payload && error.status !== 403) {
    for (const field of ['nome', 'email', 'empresa', 'funcao', 'embarques_mes', 'prioridade', 'tipo']) {
      if (typeof payload[field] !== 'string') continue;
      const value = escape(payload[field].replace(/[\p{Cc}]/gu, '').slice(0, 254));
      html = html.replace(/<input\b[^>]*>/g, (tag) =>
        tag.includes('id="campo-' + field + '"')
          ? tag.replace(/\s*\/?>$/, () => ' value="' + value + '">')
          : tag,
      );
      html = html.replace(/<select\b[^>]*>[\s\S]*?<\/select>/g, (select) =>
        select.includes('id="campo-' + field + '"')
          ? select.replace(/<option\b[^>]*>/g, (tag) =>
              tag.includes('value="' + value + '"') ? tag.slice(0, -1) + ' selected>' : tag,
            )
          : select,
      );
    }
  }
  send(res, error.status, html, mime['.html']);
}
function originCheck(req) {
  const expected = 'http://' + req.headers.host;
  let source = req.headers.origin;
  if (source === undefined && req.headers.referer) {
    try {
      source = new URL(req.headers.referer).origin;
    } catch {
      throw new Rejection(403);
    }
  }
  if (
    source !== expected ||
    (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
  )
    throw new Rejection(403);
}
async function readBody(req, limit = 8192) {
  const chunks = [];
  let len = 0;
  if (Number(req.headers['content-length']) > limit) throw new Rejection(413);
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    len += chunk.length;
    if (len > limit) throw new Rejection(413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function handleApi(req, res, path, store, root, hooks) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const route = path.slice('/api/v1/'.length);
  if (/^\/api\/v1\/hooks\/(crm|agenda|mail)$/.test(path)) {
    const provider = path.split('/').at(-1);
    if (req.method !== 'POST') return send(res, 405);
    try {
      if (req.headers['content-encoding']) throw new Rejection(415);
      if (Number(req.headers['content-length']) > 131072) throw new Rejection(413);
      if (!hooks[provider]) throw new Rejection(503);
      store.cap(['hook', provider, req.socket.remoteAddress]);
      await receiveHook(store.queue, hooks[provider], provider, await readBody(req, 131072), req.headers);
      return send(res, 200);
    } catch (e) {
      req.resume();
      return send(res, e instanceof Rejection ? e.status : 503);
    }
  }
  if (!path.startsWith('/api/v1/') || !Object.hasOwn(endpoints, route)) return send(res, 404);
  const cookieJar = cookies(req);
  if (req.method === 'GET' && route === 'preferencias') {
    if (
      (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) ||
      (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
    ) {
      return json(res, 403, { erros: [] });
    }
    return json(res, 200, { aviso: notice, medicao: store.getPreference(cookieJar.bd_pref) });
  }
  if (req.method !== 'POST') return send(res, 405);
  const type = (req.headers['content-type'] ?? '').trim().toLowerCase();
  const native = type.startsWith('application/x-www-form-urlencoded');
  let body;
  try {
    originCheck(req);
    if (
      req.headers['content-encoding'] ||
      !/^(?:application\/json|application\/x-www-form-urlencoded)(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/.test(
        type,
      )
    )
      throw new Rejection(415);
    const family =
      route === 'eventos'
        ? 'analytics'
        : route === 'preferencias'
          ? 'preferences'
          : route === 'newsletter/cancelamentos'
            ? 'withdrawal'
            : 'form';
    store.cap([family, req.socket.remoteAddress], family === 'analytics' ? 900 : 120);
    const key = req.headers['idempotency-key'];
    const needsKey = !native && !['preferencias', 'eventos'].includes(route);
    if ((needsKey && !key) || (key && !uuid.test(key))) throw new Rejection(400);
    body = parseBody(await readBody(req), native);
    const data = normalize(route, body, native);
    const { dest } = endpoints[route];
    let status = 204;
    if (route === 'preferencias') {
      const token = store.setPreference(cookieJar.bd_pref, data.medicao);
      res.setHeader('Set-Cookie', [cookie('bd_pref', token, 180 * 86400), cookie('bd_session', '', 0)]);
    } else if (route === 'eventos') {
      const token = store.events(cookieJar.bd_pref, cookieJar.bd_session, data.eventos);
      res.setHeader('Set-Cookie', cookie('bd_session', token, 1800));
    } else {
      const receipt = store.submit(route, data, key, dest.split('#')[0]);
      res.setHeader('Set-Cookie', cookie('bd_receipt', receipt, 90));
      if (['diagnosticos', 'privacidade', 'newsletter/inscricoes'].includes(route)) status = 202;
    }
    if (native) {
      res.setHeader('Location', dest);
      return send(res, 303);
    }
    if (status === 202) return json(res, status, { status: 'recebido' });
    send(res, status);
  } catch (error) {
    req.resume();
    const problem = error instanceof Rejection ? error : new Rejection(503);
    if (problem.retry) res.setHeader('Retry-After', problem.retry);
    if (native) return htmlFailure(res, root, route, problem, body);
    return json(res, problem.status, { erros: problem.errors });
  }
}
function accept(header = '') {
  const allowed = header
    .split(',')
    .map((entry) => entry.trim().toLowerCase().split(';'))
    .filter(([, quality]) => !quality || Number(quality.trim().replace(/^q=/, '')) > 0)
    .map(([encoding]) => encoding);
  if (allowed.includes('br')) return 'br';
  if (allowed.includes('gzip')) return 'gzip';
  return 'identity';
}

function staticFiles(root, store) {
  const cache = new Map();
  return async function serveFile(req, res, path) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405);
    if (path.endsWith('.html') && path !== '/404.html') {
      const target = path.replace(/\/index\.html$|\.html$/, '') || '/';
      const alias = await publicFile(root, target === '/' ? '/index.html' : target + '/index.html');
      if (alias) {
        await alias.close();
        res.setHeader('Location', target);
        return send(res, 308);
      }
    }
    let file = path === '/' ? '/index.html' : path + (extname(path) ? '' : '/index.html');
    let handle = await publicFile(root, file);
    let status = path === '/404.html' ? 404 : 200;
    if (!handle) {
      file = '/404.html';
      handle = await publicFile(root, file);
      status = 404;
      if (!handle) return send(res, 404, 'Página não encontrada.');
    }
    try {
      const info = await handle.stat();
      const stamp = [info.dev, info.ino, info.size, info.mtimeMs, info.ctimeMs].join('-');
      const type = mime[extname(file)];
      const download = downloadName(file);
      if (download && info.size >= downloadLimit) return send(res, 404);
      const html = type === mime['.html'];
      const sensitive =
        status !== 200 || receiptPages.includes(path) || path.startsWith('/newsletter/') || path === '/busca';
      if (!sensitive)
        res.setHeader(
          'Cache-Control',
          path.startsWith('/_astro/')
            ? 'public, max-age=31536000, immutable'
            : html
              ? 'public, max-age=0, must-revalidate'
              : 'public, max-age=3600',
        );
      else res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      const compressible = !download && /^(text\/|application\/|image\/svg)/.test(type);
      const encoding = compressible ? accept(req.headers['accept-encoding']) : 'identity';
      if (compressible) res.setHeader('Vary', 'Accept-Encoding');
      const key = file + '|' + encoding;
      const entry = cache.get(key);
      let data, etag;
      if (!sensitive && entry && entry.stamp === stamp) {
        ({ data, etag } = entry);
      } else {
        data = await handle.readFile();
        if (download && !approvedDownload(download, data)) {
          res.setHeader('Cache-Control', noStore);
          return send(res, 404);
        }
        if (status === 200 && receiptPages.includes(path) && req.method === 'GET') {
          const { bd_receipt } = cookies(req);
          if (bd_receipt && store.consumeReceipt(bd_receipt, path)) {
            const markup = data
              .toString('utf8')
              .replace(/<[^>]+\bdata-(?:verified|direct)(?:=[^ >]*)?[^>]*>/g, (tag) =>
                tag.includes('data-verified')
                  ? tag.replace(/\s+hidden(?:="[^"]*")?/, '')
                  : tag.replace(/>$/, ' hidden>'),
              );
            data = Buffer.from(markup);
            res.setHeader('Set-Cookie', cookie('bd_receipt', '', 0));
          }
        }
        if (encoding === 'br') data = await brotli(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } });
        if (encoding === 'gzip') data = await compress(data, { level: 8 });
        if (!sensitive) {
          etag = '"' + createHash('sha256').update(data).digest('base64url') + '"';
          if (cache.size >= 128) cache.delete(cache.keys().next().value);
          if (data.length < 2_000_000) cache.set(key, { stamp, data, etag });
        }
      }
      if (download) res.setHeader('Content-Disposition', 'attachment; filename="' + download + '"');
      if (etag) {
        res.setHeader('ETag', etag);
        if (req.headers['if-none-match'] === etag) return send(res, 304);
      }
      if (encoding !== 'identity') res.setHeader('Content-Encoding', encoding);
      send(res, status, data, type);
    } finally {
      await handle.close();
    }
  };
}

export function createSite({
  root = resolve('dist'),
  directory = resolve('.local'),
  clock,
  hooks = {},
} = {}) {
  root = validateRoots(root, directory);
  const store = openStore(directory, clock);
  const serve = staticFiles(root, store);
  const server = createServer(
    {
      requestTimeout: 15000,
      headersTimeout: 10000,
      connectionsCheckingInterval: 1000,
      maxHeaderSize: 16384,
      keepAliveTimeout: 5000,
    },
    async (req, res) => {
      for (const [key, value] of Object.entries(security)) res.setHeader(key, value);
      try {
        const port = req.socket.localPort;
        // Never let the parser's preference for one copy determine a security decision.
        if (singleHeaders.some((name) => req.headersDistinct[name]?.length > 1)) return send(res, 400);
        if (
          req.method !== 'POST' &&
          (req.headers['transfer-encoding'] || Number(req.headers['content-length']) > 0)
        )
          return send(res, 400);
        if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)) return send(res, 403);
        const raw = req.url.split('?')[0];
        if (!/^\/(?!\/)/.test(raw) || /[\\#\x00-\x20]|%2f|%5c/i.test(raw)) return send(res, 400);
        let path;
        try {
          path = decodeURIComponent(raw);
        } catch {
          return send(res, 400);
        }
        if (/\/\.|\/\/|[\\\x00-\x1f\x7f]/.test(path)) return send(res, 400);
        path = path.replace(/\/$/, '') || '/';
        if (path.startsWith('/api/') && req.url.includes('?')) return send(res, 400);
        if (path.startsWith('/api/')) return await handleApi(req, res, path, store, root, hooks);
        if (path === '/health/live' || path === '/health/ready') {
          if (req.method !== 'GET') return send(res, 405);
          return send(res, path.endsWith('/live') || store.ready() ? 200 : 503);
        }
        await serve(req, res, path);
      } catch {
        if (!res.headersSent) {
          res.setHeader('Cache-Control', noStore);
          send(res, 503, 'Não foi possível completar o pedido. Tente novamente.');
        } else res.destroy();
      }
    },
  );
  // Cap sockets and lifetime. The byte limit on headers applies before parsing.
  server.maxConnections = 256;
  server.maxRequestsPerSocket = 500;
  server.maxHeadersCount = 0;
  server.setTimeout(20000);
  const cleanup = setInterval(() => {
    try {
      store.sweep();
    } catch {
      console.error('Falha na manutenção do armazenamento local.');
    }
  }, 3600000);
  cleanup.unref();
  server.once('close', () => {
    clearInterval(cleanup);
    store.close();
  });
  return server;
}

if (import.meta.main) {
  const port = Number(process.env.PORT || 4321);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Porta inválida.');
  // An installed snapshot reads its own assets and keeps the private store in the working directory.
  const server = createSite({ root: resolve(import.meta.dirname, '../dist') });
  server.listen(port, '127.0.0.1', () => console.log('Bordak local · http://127.0.0.1:' + port));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
}
