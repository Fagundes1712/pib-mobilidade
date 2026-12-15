// Banco isolado por execução. Nunca abre a caixa de entrada do servidor de apresentação.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSite } from '../server/index.mjs';

const directory = mkdtempSync(join(tmpdir(), 'bordak-e2e-'));
const server = createSite({ directory });
server.listen(4687, '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close(() => rmSync(directory, { recursive: true, force: true }));
    server.closeAllConnections();
  });
}
