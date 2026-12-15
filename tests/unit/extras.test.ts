import { describe, expect, it } from 'vitest';
import {
  ALARM_RING_MS,
  alarmPhase,
  ambientNow,
  describeDays,
  dismissAlarmPatch,
  focusState,
  formatClockTime,
  formatStopwatch,
  formatTemp,
  lapStopwatchPatch,
  monthGrid,
  nextAlarmAt,
  nightActive,
  normalizeAlarm,
  normalizeFocus,
  normalizeNight,
  normalizeWidgets,
  pauseFocusPatch,
  pauseStopwatchPatch,
  pixelShiftOffset,
  resetStopwatchPatch,
  resumeFocusPatch,
  ringAlarmPatch,
  skipFocusPatch,
  snoozeAlarmPatch,
  startFocusPatch,
  startStopwatchPatch,
  stopwatchElapsed,
  stopwatchPhase,
  weatherToShow,
  weatherWords,
} from '../../src/shared/extras';
import { defaultSettings, mergeSettings, normalizeSettings, type Settings } from '../../src/shared/settings';
import { MINUTE } from '../../src/shared/timer';
import { fillNoise, LOOP_SECONDS } from '../../src/renderer/lib/sound';

const T0 = new Date(2026, 11, 14, 12, 0, 0).getTime(); // a Monday, local time
const apply = (s: Settings, p: ReturnType<typeof dismissAlarmPatch> | null) => (p ? mergeSettings(s, p) : s);

describe('stopwatch', () => {
  it('starts, pauses, continues, laps and resets', () => {
    let s = defaultSettings();
    expect(stopwatchPhase(s.stopwatch)).toBe('idle');
    s = apply(s, startStopwatchPatch(s.stopwatch, T0));
    expect(stopwatchPhase(s.stopwatch)).toBe('running');
    expect(stopwatchElapsed(s.stopwatch, T0 + 1500)).toBe(1500);
    s = apply(s, lapStopwatchPatch(s.stopwatch, T0 + 2000));
    s = apply(s, pauseStopwatchPatch(s.stopwatch, T0 + 3000));
    expect(stopwatchPhase(s.stopwatch)).toBe('paused');
    expect(stopwatchElapsed(s.stopwatch, T0 + 99_000)).toBe(3000);
    s = apply(s, startStopwatchPatch(s.stopwatch, T0 + 10_000));
    expect(stopwatchElapsed(s.stopwatch, T0 + 11_000)).toBe(4000);
    s = apply(s, lapStopwatchPatch(s.stopwatch, T0 + 11_000));
    expect(s.stopwatch.laps).toEqual([2000, 4000]);
    s = apply(s, resetStopwatchPatch());
    expect(stopwatchPhase(s.stopwatch)).toBe('idle');
    expect(s.stopwatch.laps).toEqual([]);
  });
  it('formats with tenths under an hour', () => {
    expect(formatStopwatch(7_450)).toBe('0:07.4');
    expect(formatStopwatch(12 * MINUTE + 3_900)).toBe('12:03.9');
    expect(formatStopwatch(62 * MINUTE + 3_000)).toBe('1:02:03');
    expect(formatStopwatch(65_000, false)).toBe('1:05');
  });
});

describe('focus timer', () => {
  const f = normalizeFocus({ focusMinutes: 25, breakMinutes: 5, longBreakMinutes: 15, rounds: 4, startedAt: T0 });
  it('is idle until started', () => {
    expect(focusState(normalizeFocus(undefined), T0).phase).toBeNull();
  });
  it('walks through focus, breaks and a long break, then repeats', () => {
    expect(focusState(f, T0 + 10 * MINUTE)).toMatchObject({ phase: 'focus', round: 1, remainingMs: 15 * MINUTE, completed: 0 });
    expect(focusState(f, T0 + 27 * MINUTE)).toMatchObject({ phase: 'break', round: 1, remainingMs: 3 * MINUTE, completed: 1 });
    expect(focusState(f, T0 + 30 * MINUTE)).toMatchObject({ phase: 'focus', round: 2 });
    // 4×25 + 3×5 = 115 min of work and short breaks, then a 15 min long break.
    expect(focusState(f, T0 + 116 * MINUTE)).toMatchObject({ phase: 'long-break', round: 4, completed: 4 });
    expect(focusState(f, T0 + 131 * MINUTE)).toMatchObject({ phase: 'focus', round: 1, completed: 4 });
  });
  it('pauses, resumes and skips', () => {
    let s = mergeSettings(defaultSettings(), startFocusPatch(T0));
    s = apply(s, pauseFocusPatch(s.focus, T0 + 10 * MINUTE));
    const paused = focusState(s.focus, T0 + 60 * MINUTE);
    expect(paused).toMatchObject({ phase: 'focus', running: false, remainingMs: 15 * MINUTE, phaseEndsAt: null });
    s = apply(s, resumeFocusPatch(s.focus, T0 + 60 * MINUTE));
    expect(focusState(s.focus, T0 + 60 * MINUTE)).toMatchObject({ running: true, remainingMs: 15 * MINUTE, phaseEndsAt: T0 + 75 * MINUTE });
    s = apply(s, skipFocusPatch(s.focus, T0 + 61 * MINUTE));
    expect(focusState(s.focus, T0 + 61 * MINUTE)).toMatchObject({ phase: 'break', remainingMs: 5 * MINUTE });
  });
});

describe('alarm', () => {
  const a = normalizeAlarm({ enabled: true, time: 7 * 60 });
  it('finds the next ring time, honouring days', () => {
    expect(nextAlarmAt(a, T0)).toBe(new Date(2026, 11, 15, 7, 0).getTime());
    expect(nextAlarmAt(normalizeAlarm({ ...a, days: [6] }), T0)).toBe(new Date(2026, 11, 19, 7, 0).getTime());
    expect(nextAlarmAt(normalizeAlarm({ ...a, enabled: false }), T0)).toBeNull();
    const early = new Date(2026, 11, 14, 6, 0).getTime();
    expect(nextAlarmAt(a, early)).toBe(new Date(2026, 11, 14, 7, 0).getTime());
  });
  it('rings, snoozes, and goes quiet by itself', () => {
    const at = nextAlarmAt(a, T0)!;
    let s = mergeSettings(defaultSettings(), { alarm: { enabled: true, time: 7 * 60 } });
    s = apply(s, ringAlarmPatch(at));
    expect(alarmPhase(s.alarm, at + 1000)).toBe('ringing');
    expect(alarmPhase(s.alarm, at + ALARM_RING_MS + 1)).toBe('set');
    s = apply(s, snoozeAlarmPatch(s.alarm, at + MINUTE));
    expect(alarmPhase(s.alarm, at + 2 * MINUTE)).toBe('snoozed');
    expect(nextAlarmAt(s.alarm, at + 2 * MINUTE)).toBe(at + 10 * MINUTE);
    s = apply(s, dismissAlarmPatch());
    expect(alarmPhase(s.alarm, at + 2 * MINUTE)).toBe('set');
    // It doesn't ring twice for the same time.
    expect(nextAlarmAt(s.alarm, s.alarm.lastRang!)).toBe(at + 24 * 60 * MINUTE);
  });
  it('describes days and times', () => {
    expect(describeDays([])).toBe('Every day');
    expect(describeDays([1, 2, 3, 4, 5])).toBe('Weekdays');
    expect(describeDays([0, 6])).toBe('Weekends');
    expect(describeDays([5, 1])).toBe('Mon, Fri');
    expect(normalizeAlarm({ days: [0, 1, 2, 3, 4, 5, 6] }).days).toEqual([]);
    expect(formatClockTime(7 * 60 + 5, false)).toBe('07:05');
    expect(formatClockTime(0, true)).toBe('12:00 am');
    expect(formatClockTime(13 * 60, true)).toBe('1:00 pm');
  });
});

describe('night mode', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 14, h, m);
  it('follows a schedule across midnight', () => {
    const n = normalizeNight({ mode: 'schedule', from: 22 * 60, to: 7 * 60 });
    expect(nightActive(n, at(23))).toBe(true);
    expect(nightActive(n, at(3))).toBe(true);
    expect(nightActive(n, at(7))).toBe(false);
    expect(nightActive(n, at(12))).toBe(false);
  });
  it('handles same-day windows, always and off', () => {
    const n = normalizeNight({ mode: 'schedule', from: 13 * 60, to: 15 * 60 });
    expect(nightActive(n, at(14))).toBe(true);
    expect(nightActive(n, at(16))).toBe(false);
    expect(nightActive(normalizeNight({ mode: 'always' }), at(12))).toBe(true);
    expect(nightActive(normalizeNight({ mode: 'off' }), at(23))).toBe(false);
  });
  it('clamps brightness', () => {
    expect(normalizeNight({ brightness: 0 }).brightness).toBe(0.1);
    expect(normalizeNight({ brightness: 5 }).brightness).toBe(1);
  });
});

describe('burn-in protection', () => {
  it('moves a little every minute and never far', () => {
    const spots = new Set<string>();
    for (let i = 0; i < 9; i++) {
      const o = pixelShiftOffset(T0 + i * MINUTE);
      expect(Math.abs(o.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(o.y)).toBeLessThanOrEqual(1);
      spots.add(`${o.x},${o.y}`);
    }
    expect(spots.size).toBe(9);
    expect(pixelShiftOffset(T0)).toEqual(pixelShiftOffset(T0 + 30_000));
  });
  it('is on by default', () => {
    expect(defaultSettings().burnIn.pixelShift).toBe(true);
  });
});

describe('ambient sound', () => {
  it('stops at its sleep time', () => {
    const s = mergeSettings(defaultSettings(), { ambient: { sound: 'rain', stopAt: T0 + MINUTE } });
    expect(ambientNow(s.ambient, T0)).toBe('rain');
    expect(ambientNow(s.ambient, T0 + MINUTE)).toBe('off');
    expect(mergeSettings(s, { ambient: { sound: 'off' } }).ambient.stopAt).toBeNull();
  });
  it('generates every sound within range, looping without a click', () => {
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const kind of ['white', 'pink', 'brown', 'rain', 'waves', 'fan'] as const) {
      const out = new Float32Array(8000 * LOOP_SECONDS[kind]);
      fillNoise(kind, out, 8000, rand);
      let sum = 0;
      for (const v of out) {
        expect(Math.abs(v)).toBeLessThanOrEqual(1);
        sum += v * v;
      }
      const rms = Math.sqrt(sum / out.length);
      expect(rms, kind).toBeGreaterThan(0.01);
      expect(rms, kind).toBeLessThan(0.6);
    }
  });
});

describe('widgets', () => {
  it('shows weather only when on, placed and fresh', () => {
    const w = normalizeWidgets({
      weather: true,
      weatherPlace: { name: 'Chennai', latitude: 13.08, longitude: 80.27 },
      weatherNow: { temperatureC: 31.4, highC: 33, lowC: 26, code: 2, fetchedAt: T0 },
    });
    expect(weatherToShow(w, T0 + MINUTE)?.temperatureC).toBe(31.4);
    expect(weatherToShow(w, T0 + 4 * 60 * MINUTE)).toBeNull();
    expect(weatherToShow({ ...w, weather: false }, T0)).toBeNull();
    expect(normalizeWidgets({ weatherPlace: { name: 'X', latitude: 200, longitude: 0 } }).weatherPlace).toBeNull();
  });
  it('weather is off by default (the app stays offline)', () => {
    expect(defaultSettings().widgets.weather).toBe(false);
  });
  it('formats temperatures and words', () => {
    expect(formatTemp(21.6, 'c')).toBe('22°');
    expect(formatTemp(0, 'f')).toBe('32°');
    expect(weatherWords(0)).toBe('Clear');
    expect(weatherWords(63)).toBe('Rain');
    expect(weatherWords(95)).toBe('Thunder');
  });
  it('lays out a month, Monday first', () => {
    const g = monthGrid(new Date(2026, 11, 15)); // December 2026 starts on a Tuesday
    expect(g[0]).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(g.flat().filter(Boolean)).toHaveLength(31);
    expect(g.every((w) => w.length === 7)).toBe(true);
  });
});

describe('settings with the new sections', () => {
  it('defaults round-trip and junk is repaired', () => {
    const s = normalizeSettings({ stopwatch: { laps: ['x', -1, 5] }, focus: { rounds: 99 }, alarm: { time: 99999, sound: 'siren' }, floating: { x: 'a' } });
    expect(s.stopwatch.laps).toEqual([5]);
    expect(s.focus.rounds).toBe(12);
    expect(s.alarm.time).toBe(24 * 60 - 1);
    expect(s.alarm.sound).toBe('chimes');
    expect(s.floating).toEqual({ enabled: false, x: null, y: null });
  });
});
