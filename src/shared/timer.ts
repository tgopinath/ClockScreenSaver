/**
 * Countdown timer: set by a duration (minutes, hours, days) or by a date and time.
 *
 * The timer lives in Settings as absolute timestamps, so the dashboard, every screensaver
 * window, the tray and the installed macOS .saver all show the same countdown without
 * their own state, and it survives restarts.
 */
import type { DeepPartial, Settings } from './settings';

export interface TimerSettings {
  /** Epoch ms when the countdown reaches zero; null when no timer is running. */
  endsAt: number | null;
  /** Time left while paused (endsAt is null then); null when not paused. */
  pausedRemainingMs: number | null;
  /** Full length of the current timer, for the progress bar. */
  totalMs: number;
  label: string;
  /** Show the countdown on the clock and screensaver. */
  showOnClock: boolean;
  /** System notification when it reaches zero. */
  notify: boolean;
  /** Epoch ms the last timer finished, so the clock can say "Time's up" for a while. */
  finishedAt: number | null;
  finishedLabel: string;
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** Timers can be set up to a year ahead. */
export const MAX_TIMER_MS = 366 * DAY;
/** How long "Time's up" stays on the clock unless dismissed. */
export const DONE_SHOW_MS = 10 * MINUTE;

export function defaultTimer(): TimerSettings {
  return {
    endsAt: null,
    pausedRemainingMs: null,
    totalMs: 0,
    label: '',
    showOnClock: true,
    notify: true,
    finishedAt: null,
    finishedLabel: '',
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const stamp = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : null);
const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, 60) : '');

export function normalizeTimer(input: unknown): TimerSettings {
  const d = defaultTimer();
  const t = isObj(input) ? input : {};
  const paused = stamp(t.pausedRemainingMs);
  const endsAt = paused ? null : stamp(t.endsAt);
  const total = stamp(t.totalMs);
  return {
    endsAt,
    pausedRemainingMs: paused ? Math.min(paused, MAX_TIMER_MS) : null,
    totalMs: total ? Math.min(total, MAX_TIMER_MS) : 0,
    label: text(t.label),
    showOnClock: typeof t.showOnClock === 'boolean' ? t.showOnClock : d.showOnClock,
    notify: typeof t.notify === 'boolean' ? t.notify : d.notify,
    finishedAt: stamp(t.finishedAt),
    finishedLabel: text(t.finishedLabel),
  };
}

export type TimerPhase = 'idle' | 'running' | 'paused' | 'done';

export interface TimerState {
  phase: TimerPhase;
  /** Milliseconds left (0 when idle or done). */
  remainingMs: number;
  /** 0 → 1 elapsed fraction of the timer. */
  progress: number;
  label: string;
}

export function timerState(t: TimerSettings, now: number): TimerState {
  const total = Math.max(1, t.totalMs);
  if (t.pausedRemainingMs !== null) {
    return { phase: 'paused', remainingMs: t.pausedRemainingMs, progress: clamp01(1 - t.pausedRemainingMs / total), label: t.label };
  }
  if (t.endsAt !== null) {
    const left = t.endsAt - now;
    // Past the end but the main process hasn't marked it finished yet (or this is the
    // native .saver, which only reads settings): it is done.
    if (left <= 0) return { phase: 'done', remainingMs: 0, progress: 1, label: t.label };
    return { phase: 'running', remainingMs: left, progress: clamp01(1 - left / total), label: t.label };
  }
  if (t.finishedAt !== null && now - t.finishedAt < DONE_SHOW_MS && now >= t.finishedAt) {
    return { phase: 'done', remainingMs: 0, progress: 1, label: t.finishedLabel };
  }
  return { phase: 'idle', remainingMs: 0, progress: 0, label: '' };
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const pad = (n: number) => String(n).padStart(2, '0');

/** "45", "04:05", "1:04:05", "2d 03:04:05". Seconds round up, so 0.2 s left shows 00:01. */
export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d > 0) return `${d}d ${pad(h)}:${pad(m)}:${pad(s)}`;
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  return `${pad(m)}:${pad(s)}`;
}

/** "2 days 3 hours", "1 hour 5 minutes", "12 minutes", "less than a minute". */
export function describeDuration(ms: number): string {
  const mins = Math.round(ms / MINUTE);
  if (mins < 1) return 'less than a minute';
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  const part = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const parts = [d && part(d, 'day'), h && part(h, 'hour'), !d && m && part(m, 'minute')].filter(Boolean) as string[];
  return parts.join(' ') || part(m, 'minute');
}

export function durationMs(p: { days?: number; hours?: number; minutes?: number }): number {
  const n = (v: number | undefined) => (Number.isFinite(v) && v! > 0 ? Math.floor(v!) : 0);
  return n(p.days) * DAY + n(p.hours) * HOUR + n(p.minutes) * MINUTE;
}

/** Why a timer can't start, or null when it can. */
export function validateTimer(ms: number): string | null {
  if (!Number.isFinite(ms) || ms < 1000) return 'Pick a time in the future.';
  if (ms > MAX_TIMER_MS) return 'Timers can be up to one year.';
  return null;
}

type Patch = DeepPartial<Settings>;

export function startTimerPatch(ms: number, label: string, now: number): Patch {
  return {
    timer: {
      endsAt: now + ms,
      pausedRemainingMs: null,
      totalMs: ms,
      label: label.trim().slice(0, 60),
      finishedAt: null,
      finishedLabel: '',
    },
  };
}

export function startTimerAtPatch(endsAt: number, label: string, now: number): Patch {
  return startTimerPatch(endsAt - now, label, now);
}

export function pauseTimerPatch(t: TimerSettings, now: number): Patch | null {
  if (t.endsAt === null || t.endsAt <= now) return null;
  return { timer: { endsAt: null, pausedRemainingMs: t.endsAt - now } };
}

export function resumeTimerPatch(t: TimerSettings, now: number): Patch | null {
  if (t.pausedRemainingMs === null) return null;
  return { timer: { endsAt: now + t.pausedRemainingMs, pausedRemainingMs: null } };
}

/** Add time to a running or paused timer. */
export function extendTimerPatch(t: TimerSettings, ms: number, now: number): Patch | null {
  if (t.pausedRemainingMs !== null) {
    const left = Math.min(MAX_TIMER_MS, t.pausedRemainingMs + ms);
    return { timer: { pausedRemainingMs: left, totalMs: Math.max(t.totalMs, left) } };
  }
  if (t.endsAt === null || t.endsAt <= now) return null;
  const left = Math.min(MAX_TIMER_MS, t.endsAt - now + ms);
  return { timer: { endsAt: now + left, totalMs: Math.min(MAX_TIMER_MS, t.totalMs + ms) } };
}

/** Stop a running or paused timer, or dismiss "Time's up". */
export function clearTimerPatch(): Patch {
  return { timer: { endsAt: null, pausedRemainingMs: null, totalMs: 0, label: '', finishedAt: null, finishedLabel: '' } };
}

/** What the main process writes when a running timer reaches zero. */
export function finishTimerPatch(t: TimerSettings): Patch {
  return { timer: { endsAt: null, pausedRemainingMs: null, finishedAt: t.endsAt, finishedLabel: t.label } };
}
