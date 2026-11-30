import { Notification, powerMonitor } from 'electron';
import { finishTimerPatch } from '../shared/timer';
import { headlessTest } from './paths';
import type { SettingsStore } from './settingsStore';

/** setTimeout can't wait longer than ~24.8 days; long timers re-check in steps. */
const MAX_WAIT = 6 * 60 * 60 * 1000;

/**
 * Fires the countdown timer: when `timer.endsAt` passes, marks it finished in settings
 * (which every window, the tray and the macOS .saver read) and shows a system notification.
 * A timer that ended while the app was closed or the computer slept finishes on the next check.
 */
export class TimerWatcher {
  private handle: NodeJS.Timeout | null = null;
  private scheduledFor: number | null = null;

  constructor(
    private store: SettingsStore,
    private openTimerPage: () => void,
  ) {}

  start() {
    this.store.on('change', () => this.schedule());
    powerMonitor.on('resume', () => this.schedule(true));
    powerMonitor.on('unlock-screen', () => this.schedule(true));
    this.schedule();
  }

  private schedule(force = false) {
    const endsAt = this.store.get().timer.endsAt;
    if (!force && endsAt === this.scheduledFor) return;
    if (this.handle) clearTimeout(this.handle);
    this.handle = null;
    this.scheduledFor = endsAt;
    if (endsAt === null) return;
    const wait = Math.max(0, Math.min(MAX_WAIT, endsAt - Date.now()));
    this.handle = setTimeout(() => this.check(), wait);
  }

  private check() {
    this.handle = null;
    const t = this.store.get().timer;
    if (t.endsAt === null) return;
    if (t.endsAt > Date.now()) return this.schedule(true);
    this.store.update(finishTimerPatch(t));
    if (t.notify) this.notify(t.label);
  }

  private notify(label: string) {
    const body = label ? `“${label}” is done.` : 'Your timer is done.';
    if (headlessTest) {
      process.stdout.write(`[timer] finished: ${body}\n`);
      return;
    }
    if (!Notification.isSupported()) return;
    const n = new Notification({ title: "Time's up", body, silent: false });
    n.on('click', () => this.openTimerPage());
    n.show();
  }
}
