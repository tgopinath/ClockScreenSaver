import { describe, expect, it } from 'vitest';
import { defaultSettings, mergeSettings, normalizeSettings } from '../../src/shared/settings';
import {
  clearTimerPatch,
  DAY,
  describeDuration,
  DONE_SHOW_MS,
  durationMs,
  extendTimerPatch,
  finishTimerPatch,
  formatRemaining,
  HOUR,
  MAX_TIMER_MS,
  MINUTE,
  normalizeTimer,
  pauseTimerPatch,
  resumeTimerPatch,
  startTimerAtPatch,
  startTimerPatch,
  timerState,
  validateTimer,
} from '../../src/shared/timer';

const T0 = Date.UTC(2026, 10, 30, 12, 0, 0);

describe('timer', () => {
  it('formats the countdown for seconds, minutes, hours and days', () => {
    expect(formatRemaining(0)).toBe('00:00');
    expect(formatRemaining(200)).toBe('00:01'); // rounds up: never shows 00:00 while running
    expect(formatRemaining(65_000)).toBe('01:05');
    expect(formatRemaining(HOUR + 4 * MINUTE + 5_000)).toBe('1:04:05');
    expect(formatRemaining(2 * DAY + 3 * HOUR + 4 * MINUTE + 5_000)).toBe('2d 03:04:05');
  });

  it('describes durations in words', () => {
    expect(describeDuration(20_000)).toBe('less than a minute');
    expect(describeDuration(MINUTE)).toBe('1 minute');
    expect(describeDuration(HOUR + 5 * MINUTE)).toBe('1 hour 5 minutes');
    expect(describeDuration(2 * DAY + 3 * HOUR)).toBe('2 days 3 hours');
  });

  it('builds durations from days, hours and minutes and validates them', () => {
    expect(durationMs({ days: 1, hours: 2, minutes: 3 })).toBe(DAY + 2 * HOUR + 3 * MINUTE);
    expect(durationMs({ minutes: -5, hours: Number.NaN })).toBe(0);
    expect(validateTimer(0)).toMatch(/future/);
    expect(validateTimer(-HOUR)).toMatch(/future/);
    expect(validateTimer(MAX_TIMER_MS + MINUTE)).toMatch(/one year/);
    expect(validateTimer(5 * MINUTE)).toBeNull();
  });

  it('runs, pauses, resumes, extends and finishes', () => {
    let s = mergeSettings(defaultSettings(), startTimerPatch(10 * MINUTE, '  Tea  ', T0));
    expect(s.timer.endsAt).toBe(T0 + 10 * MINUTE);
    expect(s.timer.label).toBe('Tea');
    expect(timerState(s.timer, T0 + MINUTE)).toMatchObject({ phase: 'running', remainingMs: 9 * MINUTE, label: 'Tea' });
    expect(timerState(s.timer, T0 + 5 * MINUTE).progress).toBeCloseTo(0.5);

    s = mergeSettings(s, pauseTimerPatch(s.timer, T0 + 4 * MINUTE)!);
    expect(s.timer.endsAt).toBeNull();
    // Time passes while paused; nothing changes.
    expect(timerState(s.timer, T0 + HOUR)).toMatchObject({ phase: 'paused', remainingMs: 6 * MINUTE });

    s = mergeSettings(s, resumeTimerPatch(s.timer, T0 + HOUR)!);
    expect(s.timer.endsAt).toBe(T0 + HOUR + 6 * MINUTE);

    s = mergeSettings(s, extendTimerPatch(s.timer, 5 * MINUTE, T0 + HOUR)!);
    expect(s.timer.endsAt).toBe(T0 + HOUR + 11 * MINUTE);

    // Past the end but not yet marked finished (e.g. inside the macOS .saver): done.
    expect(timerState(s.timer, T0 + 2 * HOUR).phase).toBe('done');

    s = mergeSettings(s, finishTimerPatch(s.timer));
    expect(s.timer.endsAt).toBeNull();
    expect(s.timer.finishedAt).toBe(T0 + HOUR + 11 * MINUTE);
    expect(timerState(s.timer, s.timer.finishedAt! + MINUTE)).toMatchObject({ phase: 'done', label: 'Tea' });
    expect(timerState(s.timer, s.timer.finishedAt! + DONE_SHOW_MS + 1).phase).toBe('idle');

    s = mergeSettings(s, clearTimerPatch());
    expect(timerState(s.timer, s.timer.finishedAt ?? T0).phase).toBe('idle');
  });

  it('counts down to a chosen date and time', () => {
    const at = Date.UTC(2026, 11, 25, 9, 30);
    const s = mergeSettings(defaultSettings(), startTimerAtPatch(at, 'Holiday', T0));
    expect(s.timer.endsAt).toBe(at);
    expect(s.timer.totalMs).toBe(at - T0);
    expect(formatRemaining(timerState(s.timer, T0).remainingMs)).toBe('24d 21:30:00');
  });

  it('cannot pause or extend a timer that is not running', () => {
    const t = defaultSettings().timer;
    expect(pauseTimerPatch(t, T0)).toBeNull();
    expect(resumeTimerPatch(t, T0)).toBeNull();
    expect(extendTimerPatch(t, MINUTE, T0)).toBeNull();
  });

  it('keeps the timer and its options across a save and reload, and repairs bad values', () => {
    const s = mergeSettings(defaultSettings(), { ...startTimerPatch(HOUR, 'x'.repeat(200), T0), timer: { ...startTimerPatch(HOUR, 'x'.repeat(200), T0).timer, notify: false } });
    const back = normalizeSettings(JSON.parse(JSON.stringify(s)));
    expect(back.timer).toEqual(s.timer);
    expect(back.timer.label).toHaveLength(60);
    expect(back.timer.notify).toBe(false);
    expect(normalizeTimer({ endsAt: 'soon', pausedRemainingMs: -4, totalMs: Infinity, showOnClock: 'yes' })).toEqual(defaultSettings().timer);
    // A paused timer never also has an end time.
    expect(normalizeTimer({ endsAt: T0, pausedRemainingMs: MINUTE }).endsAt).toBeNull();
    // Settings files from before the timer existed get the defaults.
    const { timer: _drop, ...old } = defaultSettings();
    expect(normalizeSettings(old).timer).toEqual(defaultSettings().timer);
  });
});
