import type { NowPlaying, WeatherNow, WeatherPlace } from './extras';
import type { ClockStyleId, DeepPartial, Settings } from './settings';

/** Channel names, kept in one place so main and preload cannot drift apart. */
export const IPC = {
  getSettings: 'settings:get',
  updateSettings: 'settings:update',
  resetSettings: 'settings:reset',
  settingsChanged: 'settings:changed',
  getStatus: 'status:get',
  statusChanged: 'status:changed',
  getDisplays: 'displays:get',
  displaysChanged: 'displays:changed',
  identifyDisplays: 'displays:identify',
  preview: 'saver:preview',
  stop: 'saver:stop',
  saverContext: 'saver:context',
  setPaused: 'saver:set-paused',
  appInfo: 'app:info',
  openSettingsFolder: 'app:open-settings-folder',
  navigate: 'app:navigate',
  nativeStatus: 'native:status',
  nativeInstall: 'native:install',
  nativeUninstall: 'native:uninstall',
  openSystemSettings: 'native:open-system-settings',
  weatherSearch: 'weather:search',
  weatherRefresh: 'weather:refresh',
  nowPlaying: 'music:now-playing',
  getNowPlaying: 'music:get',
} as const;

export type PageId = 'home' | 'styles' | 'themes' | 'world' | 'timer' | 'alarm' | 'night' | 'widgets' | 'customize' | 'screensaver' | 'about';

export interface ScreensaverStatus {
  enabled: boolean;
  paused: boolean;
  /** Epoch ms when a timed pause ends, or null for "until resumed". */
  pausedUntil: number | null;
  active: boolean;
  activeReason: 'idle' | 'preview' | 'tray' | 'system' | 'schedule' | 'power' | 'dock' | null;
  /** Epoch ms of the next scheduled start (Auto-start › Schedule), or null. */
  nextScheduledStart: number | null;
  idleSeconds: number;
  idleMinutes: number;
  /** Why the last idle check did not activate (e.g. a video is playing), if any. */
  blockedReason: string | null;
}

export interface DisplayInfo {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  scaleFactor: number;
  primary: boolean;
  internal: boolean;
}

export interface SaverContext {
  displayId: number;
  /** false = this display is only blanked (clock shown on another display). */
  showClock: boolean;
  /** Milliseconds during which input is ignored after the screensaver appears. */
  graceMs: number;
  mouseMoveThreshold: number;
}

export interface AppInfo {
  name: string;
  version: string;
  electron: string;
  chrome: string;
  node: string;
  platform: NodeJS.Platform;
  arch: string;
  settingsPath: string;
  packaged: boolean;
}

export interface NativeIntegrationStatus {
  platform: NodeJS.Platform;
  /** What the native integration is called on this OS. */
  kind: 'macos-saver' | 'windows-scr' | 'none';
  /** The bundled native component exists in this build. */
  available: boolean;
  installed: boolean;
  installedPath: string | null;
  /** Human-readable detail (e.g. why it is unavailable). */
  detail: string;
}

export interface ChronoApi {
  getSettings(): Promise<Settings>;
  updateSettings(patch: DeepPartial<Settings>): Promise<Settings>;
  resetSettings(): Promise<Settings>;
  onSettingsChanged(cb: (s: Settings) => void): () => void;
  getStatus(): Promise<ScreensaverStatus>;
  onStatusChanged(cb: (s: ScreensaverStatus) => void): () => void;
  getDisplays(): Promise<DisplayInfo[]>;
  onDisplaysChanged(cb: (d: DisplayInfo[]) => void): () => void;
  identifyDisplays(): Promise<void>;
  previewScreensaver(style?: ClockStyleId): Promise<void>;
  stopScreensaver(): void;
  getSaverContext(): Promise<SaverContext | null>;
  setPaused(paused: boolean, minutes?: number): Promise<ScreensaverStatus>;
  getAppInfo(): Promise<AppInfo>;
  openSettingsFolder(): Promise<void>;
  onNavigate(cb: (page: PageId) => void): () => void;
  getNativeStatus(): Promise<NativeIntegrationStatus>;
  installNative(): Promise<NativeIntegrationStatus>;
  uninstallNative(): Promise<NativeIntegrationStatus>;
  openSystemScreensaverSettings(): Promise<void>;
  /** Place search for the weather widget (Open-Meteo; needs the network). */
  searchWeatherPlaces(query: string): Promise<WeatherPlace[]>;
  /** Fetch the weather now; null when it fails or no place is set. */
  refreshWeather(): Promise<WeatherNow | null>;
  /** What the music app is playing (only read while the Now playing widget is on). */
  getNowPlaying(): Promise<NowPlaying | null>;
  onNowPlaying(cb: (np: NowPlaying | null) => void): () => void;
}
