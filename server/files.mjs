import { constants, lstatSync, realpathSync } from 'node:fs';
import { open, realpath } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { downloadName } from './downloads.mjs';

// Only the build directory itself may be a symlink. No implicit downloads of
// project files, debugging output or arbitrary JSON/JS placed under it.
const published = [
  /^\/(?:[a-z0-9_-]+\/)*index\.html$/,
  /^\/(?:404\.html|robots\.txt|sitemap\.xml|site\.webmanifest|favicon\.svg|apple-touch-icon\.png|lucide-LICENSE\.txt)$/,
  /^\/_astro\/[\w.-]+\.[\w-]{8,}\.(?:js|css|json)$/,
  /^\/images\/(?:[\w-]+\/)*[\w-][\w.-]*\.(?:svg|avif|webp|jpe?g|png|gif|mp4)$/,
  /^\/fonts\/[\w-][\w.-]*(?:\.woff2|-OFL\.txt)$/,
];

export function validateRoots(root, directory) {
  const site = realpathSync(root);
  const data = resolve(directory);
  let parent = data;
  while (!lstatSync(parent, { throwIfNoEntry: false })) parent = dirname(parent);
  const target = resolve(realpathSync(parent), relative(parent, data));
  // Compare the physical paths too, including aliases on case-insensitive disks.
  const nested = (a, b) => (a + sep).toLowerCase().startsWith((b + sep).toLowerCase());
  if (
    site === dirname(site) ||
    target === dirname(target) ||
    !lstatSync(site).isDirectory() ||
    nested(target, site) ||
    nested(site, target)
  )
    throw new Error('O site e os dados precisam de diretórios separados.');
  return site;
}

export async function publicFile(root, path) {
  if (path.startsWith('/downloads/')) {
    if (!downloadName(path)) return;
  } else if (!published.some((allowed) => allowed.test(path))) return;
  const filename = resolve(root, '.' + path);
  if (!filename.startsWith(root + sep)) return;
  let file;
  try {
    if ((await realpath(filename)) !== filename) return;
    file = await open(filename, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const info = await file.stat();
    if (!info.isFile() || info.nlink !== 1) {
      await file.close();
      return;
    }
    return file;
  } catch (err) {
    await file?.close();
    if (!['ENOENT', 'ENOTDIR', 'ELOOP'].includes(err.code)) throw err;
  }
}

export async function publicForm(root, route) {
  const file = await publicFile(root, route + '/index.html');
  if (!file) return null;
  try {
    return await file.readFile('utf8');
  } finally {
    await file.close();
  }
}
