// Windows smoke test for the *installed* app. Runs on a real Windows machine (GitHub
// Actions windows-latest) after the NSIS installer was run silently into C:\cssapp.
//   node tests/win/smoke.mjs <install dir> <portable exe> <screenshot dir>
// Windows here are really shown (CI has no user to disturb), so this also exercises
// window creation, focus and the tray exactly as on a user's PC.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron } from 'playwright-core';

const [installDir = 'C:\\cssapp', portableExe, shotDir = 'win-shots'] = process.argv.slice(2);
const exe = path.join(installDir, 'Clock Screen Saver.exe');
const scr = path.join(installDir, 'ClockScreenSaver.scr');
fs.mkdirSync(shotDir, { recursive: true });
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'css-win-'));
const env = { ...process.env, CHRONOSCREEN_USER_DATA: userData };
delete env.CHRONOSCREEN_HEADLESS_TEST;

let failures = 0;
async function step(name, fn) {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (e) {
    failures++;
    console.log(`FAIL ${name}\n     ${String(e?.stack ?? e).split('\n').slice(0, 4).join('\n     ')}`);
  }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return true;
    await wait(200);
  }
  return false;
}
const regValue = (name) => {
  try {
    const out = execFileSync('reg', ['query', 'HKCU\\Control Panel\\Desktop', '/v', name], { encoding: 'utf8' });
    return /REG_SZ\s+(.*)$/m.exec(out)?.[1].trim() ?? null;
  } catch {
    return null;
  }
};
const saverWindows = (app) => app.windows().filter((w) => !w.isClosed() && w.url().includes('mode=saver'));

await step('installer put the app, uninstaller and shortcuts in place', async () => {
  assert.ok(fs.existsSync(exe), exe);
  assert.ok(fs.existsSync(path.join(installDir, 'resources', 'app.asar')), 'app.asar');
  assert.ok(fs.existsSync(path.join(installDir, 'Uninstall Clock Screen Saver.exe')), 'uninstaller');
  const startMenu = path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Clock Screen Saver.lnk');
  assert.ok(fs.existsSync(startMenu), startMenu);
});

const app = await electron.launch({ executablePath: exe, env, timeout: 60000 });
const win = await app.firstWindow();

await step('installed app starts, packaged, with the new name', async () => {
  await win.waitForSelector('.app', { timeout: 30000 });
  const info = await app.evaluate(({ app }) => ({ name: app.getName(), version: app.getVersion(), packaged: app.isPackaged, platform: process.platform }));
  assert.deepEqual(info, { name: 'Clock Screen Saver', version: JSON.parse(fs.readFileSync('package.json', 'utf8')).version, packaged: true, platform: 'win32' });
  assert.equal(await win.title(), 'Clock Screen Saver');
  await win.screenshot({ path: path.join(shotDir, '1-dashboard.png') });
});

await step('dashboard window is really visible on the Windows desktop', async () => {
  const v = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => ({ visible: w.isVisible(), title: w.getTitle() })));
  assert.ok(v.some((w) => w.visible && w.title === 'Clock Screen Saver'), JSON.stringify(v));
});

await step('every dashboard page opens', async () => {
  for (const [label, heading] of [['Clock Styles', 'Clock Styles'], ['Themes', 'Themes'], ['World Clock', 'World Clock'], ['Customization', 'Customization'], ['Screensaver', 'Screensaver Settings'], ['About', 'About'], ['Home', 'Home']]) {
    await win.getByRole('button', { name: label, exact: true }).first().click();
    await win.getByRole('heading', { level: 1, name: heading }).waitFor({ timeout: 8000 });
  }
});

await step('settings are saved under %APPDATA%-style user data and survive', async () => {
  await win.evaluate(() => window.chrono.updateSettings({ clockStyle: 'led' }));
  assert.ok(await waitFor(() => fs.existsSync(path.join(userData, 'settings.json')) && JSON.parse(fs.readFileSync(path.join(userData, 'settings.json'), 'utf8')).clockStyle === 'led'));
});

await step('preview covers every display with a full-screen, always-on-top window', async () => {
  const n = await app.evaluate(({ screen }) => screen.getAllDisplays().length);
  await win.evaluate(() => window.chrono.previewScreensaver());
  assert.ok(await waitFor(() => saverWindows(app).length === n), 'saver windows');
  const s = saverWindows(app)[0];
  await s.waitForSelector('.cs-stage', { timeout: 10000 });
  await wait(1500);
  const props = await app.evaluate(({ BrowserWindow, screen }) => {
    const w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('mode=saver'));
    const d = screen.getPrimaryDisplay().bounds;
    return { visible: w.isVisible(), top: w.isAlwaysOnTop(), bounds: w.getBounds(), display: d };
  });
  assert.ok(props.visible && props.top, JSON.stringify(props));
  assert.equal(props.bounds.width, props.display.width);
  assert.equal(props.bounds.height, props.display.height);
  await s.screenshot({ path: path.join(shotDir, '2-saver-led.png') });
  await s.keyboard.press('a').catch(() => {});
  assert.ok(await waitFor(() => saverWindows(app).length === 0, 5000), 'closes on a key press');
});

await step('registers ClockScreenSaver.scr as the Windows screen saver', async () => {
  const st = await win.evaluate(() => window.chrono.getNativeStatus());
  assert.equal(st.kind, 'windows-scr');
  assert.equal(st.available, true, st.detail);
  const after = await win.evaluate(() => window.chrono.installNative());
  assert.equal(after.installed, true, after.detail);
  assert.ok(fs.existsSync(scr), scr);
  assert.equal(regValue('SCRNSAVE.EXE')?.toLowerCase(), scr.toLowerCase());
  assert.equal(regValue('ScreenSaveActive'), '1');
  assert.equal(regValue('ScreenSaveTimeOut'), '300');
});

await app.close();

await step('Windows can start ClockScreenSaver.scr /s (full-screen clock)', async () => {
  const s = await electron.launch({ executablePath: scr, args: ['/s'], env, timeout: 60000 });
  try {
    const w = await s.firstWindow();
    assert.ok(w.url().includes('mode=saver'), w.url());
    await w.waitForSelector('.cs-stage', { timeout: 15000 });
    await wait(1500);
    await w.screenshot({ path: path.join(shotDir, '3-scr-s.png') });
    const dash = s.windows().some((x) => x.url().includes('mode=dashboard'));
    assert.equal(dash, false, '/s shows no dashboard');
  } finally {
    await s.close().catch(() => {});
  }
});

await step('ClockScreenSaver.scr /c opens the screensaver settings', async () => {
  const s = await electron.launch({ executablePath: scr, args: ['/c'], env, timeout: 60000 });
  try {
    const w = await s.firstWindow();
    await w.getByRole('heading', { level: 1, name: 'Screensaver Settings' }).waitFor({ timeout: 20000 });
  } finally {
    await s.close().catch(() => {});
  }
});

await step('ClockScreenSaver.scr /p <hwnd> exits straight away', async () => {
  const code = await new Promise((res) => {
    const p = spawn(scr, ['/p', '12345'], { env });
    const t = setTimeout(() => (p.kill(), res('timeout')), 20000);
    p.on('exit', (c) => (clearTimeout(t), res(c)));
  });
  assert.equal(code, 0);
});

await step('unregistering removes the .scr and the registry value', async () => {
  const a = await electron.launch({ executablePath: exe, env, timeout: 60000 });
  try {
    const w = await a.firstWindow();
    await w.waitForSelector('.app', { timeout: 30000 });
    const st = await w.evaluate(() => window.chrono.uninstallNative());
    assert.equal(st.installed, false);
    assert.equal(fs.existsSync(scr), false);
    assert.equal(regValue('SCRNSAVE.EXE'), null);
  } finally {
    await a.close().catch(() => {});
  }
});

if (portableExe) {
  await step('portable .exe starts and runs the app', async () => {
    const pd = fs.mkdtempSync(path.join(os.tmpdir(), 'css-portable-'));
    const p = spawn(portableExe, [], { env: { ...env, CHRONOSCREEN_USER_DATA: pd }, detached: true, stdio: 'ignore' });
    const running = () => {
      const out = execFileSync('tasklist', ['/FI', 'IMAGENAME eq Clock Screen Saver.exe', '/FO', 'CSV', '/NH'], { encoding: 'utf8' });
      return out.includes('Clock Screen Saver.exe');
    };
    try {
      assert.ok(await waitFor(running, 60000), 'process running');
      await wait(4000);
      assert.ok(running(), 'still running after start-up');
    } finally {
      try {
        execFileSync('taskkill', ['/F', '/T', '/IM', 'Clock Screen Saver.exe']);
      } catch {}
      p.unref();
    }
  });
}

await step('silent uninstall removes the app', async () => {
  execFileSync(path.join(installDir, 'Uninstall Clock Screen Saver.exe'), ['/S']);
  assert.ok(await waitFor(() => !fs.existsSync(exe), 60000), 'exe removed');
});

console.log(failures ? `\n${failures} check(s) failed` : '\nall Windows checks passed');
process.exit(failures ? 1 : 0);
