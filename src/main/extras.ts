import { BrowserWindow, net, Notification, powerMonitor, screen } from 'electron';
import type { PageId } from '../shared/ipc';
import {
  ALARM_RING_MS,
  alarmPhase,
  ambientNow,
  dismissAlarmPatch,
  focusState,
  FOCUS_PHASE_NAMES,
  nextAlarmAt,
  ringAlarmPatch,
  snoozeAlarmPatch,
  WEATHER_REFRESH_MS,
  type FocusState,
  type WeatherNow,
  type WeatherPlace,
} from '../shared/extras';
import type { Settings } from '../shared/settings';
import { headlessTest, preloadPath, rendererUrl } from './paths';
import type { SettingsStore } from './settingsStore';

const MAX_WAIT = 6 * 60 * 60 * 1000;
const say = (s: string) => headlessTest && process.stdout.write(`[extras] ${s}\n`);

/**
 * Everything that has to happen at a set time while the app sits in the menu bar or tray:
 * the alarm rings, focus phases change, the sound sleep timer ends, and the weather refreshes.
 * One timeout is kept, for whichever comes next.
 */
export class ExtrasWatcher {
  private handle: NodeJS.Timeout | null = null;
  /** Alarm times before this aren't rung (set when the alarm is changed, or after a long sleep). */
  private alarmArmedAt = Date.now();
  private alarmKey = '';
  private focusKey = '';
  private weatherBusy = false;
  private lastWeatherTry = 0;

  constructor(
    private store: SettingsStore,
    private open: (page: PageId) => void,
  ) {}

  start() {
    const s = this.store.get();
    this.alarmKey = alarmKeyOf(s);
    this.focusKey = focusKeyOf(focusState(s.focus, Date.now()));
    this.store.on('change', (next: Settings) => {
      const key = alarmKeyOf(next);
      if (key !== this.alarmKey) {
        this.alarmKey = key;
        this.alarmArmedAt = Date.now();
      }
      this.schedule();
    });
    powerMonitor.on('resume', () => this.schedule());
    this.schedule();
  }

  private schedule() {
    if (this.handle) clearTimeout(this.handle);
    const now = Date.now();
    const s = this.store.get();
    const times: number[] = [now + MAX_WAIT];
    const a = s.alarm;
    if (a.ringingSince !== null) times.push(a.ringingSince + ALARM_RING_MS);
    else {
      const next = nextAlarmAt(a, this.alarmFrom(s));
      if (next !== null) times.push(next);
    }
    const f = focusState(s.focus, now);
    if (f.phaseEndsAt !== null) times.push(f.phaseEndsAt + 50);
    if (s.ambient.stopAt !== null && s.ambient.sound !== 'off') times.push(s.ambient.stopAt);
    if (s.widgets.weather && s.widgets.weatherPlace) {
      const due = Math.max((s.widgets.weatherNow?.fetchedAt ?? 0) + WEATHER_REFRESH_MS, this.lastWeatherTry + 5 * 60_000);
      times.push(due);
    }
    const wait = Math.max(0, Math.min(...times) - now);
    this.handle = setTimeout(() => this.check(), Math.min(wait, MAX_WAIT));
  }

  private alarmFrom(s: Settings) {
    return Math.max(s.alarm.lastRang ?? 0, this.alarmArmedAt);
  }

  private check() {
    this.handle = null;
    const now = Date.now();
    const s = this.store.get();

    // Alarm: stop ringing after ten minutes; ring when its time comes (even just after a sleep).
    const a = s.alarm;
    if (a.ringingSince !== null && now - a.ringingSince >= ALARM_RING_MS) {
      this.store.update(dismissAlarmPatch());
    } else if (a.ringingSince === null) {
      const due = nextAlarmAt(a, this.alarmFrom(s));
      if (due !== null && due <= now) {
        if (now - due < ALARM_RING_MS) this.ring(s, due);
        else this.alarmArmedAt = now; // slept through it: skip, like a clock radio would
      }
    }

    // Focus: tell the user when a phase changes.
    const f = focusState(this.store.get().focus, now);
    const fk = focusKeyOf(f);
    if (fk !== this.focusKey) {
      const was = this.focusKey;
      this.focusKey = fk;
      if (was && f.phase && f.running && this.store.get().focus.notify) this.focusNotify(f);
    }

    // Sound sleep timer.
    const amb = this.store.get().ambient;
    if (amb.sound !== 'off' && ambientNow(amb, now) === 'off') this.store.update({ ambient: { sound: 'off', stopAt: null } });

    // Weather.
    const w = this.store.get().widgets;
    if (w.weather && w.weatherPlace && now - (w.weatherNow?.fetchedAt ?? 0) >= WEATHER_REFRESH_MS && now - this.lastWeatherTry >= 5 * 60_000) {
      void this.refreshWeather();
    }
    this.schedule();
  }

  private ring(s: Settings, at: number) {
    this.store.update(ringAlarmPatch(at));
    say(`alarm ringing ${s.alarm.label}`);
    if (headlessTest || !Notification.isSupported()) return;
    const n = new Notification({
      title: 'Alarm',
      body: s.alarm.label || 'Time to get up.',
      silent: true, // the alarm plays its own sound
      actions: [
        { type: 'button', text: 'Snooze' },
        { type: 'button', text: 'Stop' },
      ],
    });
    n.on('action', (_e, i) => this.store.update(i === 0 ? snoozeAlarmPatch(this.store.get().alarm, Date.now()) : dismissAlarmPatch()));
    n.on('click', () => this.open('alarm'));
    n.show();
  }

  private focusNotify(f: FocusState) {
    const title = f.phase === 'focus' ? 'Back to focus' : f.phase === 'long-break' ? 'Long break' : 'Break time';
    const body = `${FOCUS_PHASE_NAMES[f.phase!]} for ${Math.round(f.remainingMs / 60_000)} min · round ${f.round} of ${f.rounds}`;
    say(`focus ${title}`);
    if (headlessTest || !Notification.isSupported()) return;
    const n = new Notification({ title, body, silent: false });
    n.on('click', () => this.open('timer'));
    n.show();
  }

  /** Fetches the current weather from Open-Meteo (free, no key) into settings. */
  async refreshWeather(): Promise<WeatherNow | null> {
    const place = this.store.get().widgets.weatherPlace;
    if (!place || this.weatherBusy) return null;
    this.weatherBusy = true;
    this.lastWeatherTry = Date.now();
    try {
      const now = await fetchWeather(place);
      this.store.update({ widgets: { weatherNow: now } });
      return now;
    } catch (e) {
      say(`weather failed: ${String(e)}`);
      return null;
    } finally {
      this.weatherBusy = false;
      this.schedule();
    }
  }
}

const alarmKeyOf = (s: Settings) => `${s.alarm.enabled}|${s.alarm.time}|${s.alarm.days.join(',')}`;
const focusKeyOf = (f: FocusState) => (f.phase ? `${f.phase}|${f.round}|${f.completed}` : '');

async function getJson(url: string): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await net.fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

export async function fetchWeather(p: WeatherPlace): Promise<WeatherNow> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${p.latitude.toFixed(3)}&longitude=${p.longitude.toFixed(3)}` +
    '&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto';
  const j = (await getJson(url)) as {
    current?: { temperature_2m?: number; weather_code?: number };
    daily?: { temperature_2m_max?: number[]; temperature_2m_min?: number[] };
  };
  const temp = j.current?.temperature_2m;
  if (typeof temp !== 'number') throw new Error('no temperature in reply');
  return {
    temperatureC: temp,
    code: j.current?.weather_code ?? 0,
    highC: j.daily?.temperature_2m_max?.[0] ?? null,
    lowC: j.daily?.temperature_2m_min?.[0] ?? null,
    fetchedAt: Date.now(),
  };
}

/** Place search for the weather widget (Open-Meteo geocoding, no key). */
export async function searchPlaces(query: string): Promise<WeatherPlace[]> {
  const q = query.trim().slice(0, 80);
  if (q.length < 2) return [];
  const j = (await getJson(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=${encodeURIComponent(q)}`)) as {
    results?: { name: string; latitude: number; longitude: number; country?: string; admin1?: string }[];
  };
  return (j.results ?? []).map((r) => ({
    name: [r.name, r.admin1 && r.admin1 !== r.name ? r.admin1 : null, r.country].filter(Boolean).join(', '),
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

// ---------------------------------------------------------------- helper windows

/**
 * A hidden window that plays the ambient sound and the alarm with Web Audio. It exists only
 * while something should be heard, so the sound carries on with the dashboard closed and
 * isn't doubled by one screensaver window per display.
 */
export class AudioWindow {
  private win: BrowserWindow | null = null;
  private closeTimer: NodeJS.Timeout | null = null;

  constructor(private store: SettingsStore) {}

  start() {
    this.store.on('change', () => this.sync());
    // Ambient sleep timers and ringing alarms end on time even without a settings change.
    setInterval(() => this.sync(), 30_000).unref();
    this.sync();
  }

  private needed() {
    const s = this.store.get();
    const now = Date.now();
    return ambientNow(s.ambient, now) !== 'off' || alarmPhase(s.alarm, now) === 'ringing';
  }

  private sync() {
    if (this.needed()) {
      if (this.closeTimer) clearTimeout(this.closeTimer);
      this.closeTimer = null;
      if (!this.win || this.win.isDestroyed()) this.create();
    } else if (this.win && !this.closeTimer) {
      // Give the page a moment to fade out before the window goes.
      this.closeTimer = setTimeout(() => {
        this.closeTimer = null;
        if (!this.needed() && this.win && !this.win.isDestroyed()) this.win.destroy();
        this.win = null;
      }, 1500);
    }
  }

  private create() {
    this.win = new BrowserWindow({
      show: false,
      width: 200,
      height: 100,
      skipTaskbar: true,
      webPreferences: {
        preload: preloadPath(),
        contextIsolation: true,
        sandbox: true,
        backgroundThrottling: false,
        autoplayPolicy: 'no-user-gesture-required',
      },
    });
    this.win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    this.win.webContents.on('will-navigate', (e) => e.preventDefault());
    void this.win.loadURL(rendererUrl({ mode: 'audio' }));
  }
}

/** The small clock that floats over other windows. */
export class FloatingClock {
  private win: BrowserWindow | null = null;
  private moveTimer: NodeJS.Timeout | null = null;

  constructor(private store: SettingsStore) {}

  start() {
    this.store.on('change', () => this.sync());
    this.sync();
  }

  private sync() {
    const on = this.store.get().floating.enabled;
    if (on && (!this.win || this.win.isDestroyed())) this.create();
    if (!on && this.win && !this.win.isDestroyed()) {
      this.win.destroy();
      this.win = null;
    }
  }

  private create() {
    const f = this.store.get().floating;
    const area = screen.getPrimaryDisplay().workArea;
    const w = 280,
      h = 112;
    const onScreen = (x: number, y: number) => screen.getAllDisplays().some((d) => x >= d.bounds.x && y >= d.bounds.y && x < d.bounds.x + d.bounds.width - 40 && y < d.bounds.y + d.bounds.height - 40);
    const pos = f.x !== null && f.y !== null && onScreen(f.x, f.y) ? { x: f.x, y: f.y } : { x: area.x + area.width - w - 24, y: area.y + 24 };
    const win = new BrowserWindow({
      ...pos,
      width: w,
      height: h,
      minWidth: 150,
      minHeight: 64,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: true,
      alwaysOnTop: true,
      title: 'Floating clock',
      webPreferences: { preload: preloadPath(), contextIsolation: true, sandbox: true, spellcheck: false },
    });
    win.setAlwaysOnTop(true, 'floating');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setAspectRatio(w / h);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.on('moved', () => {
      if (this.moveTimer) clearTimeout(this.moveTimer);
      this.moveTimer = setTimeout(() => {
        if (win.isDestroyed()) return;
        const [x, y] = win.getPosition();
        this.store.update({ floating: { x, y } });
      }, 400);
    });
    win.on('closed', () => {
      if (this.win === win) this.win = null;
    });
    void win.loadURL(rendererUrl({ mode: 'mini' }));
    win.once('ready-to-show', () => !headlessTest && !win.isDestroyed() && win.showInactive());
    this.win = win;
  }
}
