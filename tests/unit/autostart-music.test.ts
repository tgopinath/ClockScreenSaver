import { describe, expect, it } from 'vitest';
import {
  nextScheduledStart,
  normalizeAutoStart,
  normalizeNowPlaying,
  normalizeWidgets,
  nowPlayingToShow,
  parseNowPlayingLine,
  scheduleActive,
  scheduleEndsAt,
} from '../../src/shared/extras';
import { defaultSettings, normalizeSettings } from '../../src/shared/settings';

const at = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo - 1, d, h, mi);

describe('auto-start schedule', () => {
  const night = normalizeAutoStart({ schedule: true, from: 22 * 60, to: 7 * 60, days: [5] }); // Fridays 22:00–07:00

  it('is off by default and survives junk', () => {
    expect(defaultSettings().autoStart.schedule).toBe(false);
    const a = normalizeAutoStart({ schedule: 'yes', from: -5, to: 99999, days: [9, 1, 1, 'x'] });
    expect(a.schedule).toBe(false);
    expect(a.from).toBe(0);
    expect(a.to).toBe(24 * 60 - 1);
    expect(a.days).toEqual([1]);
    expect(normalizeSettings({}).autoStart.onPower).toBe(false);
  });

  it('covers the early morning after the start day when crossing midnight', () => {
    // 2026-12-18 is a Friday.
    expect(scheduleActive(night, at(2026, 12, 18, 21, 59))).toBe(false);
    expect(scheduleActive(night, at(2026, 12, 18, 22, 0))).toBe(true);
    expect(scheduleActive(night, at(2026, 12, 19, 3, 0))).toBe(true); // Saturday early hours
    expect(scheduleActive(night, at(2026, 12, 19, 7, 0))).toBe(false);
    expect(scheduleActive(night, at(2026, 12, 19, 22, 30))).toBe(false); // Saturday isn't a start day
  });

  it('handles same-day windows and empty day lists', () => {
    const lunch = normalizeAutoStart({ schedule: true, from: 12 * 60, to: 13 * 60 });
    expect(scheduleActive(lunch, at(2026, 12, 16, 12, 30))).toBe(true);
    expect(scheduleActive(lunch, at(2026, 12, 16, 13, 0))).toBe(false);
    expect(scheduleActive({ ...lunch, days: [] }, at(2026, 12, 16, 12, 30))).toBe(false);
    expect(scheduleActive({ ...lunch, schedule: false }, at(2026, 12, 16, 12, 30))).toBe(false);
  });

  it('finds the next start and the end of the current window', () => {
    const wed = at(2026, 12, 16, 9).getTime();
    expect(nextScheduledStart(night, wed)).toBe(at(2026, 12, 18, 22).getTime());
    expect(nextScheduledStart({ ...night, schedule: false }, wed)).toBeNull();
    expect(scheduleEndsAt(night, at(2026, 12, 18, 23).getTime())).toBe(at(2026, 12, 19, 7).getTime());
    expect(scheduleEndsAt(night, at(2026, 12, 19, 3).getTime())).toBe(at(2026, 12, 19, 7).getTime());
    expect(scheduleEndsAt(night, wed)).toBeNull();
  });
});

describe('now playing widget', () => {
  it('is off by default', () => {
    expect(normalizeWidgets(undefined).music).toBe(false);
  });

  it('parses the macOS AppleScript line', () => {
    expect(parseNowPlayingLine('Music\tplaying\tSo What\tMiles Davis\n')).toEqual({ title: 'So What', artist: 'Miles Davis', app: 'Music', playing: true });
    expect(parseNowPlayingLine('Spotify\tpaused\tSong\tBand')?.playing).toBe(false);
    expect(parseNowPlayingLine('')).toBeNull();
    expect(parseNowPlayingLine('Music\tplaying\t\t')).toBeNull();
  });

  it('parses the Windows media-controls JSON line', () => {
    const np = parseNowPlayingLine('{"app":"Spotify.exe","title":"Track","artist":"Artist","status":"Playing"}');
    expect(np).toEqual({ title: 'Track', artist: 'Artist', app: 'Spotify', playing: true });
    expect(parseNowPlayingLine('{"app":"Microsoft.ZuneMusic_8wekyb3d8bbwe!Microsoft.ZuneMusic","title":"A","artist":"B","status":"Paused"}'))
      .toEqual({ title: 'A', artist: 'B', app: 'Media Player', playing: false });
    expect(parseNowPlayingLine('{broken')).toBeNull();
  });

  it('only shows while the widget is on and music plays', () => {
    const w = { ...normalizeWidgets(undefined), music: true };
    const np = normalizeNowPlaying({ title: 'X', artist: 'Y', app: 'Music', playing: true });
    expect(nowPlayingToShow(w, np)).toEqual(np);
    expect(nowPlayingToShow({ ...w, music: false }, np)).toBeNull();
    expect(nowPlayingToShow(w, { ...np!, playing: false })).toBeNull();
    expect(nowPlayingToShow(w, null)).toBeNull();
    expect(normalizeNowPlaying({ title: 'x'.repeat(300) })?.title.length).toBe(120);
  });
});
