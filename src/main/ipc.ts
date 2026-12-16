import { app, BrowserWindow, ipcMain, screen, shell } from 'electron';
import { IPC, type AppInfo } from '../shared/ipc';
import { CLOCK_STYLE_IDS, type ClockStyleId, type DeepPartial, type Settings } from '../shared/settings';
import { searchPlaces, type ExtrasWatcher } from './extras';
import type { NativeIntegration } from './platform';
import { NowPlayingReader } from './nowPlaying';
import { listDisplays, type ScreensaverController } from './screensaver';
import type { SettingsStore } from './settingsStore';
import { headlessTest, preloadPath, rendererUrl } from './paths';

function broadcast(channel: string, payload: unknown) {
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) w.webContents.send(channel, payload);
  }
}

export function registerIpc(store: SettingsStore, saver: ScreensaverController, native: NativeIntegration, extras?: ExtrasWatcher) {
  ipcMain.handle(IPC.getSettings, () => store.get());
  ipcMain.handle(IPC.updateSettings, (_e, patch: DeepPartial<Settings>) => store.update(patch));
  ipcMain.handle(IPC.resetSettings, () => store.reset());
  store.on('change', (s: Settings) => {
    broadcast(IPC.settingsChanged, s);
    native.syncSettings(s);
    applyLoginItem(s);
  });

  ipcMain.handle(IPC.getStatus, () => saver.status());
  saver.on('status', (s) => broadcast(IPC.statusChanged, s));

  ipcMain.handle(IPC.getDisplays, () => listDisplays());
  const onDisplays = () => broadcast(IPC.displaysChanged, listDisplays());
  screen.on('display-added', onDisplays);
  screen.on('display-removed', onDisplays);
  screen.on('display-metrics-changed', onDisplays);
  ipcMain.handle(IPC.identifyDisplays, () => identifyDisplays());

  ipcMain.handle(IPC.preview, (_e, style?: ClockStyleId) => {
    saver.activate('preview', style && CLOCK_STYLE_IDS.includes(style) ? style : undefined);
  });
  ipcMain.on(IPC.stop, (e) => {
    // Only screensaver windows may close the screensaver.
    if (saver.contextFor(e.sender.id)) saver.stop('saver window input');
  });
  ipcMain.handle(IPC.saverContext, (e) => saver.contextFor(e.sender.id));
  ipcMain.handle(IPC.setPaused, (_e, paused: boolean, minutes?: number) => saver.setPaused(!!paused, minutes));

  ipcMain.handle(
    IPC.appInfo,
    (): AppInfo => ({
      name: app.getName(),
      version: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
      platform: process.platform,
      arch: process.arch,
      settingsPath: store.filePath,
      packaged: app.isPackaged,
    }),
  );
  ipcMain.handle(IPC.openSettingsFolder, () => shell.showItemInFolder(store.filePath));

  ipcMain.handle(IPC.nativeStatus, () => native.status());
  ipcMain.handle(IPC.nativeInstall, () => native.install(store.get()));
  ipcMain.handle(IPC.nativeUninstall, () => native.uninstall());
  ipcMain.handle(IPC.openSystemSettings, () => native.openSystemSettings());
  ipcMain.handle(IPC.weatherSearch, async (_e, q: unknown) => (typeof q === 'string' ? searchPlaces(q).catch(() => []) : []));
  ipcMain.handle(IPC.weatherRefresh, () => extras?.refreshWeather() ?? null);

  // Now playing: read only while the music widget is on, sent to every clock window, never saved.
  const music = new NowPlayingReader();
  music.on('change', (np) => broadcast(IPC.nowPlaying, np));
  ipcMain.handle(IPC.getNowPlaying, () => music.value);
  const applyMusic = (s: Settings) => music.setEnabled(s.widgets.music && !headlessTest);
  store.on('change', applyMusic);
  applyMusic(store.get());
  app.on('before-quit', () => music.setEnabled(false));
}

export function applyLoginItem(s: Settings) {
  if (!app.isPackaged) return; // never register the dev Electron binary as a login item
  const current = app.getLoginItemSettings().openAtLogin;
  if (current !== s.screensaver.launchAtLogin) {
    app.setLoginItemSettings({ openAtLogin: s.screensaver.launchAtLogin, args: ['--hidden'] });
  }
}

/** Briefly show a large number on each display so users can tell them apart. */
function identifyDisplays() {
  if (headlessTest) return;
  const displays = listDisplays();
  displays.forEach((d, i) => {
    const w = 220;
    const win = new BrowserWindow({
      x: Math.round(d.bounds.x + d.bounds.width / 2 - w / 2),
      y: Math.round(d.bounds.y + d.bounds.height / 2 - w / 2),
      width: w,
      height: w,
      frame: false,
      transparent: true,
      resizable: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: false,
      show: false,
      webPreferences: { preload: preloadPath(), contextIsolation: true, sandbox: true },
    });
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setIgnoreMouseEvents(true);
    void win.loadURL(rendererUrl({ mode: 'identify', n: String(i + 1), label: d.label }));
    win.once('ready-to-show', () => win.showInactive());
    setTimeout(() => !win.isDestroyed() && win.destroy(), 2500);
  });
}
