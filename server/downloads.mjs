import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const downloadLimit = 500_000;

// Uma revisão de conteúdo exige atualizar também o hash SHA-256.
// Aceitar somente a extensão permitiria expor outros documentos do projeto.
const approved = Object.freeze({
  'Bordak-Diagnostico-inicial.pdf': '900a1bad66104abdc1bb03ee024fc8bad746c1b91b00c746516cb3b711243ddf',
  'Bordak-Baixa-bloqueada.pdf': '035aaa16f902391239add2facdc98b6b758dc9b87b27e2f6db1dbfbd592671a7',
  'Bordak-Relatorio-EX-01.pdf': '8dacfecf72c2aa4bd84002e65406550fdee037c9e0679ac4a9dc2a6f9e2962ad',
  'Bordak-Conferencia.xlsx': '9bb956534147f409aa6bc5453a7c70495ef344797d608f6563f2ac5d72b29469',
});

export function downloadName(path) {
  if (!path.startsWith('/downloads/')) return;
  const name = path.slice('/downloads/'.length);
  if (Object.hasOwn(approved, name)) return name;
}

export function approvedDownload(name, bytes) {
  return Object.hasOwn(approved, name) && createHash('sha256').update(bytes).digest('hex') === approved[name];
}

export function verifyDownloads(root) {
  const folder = join(root, 'downloads');
  assert(lstatSync(folder).isDirectory(), folder);
  assert.deepEqual(readdirSync(folder).sort(), Object.keys(approved).sort(), folder);
  for (const name of Object.keys(approved)) {
    const path = join(folder, name);
    const stat = lstatSync(path);
    assert(stat.isFile() && stat.nlink === 1 && stat.size < downloadLimit, path);
    assert(approvedDownload(name, readFileSync(path)), path);
  }
}
