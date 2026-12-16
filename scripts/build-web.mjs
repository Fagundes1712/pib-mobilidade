// O servidor no Mac continua a usar dist/. Este diretório contém somente a versão pública.
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { strict as assert } from 'node:assert';
import { downloadName, verifyDownloads } from '../server/downloads.mjs';

const origin = process.env.PUBLIC_SITE_URL || '';
if (origin) {
  const address = new URL(origin);
  assert(address.protocol === 'https:' && address.origin === origin, 'Use a origem HTTPS sem caminho.');
}
const output = 'dist-web';
verifyDownloads('public');
assert(!lstatSync(output, { throwIfNoEntry: false })?.isSymbolicLink());
execFileSync('npm', ['run', 'build', '--', '--outDir', output], {
  stdio: 'inherit',
  env: { ...process.env, PUBLIC_SITE_URL: origin, PUBLIC_BORDAK_WEB: '1' },
});

// O Astro também compila as rotas da instalação pessoal, que dependem do servidor Node.
for (const local of ['contato/recebido', 'newsletter']) {
  rmSync(join(output, local), { recursive: true, force: true });
}
const assets = join(output, '_astro');
for (const file of readdirSync(assets)) {
  if (/^(?:Preferences\.astro_|RequestForm\.astro_|events\.)/.test(file)) rmSync(join(assets, file));
}

verifyDownloads(output);
const files = readdirSync(output, { recursive: true });
const read = file => readFileSync(join(output, file), 'utf8');
const html = files.filter(file => file.endsWith('.html'));
assert(read('contato/index.html').includes('id="diagnostic-plan"'));
if (origin) {
  assert(read('index.html').includes('rel="canonical" href="' + origin + '/"'));
  assert(read('sitemap.xml').includes(origin + '/conteudos'));
  assert(read('robots.txt').includes('Sitemap: ' + origin + '/sitemap.xml'));
} else {
  assert(!read('sitemap.xml').includes('<loc>'));
  assert.equal(read('robots.txt').trim(), 'User-agent: *\nDisallow: /');
}
for (const file of files) {
  const stat = lstatSync(join(output, file));
  assert(!stat.isSymbolicLink() && !/(?:^|\/)\./.test(file), file);
  if (stat.isDirectory()) continue;
  if (downloadName('/' + file)) continue;
  assert(/\.(?:html|css|js|json|svg|png|webp|avif|jpg|woff2|webmanifest|txt|xml)$/.test(file), file);
  if (!/\.(?:html|css|js|json|xml)$/.test(file)) continue;
  const body = read(file);
  assert(!/\/api\/v1|localhost|127\.0\.0\.1|method="post"|type="email"|name="aviso"|\/newsletter\/|\/contato\/recebido/i.test(body), file);
  if (!file.endsWith('.html')) continue;
  if (!origin) {
    assert(!body.includes('rel="canonical"') && !body.includes('property="og:url"'), file);
    assert(body.includes('content="noindex,nofollow"'), file);
  }
  assert(body.includes('http-equiv="Content-Security-Policy"'), file);
  for (const [, href] of body.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    const route = href.slice(1).replace(/\/$/, '');
    assert(!route || files.includes(route) || files.includes(route + '/index.html'), file + ' ' + href);
  }
}
execFileSync(process.execPath, ['scripts/validate-pages.mjs', '--web'], { stdio: 'inherit' });
console.log('Versão pública validada em', output, 'para', origin || 'uso sem domínio fixo', 'com', html.length, 'páginas.');
