/**
 * Stopwatch, focus (Pomodoro) timer, alarm, night mode, burn-in protection, ambient sound,
 * widgets and the floating clock.
 *
 * Like the countdown timer, everything time-based is stored as absolute timestamps in
 * Settings and worked out from the clock with pure functions. So the dashboard, every
 * screensaver window, the floating clock, the tray, the macOS .saver and the iPhone clock
 * all show the same thing without keeping their own state.
 */
import type { DeepPartial, Settings } from './settings';
import { MINUTE } from './timer';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const stamp = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : null);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const int = (v: unknown, d: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(max, Math.max(min, v))) : d;
const num = (v: unknown, d: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d;
const text = (v: unknown, max = 60) => (typeof v === 'string' ? v.slice(0, max) : '');
const oneOf = <T extends readonly string[]>(v: unknown, list: T, d: T[number]): T[number] =>
  (list as readonly unknown[]).includes(v) ? (v as T[number]) : d;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
type Patch = DeepPartial<Settings>;

// ================================================================ stopwatch

export interface StopwatchSettings {
  /** Epoch ms when it was last started; null while stopped. */
  startedAt: number | null;
  /** Time counted before the last start. */
  accumulatedMs: number;
  /** Lap split times (elapsed ms at each lap), newest last. */
  laps: number[];
  showOnClock: boolean;
}

export const MAX_LAPS = 30;
/** The stopwatch stops counting after 100 hours. */
export const MAX_STOPWATCH_MS = 100 * 60 * MINUTE;

export function defaultStopwatch(): StopwatchSettings {
  return { startedAt: null, accumulatedMs: 0, laps: [], showOnClock: true };
}

export function normalizeStopwatch(v: unknown): StopwatchSettings {
  const d = defaultStopwatch();
  const s = isObj(v) ? v : {};
  return {
    startedAt: stamp(s.startedAt),
    accumulatedMs: int(s.accumulatedMs, 0, 0, MAX_STOPWATCH_MS),
    laps: Array.isArray(s.laps)
      ? s.laps.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0).slice(-MAX_LAPS).map(Math.round)
      : [],
    showOnClock: bool(s.showOnClock, d.showOnClock),
  };
}

export function stopwatchElapsed(s: StopwatchSettings, now: number): number {
  const running = s.startedAt !== null ? Math.max(0, now - s.startedAt) : 0;
  return Math.min(MAX_STOPWATCH_MS, s.accumulatedMs + running);
}

export type StopwatchPhase = 'idle' | 'running' | 'paused';

export function stopwatchPhase(s: StopwatchSettings): StopwatchPhase {
  if (s.startedAt !== null) return 'running';
  return s.accumulatedMs > 0 ? 'paused' : 'idle';
}

/** "0:07.4", "12:03.9", "1:02:03". Tenths only under an hour. */
export function formatStopwatch(ms: number, tenths = true): string {
  const t = Math.max(0, Math.floor(ms / 100));
  const h = Math.floor(t / 36000);
  const m = Math.floor((t % 36000) / 600);
  const s = Math.floor((t % 600) / 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  return tenths ? `${m}:${pad(s)}.${t % 10}` : `${m}:${pad(s)}`;
}

export function startStopwatchPatch(s: StopwatchSettings, now: number): Patch | null {
  if (s.startedAt !== null) return null;
  return { stopwatch: { startedAt: now } };
}

export function pauseStopwatchPatch(s: StopwatchSettings, now: number): Patch | null {
  if (s.startedAt === null) return null;
  return { stopwatch: { startedAt: null, accumulatedMs: stopwatchElapsed(s, now) } };
}

export function lapStopwatchPatch(s: StopwatchSettings, now: number): Patch | null {
  if (s.startedAt === null) return null;
  return { stopwatch: { laps: [...s.laps, stopwatchElapsed(s, now)].slice(-MAX_LAPS) } };
}

export function resetStopwatchPatch(): Patch {
  return { stopwatch: { startedAt: null, accumulatedMs: 0, laps: [] } };
}

// ================================================================ focus (Pomodoro)

export interface FocusSettings {
  /** Epoch ms the current session started (shifted forward by pauses); null when stopped. */
  startedAt: number | null;
  /** Time into the session while paused (startedAt is null then). */
  pausedElapsedMs: number | null;
  focusMinutes: number;
  breakMinutes: number;
  longBreakMinutes: number;
  /** Focus blocks before a long break. */
  rounds: number;
  showOnClock: boolean;
  notify: boolean;
}

export function defaultFocus(): FocusSettings {
  return {
    startedAt: null,
    pausedElapsedMs: null,
    focusMinutes: 25,
    breakMinutes: 5,
    longBreakMinutes: 15,
    rounds: 4,
    showOnClock: true,
    notify: true,
  };
}

export function normalizeFocus(v: unknown): FocusSettings {
  const d = defaultFocus();
  const f = isObj(v) ? v : {};
  const paused = typeof f.pausedElapsedMs === 'number' && Number.isFinite(f.pausedElapsedMs) && f.pausedElapsedMs >= 0 ? Math.round(f.pausedElapsedMs) : null;
  return {
    startedAt: paused !== null ? null : stamp(f.startedAt),
    pausedElapsedMs: paused,
    focusMinutes: int(f.focusMinutes, d.focusMinutes, 1, 180),
    breakMinutes: int(f.breakMinutes, d.breakMinutes, 1, 60),
    longBreakMinutes: int(f.longBreakMinutes, d.longBreakMinutes, 1, 120),
    rounds: int(f.rounds, d.rounds, 1, 12),
    showOnClock: bool(f.showOnClock, d.showOnClock),
    notify: bool(f.notify, d.notify),
  };
}

export type FocusPhase = 'focus' | 'break' | 'long-break';

export interface FocusState {
  /** null when no session is running or paused. */
  phase: FocusPhase | null;
  running: boolean;
  /** 1-based focus block within the current set. */
  round: number;
  rounds: number;
  remainingMs: number;
  /** 0 → 1 through the current phase. */
  progress: number;
  /** Epoch ms when the current phase ends (only while running). */
  phaseEndsAt: number | null;
  /** Completed focus blocks in this session. */
  completed: number;
}

/** The phases of one set: focus, break, focus, break … focus, long break. */
function focusPlan(f: FocusSettings): { phase: FocusPhase; ms: number; round: number }[] {
  const out: { phase: FocusPhase; ms: number; round: number }[] = [];
  for (let r = 1; r <= f.rounds; r++) {
    out.push({ phase: 'focus', ms: f.focusMinutes * MINUTE, round: r });
    if (r < f.rounds) out.push({ phase: 'break', ms: f.breakMinutes * MINUTE, round: r });
  }
  out.push({ phase: 'long-break', ms: f.longBreakMinutes * MINUTE, round: f.rounds });
  return out;
}

export function focusState(f: FocusSettings, now: number): FocusState {
  const elapsed = f.pausedElapsedMs ?? (f.startedAt !== null ? Math.max(0, now - f.startedAt) : null);
  if (elapsed === null) {
    return { phase: null, running: false, round: 1, rounds: f.rounds, remainingMs: 0, progress: 0, phaseEndsAt: null, completed: 0 };
  }
  const plan = focusPlan(f);
  const setMs = plan.reduce((a, p) => a + p.ms, 0);
  const sets = Math.floor(elapsed / setMs);
  let t = elapsed - sets * setMs;
  let completed = sets * f.rounds;
  for (const p of plan) {
    if (t < p.ms) {
      const remainingMs = p.ms - t;
      const running = f.pausedElapsedMs === null;
      return {
        phase: p.phase,
        running,
        round: p.round,
        rounds: f.rounds,
        remainingMs,
        progress: clamp01(t / p.ms),
        phaseEndsAt: running ? now + remainingMs : null,
        completed,
      };
    }
    t -= p.ms;
    if (p.phase === 'focus') completed++;
  }
  // Unreachable: t < setMs always lands in a phase.
  return { phase: 'focus', running: false, round: 1, rounds: f.rounds, remainingMs: 0, progress: 0, phaseEndsAt: null, completed };
}

export const FOCUS_PHASE_NAMES: Record<FocusPhase, string> = { focus: 'Focus', break: 'Break', 'long-break': 'Long break' };

export function startFocusPatch(now: number): Patch {
  return { focus: { startedAt: now, pausedElapsedMs: null } };
}

export function pauseFocusPatch(f: FocusSettings, now: number): Patch | null {
  if (f.startedAt === null) return null;
  return { focus: { startedAt: null, pausedElapsedMs: Math.max(0, now - f.startedAt) } };
}

export function resumeFocusPatch(f: FocusSettings, now: number): Patch | null {
  if (f.pausedElapsedMs === null) return null;
  return { focus: { startedAt: now - f.pausedElapsedMs, pausedElapsedMs: null } };
}

/** Jump straight to the start of the next phase. */
export function skipFocusPatch(f: FocusSettings, now: number): Patch | null {
  const s = focusState(f, now);
  if (s.phase === null) return null;
  if (f.pausedElapsedMs !== null) return { focus: { pausedElapsedMs: f.pausedElapsedMs + s.remainingMs } };
  return { focus: { startedAt: f.startedAt! - s.remainingMs } };
}

export function stopFocusPatch(): Patch {
  return { focus: { startedAt: null, pausedElapsedMs: null } };
}

// ================================================================ alarm

export const ALARM_SOUNDS = ['beeps', 'chimes', 'rise'] as const;
export type AlarmSound = (typeof ALARM_SOUNDS)[number];

export interface AlarmSettings {
  enabled: boolean;
  /** Minutes after midnight, local time. */
  time: number;
  /** Days it rings, 0 = Sunday … 6 = Saturday. Empty means every day. */
  days: number[];
  label: string;
  sound: AlarmSound;
  /** 0–1. */
  volume: number;
  snoozeMinutes: number;
  /** Epoch ms it started ringing; null when quiet. */
  ringingSince: number | null;
  /** Epoch ms a snoozed alarm rings again. */
  snoozedUntil: number | null;
  /** Epoch ms of the last ring, so one alarm time never rings twice. */
  lastRang: number | null;
}

/** A ringing alarm goes quiet by itself after this long. */
export const ALARM_RING_MS = 10 * MINUTE;

export function defaultAlarm(): AlarmSettings {
  return {
    enabled: false,
    time: 7 * 60,
    days: [],
    label: '',
    sound: 'chimes',
    volume: 0.7,
    snoozeMinutes: 9,
    ringingSince: null,
    snoozedUntil: null,
    lastRang: null,
  };
}

export function normalizeAlarm(v: unknown): AlarmSettings {
  const d = defaultAlarm();
  const a = isObj(v) ? v : {};
  const days = Array.isArray(a.days)
    ? [...new Set(a.days.filter((x): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 6))].sort()
    : [];
  return {
    enabled: bool(a.enabled, d.enabled),
    time: int(a.time, d.time, 0, 24 * 60 - 1),
    days: days.length === 7 ? [] : days,
    label: text(a.label),
    sound: oneOf(a.sound, ALARM_SOUNDS, d.sound),
    volume: num(a.volume, d.volume, 0.05, 1),
    snoozeMinutes: int(a.snoozeMinutes, d.snoozeMinutes, 1, 30),
    ringingSince: stamp(a.ringingSince),
    snoozedUntil: stamp(a.snoozedUntil),
    lastRang: stamp(a.lastRang),
  };
}

/** The next time the alarm rings strictly after `after` (epoch ms), or null when it is off. */
export function nextAlarmAt(a: AlarmSettings, after: number): number | null {
  if (!a.enabled) return null;
  if (a.snoozedUntil !== null && a.snoozedUntil > after) return a.snoozedUntil;
  const base = new Date(after);
  for (let i = 0; i <= 7; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, Math.floor(a.time / 60), a.time % 60, 0, 0);
    if (d.getTime() <= after) continue;
    if (a.days.length && !a.days.includes(d.getDay())) continue;
    return d.getTime();
  }
  return null;
}

export type AlarmPhase = 'off' | 'set' | 'ringing' | 'snoozed';

export function alarmPhase(a: AlarmSettings, now: number): AlarmPhase {
  if (a.ringingSince !== null && now - a.ringingSince < ALARM_RING_MS && now >= a.ringingSince) return 'ringing';
  if (!a.enabled) return 'off';
  if (a.snoozedUntil !== null && a.snoozedUntil > now) return 'snoozed';
  return 'set';
}

/** What the main process writes when the alarm time arrives. */
export function ringAlarmPatch(at: number): Patch {
  return { alarm: { ringingSince: at, snoozedUntil: null, lastRang: at } };
}

export function snoozeAlarmPatch(a: AlarmSettings, now: number): Patch {
  return { alarm: { ringingSince: null, snoozedUntil: now + a.snoozeMinutes * MINUTE } };
}

/** Stop ringing (or cancel a snooze). The alarm stays set for its next day. */
export function dismissAlarmPatch(): Patch {
  return { alarm: { ringingSince: null, snoozedUntil: null } };
}

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function formatClockTime(minutes: number, hour12: boolean): string {
  const h = Math.floor(minutes / 60);
  const m = String(minutes % 60).padStart(2, '0');
  if (!hour12) return `${String(h).padStart(2, '0')}:${m}`;
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? 'am' : 'pm'}`;
}

/** "Every day", "Weekdays", "Weekends", "Mon, Wed, Fri". */
export function describeDays(days: number[]): string {
  if (!days.length || days.length === 7) return 'Every day';
  const key = [...days].sort().join('');
  if (key === '12345') return 'Weekdays';
  if (key === '06') return 'Weekends';
  return [...days].sort().map((d) => DAY_NAMES[d]).join(', ');
}

// ================================================================ night mode

export interface NightSettings {
  mode: 'off' | 'always' | 'schedule';
  /** Minutes after midnight when the night look starts / ends (local time). */
  from: number;
  to: number;
  /** Brightness at night, 0.1–1. */
  brightness: number;
  /** Show the clock in red only, which is easier on the eyes in the dark. */
  redTint: boolean;
}

export function defaultNight(): NightSettings {
  return { mode: 'off', from: 22 * 60, to: 7 * 60, brightness: 0.4, redTint: true };
}

export function normalizeNight(v: unknown): NightSettings {
  const d = defaultNight();
  const n = isObj(v) ? v : {};
  return {
    mode: oneOf(n.mode, ['off', 'always', 'schedule'] as const, d.mode),
    from: int(n.from, d.from, 0, 24 * 60 - 1),
    to: int(n.to, d.to, 0, 24 * 60 - 1),
    brightness: Math.round(num(n.brightness, d.brightness, 0.1, 1) * 100) / 100,
    redTint: bool(n.redTint, d.redTint),
  };
}

/** True when the night look applies at `date` (local time). The window may cross midnight. */
export function nightActive(n: NightSettings, date: Date): boolean {
  if (n.mode === 'always') return true;
  if (n.mode !== 'schedule' || n.from === n.to) return false;
  const m = date.getHours() * 60 + date.getMinutes();
  return n.from < n.to ? m >= n.from && m < n.to : m >= n.from || m < n.to;
}

// ================================================================ auto-start

export interface AutoStartSettings {
  /** Show the clock by itself every day in a time window (e.g. 22:00–07:00 as a night clock). */
  schedule: boolean;
  /** Minutes after midnight, local time. The window may cross midnight. */
  from: number;
  to: number;
  /** Days the window *starts* on, 0 = Sunday … 6 = Saturday. */
  days: number[];
  /** Laptops: start the clock when the power adapter is plugged in. */
  onPower: boolean;
  /** Laptops: start the clock when an external display is connected (docking). */
  onDock: boolean;
}

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function defaultAutoStart(): AutoStartSettings {
  return { schedule: false, from: 22 * 60, to: 7 * 60, days: [...ALL_DAYS], onPower: false, onDock: false };
}

export function normalizeAutoStart(v: unknown): AutoStartSettings {
  const d = defaultAutoStart();
  const a = isObj(v) ? v : {};
  const days = Array.isArray(a.days)
    ? [...new Set(a.days.filter((x): x is number => Number.isInteger(x) && x >= 0 && x <= 6))].sort()
    : d.days;
  return {
    schedule: bool(a.schedule, d.schedule),
    from: int(a.from, d.from, 0, 24 * 60 - 1),
    to: int(a.to, d.to, 0, 24 * 60 - 1),
    days,
    onPower: bool(a.onPower, d.onPower),
    onDock: bool(a.onDock, d.onDock),
  };
}

/**
 * True when `date` falls inside the scheduled window. For a window that crosses midnight the
 * early-morning part belongs to the day the window started (Friday 22:00–07:00 covers Saturday 03:00).
 */
export function scheduleActive(a: AutoStartSettings, date: Date): boolean {
  if (!a.schedule || a.from === a.to || a.days.length === 0) return false;
  const m = date.getHours() * 60 + date.getMinutes();
  const day = date.getDay();
  if (a.from < a.to) return a.days.includes(day) && m >= a.from && m < a.to;
  if (m >= a.from) return a.days.includes(day);
  if (m < a.to) return a.days.includes((day + 6) % 7);
  return false;
}

/** Epoch ms of the next scheduled start after `now`, or null when the schedule is off. */
export function nextScheduledStart(a: AutoStartSettings, now: number): number | null {
  if (!a.schedule || a.from === a.to || a.days.length === 0) return null;
  const base = new Date(now);
  for (let i = 0; i <= 7; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, Math.floor(a.from / 60), a.from % 60, 0, 0);
    if (d.getTime() > now && a.days.includes(d.getDay())) return d.getTime();
  }
  return null;
}

/** Epoch ms when the current window ends (or null when not inside one). */
export function scheduleEndsAt(a: AutoStartSettings, now: number): number | null {
  const date = new Date(now);
  if (!scheduleActive(a, date)) return null;
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(a.to / 60), a.to % 60, 0, 0);
  if (end.getTime() <= now) end.setDate(end.getDate() + 1);
  return end.getTime();
}

// ================================================================ burn-in protection

export interface BurnInSettings {
  /** Move the whole clock a little every minute so no pixel stays lit in one place. */
  pixelShift: boolean;
}

export function normalizeBurnIn(v: unknown): BurnInSettings {
  const b = isObj(v) ? v : {};
  return { pixelShift: bool(b.pixelShift, true) };
}

/** A slow loop through nine spots around the centre, one step a minute. */
const SHIFT_PATH: [number, number][] = [
  [0, 0],
  [1, -0.5],
  [0.5, 1],
  [-1, 0.5],
  [-0.5, -1],
  [1, 1],
  [-1, -1],
  [0.5, -1],
  [-1, 1],
];

/** Offset for pixel shift at `now`: x and y in −1…1, to be scaled by the caller. */
export function pixelShiftOffset(now: number): { x: number; y: number } {
  const [x, y] = SHIFT_PATH[Math.floor(now / MINUTE) % SHIFT_PATH.length];
  return { x, y };
}

// ================================================================ ambient sound

export const AMBIENT_SOUNDS = ['off', 'white', 'pink', 'brown', 'rain', 'waves', 'fan'] as const;
export type AmbientSound = (typeof AMBIENT_SOUNDS)[number];

export const AMBIENT_NAMES: Record<AmbientSound, string> = {
  off: 'Off',
  white: 'White noise',
  pink: 'Pink noise',
  brown: 'Brown noise',
  rain: 'Rain',
  waves: 'Waves',
  fan: 'Fan',
};

export interface AmbientSettings {
  sound: AmbientSound;
  /** 0–1. */
  volume: number;
  /** Epoch ms the sound stops by itself; null plays until turned off. */
  stopAt: number | null;
}

export function normalizeAmbient(v: unknown): AmbientSettings {
  const a = isObj(v) ? v : {};
  const sound = oneOf(a.sound, AMBIENT_SOUNDS, 'off');
  return {
    sound,
    volume: Math.round(num(a.volume, 0.5, 0.02, 1) * 100) / 100,
    stopAt: sound === 'off' ? null : stamp(a.stopAt),
  };
}

/** The sound that should be playing at `now` (a sleep timer may have ended it). */
export function ambientNow(a: AmbientSettings, now: number): AmbientSound {
  if (a.sound === 'off') return 'off';
  if (a.stopAt !== null && a.stopAt <= now) return 'off';
  return a.sound;
}

// ================================================================ widgets, weather, floating clock

export interface WeatherPlace {
  name: string;
  latitude: number;
  longitude: number;
}

export interface WeatherNow {
  temperatureC: number;
  highC: number | null;
  lowC: number | null;
  /** WMO weather code, as Open-Meteo reports it. */
  code: number;
  fetchedAt: number;
}

/** What's playing in the music app, read by the host (desktop app, iPhone, Android); never stored on disk. */
export interface NowPlaying {
  title: string;
  artist: string;
  /** The app it comes from ("Music", "Spotify", …), when known. */
  app: string;
  playing: boolean;
}

export interface WidgetSettings {
  /** A small month calendar with today marked. */
  calendar: boolean;
  /** Now playing: the song and artist from your music app, while something plays. */
  music: boolean;
  /** Weather from Open-Meteo. Off by default: it is the only thing that uses the network. */
  weather: boolean;
  weatherPlace: WeatherPlace | null;
  weatherUnit: 'c' | 'f';
  /** Last reading, cached so the clock (and the macOS .saver) never fetch anything themselves. */
  weatherNow: WeatherNow | null;
}

function normalizePlace(v: unknown): WeatherPlace | null {
  if (!isObj(v) || typeof v.name !== 'string') return null;
  const lat = v.latitude, lon = v.longitude;
  if (typeof lat !== 'number' || typeof lon !== 'number' || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { name: v.name.slice(0, 80), latitude: lat, longitude: lon };
}

function normalizeWeatherNow(v: unknown): WeatherNow | null {
  if (!isObj(v) || typeof v.temperatureC !== 'number' || !Number.isFinite(v.temperatureC)) return null;
  const opt = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  return {
    temperatureC: v.temperatureC,
    highC: opt(v.highC),
    lowC: opt(v.lowC),
    code: int(v.code, 0, 0, 99),
    fetchedAt: stamp(v.fetchedAt) ?? 0,
  };
}

export function normalizeWidgets(v: unknown): WidgetSettings {
  const w = isObj(v) ? v : {};
  return {
    calendar: bool(w.calendar, false),
    music: bool(w.music, false),
    weather: bool(w.weather, false),
    weatherPlace: normalizePlace(w.weatherPlace),
    weatherUnit: oneOf(w.weatherUnit, ['c', 'f'] as const, 'c'),
    weatherNow: normalizeWeatherNow(w.weatherNow),
  };
}

/** Weather older than this isn't shown. */
export const WEATHER_STALE_MS = 3 * 60 * MINUTE;
export const WEATHER_REFRESH_MS = 30 * MINUTE;

export function weatherToShow(w: WidgetSettings, now: number): WeatherNow | null {
  if (!w.weather || !w.weatherPlace || !w.weatherNow) return null;
  return now - w.weatherNow.fetchedAt < WEATHER_STALE_MS ? w.weatherNow : null;
}

export function formatTemp(c: number, unit: 'c' | 'f'): string {
  return `${Math.round(unit === 'f' ? (c * 9) / 5 + 32 : c)}°`;
}

export function normalizeNowPlaying(v: unknown): NowPlaying | null {
  if (!isObj(v)) return null;
  const title = text(v.title, 120).trim();
  if (!title) return null;
  return { title, artist: text(v.artist, 120).trim(), app: text(v.app, 40).trim(), playing: bool(v.playing, true) };
}

/** The song to show: only while the widget is on and something is actually playing. */
export function nowPlayingToShow(w: WidgetSettings, np: NowPlaying | null | undefined): NowPlaying | null {
  return w.music && np && np.playing && np.title ? np : null;
}

/**
 * macOS: one line from the AppleScript reader, `app<TAB>state<TAB>title<TAB>artist`.
 * Windows: one JSON line from the PowerShell reader of the system media controls.
 */
export function parseNowPlayingLine(line: string): NowPlaying | null {
  const t = line.trim();
  if (!t) return null;
  if (t.startsWith('{')) {
    try {
      const j = JSON.parse(t) as Record<string, unknown>;
      const status = String(j.status ?? '');
      const app = String(j.app ?? '').replace(/\.exe$/i, '').split(/[!\\]/).pop() ?? '';
      return normalizeNowPlaying({ title: j.title, artist: j.artist, app: prettyApp(app), playing: status === 'Playing' || status === '4' });
    } catch {
      return null;
    }
  }
  const [app = '', state = '', title = '', artist = ''] = t.split('\t');
  return normalizeNowPlaying({ title, artist, app, playing: state === 'playing' });
}

function prettyApp(id: string): string {
  const lower = id.toLowerCase();
  if (lower.includes('spotify')) return 'Spotify';
  if (lower.includes('zunemusic') || lower.includes('media player')) return 'Media Player';
  if (lower.includes('chrome')) return 'Chrome';
  if (lower.includes('msedge')) return 'Edge';
  if (lower.includes('firefox')) return 'Firefox';
  if (lower.includes('itunes') || lower.includes('applemusic')) return 'Apple Music';
  return id.slice(0, 40);
}

/** Short words for WMO weather codes. */
export function weatherWords(code: number): string {
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Cloudy';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Snow';
  if (code >= 95) return 'Thunder';
  return 'Mixed';
}

/** Weeks of the month around `date`, Monday first: 0 means a blank cell. */
export function monthGrid(date: Date): number[][] {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const cells = [...Array(lead).fill(0), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(0);
  const weeks: number[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export interface FloatSettings {
  /** A small clock that stays on top of other windows (desktop). */
  enabled: boolean;
  /** Window position, remembered between runs; null = top-right of the main display. */
  x: number | null;
  y: number | null;
}

export function normalizeFloat(v: unknown): FloatSettings {
  const f = isObj(v) ? v : {};
  const coord = (c: unknown) => (typeof c === 'number' && Number.isFinite(c) && Math.abs(c) < 100_000 ? Math.round(c) : null);
  return { enabled: bool(f.enabled, false), x: coord(f.x), y: coord(f.y) };
}
