// Portfolio screenshots, captured without showing anything on screen.
//   node tools/shots.mjs
// 1. Dashboard pages from the real Electron app (CHRONOSCREEN_HEADLESS_TEST=1: no window, tray or Dock icon).
// 2. Full-screen clock faces from the macOS .saver web bundle (native/macos/build/web) in headless Chrome.
// Writes JPEGs into prototype/shots/. Run `npm run build && npm run build:saver-web` first.
import { _electron as electron, chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'prototype/shots');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chrono-shots-'));
fs.mkdirSync(OUT, { recursive: true });

const jpg = (png, name, width) => {
  const args = ['-s', 'format', 'jpeg', '-s', 'formatOptions', '84'];
  if (width) args.push('--resampleWidth', String(width));
  execFileSync('sips', [...args, png, '--out', path.join(OUT, `${name}.jpg`)], { stdio: 'pipe' });
  console.log('wrote', `prototype/shots/${name}.jpg`);
};

// 1. Dashboard
{
  const app = await electron.launch({
    args: ['.'], cwd: ROOT,
    env: { ...process.env, CHRONOSCREEN_USER_DATA: path.join(tmp, 'user'), CHRONOSCREEN_HEADLESS_TEST: '1' },
  });
  const win = await app.firstWindow();
  await win.waitForSelector('.app', { timeout: 15000 });
  await win.setViewportSize({ width: 1440, height: 900 });
  // A running timer, so the Timer page and Home show the countdown.
  await win.evaluate(() => window.chrono.updateSettings({ timer: { endsAt: Date.now() + 25 * 60_000 + 12_000, totalMs: 40 * 60_000, label: 'Tea break', pausedRemainingMs: null } }));
  for (const [page, name] of [['Home', 'home'], ['Clock Styles', 'styles'], ['Themes', 'themes'], ['World Clock', 'world'], ['Timer', 'timer'], ['Customization', 'customize'], ['Screensaver', 'screensaver']]) {
    await win.getByRole('button', { name: page, exact: true }).first().click();
    await win.waitForTimeout(1200);
    const png = path.join(tmp, `${name}.png`);
    await win.screenshot({ path: png });
    jpg(png, `app-${name}`, 1440);
  }
  await app.close();
}

// 2. Clock faces
{
  const web = path.join(ROOT, 'native/macos/build/web');
  if (!fs.existsSync(path.join(web, 'index.html'))) throw new Error('run npm run build:saver-web first');
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const faces = ['flip', 'minimal', 'modern', 'analog', 'world', 'word', 'matrix', 'led', 'calendar', 'zen', 'blocks'];
  const TALL = ['word', 'led', 'blocks']; // portrait faces used on the portfolio card
  const sizes = [['wide', 1440, 900, 960], ['tall', 600, 884, 600]];
  for (const style of faces) {
    const dir = path.join(tmp, `web-${style}`);
    fs.cpSync(web, dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'settings.js'), `window.__CHRONO_SETTINGS__ = ${JSON.stringify({ clockStyle: style })};\n`);
    for (const [kind, w, h, out] of sizes.filter(([k]) => k === 'wide' || TALL.includes(style))) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      await page.goto('file://' + path.join(dir, 'index.html'));
      await page.waitForTimeout(2500);
      const png = path.join(tmp, `${style}-${kind}.png`);
      await page.screenshot({ path: png });
      jpg(png, `face-${style}${kind === 'tall' ? '-tall' : ''}`, out);
      await page.close();
    }
  }
  // The countdown on the clock.
  {
    const dir = path.join(tmp, 'web-timer');
    fs.cpSync(web, dir, { recursive: true });
    const settings = { clockStyle: 'modern', timer: { endsAt: Date.now() + 2 * 3600_000 + 14 * 60_000 + 30_000, totalMs: 3 * 3600_000, label: 'Flight to Tokyo' } };
    fs.writeFileSync(path.join(dir, 'settings.js'), `window.__CHRONO_SETTINGS__ = ${JSON.stringify(settings)};\n`);
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto('file://' + path.join(dir, 'index.html'));
    await page.waitForTimeout(2500);
    const png = path.join(tmp, 'timer-wide.png');
    await page.screenshot({ path: png });
    jpg(png, 'face-timer', 960);
    await page.close();
  }
  await browser.close();
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log('done');
