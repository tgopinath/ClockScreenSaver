// Development: Vite dev server for the renderer + esbuild watch for main/preload + Electron.
import { spawn } from 'node:child_process';
import { createServer } from 'vite';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const server = await createServer({ configFile: 'vite.config.ts' });
await server.listen();
const url = server.resolvedUrls.local[0];

await new Promise((resolve, reject) => {
  const p = spawn(process.execPath, ['scripts/build-main.mjs'], { stdio: 'inherit' });
  p.on('exit', (code) => (code === 0 ? resolve() : reject(new Error('main build failed'))));
});
spawn(process.execPath, ['scripts/build-main.mjs', '--watch'], { stdio: 'inherit' });

const electron = spawn(require('electron'), ['.'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_DEV_SERVER_URL: url },
});
electron.on('exit', async () => {
  await server.close();
  process.exit(0);
});
