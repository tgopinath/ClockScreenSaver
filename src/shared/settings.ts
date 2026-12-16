/**
 * Settings model shared by the main process, the preload bridge and the renderer.
 * Everything persisted to disk goes through `normalizeSettings`, so a corrupt,
 * partial or older settings file always becomes a valid Settings object.
 */
import {
  normalizeAlarm,
  normalizeAmbient,
  normalizeAutoStart,
  normalizeBurnIn,
  normalizeFloat,
  normalizeFocus,
  normalizeNight,
  normalizeStopwatch,
  normalizeWidgets,
  type AlarmSettings,
  type AmbientSettings,
  type AutoStartSettings,
  type BurnInSettings,
  type FloatSettings,
  type FocusSettings,
  type NightSettings,
  type StopwatchSettings,
  type WidgetSettings,
} from './extras';
import { defaultTimer, normalizeTimer, type TimerSettings } from './timer';

export const CLOCK_STYLE_IDS = [
  'flip',
  'minimal',
  'modern',
  'analog',
  'world',
  'word',
  'matrix',
  'led',
  'calendar',
  'zen',
  'blocks',
] as const;
export type ClockStyleId = (typeof CLOCK_STYLE_IDS)[number];

export const THEME_IDS = [
  'midnight-black',
  'pure-white',
  'retro-orange',
  'neon-blue',
  'cyberpunk',
  'minimal-grey',
  'forest-green',
  'warm-beige',
  'deep-purple',
  'oled-black',
  'vintage-cream',
  'apple-minimal',
  'terminal-green',
  'sunset-gradient',
  'monochrome',
  'carbon-lime',
] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const FONT_IDS = [
  'auto',
  'system',
  'inter',
  'space-grotesk',
  'outfit',
  'jetbrains-mono',
  'playfair',
  'orbitron',
] as const;
export type FontId = (typeof FONT_IDS)[number];

export const POSITIONS = [
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'center',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
] as const;
export type Position = (typeof POSITIONS)[number];

export const ALIGNMENTS = ['left', 'center', 'right'] as const;
export type Alignment = (typeof ALIGNMENTS)[number];

export const IDLE_MINUTES = [1, 2, 5, 10, 15, 30] as const;
export type IdleMinutes = (typeof IDLE_MINUTES)[number];

export interface GradientSettings {
  enabled: boolean;
  from: string;
  to: string;
  angle: number;
}

/** Colours a theme defines; users may override any of them. */
export interface ThemeColors {
  background: string;
  text: string;
  accent: string;
  muted: string;
  gradient: GradientSettings;
}

export interface ClockSettings {
  hour12: boolean;
  showSeconds: boolean;
  showDate: boolean;
  showWeekday: boolean;
  showTimezone: boolean;
  fontFamily: FontId;
  /** Percent of the style's natural size, 40–160. */
  fontScale: number;
  /** 100–900, or 0 for "style default". */
  fontWeight: number;
  /** In em, -0.1 to 0.5. */
  letterSpacing: number;
}

export interface AppearanceSettings {
  /** Each clock style keeps its own theme, so every style has its own colours. */
  styleThemes: Record<ClockStyleId, ThemeId>;
  /** Per-style custom colours layered over that style's theme. */
  styleOverrides: Record<ClockStyleId, Partial<ThemeColors>>;
  position: Position;
  alignment: Alignment;
  /** Multiplier, 0.25 (slow) – 3 (fast). */
  animationSpeed: number;
  /** 0–1. Below 1 the desktop shows through the screensaver (where the OS supports transparent windows). */
  backgroundOpacity: number;
  reducedMotion: boolean;
}

export interface City {
  id: string;
  name: string;
  country: string;
  timeZone: string;
}

export interface WorldClockSettings {
  cities: City[];
}

export interface ScreensaverSettings {
  enabled: boolean;
  idleMinutes: IdleMinutes;
  displayMode: 'all' | 'selected';
  selectedDisplayIds: number[];
  blankOtherDisplays: boolean;
  /** Pixels the cursor must travel before the screensaver exits. */
  mouseMoveThreshold: number;
  launchAtLogin: boolean;
  /** macOS: skip activation while another app holds a display-sleep assertion (video playback, presentations). */
  respectPowerAssertions: boolean;
}

export interface UiSettings {
  colorScheme: 'system' | 'light' | 'dark';
}

export interface Settings {
  version: 1;
  clockStyle: ClockStyleId;
  clock: ClockSettings;
  appearance: AppearanceSettings;
  screensaver: ScreensaverSettings;
  worldClock: WorldClockSettings;
  timer: TimerSettings;
  stopwatch: StopwatchSettings;
  focus: FocusSettings;
  alarm: AlarmSettings;
  night: NightSettings;
  burnIn: BurnInSettings;
  ambient: AmbientSettings;
  widgets: WidgetSettings;
  floating: FloatSettings;
  autoStart: AutoStartSettings;
  ui: UiSettings;
}

export type DeepPartial<T> = T extends (infer U)[]
  ? U[]
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

export const DEFAULT_CITIES: City[] = [
  { id: 'chennai', name: 'Chennai', country: 'India', timeZone: 'Asia/Kolkata' },
  { id: 'london', name: 'London', country: 'United Kingdom', timeZone: 'Europe/London' },
  { id: 'new-york', name: 'New York', country: 'United States', timeZone: 'America/New_York' },
  { id: 'tokyo', name: 'Tokyo', country: 'Japan', timeZone: 'Asia/Tokyo' },
  { id: 'singapore', name: 'Singapore', country: 'Singapore', timeZone: 'Asia/Singapore' },
  { id: 'dubai', name: 'Dubai', country: 'United Arab Emirates', timeZone: 'Asia/Dubai' },
];

/** Each style's signature palette. */
export const DEFAULT_STYLE_THEMES: Record<ClockStyleId, ThemeId> = {
  flip: 'midnight-black',
  minimal: 'pure-white',
  modern: 'sunset-gradient',
  analog: 'apple-minimal',
  world: 'neon-blue',
  word: 'warm-beige',
  matrix: 'terminal-green',
  led: 'retro-orange',
  calendar: 'deep-purple',
  zen: 'forest-green',
  blocks: 'carbon-lime',
};

const emptyOverrides = () =>
  Object.fromEntries(CLOCK_STYLE_IDS.map((id) => [id, {}])) as Record<ClockStyleId, Partial<ThemeColors>>;

/** The theme and custom colours in effect for a style (the selected style by default). */
export function styleTheme(s: Settings, style: ClockStyleId = s.clockStyle): { themeId: ThemeId; overrides: Partial<ThemeColors> } {
  return { themeId: s.appearance.styleThemes[style], overrides: s.appearance.styleOverrides[style] ?? {} };
}

/** Patch that gives `style` a new theme and clears its custom colours. */
export function setStyleThemePatch(style: ClockStyleId, themeId: ThemeId): DeepPartial<Settings> {
  return { appearance: { styleThemes: { [style]: themeId }, styleOverrides: { [style]: {} } } } as DeepPartial<Settings>;
}

/** Patch that replaces the custom colours of `style`. */
export function setStyleOverridesPatch(style: ClockStyleId, overrides: Partial<ThemeColors>): DeepPartial<Settings> {
  return { appearance: { styleOverrides: { [style]: overrides } } } as DeepPartial<Settings>;
}

export function defaultSettings(): Settings {
  return {
    version: 1,
    clockStyle: 'flip',
    clock: {
      hour12: false,
      showSeconds: true,
      showDate: true,
      showWeekday: true,
      showTimezone: false,
      fontFamily: 'auto',
      fontScale: 100,
      fontWeight: 0,
      letterSpacing: 0,
    },
    appearance: {
      styleThemes: { ...DEFAULT_STYLE_THEMES },
      styleOverrides: emptyOverrides(),
      position: 'center',
      alignment: 'center',
      animationSpeed: 1,
      backgroundOpacity: 1,
      reducedMotion: false,
    },
    screensaver: {
      enabled: true,
      idleMinutes: 5,
      displayMode: 'all',
      selectedDisplayIds: [],
      blankOtherDisplays: true,
      mouseMoveThreshold: 12,
      launchAtLogin: false,
      respectPowerAssertions: true,
    },
    worldClock: { cities: DEFAULT_CITIES.map((c) => ({ ...c })) },
    timer: defaultTimer(),
    stopwatch: normalizeStopwatch(undefined),
    focus: normalizeFocus(undefined),
    alarm: normalizeAlarm(undefined),
    night: normalizeNight(undefined),
    burnIn: normalizeBurnIn(undefined),
    ambient: normalizeAmbient(undefined),
    widgets: normalizeWidgets(undefined),
    floating: normalizeFloat(undefined),
    autoStart: normalizeAutoStart(undefined),
    ui: { colorScheme: 'system' },
  };
}

// ---------------------------------------------------------------- validation

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function bool(v: unknown, d: boolean): boolean {
  return typeof v === 'boolean' ? v : d;
}
function num(v: unknown, d: number, min: number, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d;
}
function oneOf<T extends readonly (string | number)[]>(v: unknown, list: T, d: T[number]): T[number] {
  return (list as readonly unknown[]).includes(v) ? (v as T[number]) : d;
}
export function isColor(v: unknown): v is string {
  return typeof v === 'string' && HEX.test(v);
}

export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || !tz) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function normalizeOverrides(v: unknown): Partial<ThemeColors> {
  if (!isObj(v)) return {};
  const out: Partial<ThemeColors> = {};
  for (const key of ['background', 'text', 'accent', 'muted'] as const) {
    if (isColor(v[key])) out[key] = v[key] as string;
  }
  if (isObj(v.gradient)) {
    const g = v.gradient;
    if (isColor(g.from) && isColor(g.to)) {
      out.gradient = {
        enabled: bool(g.enabled, true),
        from: g.from as string,
        to: g.to as string,
        angle: num(g.angle, 135, 0, 360),
      };
    }
  }
  return out;
}

function normalizeCities(v: unknown, fallback: City[]): City[] {
  if (!Array.isArray(v)) return fallback;
  const seen = new Set<string>();
  const out: City[] = [];
  for (const c of v) {
    if (!isObj(c)) continue;
    if (typeof c.id !== 'string' || typeof c.name !== 'string' || !isValidTimeZone(c.timeZone)) continue;
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    out.push({
      id: c.id,
      name: c.name.slice(0, 60),
      country: typeof c.country === 'string' ? c.country.slice(0, 60) : '',
      timeZone: c.timeZone as string,
    });
    if (out.length >= 24) break;
  }
  return out;
}

/** Turn anything (parsed JSON, a merged patch) into a complete, valid Settings object. */
export function normalizeSettings(input: unknown): Settings {
  const d = defaultSettings();
  const s = isObj(input) ? input : {};
  const clock = isObj(s.clock) ? s.clock : {};
  const app = isObj(s.appearance) ? s.appearance : {};
  const ss = isObj(s.screensaver) ? s.screensaver : {};
  const wc = isObj(s.worldClock) ? s.worldClock : {};
  const ui = isObj(s.ui) ? s.ui : {};

  const weight = num(clock.fontWeight, d.clock.fontWeight, 0, 900);

  return {
    version: 1,
    clockStyle: oneOf(s.clockStyle, CLOCK_STYLE_IDS, d.clockStyle),
    clock: {
      hour12: bool(clock.hour12, d.clock.hour12),
      showSeconds: bool(clock.showSeconds, d.clock.showSeconds),
      showDate: bool(clock.showDate, d.clock.showDate),
      showWeekday: bool(clock.showWeekday, d.clock.showWeekday),
      showTimezone: bool(clock.showTimezone, d.clock.showTimezone),
      fontFamily: oneOf(clock.fontFamily, FONT_IDS, d.clock.fontFamily),
      fontScale: Math.round(num(clock.fontScale, d.clock.fontScale, 40, 160)),
      fontWeight: weight === 0 ? 0 : Math.round(Math.max(100, weight) / 100) * 100,
      letterSpacing: Math.round(num(clock.letterSpacing, d.clock.letterSpacing, -0.1, 0.5) * 100) / 100,
    },
    appearance: {
      styleThemes: Object.fromEntries(
        CLOCK_STYLE_IDS.map((id) => [id, oneOf(isObj(app.styleThemes) ? app.styleThemes[id] : undefined, THEME_IDS, DEFAULT_STYLE_THEMES[id])]),
      ) as Record<ClockStyleId, ThemeId>,
      styleOverrides: Object.fromEntries(
        CLOCK_STYLE_IDS.map((id) => [id, normalizeOverrides(isObj(app.styleOverrides) ? app.styleOverrides[id] : undefined)]),
      ) as Record<ClockStyleId, Partial<ThemeColors>>,
      position: oneOf(app.position, POSITIONS, d.appearance.position),
      alignment: oneOf(app.alignment, ALIGNMENTS, d.appearance.alignment),
      animationSpeed: num(app.animationSpeed, d.appearance.animationSpeed, 0.25, 3),
      backgroundOpacity: num(app.backgroundOpacity, d.appearance.backgroundOpacity, 0, 1),
      reducedMotion: bool(app.reducedMotion, d.appearance.reducedMotion),
    },
    screensaver: {
      enabled: bool(ss.enabled, d.screensaver.enabled),
      idleMinutes: oneOf(ss.idleMinutes, IDLE_MINUTES, d.screensaver.idleMinutes),
      displayMode: oneOf(ss.displayMode, ['all', 'selected'] as const, d.screensaver.displayMode),
      selectedDisplayIds: Array.isArray(ss.selectedDisplayIds)
        ? ss.selectedDisplayIds.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)).slice(0, 16)
        : [],
      blankOtherDisplays: bool(ss.blankOtherDisplays, d.screensaver.blankOtherDisplays),
      mouseMoveThreshold: Math.round(num(ss.mouseMoveThreshold, d.screensaver.mouseMoveThreshold, 2, 200)),
      launchAtLogin: bool(ss.launchAtLogin, d.screensaver.launchAtLogin),
      respectPowerAssertions: bool(ss.respectPowerAssertions, d.screensaver.respectPowerAssertions),
    },
    worldClock: { cities: normalizeCities(wc.cities, d.worldClock.cities) },
    timer: normalizeTimer(s.timer),
    stopwatch: normalizeStopwatch(s.stopwatch),
    focus: normalizeFocus(s.focus),
    alarm: normalizeAlarm(s.alarm),
    night: normalizeNight(s.night),
    burnIn: normalizeBurnIn(s.burnIn),
    ambient: normalizeAmbient(s.ambient),
    widgets: normalizeWidgets(s.widgets),
    floating: normalizeFloat(s.floating),
    autoStart: normalizeAutoStart(s.autoStart),
    ui: { colorScheme: oneOf(ui.colorScheme, ['system', 'light', 'dark'] as const, d.ui.colorScheme) },
  };
}

/** Deep-merge a patch into settings. Arrays and each style's custom-colour object are replaced, not merged. */
export function mergeSettings(base: Settings, patch: DeepPartial<Settings>): Settings {
  return normalizeSettings(deepMerge(base, patch));
}

function deepMerge(a: unknown, b: unknown, parentKey = ''): unknown {
  if (b === undefined) return a;
  if (!isObj(a) || !isObj(b)) return b;
  const out: Record<string, unknown> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    // A style's custom colours are replaced wholesale so a theme switch can clear them with {}.
    out[k] = parentKey === 'styleOverrides' ? v : deepMerge(a[k], v, k);
  }
  return out;
}
