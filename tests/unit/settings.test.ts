import { describe, expect, it } from 'vitest';
import { CLOCK_STYLE_IDS, DEFAULT_STYLE_THEMES, defaultSettings, mergeSettings, normalizeSettings, setStyleOverridesPatch, setStyleThemePatch, styleTheme, THEME_IDS } from '../../src/shared/settings';

describe('settings', () => {
  it('defaults are already normalized', () => {
    expect(normalizeSettings(defaultSettings())).toEqual(defaultSettings());
  });
  it('defaults include the six required cities', () => {
    expect(defaultSettings().worldClock.cities.map((c) => c.name)).toEqual(['Chennai', 'London', 'New York', 'Tokyo', 'Singapore', 'Dubai']);
  });
  it('turns garbage into defaults', () => {
    for (const junk of [null, undefined, 42, 'x', [], { clock: 'nope' }]) expect(normalizeSettings(junk)).toEqual(defaultSettings());
  });
  it('rejects unknown enum values and clamps numbers', () => {
    const s = normalizeSettings({
      clockStyle: 'sundial',
      clock: { fontScale: 999, letterSpacing: -5, fontWeight: 432 },
      appearance: { styleThemes: { flip: 'nope' }, backgroundOpacity: 4, animationSpeed: 0 },
      screensaver: { idleMinutes: 7, mouseMoveThreshold: -1 },
    });
    expect(s.clockStyle).toBe('flip');
    expect(s.clock.fontScale).toBe(160);
    expect(s.clock.letterSpacing).toBe(-0.1);
    expect(s.clock.fontWeight).toBe(400);
    expect(s.appearance.styleThemes.flip).toBe('midnight-black');
    expect(s.appearance.backgroundOpacity).toBe(1);
    expect(s.appearance.animationSpeed).toBe(0.25);
    expect(s.screensaver.idleMinutes).toBe(5);
    expect(s.screensaver.mouseMoveThreshold).toBe(2);
  });
  it('accepts every style and theme id', () => {
    for (const id of CLOCK_STYLE_IDS) expect(normalizeSettings({ clockStyle: id }).clockStyle).toBe(id);
    for (const id of THEME_IDS) expect(normalizeSettings({ appearance: { styleThemes: { zen: id } } }).appearance.styleThemes.zen).toBe(id);
  });
  it('drops cities with invalid time zones and duplicates', () => {
    const s = normalizeSettings({
      worldClock: {
        cities: [
          { id: 'a', name: 'A', country: '', timeZone: 'Asia/Tokyo' },
          { id: 'a', name: 'A again', country: '', timeZone: 'Asia/Tokyo' },
          { id: 'b', name: 'B', country: '', timeZone: 'Mars/Olympus' },
        ],
      },
    });
    expect(s.worldClock.cities.map((c) => c.id)).toEqual(['a']);
  });
  it('every style has its own distinct default theme', () => {
    const themes = CLOCK_STYLE_IDS.map((id) => DEFAULT_STYLE_THEMES[id]);
    expect(new Set(themes).size).toBe(CLOCK_STYLE_IDS.length);
    const d = defaultSettings();
    expect(styleTheme(d, 'matrix').themeId).toBe('terminal-green');
    expect(styleTheme(d).themeId).toBe(DEFAULT_STYLE_THEMES[d.clockStyle]);
  });
  it('changing one style’s theme or colours leaves the others alone', () => {
    let s = mergeSettings(defaultSettings(), setStyleThemePatch('analog', 'cyberpunk'));
    expect(s.appearance.styleThemes.analog).toBe('cyberpunk');
    expect(s.appearance.styleThemes.flip).toBe('midnight-black');
    s = mergeSettings(s, setStyleOverridesPatch('analog', { text: '#ff0000' }));
    s = mergeSettings(s, setStyleOverridesPatch('analog', { accent: '#00ff00' }));
    expect(s.appearance.styleOverrides.analog).toEqual({ accent: '#00ff00' });
    expect(s.appearance.styleOverrides.flip).toEqual({});
    s = mergeSettings(s, setStyleThemePatch('analog', 'oled-black'));
    expect(s.appearance.styleOverrides.analog).toEqual({});
  });
  it('merges deeply but replaces arrays', () => {
    let s = mergeSettings(defaultSettings(), { clock: { hour12: true } });
    expect(s.clock.hour12).toBe(true);
    expect(s.clock.showSeconds).toBe(true);
    s = mergeSettings(s, { worldClock: { cities: [] } });
    expect(s.worldClock.cities).toEqual([]);
    expect(mergeSettings(s, setStyleOverridesPatch('flip', { text: 'red' })).appearance.styleOverrides.flip).toEqual({});
  });
});
