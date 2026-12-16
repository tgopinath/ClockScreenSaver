import { app, BrowserWindow, powerMonitor, screen, type Display } from 'electron';
import { EventEmitter } from 'node:events';
import { planDisplays } from '../shared/displays';
import { nextScheduledStart, scheduleActive, scheduleEndsAt } from '../shared/extras';
import { cursorMoved, decideIdle, shouldExitOnIdleDrop } from '../shared/idle';
import type { DisplayInfo, SaverContext, ScreensaverStatus } from '../shared/ipc';
import type { ClockStyleId } from '../shared/settings';
import { headlessTest, preloadPath, rendererUrl } from './paths';
import type { SettingsStore } from './settingsStore';
import type { NativeIntegration } from './platform';

type Reason = NonNullable<ScreensaverStatus['activeReason']>;

const GRACE_MS: Record<Reason, number> = { idle: 600, preview: 1200, tray: 1200, system: 800, schedule: 1200, power: 1500, dock: 2000 };
/** Inside the scheduled window, the clock comes back after this much idle time once you leave it. */
const SCHEDULE_IDLE_SECONDS = 60;

export function toDisplayInfo(d: Display, primaryId: number, index: number): DisplayInfo {
  return {
    id: d.id,
    label: d.label || `Display ${index + 1}`,
    bounds: { ...d.bounds },
    scaleFactor: d.scaleFactor,
    primary: d.id === primaryId,
    internal: d.internal,
  };
}

export function listDisplays(): DisplayInfo[] {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, i) => toDisplayInfo(d, primaryId, i));
}

/**
 * Owns the full-screen screensaver windows and the idle monitor.
 *
 * Exit detection uses three independent signals so the screensaver always closes:
 *  1. renderer events (key, click, wheel, mouse move beyond a threshold),
 *  2. `before-input-event` on every saver window (keyboard, even if the page is busy),
 *  3. a light main-process watcher: global cursor movement and the OS idle counter
 *     resetting — this catches input on displays that are not covered.
 */
export class ScreensaverController extends EventEmitter {
  private windows = new Map<number, { win: BrowserWindow; ctx: SaverContext }>();
  private active: Reason | null = null;
  private activatedAt = 0;
  private armed = true;
  private paused = false;
  private pausedUntil: number | null = null;
  private pauseTimer: NodeJS.Timeout | null = null;
  private idleTimer: NodeJS.Timeout | null = null;
  private watchTimer: NodeJS.Timeout | null = null;
  private blockedReason: string | null = null;
  private styleOverride: ClockStyleId | null = null;
  private scheduleTimer: NodeJS.Timeout | null = null;
  /** When true (Windows /s mode), quit the app once the screensaver closes. */
  quitOnStop = false;

  constructor(
    private store: SettingsStore,
    private native: NativeIntegration,
  ) {
    super();
  }

  start() {
    this.scheduleIdleCheck(0);
    powerMonitor.on('resume', () => this.scheduleIdleCheck(1000));
    powerMonitor.on('lock-screen', () => this.stop());
    powerMonitor.on('suspend', () => this.stop());
    const onDisplays = () => {
      if (this.active) this.rebuildWindows();
    };
    screen.on('display-added', () => {
      onDisplays();
      // Docking a laptop (an external display appears): start the clock if asked to.
      if (this.store.get().autoStart.onDock && !this.paused) setTimeout(() => this.autoActivate('dock'), 2000);
    });
    screen.on('display-removed', onDisplays);
    screen.on('display-metrics-changed', onDisplays);
    // Plugging in the power adapter.
    powerMonitor.on('on-ac', () => {
      if (this.store.get().autoStart.onPower && !this.paused) this.autoActivate('power');
    });
    this.store.on('change', () => {
      this.scheduleIdleCheck(0);
      this.planSchedule();
      this.emitStatus();
    });
    powerMonitor.on('resume', () => this.planSchedule());
    this.planSchedule();
  }

  // ------------------------------------------------------------ auto-start schedule

  /** Sets one timer for the next thing the schedule does: start the clock, or end the window. */
  private planSchedule() {
    if (this.scheduleTimer) clearTimeout(this.scheduleTimer);
    this.scheduleTimer = null;
    const a = this.store.get().autoStart;
    const now = Date.now();
    const end = scheduleEndsAt(a, now);
    const next = end ?? nextScheduledStart(a, now);
    if (next === null) return;
    // Long timers drift across sleep, so wake at least every 10 minutes and re-plan.
    const delay = Math.min(Math.max(next - now, 1000), 10 * 60_000);
    this.scheduleTimer = setTimeout(() => this.onScheduleTick(), delay);
  }

  private onScheduleTick() {
    const a = this.store.get().autoStart;
    const inWindow = scheduleActive(a, new Date());
    if (inWindow && !this.active && !this.paused) this.autoActivate('schedule');
    if (!inWindow && this.active === 'schedule') this.stop('schedule ended');
    this.planSchedule();
    this.emitStatus();
  }

  /** Starts the clock for an automatic reason, unless it's already showing or paused. */
  private autoActivate(reason: 'schedule' | 'power' | 'dock') {
    if (this.active || this.paused) return;
    if (headlessTest) process.stdout.write(`[saver] auto-start: ${reason}\n`);
    this.activate(reason);
  }

  private inScheduleWindow() {
    return scheduleActive(this.store.get().autoStart, new Date());
  }

  // ------------------------------------------------------------ status

  status(): ScreensaverStatus {
    const ss = this.store.get().screensaver;
    return {
      enabled: ss.enabled,
      paused: this.paused,
      pausedUntil: this.pausedUntil,
      active: this.active !== null,
      activeReason: this.active,
      idleSeconds: powerMonitor.getSystemIdleTime(),
      idleMinutes: ss.idleMinutes,
      blockedReason: this.blockedReason,
      nextScheduledStart: nextScheduledStart(this.store.get().autoStart, Date.now()),
    };
  }

  private emitStatus() {
    this.emit('status', this.status());
  }

  setPaused(paused: boolean, minutes?: number) {
    if (this.pauseTimer) clearTimeout(this.pauseTimer);
    this.pauseTimer = null;
    this.paused = paused;
    this.pausedUntil = paused && minutes ? Date.now() + minutes * 60_000 : null;
    if (paused && minutes) {
      this.pauseTimer = setTimeout(() => this.setPaused(false), minutes * 60_000);
    }
    this.scheduleIdleCheck(0);
    this.emitStatus();
    return this.status();
  }

  // ------------------------------------------------------------ idle monitor

  private scheduleIdleCheck(delayMs: number) {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => void this.checkIdle(), delayMs);
  }

  private async checkIdle() {
    const ss = this.store.get().screensaver;
    const idleSeconds = powerMonitor.getSystemIdleTime();
    // Inside the scheduled window the clock comes back after a minute of idle, even if idle start is off.
    const scheduled = this.inScheduleWindow();
    const decision = decideIdle({
      idleSeconds,
      thresholdSeconds: scheduled ? Math.min(SCHEDULE_IDLE_SECONDS, ss.idleMinutes * 60) : ss.idleMinutes * 60,
      enabled: ss.enabled || scheduled,
      paused: this.paused,
      active: this.active !== null,
      armed: this.armed,
    });
    if (decision.action === 'wait') {
      this.armed = decision.armed;
      this.scheduleIdleCheck(decision.delayMs);
      return;
    }
    // Respect apps that asked the OS to keep the display awake (video, presentations).
    if (ss.respectPowerAssertions) {
      const blocker = await this.native.displaySleepBlocker();
      if (blocker) {
        if (this.blockedReason !== blocker) {
          this.blockedReason = blocker;
          this.emitStatus();
        }
        this.scheduleIdleCheck(30_000);
        return;
      }
    }
    if (this.blockedReason) this.blockedReason = null;
    this.activate(scheduled ? 'schedule' : 'idle');
    this.scheduleIdleCheck(30_000);
  }

  // ------------------------------------------------------------ activation

  activate(reason: Reason, style?: ClockStyleId) {
    this.styleOverride = style ?? null;
    if (this.active) {
      this.rebuildWindows();
      return;
    }
    this.active = reason;
    this.activatedAt = Date.now();
    this.armed = false;
    this.rebuildWindows();
    this.startExitWatcher();
    this.emitStatus();
  }

  stop(reason = 'unknown') {
    if (!this.active) return;
    if (headlessTest) process.stdout.write(`[saver] stop: ${reason}\n`);
    this.active = null;
    this.styleOverride = null;
    this.stopExitWatcher();
    for (const { win } of this.windows.values()) {
      if (!win.isDestroyed()) win.destroy();
    }
    this.windows.clear();
    this.emitStatus();
    this.emit('stopped');
    if (this.quitOnStop) app.quit();
    else this.scheduleIdleCheck(5_000);
  }

  isActive() {
    return this.active !== null;
  }

  contextFor(webContentsId: number): SaverContext | null {
    for (const { win, ctx } of this.windows.values()) {
      if (!win.isDestroyed() && win.webContents.id === webContentsId) return ctx;
    }
    return null;
  }

  private rebuildWindows() {
    const settings = this.store.get();
    const displays = screen.getAllDisplays();
    const plan = planDisplays(
      displays.map((d) => ({ id: d.id, primary: d.id === screen.getPrimaryDisplay().id })),
      settings.screensaver,
    );
    const wanted = new Map(plan.map((p) => [p.displayId, p.showClock]));

    // Close windows for displays that are gone or no longer part of the plan.
    for (const [id, entry] of this.windows) {
      if (!wanted.has(id) || entry.ctx.showClock !== wanted.get(id)) {
        if (!entry.win.isDestroyed()) entry.win.destroy();
        this.windows.delete(id);
      }
    }

    const grace = GRACE_MS[this.active ?? 'idle'];
    for (const p of plan) {
      const display = displays.find((d) => d.id === p.displayId);
      if (!display) continue;
      const existing = this.windows.get(p.displayId);
      if (existing) {
        existing.win.setBounds(display.bounds);
        continue;
      }
      const ctx: SaverContext = {
        displayId: display.id,
        showClock: p.showClock,
        graceMs: grace,
        mouseMoveThreshold: settings.screensaver.mouseMoveThreshold,
      };
      const win = this.createWindow(display, ctx);
      this.windows.set(display.id, { win, ctx });
    }
  }

  private createWindow(display: Display, ctx: SaverContext): BrowserWindow {
    const opaque = this.store.get().appearance.backgroundOpacity >= 1 || !ctx.showClock;
    const win = new BrowserWindow({
      ...display.bounds,
      show: false,
      frame: false,
      transparent: !opaque,
      backgroundColor: opaque ? '#000000' : '#00000000',
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      enableLargerThanScreen: true,
      alwaysOnTop: true,
      roundedCorners: false,
      title: 'Clock Screen Saver',
      webPreferences: {
        preload: preloadPath(),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        backgroundThrottling: false,
        spellcheck: false,
      },
    });
    // "screen-saver" is the highest window level: above the menu bar, Dock and taskbar.
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setMenu(null);
    win.setBounds(display.bounds);

    // Keyboard: swallow every key (so shortcuts like Cmd+Q / Alt+F4 don't reach the app or
    // the page) and close the screensaver instead.
    win.webContents.on('before-input-event', (event, input) => {
      event.preventDefault();
      if (input.type === 'keyDown' && Date.now() - this.activatedAt > ctx.graceMs) this.stop(`key ${input.key}`);
    });
    // Nothing inside the screensaver may navigate or open windows.
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.on('blur', () => {
      // On macOS, a blurred saver window means another app came forward: treat as exit.
      if (process.platform === 'darwin' && this.active && Date.now() - this.activatedAt > 1500 && !headlessTest) {
        const anyFocused = [...this.windows.values()].some((w) => !w.win.isDestroyed() && w.win.isFocused());
        if (!anyFocused) this.stop('blur');
      }
    });

    const query: Record<string, string> = { mode: 'saver', display: String(display.id) };
    if (!ctx.showClock) query.blank = '1';
    if (this.styleOverride) query.style = this.styleOverride;
    void win.loadURL(rendererUrl(query));
    win.once('ready-to-show', () => {
      if (win.isDestroyed() || headlessTest) return;
      win.showInactive();
      win.setBounds(display.bounds);
      if (display.id === screen.getPrimaryDisplay().id || this.windows.size === 1) {
        if (process.platform === 'darwin') app.focus({ steal: true });
        win.focus();
      }
    });
    return win;
  }

  // ------------------------------------------------------------ exit watcher

  private startExitWatcher() {
    this.stopExitWatcher();
    // E2E tests run on a machine someone may be using; their real input would (correctly)
    // close the screensaver mid-test. Tests opt out of the global watcher only.
    if (headlessTest) return;
    const start = screen.getCursorScreenPoint();
    let prevIdle = powerMonitor.getSystemIdleTime();
    const threshold = this.store.get().screensaver.mouseMoveThreshold;
    this.watchTimer = setInterval(() => {
      if (!this.active) return;
      const elapsed = Date.now() - this.activatedAt;
      const grace = GRACE_MS[this.active];
      if (elapsed < grace) return;
      const now = screen.getCursorScreenPoint();
      const idle = powerMonitor.getSystemIdleTime();
      if (cursorMoved(start, now, threshold) || shouldExitOnIdleDrop(prevIdle, idle, elapsed, grace)) {
        this.stop('global input');
        return;
      }
      prevIdle = idle;
    }, 250);
  }

  private stopExitWatcher() {
    if (this.watchTimer) clearInterval(this.watchTimer);
    this.watchTimer = null;
  }
}
