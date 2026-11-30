import { _electron as electron } from 'playwright-core';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import * as fs from 'node:fs';
const SHOTS = process.argv[2];
const dir = fs.mkdtempSync(require('node:os').tmpdir() + '/chrono-shots-');
const app = await electron.launch({ args: ['.'], cwd: process.cwd(), env: { ...process.env, CHRONOSCREEN_USER_DATA: dir, CHRONOSCREEN_HEADLESS_TEST: '1' } });
app.process().stdout.on('data', d => process.stdout.write('[main] ' + d));
app.process().stderr.on('data', d => process.stdout.write('[main:err] ' + d));
const win = await app.firstWindow();
win.on('console', m => console.log('[renderer]', m.type(), m.text()));
win.on('pageerror', e => console.log('[pageerror]', e.message));
await win.waitForSelector('.app', { timeout: 15000 });
await win.setViewportSize?.({ width: 1240, height: 820 });
const pages = ['Home','Clock Styles','Themes','World Clock','Customization','Screensaver','About'];
for (const p of pages) {
  await win.getByRole('button', { name: p, exact: true }).first().click();
  await win.waitForTimeout(900);
  await win.screenshot({ path: `${SHOTS}/${p.replace(/ /g,'_')}.png` });
}
await app.close();
console.log('done');
