// Builds the clock page used inside the macOS .saver bundle into native/macos/build/web.
// WKWebView loads it from file://, where ES modules are blocked, so the bundle is emitted
// as a classic IIFE script and loaded after settings.js (written by the app).
import * as fs from 'node:fs';
import * as path from 'node:path';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const root = path.resolve('src/renderer');
const outDir = path.resolve('native/macos/build/web');

await build({
  configFile: false,
  root,
  base: './',
  publicDir: false,
  plugins: [react()],
  logLevel: 'warn',
  build: {
    outDir,
    emptyOutDir: true,
    target: 'safari16',
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: {
      input: path.join(root, 'saver-web.html'),
      output: { format: 'iife', entryFileNames: 'assets/clock.js', assetFileNames: 'assets/[name]-[hash][extname]' },
    },
  },
});

const built = path.join(outDir, 'saver-web.html');
let html = fs.readFileSync(built, 'utf8');
const scriptTag = /<script[^>]*src="([^"]+)"[^>]*><\/script>\s*/;
const src = scriptTag.exec(html)?.[1];
if (!src) throw new Error('bundle script not found in saver-web.html');
html = html.replace(scriptTag, '').replace(/ crossorigin/g, '');
html = html.replace('</body>', `  <script src="settings.js"></script>\n    <script src="${src}"></script>\n  </body>`);
fs.writeFileSync(path.join(outDir, 'index.html'), html);
fs.rmSync(built);

// Default settings until the app writes the user's own (null → built-in defaults).
fs.writeFileSync(path.join(outDir, 'settings.js'), 'window.__CHRONO_SETTINGS__ = null;\n');
console.log('saver web build →', path.relative(process.cwd(), outDir));
