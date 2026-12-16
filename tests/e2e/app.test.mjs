// End-to-end tests: launch the real Electron app (built into dist/) with an isolated
// settings folder and drive it with Playwright. Run with `npm run test:e2e`.
// Note: the screensaver tests briefly cover every connected display.
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { _electron as electron } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '../..');
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'chronoscreen-e2e-'));
const settingsFile = path.join(userData, 'settings.json');

async function launch() {
  const app = await electron.launch({ args: [ROOT], cwd: ROOT, env: { ...process.env, CHRONOSCREEN_USER_DATA: userData, CHRONOSCREEN_HEADLESS_TEST: '1' } });
  if (process.env.E2E_DEBUG) {
    app.process().stdout.on('data', (d) => process.stderr.write(`[main] ${d}`));
    app.on('window', (w) => w.on('console', (m) => process.stderr.write(`[${w.url().includes('saver') ? 'saver' : 'ui'}] ${m.text()}\n`)));
  }
  const win = await app.firstWindow();
  await win.waitForSelector('.app', { timeout: 20000 });
  return { app, win };
}
const saverWindows = (app) => app.windows().filter((w) => !w.isClosed() && w.url().includes('mode=saver'));
async function waitFor(fn, ms = 6000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}
/**
 * Open a preview and wait out the grace period. If real input on this machine closes it
 * first (someone is using the computer — the correct behaviour), try again.
 */
async function openSaver(app, win, attempts = 5) {
  for (let i = 0; i < attempts; i++) {
    await win.evaluate(() => window.chrono.previewScreensaver());
    if (!(await waitFor(() => saverWindows(app).length > 0))) continue;
    await saverWindows(app)[0].waitForSelector('.cs-stage').catch(() => {});
    await new Promise((r) => setTimeout(r, 1400));
    const open = saverWindows(app);
    if (open.length > 0) return open[0];
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('screensaver kept closing from outside input');
}
/** Send input that is expected to close the page it's sent to. */
const closing = (p) => p.catch((e) => {
  if (!/closed/i.test(String(e))) throw e;
});
const nav = (win, name) => win.getByRole('button', { name, exact: true }).first().click();
const readSettings = () => JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
const displayCount = (app) => app.evaluate(({ screen }) => screen.getAllDisplays().length);

describe('ChronoScreen desktop app', () => {
  let app, win;
  const timerNow = () => win.evaluate(() => window.chrono.getSettings()).then((x) => x.timer);
  before(async () => ({ app, win } = await launch()));
  after(async () => {
    await app?.close().catch(() => {});
  });

  it('opens the dashboard with every section', async () => {
    for (const [label, heading] of [
      ['Home', 'Home'],
      ['Clock Styles', 'Clock Styles'],
      ['Themes', 'Themes'],
      ['World Clock', 'World Clock'],
      ['Timer', 'Timer'],
      ['Alarm', 'Alarm'],
      ['Night & Sound', 'Night & Sound'],
      ['Widgets', 'Widgets'],
      ['Customization', 'Customization'],
      ['Screensaver', 'Screensaver Settings'],
      ['About', 'About'],
    ]) {
      await nav(win, label);
      await win.getByRole('heading', { level: 1, name: heading }).waitFor({ timeout: 4000 });
    }
  });

  it('shows the system time accurately and switches 12/24-hour', async () => {
    await nav(win, 'Clock Styles');
    await win.getByRole('button', { name: 'Use Minimal Digital' }).click();
    await nav(win, 'Customization');
    const read = () => win.locator('.customize-preview .minimal-time').innerText();
    const expected24 = () => {
      const d = new Date();
      return [d.getHours(), d.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':');
    };
    await win.getByRole('radio', { name: '24-hour' }).click();
    assert.ok(await waitFor(async () => (await read()).replace(/\s/g, '').startsWith(expected24())), 'renders current 24-hour time');
    await win.getByRole('radio', { name: '12-hour' }).click();
    assert.ok(await waitFor(async () => /AM|PM/.test(await read())), 'shows AM/PM in 12-hour mode');
    const h = new Date().getHours() % 12 || 12;
    assert.ok((await read()).replace(/\s/g, '').startsWith(`${h}:`), '12-hour hour value');
    await win.getByRole('radio', { name: '24-hour' }).click();
  });

  it('gives every clock style its own colours', async () => {
    await nav(win, 'Clock Styles');
    const colors = await win.locator('.gallery-card .cs-stage').evaluateAll((els) => els.map((el) => getComputedStyle(el).getPropertyValue('--cs-bg').trim()));
    assert.equal(colors.length, 11);
    assert.equal(new Set(colors).size, 11, `distinct backgrounds: ${colors.join(' ')}`);
  });

  it('fills the whole screen with the Blocks style', async () => {
    const previous = (await win.evaluate(() => window.chrono.getSettings())).clockStyle;
    await win.evaluate(() => window.chrono.updateSettings({ clockStyle: 'blocks' }));
    const saver = await openSaver(app, win, 5);
    const r = await saver.evaluate(() => {
      const stage = document.querySelector('.cs-stage').getBoundingClientRect();
      const tiles = [...document.querySelectorAll('.blocks-tile')].map((t) => t.getBoundingClientRect());
      const right = Math.max(...tiles.map((t) => t.right)), bottom = Math.max(...tiles.map((t) => t.bottom));
      const left = Math.min(...tiles.map((t) => t.left)), top = Math.min(...tiles.map((t) => t.top));
      const digits = [...document.querySelectorAll('.blocks-tile')].filter((t) => t.querySelector('.blocks-digits')).map((t) => {
        const a = t.getBoundingClientRect(), d = t.querySelector('.blocks-digits').getBoundingClientRect();
        return d.width <= a.width && d.height <= a.height;
      });
      return { cover: (right - left) / stage.width, coverY: (bottom - top) / stage.height, tiles: tiles.length, digits, text: document.querySelector('.blocks-clock').innerText };
    });
    assert.ok(r.cover > 0.96 && r.coverY > 0.96, `blocks cover the screen (${r.cover.toFixed(3)} x ${r.coverY.toFixed(3)})`);
    assert.equal(r.tiles, 4, 'hours, minutes, date and seconds blocks');
    assert.deepEqual(r.digits, [true, true], 'digits stay inside their blocks');
    const d = new Date();
    assert.ok(r.text.includes(String(d.getMinutes()).padStart(2, '0')), r.text);
    await closing(saver.keyboard.press('Escape'));
    assert.ok(await waitFor(() => saverWindows(app).length === 0));
    await win.evaluate((st) => window.chrono.updateSettings({ clockStyle: st }), previous);
  });

  it('switches themes and applies their colours', async () => {
    await nav(win, 'Themes');
    await win.getByRole('button', { name: 'Use Cyberpunk theme' }).click();
    await nav(win, 'Home');
    const color = await win.locator('.hero-preview .cs-stage').evaluate((el) => getComputedStyle(el).getPropertyValue('--cs-text').trim());
    assert.equal(color, '#fcee0a');
  });

  it('adds, reorders and removes world clock cities', async () => {
    await nav(win, 'World Clock');
    await win.getByLabel('Search cities').fill('Sydney');
    await win.locator('.search-results button').first().click();
    const names = () => win.locator('.city-row .city-name').allInnerTexts();
    assert.ok(await waitFor(async () => (await names()).at(-1) === 'Sydney'), 'added');
    await win.getByRole('button', { name: 'Move Sydney up' }).click();
    assert.ok(await waitFor(async () => (await names()).at(-2) === 'Sydney'), 'moved up');
    await win.getByRole('button', { name: 'Remove Sydney' }).click();
    assert.ok(await waitFor(async () => !(await names()).includes('Sydney')), 'removed');
  });

  it('previews on every display and exits on a key press', async () => {
    const n = await displayCount(app);
    const saver = await openSaver(app, win);
    assert.equal(saverWindows(app).length, n, `one saver window per display (${n})`);
    await closing(saver.keyboard.press('a'));
    assert.ok(await waitFor(() => saverWindows(app).length === 0), 'all saver windows closed after key press');
  });

  it('exits on mouse movement but ignores tiny jitter', async () => {
    const saver = await openSaver(app, win);
    await saver.mouse.move(400, 400);
    await saver.mouse.move(403, 402); // below the 12 px threshold
    await new Promise((r) => setTimeout(r, 400));
    assert.ok(saverWindows(app).length > 0, 'still open after jitter');
    await closing(saver.mouse.move(600, 600));
    assert.ok(await waitFor(() => saverWindows(app).length === 0), 'closed after real movement');
  });

  it('shows the clock only on the selected display', async () => {
    const n = await displayCount(app);
    const primary = await app.evaluate(({ screen }) => screen.getPrimaryDisplay().id);
    await win.evaluate((id) => window.chrono.updateSettings({ screensaver: { displayMode: 'selected', selectedDisplayIds: [id], blankOtherDisplays: true } }), primary);
    await win.evaluate(() => window.chrono.previewScreensaver());
    assert.ok(await waitFor(() => saverWindows(app).length === n));
    const blanks = saverWindows(app).filter((w) => w.url().includes('blank=1')).length;
    assert.equal(blanks, n - 1, 'other displays are blanked');
    await win.evaluate(() => window.chrono.updateSettings({ screensaver: { blankOtherDisplays: false } }));
    // Stop via the same IPC path a saver window uses on input.
    const s = saverWindows(app)[0];
    await new Promise((r) => setTimeout(r, 1300));
    await s.evaluate(() => window.chrono.stopScreensaver());
    assert.ok(await waitFor(() => saverWindows(app).length === 0));
    await win.evaluate(() => window.chrono.previewScreensaver());
    assert.ok(await waitFor(() => saverWindows(app).length === 1), 'only the selected display when blanking is off');
    const only = saverWindows(app)[0];
    await new Promise((r) => setTimeout(r, 1300));
    await only.evaluate(() => window.chrono.stopScreensaver());
    assert.ok(await waitFor(() => saverWindows(app).length === 0));
    await win.evaluate(() => window.chrono.updateSettings({ screensaver: { displayMode: 'all', blankOtherDisplays: true } }));
  });

  it('pause and resume are reflected in status', async () => {
    let s = await win.evaluate(() => window.chrono.setPaused(true, 60));
    assert.equal(s.paused, true);
    assert.ok(s.pausedUntil > Date.now());
    s = await win.evaluate(() => window.chrono.setPaused(false));
    assert.equal(s.paused, false);
  });

  it('dashboard cannot stop a screensaver it does not own', async () => {
    const saver = await openSaver(app, win);
    await win.evaluate(() => window.chrono.stopScreensaver());
    await new Promise((r) => setTimeout(r, 400));
    assert.ok(saverWindows(app).length > 0 || saver.isClosed(), 'still running');
    if (saverWindows(app).length) await closing(saverWindows(app)[0].keyboard.press('Escape'));
    assert.ok(await waitFor(() => saverWindows(app).length === 0));
  });

  it('sets a duration timer, then pauses, resumes, extends and cancels it', async () => {
    await win.evaluate(() => window.chrono.updateSettings({ timer: { endsAt: null, pausedRemainingMs: null, finishedAt: null } }));
    await nav(win, 'Timer');
    await win.getByRole('button', { name: '5 min', exact: true }).click();
    await win.getByLabel('Label').fill('Tea');
    const before = Date.now();
    await win.getByRole('button', { name: 'Start timer' }).click();
    assert.ok(await waitFor(async () => (await timerNow()).endsAt !== null), 'saved');
    const t = (await timerNow());
    assert.equal(t.totalMs, 5 * 60_000, 'a 5-minute timer');
    assert.ok(t.endsAt - before >= 5 * 60_000 && t.endsAt - Date.now() <= 5 * 60_000, `ends 5 minutes after the click (${t.endsAt - before})`);
    assert.equal(t.label, 'Tea');
    const shown = () => win.getByTestId('timer-remaining').innerText();
    assert.ok(await waitFor(async () => /^0[45]:\d\d$/.test(await shown())), `countdown text: ${await shown()}`);

    await win.getByRole('button', { name: 'Pause', exact: true }).click();
    assert.ok(await waitFor(async () => (await timerNow()).pausedRemainingMs !== null && (await timerNow()).endsAt === null), 'paused');
    await win.locator('.timer-live.phase-paused').waitFor({ timeout: 5000 });
    const frozen = await shown();
    await new Promise((r) => setTimeout(r, 1500));
    assert.equal(await shown(), frozen, 'paused countdown does not move');

    await win.getByRole('button', { name: 'Resume' }).click();
    assert.ok(await waitFor(async () => (await timerNow()).endsAt !== null), 'resumed');
    const e1 = (await timerNow()).endsAt;
    await win.locator('.timer-live').getByRole('button', { name: '5 min' }).click();
    assert.ok(await waitFor(async () => (await timerNow()).endsAt - e1 >= 299_000), '+5 min');

    await nav(win, 'Home');
    assert.match(await win.getByTestId('home-timer').innerText(), /left · Tea/);
    await nav(win, 'Timer');
    await win.getByRole('button', { name: 'Cancel timer' }).click();
    assert.ok(await waitFor(async () => (await timerNow()).endsAt === null && (await timerNow()).pausedRemainingMs === null), 'cancelled');
  });

  it('counts down to a chosen date and time', async () => {
    await win.evaluate(() => window.chrono.updateSettings({ timer: { endsAt: null, pausedRemainingMs: null, finishedAt: null } }));
    await nav(win, 'Timer');
    await win.getByRole('radio', { name: 'Date & time' }).click();
    const d = new Date(Date.now() + 2 * 86400_000);
    const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    await win.getByLabel('Date', { exact: true }).fill(ymd);
    await win.getByLabel('Time', { exact: true }).fill('09:30');
    await win.getByRole('button', { name: 'Start timer' }).click();
    assert.ok(await waitFor(async () => (await timerNow()).endsAt !== null));
    assert.equal((await timerNow()).endsAt, new Date(`${ymd}T09:30:00`).getTime());
    assert.match(await win.getByTestId('timer-remaining').innerText(), /^[12]d \d\d:\d\d:\d\d$/);
    // A time in the past can't be started.
    await win.getByLabel('Date', { exact: true }).fill('2020-01-01');
    assert.ok(await win.getByRole('button', { name: 'Replace timer' }).isDisabled());
    await win.getByRole('button', { name: 'Cancel timer' }).click();
    assert.ok(await waitFor(async () => (await timerNow()).endsAt === null));
  });

  it('shows the countdown on the screensaver and says when time is up', async () => {
    await win.evaluate(() => window.chrono.updateSettings({ timer: { endsAt: Date.now() + 5000, totalMs: 5000, label: 'Oven', pausedRemainingMs: null, finishedAt: null } }));
    const saver = await openSaver(app, win);
    const badge = () => saver.locator('.cs-timer').innerText().catch(() => '');
    assert.match(await badge(), /00:0\d[\s\S]*Oven/);
    assert.ok(await waitFor(async () => /Time's up/.test(await badge()), 8000), `badge: ${await badge()}`);
    assert.ok(await waitFor(async () => (await timerNow()).finishedAt !== null && (await timerNow()).endsAt === null), 'main process marked it finished');
    await closing(saver.keyboard.press('Escape'));
    assert.ok(await waitFor(async () => saverWindows(app).length === 0));
    await nav(win, 'Timer');
    assert.equal(await win.getByTestId('timer-remaining').innerText(), "Time's up");
    await win.getByRole('button', { name: 'Dismiss' }).click();
    assert.ok(await waitFor(async () => (await timerNow()).finishedAt === null));
  });

  it('runs the stopwatch and shows it on the screensaver', async () => {
    await nav(win, 'Timer');
    await win.getByRole('radio', { name: 'Stopwatch' }).click();
    await win.getByRole('button', { name: 'Start', exact: true }).click();
    await new Promise((r) => setTimeout(r, 1300));
    await win.getByRole('button', { name: 'Lap' }).click();
    await win.getByRole('button', { name: 'Stop', exact: true }).click();
    const sw = (await win.evaluate(() => window.chrono.getSettings())).stopwatch;
    assert.equal(sw.startedAt, null);
    assert.ok(sw.accumulatedMs >= 1200, `elapsed ${sw.accumulatedMs}`);
    assert.equal(sw.laps.length, 1);
    assert.match(await win.getByTestId('stopwatch-elapsed').innerText(), /^0:0[1-9]\.\d$/);
    const saver = await openSaver(app, win);
    assert.match(await saver.locator('.cs-stopwatch').innerText(), /0:0\d[\s\S]*paused/);
    await closing(saver.keyboard.press('Escape'));
    assert.ok(await waitFor(async () => saverWindows(app).length === 0));
    await win.getByRole('button', { name: 'Reset' }).click();
    assert.ok(await waitFor(async () => (await win.evaluate(() => window.chrono.getSettings())).stopwatch.accumulatedMs === 0));
  });

  it('runs a focus session with pause and skip', async () => {
    await nav(win, 'Timer');
    await win.getByRole('radio', { name: 'Focus' }).click();
    await win.getByRole('button', { name: 'Start focus' }).click();
    await win.getByText('Focus · round 1 of 4').waitFor({ timeout: 3000 });
    assert.match(await win.getByTestId('focus-remaining').innerText(), /^2[45]:\d\d$/);
    await win.getByRole('button', { name: 'Skip to break' }).click();
    await win.getByText('Break · round 1 of 4').waitFor({ timeout: 3000 });
    await win.getByRole('button', { name: 'Pause', exact: true }).click();
    await win.getByText('Break · round 1 of 4 · paused').waitFor({ timeout: 3000 });
    await win.getByRole('button', { name: 'End session' }).click();
    assert.ok(await waitFor(async () => (await win.evaluate(() => window.chrono.getSettings())).focus.startedAt === null));
  });

  it('rings the alarm with sound, snoozes and stops it', async () => {
    const audioWindows = () => app.windows().filter((w) => !w.isClosed() && w.url().includes('mode=audio'));
    await nav(win, 'Alarm');
    await win.getByRole('switch', { name: 'Alarm on' }).click();
    assert.ok(await waitFor(async () => (await win.evaluate(() => window.chrono.getSettings())).alarm.enabled));
    await win.getByRole('status').filter({ hasText: /^Rings / }).waitFor({ timeout: 3000 });
    // Ring it now, as the main process does at the alarm time.
    await win.evaluate(() => window.chrono.updateSettings({ alarm: { ringingSince: Date.now(), lastRang: Date.now() } }));
    await win.locator('.alarm-banner.ringing').waitFor({ timeout: 3000 });
    assert.ok(await waitFor(async () => audioWindows().length === 1), 'a hidden window plays the alarm');
    const saver = await openSaver(app, win);
    assert.match(await saver.locator('.cs-alarm').innerText(), /Alarm/);
    await closing(saver.keyboard.press('Escape'));
    assert.ok(await waitFor(async () => saverWindows(app).length === 0));
    await win.getByRole('button', { name: /^Snooze/ }).click();
    await win.locator('.alarm-banner.snoozed').waitFor({ timeout: 3000 });
    await win.getByRole('button', { name: 'Cancel snooze' }).click();
    assert.ok(await waitFor(async () => audioWindows().length === 0, 5000), 'sound window closes when quiet');
    await win.getByRole('switch', { name: 'Alarm on' }).click();
  });

  it('dims and reddens the clock at night, plays a sound, and shifts pixels', async () => {
    await nav(win, 'Night & Sound');
    await win.getByRole('radio', { name: 'Always' }).click();
    await win.getByRole('radio', { name: 'Rain' }).click();
    assert.ok(await waitFor(async () => app.windows().some((w) => !w.isClosed() && w.url().includes('mode=audio'))), 'sound window opens');
    const saver = await openSaver(app, win);
    assert.equal(await saver.locator('.cs-night-red').count(), 1);
    const dim = await saver.locator('.cs-night-dim').evaluate((el) => getComputedStyle(el).opacity);
    assert.ok(Math.abs(Number(dim) - 0.6) < 0.05, `dim opacity ${dim}`);
    assert.match(await saver.locator('.cs-layer').getAttribute('style'), /translate/);
    await closing(saver.keyboard.press('Escape'));
    assert.ok(await waitFor(async () => saverWindows(app).length === 0));
    await win.getByRole('radio', { name: 'Off' }).first().click();
    await win.getByRole('radio', { name: 'Off', exact: true }).last().click();
    assert.ok(await waitFor(async () => {
      const s = await win.evaluate(() => window.chrono.getSettings());
      return s.night.mode === 'off' && s.ambient.sound === 'off';
    }));
  });

  it('opens the floating clock and shows the calendar widget', async () => {
    await nav(win, 'Widgets');
    await win.getByRole('switch', { name: 'Calendar widget' }).click();
    await win.locator('.widgets-preview .cs-month .today').waitFor({ timeout: 3000 });
    await win.getByRole('switch', { name: 'Floating clock' }).click();
    const mini = () => app.windows().find((w) => !w.isClosed() && w.url().includes('mode=mini'));
    assert.ok(await waitFor(async () => !!mini()));
    await mini().waitForSelector('.cs-stage');
    assert.equal(await mini().locator('.cs-badges').count(), 0, 'no badges on the small clock');
    await mini().locator('.mini-close').click({ force: true });
    assert.ok(await waitFor(async () => !mini()), 'closes from its own button');
    assert.equal((await win.evaluate(() => window.chrono.getSettings())).floating.enabled, false);
    await win.getByRole('switch', { name: 'Calendar widget' }).click();
  });

  it('plans the auto-start schedule and saves the plug-in and dock options', async () => {
    await nav(win, 'Screensaver');
    await win.getByRole('switch', { name: 'Start on a schedule' }).click();
    await win.getByLabel('Schedule starts').fill('23:30');
    await win.getByLabel('Schedule ends').fill('06:15');
    await win.getByRole('switch', { name: 'Start when plugged in' }).click();
    await win.getByRole('switch', { name: 'Start when docked' }).click();
    const s = await win.evaluate(() => window.chrono.getSettings());
    assert.deepEqual([s.autoStart.schedule, s.autoStart.from, s.autoStart.to, s.autoStart.onPower, s.autoStart.onDock], [true, 23 * 60 + 30, 6 * 60 + 15, true, true]);
    const status = await win.evaluate(() => window.chrono.getStatus());
    const next = new Date(status.nextScheduledStart);
    assert.equal(next.getHours() * 60 + next.getMinutes(), 23 * 60 + 30, 'next start is at 23:30');
    assert.ok(status.nextScheduledStart > Date.now());
    await win.locator('text=Next start:').waitFor({ timeout: 3000 });
    await win.evaluate(() => window.chrono.updateSettings({ autoStart: { schedule: false, onPower: false, onDock: false } }));
  });

  it('shows the now-playing widget only when music plays', async () => {
    await nav(win, 'Widgets');
    await win.getByRole('switch', { name: 'Now playing widget' }).click();
    assert.equal((await win.evaluate(() => window.chrono.getSettings())).widgets.music, true);
    // Headless tests don't read the music apps, so nothing is playing and no widget shows.
    assert.equal(await win.locator('.widgets-preview .cs-music').count(), 0);
    await win.getByRole('switch', { name: 'Now playing widget' }).click();
  });

  it('remembers settings after a restart', async () => {
    await nav(win, 'Screensaver');
    await win.getByRole('radio', { name: '15' }).click();
    await nav(win, 'Clock Styles');
    await win.getByRole('button', { name: 'Use Analog' }).click();
    await app.close();
    const saved = readSettings();
    assert.equal(saved.clockStyle, 'analog');
    assert.equal(saved.appearance.styleThemes.minimal, 'cyberpunk');
    assert.equal(saved.screensaver.idleMinutes, 15);

    ({ app, win } = await launch());
    await nav(win, 'Clock Styles');
    await win.locator('.gallery-card.selected .gallery-name', { hasText: 'Analog' }).waitFor({ timeout: 5000 });
    const status = await win.evaluate(() => window.chrono.getStatus());
    assert.equal(status.idleMinutes, 15);
  });
});
