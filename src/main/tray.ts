import { Menu, nativeImage, Tray, type MenuItemConstructorOptions } from 'electron';
import type { PageId } from '../shared/ipc';
import { CLOCK_STYLE_IDS, type ClockStyleId } from '../shared/settings';
import { clearTimerPatch, formatRemaining, timerState } from '../shared/timer';
import { assetPath } from './paths';
import type { ScreensaverController } from './screensaver';
import type { SettingsStore } from './settingsStore';

const STYLE_NAMES: Record<ClockStyleId, string> = {
  flip: 'Classic Flip',
  minimal: 'Minimal Digital',
  modern: 'Modern Digital',
  analog: 'Analog',
  world: 'World Clock',
  word: 'Word Clock',
  matrix: 'Matrix',
  led: 'Retro LED',
  calendar: 'Calendar',
  zen: 'Zen',
  blocks: 'Blocks',
};

export function createTray(opts: {
  store: SettingsStore;
  saver: ScreensaverController;
  openDashboard: (page?: PageId) => void;
  quit: () => void;
}): Tray {
  const { store, saver, openDashboard, quit } = opts;
  const icon =
    process.platform === 'darwin'
      ? nativeImage.createFromPath(assetPath('trayTemplate.png'))
      : nativeImage.createFromPath(assetPath('tray.png'));
  if (process.platform === 'darwin') icon.setTemplateImage(true);

  const tray = new Tray(icon);
  tray.setToolTip('Clock Screen Saver');

  const rebuild = () => {
    const s = saver.status();
    const settings = store.get();
    const statusLabel = !s.enabled
      ? 'Idle activation is off'
      : s.paused
        ? s.pausedUntil
          ? `Paused until ${new Date(s.pausedUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
          : 'Paused'
        : `Starts after ${s.idleMinutes} min idle`;

    const timer = timerState(settings.timer, Date.now());
    const timerItems: MenuItemConstructorOptions[] =
      timer.phase === 'idle'
        ? [{ label: 'Set Timer…', click: () => openDashboard('timer') }]
        : [
            {
              label:
                timer.phase === 'running'
                  ? `Timer ends ${formatEnd(settings.timer.endsAt!, settings.clock.hour12)}${timer.label ? ` · ${timer.label}` : ''}`
                  : timer.phase === 'paused'
                    ? `Timer paused · ${formatRemaining(timer.remainingMs)} left`
                    : `Time's up${timer.label ? ` · ${timer.label}` : ''}`,
              click: () => openDashboard('timer'),
            },
            { label: timer.phase === 'done' ? 'Dismiss Timer' : 'Cancel Timer', click: () => store.update(clearTimerPatch()) },
          ];

    const template: MenuItemConstructorOptions[] = [
      { label: statusLabel, enabled: false },
      { type: 'separator' },
      ...timerItems,
      { type: 'separator' },
      { label: 'Open Clock Screen Saver', click: () => openDashboard('home') },
      { label: 'Start Screensaver Now', click: () => saver.activate('tray') },
      { type: 'separator' },
      s.paused
        ? { label: 'Resume Screensaver', click: () => saver.setPaused(false) }
        : {
            label: 'Pause Screensaver',
            submenu: [
              { label: 'For 30 minutes', click: () => saver.setPaused(true, 30) },
              { label: 'For 1 hour', click: () => saver.setPaused(true, 60) },
              { label: 'For 4 hours', click: () => saver.setPaused(true, 240) },
              { label: 'Until resumed', click: () => saver.setPaused(true) },
            ],
          },
      {
        label: 'Clock Style',
        submenu: CLOCK_STYLE_IDS.map((id) => ({
          label: STYLE_NAMES[id],
          type: 'radio' as const,
          checked: settings.clockStyle === id,
          click: () => store.update({ clockStyle: id }),
        })),
      },
      { label: 'Settings…', click: () => openDashboard('screensaver') },
      { type: 'separator' },
      { label: 'Quit Clock Screen Saver', click: quit },
    ];
    tray.setContextMenu(Menu.buildFromTemplate(template));
  };

  rebuild();
  saver.on('status', rebuild);
  store.on('change', rebuild);
  // "Time's up" stays for a few minutes after a timer ends; refresh so it clears on time.
  setInterval(() => timerState(store.get().timer, Date.now()).phase !== 'idle' && rebuild(), 60_000).unref();
  if (process.platform === 'win32') tray.on('click', () => openDashboard());
  return tray;
}

/** "at 18:30" today, otherwise "Mon 1 Dec at 18:30". */
function formatEnd(ts: number, hour12: boolean): string {
  const d = new Date(ts);
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12 });
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return `at ${time}`;
  return `${d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} at ${time}`;
}
