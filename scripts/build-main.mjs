// Bundles the Electron main process and preload script with esbuild.
import { build, context } from 'esbuild';

const watch = process.argv.includes('--watch');
const common = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  external: ['electron'],
  sourcemap: true,
  logLevel: 'info',
};
const configs = [
  { ...common, entryPoints: ['src/main/index.ts'], outfile: 'dist/main/index.js' },
  { ...common, entryPoints: ['src/preload/index.ts'], outfile: 'dist/preload/index.js' },
];

if (watch) {
  for (const c of configs) await (await context(c)).watch();
} else {
  await Promise.all(configs.map((c) => build(c)));
}
