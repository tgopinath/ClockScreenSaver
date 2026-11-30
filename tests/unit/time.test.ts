import { describe, expect, it } from 'vitest';
import { canonicalZone, clockDigits, dayDelta, formatDifference, formatOffset, getZonedParts, isoWeek, offsetMinutes, zonedTimeToInstant } from '../../src/renderer/lib/time';

const at = (iso: string) => new Date(iso);

describe('clock accuracy', () => {
  it('system-zone parts match the Date object exactly', () => {
    const d = new Date();
    const p = getZonedParts(d);
    expect([p.year, p.month, p.day, p.hour, p.minute, p.second, p.weekday]).toEqual([
      d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getDay(),
    ]);
  });
  it('converts a known instant into several zones', () => {
    const d = at('2026-11-30T06:00:00Z');
    expect(getZonedParts(d, 'Asia/Kolkata')).toMatchObject({ hour: 11, minute: 30, day: 30 });
    expect(getZonedParts(d, 'Asia/Tokyo')).toMatchObject({ hour: 15, minute: 0 });
    expect(getZonedParts(d, 'America/New_York')).toMatchObject({ hour: 1, minute: 0, day: 30 });
    expect(getZonedParts(at('2026-11-30T03:00:00Z'), 'America/Los_Angeles')).toMatchObject({ hour: 19, day: 29 });
  });
  it('midnight is hour 0, not 24', () => {
    expect(getZonedParts(at('2026-01-01T00:00:00Z'), 'UTC').hour).toBe(0);
  });
});

describe('12/24-hour formatting', () => {
  const t = (hour: number, minute = 5, second = 9) => ({ hour, minute, second });
  it('24-hour pads', () => {
    expect(clockDigits(t(0), false)).toEqual({ hours: '00', minutes: '05', seconds: '09', period: null });
    expect(clockDigits(t(23), false).hours).toBe('23');
  });
  it('12-hour maps 0→12 AM, 12→12 PM, 13→1 PM', () => {
    expect(clockDigits(t(0), true)).toMatchObject({ hours: '12', period: 'AM' });
    expect(clockDigits(t(11), true)).toMatchObject({ hours: '11', period: 'AM' });
    expect(clockDigits(t(12), true)).toMatchObject({ hours: '12', period: 'PM' });
    expect(clockDigits(t(13), true)).toMatchObject({ hours: '1', period: 'PM' });
  });
});

describe('time zones and DST', () => {
  it('fixed offsets', () => {
    expect(offsetMinutes(at('2026-06-01T00:00:00Z'), 'Asia/Kolkata')).toBe(330);
    expect(offsetMinutes(at('2026-06-01T00:00:00Z'), 'Asia/Kathmandu')).toBe(345);
    expect(offsetMinutes(at('2026-06-01T00:00:00Z'), 'Asia/Dubai')).toBe(240);
  });
  it('New York and London change with daylight saving', () => {
    expect(offsetMinutes(at('2026-01-15T12:00:00Z'), 'America/New_York')).toBe(-300);
    expect(offsetMinutes(at('2026-07-15T12:00:00Z'), 'America/New_York')).toBe(-240);
    expect(offsetMinutes(at('2026-01-15T12:00:00Z'), 'Europe/London')).toBe(0);
    expect(offsetMinutes(at('2026-07-15T12:00:00Z'), 'Europe/London')).toBe(60);
    // Southern hemisphere runs the other way.
    expect(offsetMinutes(at('2026-01-15T12:00:00Z'), 'Australia/Sydney')).toBe(660);
    expect(offsetMinutes(at('2026-07-15T12:00:00Z'), 'Australia/Sydney')).toBe(600);
  });
  it('switches at the exact US transition instant (2026-03-08 07:00 UTC)', () => {
    expect(offsetMinutes(at('2026-03-08T06:59:59Z'), 'America/New_York')).toBe(-300);
    expect(offsetMinutes(at('2026-03-08T07:00:00Z'), 'America/New_York')).toBe(-240);
  });
  it('formats offsets and differences', () => {
    expect(formatOffset(330)).toBe('GMT+5:30');
    expect(formatOffset(-300)).toBe('GMT−5');
    expect(formatDifference(0)).toBe('Same time');
    expect(formatDifference(-630)).toBe('−10h 30m');
    expect(formatDifference(45)).toBe('+45m');
  });
  it('day relationship across the date line', () => {
    const d = at('2026-11-30T20:00:00Z');
    expect(dayDelta(d, 'Asia/Tokyo', 'America/New_York')).toBe(1);
    expect(dayDelta(d, 'America/New_York', 'Asia/Tokyo')).toBe(-1);
    expect(dayDelta(d, 'Europe/London', 'Europe/London')).toBe(0);
  });
  it('wall time → instant (compare slider)', () => {
    const i = zonedTimeToInstant({ year: 2026, month: 7, day: 1, hour: 9, minute: 0 }, 'America/New_York');
    expect(i.toISOString()).toBe('2026-07-01T13:00:00.000Z');
    const j = zonedTimeToInstant({ year: 2026, month: 1, day: 1, hour: 9, minute: 0 }, 'America/New_York');
    expect(j.toISOString()).toBe('2026-01-01T14:00:00.000Z');
  });
  it('legacy zone names are canonicalized', () => {
    expect(canonicalZone('Asia/Calcutta')).toBe('Asia/Kolkata');
    expect(canonicalZone('Europe/Paris')).toBe('Europe/Paris');
  });
  it('ISO week numbers', () => {
    expect(isoWeek(2026, 1, 1)).toBe(1);
    expect(isoWeek(2021, 1, 3)).toBe(53);
    expect(isoWeek(2026, 11, 30)).toBe(49);
  });
});
