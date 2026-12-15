import { app, BrowserWindow, Menu, nativeTheme, type MenuItemConstructorOptions } from 'electron';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { IPC, type PageId } from '../shared/ipc';
import { parseScrArgs } from '../shared/scrArgs';
import { applyLoginItem, registerIpc } from './ipc';
import { assetPath, headlessTest, isDev, preloadPath, rendererUrl } from './paths';
import { createNativeIntegration } from './platform';
import { ScreensaverController } from './screensaver';
import { SettingsStore } from './settingsStore';
import { AudioWindow, ExtrasWatcher, FloatingClock } from './extras';
import { TimerWatcher } from './timer';

app.setName('Clock Screen Saver');
if (process.platform === 'win32') app.setAppUserModelId('com.clockscreensaver.app');
// Tests and side-by-side installs can isolate their settings folder.
if (process.env.CHRONOSCREEN_USER_DATA) app.setPath('userData', path.resolve(process.env.CHRONOSCREEN_USER_DATA));
else migrateLegacySettings();

/** Before 1.1 the app was called ChronoScreen; carry its settings over once. */
function migrateLegacySettings() {
  try {
    const dest = path.join(app.getPath('userData'), 'settings.json');
    const old = path.join(app.getPath('appData'), 'ChronoScreen', 'settings.json');
    if (!fs.existsSync(dest) && fs.existsSync(old)) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(old, dest);
    }
  } catch {
    /* start with defaults */
  }
}
if (headlessTest && process.platform === 'darwin') app.dock?.hide();

const scr = process.platform === 'win32' ? parseScrArgs(process.argv, process.execPath) : { mode: 'none' as const, hwnd: null };

if (scr.mode === 'preview') {
  // Windows asks for a preview inside the Control Panel's miniature monitor (/p HWND).
  // Embedding into a foreign HWND is not supported; exit so Windows shows its placeholder.
  app.exit(0);
} else if (scr.mode === 'screensaver') {
  runAsSystemScreensaver();
} else {
  runAsApp();
}

/** Windows started Clock Screen Saver.scr with /s: show the clock, exit on input. No tray, no dashboard. */
function runAsSystemScreensaver() {
  app.whenReady().then(async () => {
    const store = new SettingsStore(path.join(app.getPath('userData'), 'settings.json'));
    const native = await createNativeIntegration();
    const saver = new ScreensaverController(store, native);
    saver.quitOnStop = true;
    registerIpc(store, saver, native);
    saver.activate('system');
  });
  app.on('window-all-closed', () => app.quit());
}

function runAsApp() {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }

  let dashboard: BrowserWindow | null = null;
  let quitting = false;
  let saverRef: ScreensaverController | null = null;
  let storeRef: SettingsStore | null = null;

  const openDashboard = (page?: PageId) => {
    if (process.platform === 'darwin' && !headlessTest) void app.dock?.show();
    if (!dashboard || dashboard.isDestroyed()) {
      dashboard = createDashboard(page);
    } else {
      if (dashboard.isMinimized()) dashboard.restore();
      dashboard.show();
      dashboard.focus();
      if (page) dashboard.webContents.send(IPC.navigate, page);
    }
  };

  const quit = () => {
    quitting = true;
    app.quit();
  };

  function createDashboard(page?: PageId): BrowserWindow {
    const scheme = storeRef?.get().ui.colorScheme ?? 'system';
    const dark = scheme === 'dark' || (scheme === 'system' && nativeTheme.shouldUseDarkColors);
    const win = new BrowserWindow({
      width: 1240,
      height: 820,
      minWidth: 960,
      minHeight: 640,
      show: false,
      title: 'Clock Screen Saver',
      backgroundColor: dark ? '#0e0f12' : '#f6f6f4',
      titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
      trafficLightPosition: { x: 18, y: 18 },
      icon: process.platform === 'darwin' ? undefined : assetPath('icon.png'),
      webPreferences: {
        preload: preloadPath(),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        spellcheck: false,
      },
    });
    win.removeMenu?.();
    void win.loadURL(rendererUrl({ mode: 'dashboard', page: page ?? 'home' }));
    win.once('ready-to-show', () => !headlessTest && win.show());
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    // Closing the window keeps Clock Screen Saver running in the tray/menu bar.
    win.on('close', (e) => {
      if (!quitting) {
        e.preventDefault();
        win.hide();
        if (process.platform === 'darwin') app.dock?.hide();
      }
    });
    return win;
  }

  app.on('second-instance', (_e, argv) => {
    const again = process.platform === 'win32' ? parseScrArgs(argv, argv[0] ?? '') : { mode: 'none' as const };
    if (again.mode === 'screensaver') saverRef?.activate('system');
    else if (again.mode === 'configure') openDashboard('screensaver');
    else if (again.mode !== 'preview') openDashboard();
  });

  app.on('before-quit', () => {
    quitting = true;
    storeRef?.flush();
  });
  // Keep running in the tray when every window is closed.
  app.on('window-all-closed', () => {});
  app.on('activate', () => !headlessTest && openDashboard());

  app.whenReady().then(async () => {
    const store = new SettingsStore(path.join(app.getPath('userData'), 'settings.json'));
    storeRef = store;
    const native = await createNativeIntegration();
    const saver = new ScreensaverController(store, native);
    saverRef = saver;

    const extras = new ExtrasWatcher(store, (p) => openDashboard(p));
    registerIpc(store, saver, native, extras);
    saver.start();
    new TimerWatcher(store, () => openDashboard('timer')).start();
    extras.start();
    new AudioWindow(store).start();
    new FloatingClock(store).start();
    applyLoginItem(store.get());
    buildAppMenu(openDashboard, () => saver.activate('preview'), quit);

    if (headlessTest) app.dock?.hide();
    else {
      const { createTray } = await import('./tray');
      createTray({ store, saver, openDashboard, quit });
    }

    const startHidden =
      process.argv.includes('--hidden') ||
      (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);
    if (scr.mode === 'configure') openDashboard('screensaver');
    else if (!startHidden) openDashboard();
    else if (process.platform === 'darwin') app.dock?.hide();

    if (isDev) process.stdout.write('[chronoscreen] ready\n');
  });
}

function buildAppMenu(openDashboard: (p?: PageId) => void, preview: () => void, quit: () => void) {
  const isMac = process.platform === 'darwin';
  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: 'Clock Screen Saver',
            submenu: [
              { label: 'About Clock Screen Saver', click: () => openDashboard('about') },
              { type: 'separator' as const },
              { label: 'Settings…', accelerator: 'Cmd+,', click: () => openDashboard('screensaver') },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { label: 'Quit Clock Screen Saver', accelerator: 'Cmd+Q', click: quit },
            ],
          },
        ]
      : []),
    { role: 'editMenu' },
    {
      label: 'Screensaver',
      submenu: [{ label: 'Preview Screensaver', accelerator: 'CmdOrCtrl+Shift+P', click: preview }],
    },
    ...(isDev ? [{ role: 'viewMenu' as const }] : []),
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
