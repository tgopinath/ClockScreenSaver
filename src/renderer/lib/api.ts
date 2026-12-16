import type { ChronoApi, ScreensaverStatus } from '../../shared/ipc';
import { defaultSettings, mergeSettings, normalizeSettings, type Settings } from '../../shared/settings';

declare global {
  interface Window {
    chrono?: ChronoApi;
  }
}

/** True when running inside the Electron app (the preload bridge is present). */
export const inDesktopApp = typeof window !== 'undefined' && !!window.chrono;

/**
 * When the renderer is opened in a plain browser (UI development only), settings are kept
 * in localStorage and OS-level features report themselves as unavailable. Nothing here
 * fakes the clock: time always comes from the system.
 */
function browserFallback(): ChronoApi {
  const KEY = 'chronoscreen.settings';
  const subs = new Set<(s: Settings) => void>();
  let settings: Settings;
  try {
    settings = normalizeSettings(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    settings = defaultSettings();
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
    subs.forEach((s) => s(settings));
  };
  const status = (): ScreensaverStatus => ({
    enabled: settings.screensaver.enabled,
    paused: false,
    pausedUntil: null,
    active: false,
    activeReason: null,
    idleSeconds: 0,
    idleMinutes: settings.screensaver.idleMinutes,
    blockedReason: 'Idle detection runs only in the desktop app.',
    nextScheduledStart: null,
  });
  const noop = () => () => {};
  return {
    getSettings: async () => settings,
    updateSettings: async (patch) => {
      settings = mergeSettings(settings, patch);
      save();
      return settings;
    },
    resetSettings: async () => {
      settings = defaultSettings();
      save();
      return settings;
    },
    onSettingsChanged: (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    getStatus: async () => status(),
    onStatusChanged: noop,
    getDisplays: async () => [
      {
        id: 1,
        label: 'Browser window',
        bounds: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
        scaleFactor: window.devicePixelRatio,
        primary: true,
        internal: true,
      },
    ],
    onDisplaysChanged: noop,
    identifyDisplays: async () => {},
    previewScreensaver: async () => {
      await document.documentElement.requestFullscreen?.().catch(() => {});
    },
    stopScreensaver: () => {},
    getSaverContext: async () => null,
    setPaused: async () => status(),
    getAppInfo: async () => ({
      name: 'Clock Screen Saver',
      version: 'browser preview',
      electron: '—',
      chrome: navigator.userAgent.match(/Chrome\/([\d.]+)/)?.[1] ?? '—',
      node: '—',
      platform: 'linux' as NodeJS.Platform,
      arch: '—',
      settingsPath: 'localStorage',
      packaged: false,
    }),
    openSettingsFolder: async () => {},
    onNavigate: noop,
    getNativeStatus: async () => ({
      platform: 'linux' as NodeJS.Platform,
      kind: 'none',
      available: false,
      installed: false,
      installedPath: null,
      detail: 'System screen saver integration is available in the desktop app.',
    }),
    installNative: async function () {
      return this.getNativeStatus();
    },
    uninstallNative: async function () {
      return this.getNativeStatus();
    },
    openSystemScreensaverSettings: async () => {},
    searchWeatherPlaces: async () => [],
    refreshWeather: async () => null,
    getNowPlaying: async () => null,
    onNowPlaying: noop,
  };
}

export const api: ChronoApi = (typeof window !== 'undefined' && window.chrono) || browserFallback();
