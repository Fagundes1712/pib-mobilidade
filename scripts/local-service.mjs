// Gerencia apenas o LaunchAgent do usuário atual. Não requer sudo ou processos do npm em segundo plano.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const action = process.argv[2];
if (!['install', 'status', 'remove'].includes(action)) throw Error('Use install, status ou remove.');
if (process.platform !== 'darwin' || !process.getuid()) throw Error('Execute como usuário comum no macOS.');
process.umask(0o077);
const root = realpathSync(resolve(import.meta.dirname, '..'));
const releases = join(root, '.local-releases');
const label = 'com.bordak.local';
const domain = 'gui/' + process.getuid();
const job = domain + '/' + label;
const agents = join(homedir(), 'Library', 'LaunchAgents');
const plist = join(agents, label + '.plist');
const ctl = (...args) => execFileSync('/bin/launchctl', args, { encoding: 'utf8' });
const registered = () => spawnSync('/bin/launchctl', ['print', job], { stdio: 'ignore' }).status === 0;
const plutil = (format, buffer) =>
  execFileSync('/usr/bin/plutil', ['-convert', format, '-o', '-', '--', '-'], { input: buffer });
const hash = (data) => createHash('sha256').update(data).digest('hex');

function validate(path, folder = false) {
  const s = lstatSync(path);
  if (
    !(folder ? s.isDirectory() : s.isFile() && s.nlink === 1) ||
    s.uid !== process.getuid() ||
    s.mode & 0o022
  )
    throw Error('Verifique proprietário, tipo e permissões de ' + path);
}

function previousConfig() {
  if (!lstatSync(plist, { throwIfNoEntry: false })) {
    if (registered()) throw Error('Já há outro agente com esse identificador.');
    return null;
  }
  validate(plist);
  const raw = readFileSync(plist);
  const info = JSON.parse(plutil('json', raw));
  if (
    info.Label !== label ||
    info.WorkingDirectory !== root ||
    !info.ProgramArguments?.at(-1)?.startsWith(releases + '/')
  )
    throw Error('O agente pertence a outra instalação.');
  if (registered() && !ctl('print', job).includes('path = ' + plist + '\n'))
    throw Error('O agente ativo usa outro arquivo.');
  return raw;
}

function snapshot() {
  mkdirSync(releases, { recursive: true, mode: 0o700 });
  validate(releases, true);
  const dest = mkdtempSync(join(releases, 'site-'));
  for (const dir of ['dist', 'server']) {
    validate(join(root, dir), true);
    for (const filename of readdirSync(join(root, dir), { recursive: true }).sort()) {
      const path = join(dir, filename);
      const info = lstatSync(join(root, path));
      if (info.isDirectory()) continue;
      if (dir === 'server' && !filename.endsWith('.mjs')) continue;
      copy(path);
    }
  }
  copy('src/commercial/catalog.mjs');
  function copy(file) {
    const src = join(root, file);
    validate(src);
    mkdirSync(dirname(join(dest, file)), { recursive: true });
    copyFileSync(src, join(dest, file));
  }
  return dest;
}

async function ready(expected) {
  try {
    const read = async (path) => {
      const r = await fetch('http://127.0.0.1:4321' + path, {
        redirect: 'error',
        signal: AbortSignal.timeout(1500),
      });
      if (r.status !== 200) throw Error();
      return Buffer.from(await r.arrayBuffer());
    };
    await read('/health/ready');
    const home = await read('/');
    return registered() && !!ctl('print', job).match(/\bpid = \d+/) && hash(home) === expected;
  } catch {
    return false;
  }
}

function writeConfig(data) {
  const tmp = plist + '.' + process.pid;
  writeFileSync(tmp, data, { flag: 'wx', mode: 0o600, flush: true });
  renameSync(tmp, plist);
}

async function stop() {
  // bootout acknowledges the request before the old process is necessarily gone.
  ctl('bootout', job);
  for (let attempt = 0; attempt < 80; attempt++) {
    await wait(250);
    if (!registered()) return;
  }
  throw Error('O macOS ainda não terminou de descarregar o agente.');
}

async function install(before) {
  const node = ['/opt/homebrew/bin/node', '/usr/local/bin/node', process.execPath].find(
    (path) => existsSync(path) && realpathSync(path) === realpathSync(process.execPath),
  );
  const dir = snapshot();
  const expected = hash(readFileSync(join(dir, 'dist/index.html')));
  const entry = join(dir, 'server/index.mjs');
  const args = [node, '--no-addons', '--disable-proto=throw', entry];
  execFileSync(node, ['--check', entry]);
  const data = plutil(
    'xml1',
    JSON.stringify({
      Label: label,
      ProgramArguments: args,
      WorkingDirectory: root,
      EnvironmentVariables: { PORT: '4321', NODE_ENV: 'production', NODE_OPTIONS: '', NODE_PATH: '' },
      RunAtLoad: true,
      KeepAlive: true,
      ThrottleInterval: 5,
      ExitTimeOut: 15,
      Umask: 63,
    }),
  );
  const active = registered();
  if (active) await stop();
  let loaded = false;
  try {
    writeConfig(data);
    ctl('bootstrap', domain, plist);
    loaded = true;
    for (let i = 0; i < 35; i++) {
      await wait(400);
      if (await ready(expected)) {
        console.log('Bordak em http://localhost:4321 · ' + dir);
        return;
      }
    }
    throw Error('Falha na verificação de prontidão e conteúdo do serviço.');
  } catch (error) {
    if (loaded && registered()) await stop();
    if (before) writeConfig(before);
    else if (existsSync(plist)) unlinkSync(plist);
    if (active) ctl('bootstrap', domain, plist);
    throw error;
  }
}

if (action === 'install') mkdirSync(agents, { recursive: true });
validate(root, true);
validate(agents, true);
const before = previousConfig();
if (action === 'install') await install(before);
else if (action === 'remove') {
  if (registered()) await stop();
  if (before) unlinkSync(plist);
  console.log('Agente removido. Dados e versões locais preservados.');
} else {
  if (!before) throw Error('Agente ausente.');
  const entry = JSON.parse(plutil('json', before)).ProgramArguments.at(-1);
  const base = resolve(dirname(entry), '..');
  const expected = hash(readFileSync(join(base, 'dist/index.html')));
  if (!(await ready(expected))) throw Error('Agente indisponível ou conteúdo divergente.');
  console.log('Serviço ativo em http://localhost:4321');
}
