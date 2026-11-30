import { describe, expect, it } from 'vitest';
import { isColor, THEME_IDS } from '../../src/shared/settings';
import { contrastRatio, resolveColors, THEMES } from '../../src/renderer/lib/themes';

describe('themes', () => {
  it('ships all 15 required themes', () => {
    expect(THEMES.map((t) => t.id).sort()).toEqual([...THEME_IDS].sort());
    expect(THEMES).toHaveLength(15);
  });
  it('every colour is a valid hex colour', () => {
    for (const t of THEMES) {
      const c = t.colors;
      for (const v of [c.background, c.text, c.accent, c.muted, c.gradient.from, c.gradient.to]) expect(isColor(v), `${t.id} ${v}`).toBe(true);
    }
  });
  it('time text is readable on every theme background', () => {
    for (const t of THEMES) {
      const bgs = t.colors.gradient.enabled ? [t.colors.gradient.from, t.colors.gradient.to] : [t.colors.background];
      for (const bg of bgs) expect(contrastRatio(t.colors.text, bg), `${t.id} on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });
  it('switching theme changes resolved colours; overrides win', () => {
    expect(resolveColors('neon-blue', {}).text).not.toBe(resolveColors('pure-white', {}).text);
    expect(resolveColors('neon-blue', { text: '#123456' }).text).toBe('#123456');
    expect(resolveColors('neon-blue', { text: '#123456' }).background).toBe(resolveColors('neon-blue', {}).background);
  });
});
