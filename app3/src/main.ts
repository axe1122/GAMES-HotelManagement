import { join, resolve } from 'node:path';
import { startServer } from './server.ts';

// Arranque fora do Electron (desenvolvimento, no navegador).
const srv = start();
async function start() {
  const s = await startServer({
    dataDir: resolve(process.env.DADOS ?? 'dados'), webDir: join(__dirname, '..'),
    port: Number(process.env.PORT ?? 3300), host: process.env.HOST,
  });
  console.log(`Grande Hotel em ${s.url}`);
  return s;
}
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => void srv.then((s) => s.close()).then(() => process.exit(0)));
