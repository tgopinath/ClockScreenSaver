import { describe, expect, it } from 'vitest';
import { timeToWords, WORD_GRID, wordGridState } from '../../src/renderer/lib/words';

describe('word clock sentences', () => {
  it.each([
    [15, 10, 'IT IS TEN PAST THREE'],
    [15, 0, 'IT IS THREE O’CLOCK'],
    [15, 15, 'IT IS QUARTER PAST THREE'],
    [15, 30, 'IT IS HALF PAST THREE'],
    [15, 45, 'IT IS QUARTER TO FOUR'],
    [15, 37, 'IT IS TWENTY-THREE MINUTES TO FOUR'],
    [9, 1, 'IT IS ONE MINUTE PAST NINE'],
    [23, 55, 'IT IS FIVE TO TWELVE'],
    [0, 0, 'IT IS MIDNIGHT'],
    [12, 0, 'IT IS NOON'],
  ])('%i:%i → %s', (h, m, s) => expect(timeToWords(h, m)).toBe(s));
});

describe('word clock grid', () => {
  it('grid is 11×11', () => {
    expect(WORD_GRID).toHaveLength(11);
    for (const row of WORD_GRID) expect(row).toHaveLength(11);
  });
  it.each([
    [15, 10, 'IT IS TEN PAST THREE'],
    [15, 40, 'IT IS TWENTY TO FOUR'],
    [15, 25, 'IT IS TWENTY FIVE PAST THREE'],
    [11, 55, 'IT IS FIVE TO TWELVE'],
    [12, 0, 'IT IS TWELVE OCLOCK'],
    [7, 30, 'IT IS HALF PAST SEVEN'],
  ])('%i:%i lights %s', (h, m, s) => expect(wordGridState(h, m).words.join(' ')).toBe(s));
  it('leftover minutes become dots', () => {
    expect(wordGridState(15, 13).extraMinutes).toBe(3);
    expect(wordGridState(15, 15).extraMinutes).toBe(0);
  });
  it('lit cells are exactly the cells of the listed words', () => {
    const { lit, words } = wordGridState(15, 25);
    expect(lit.size).toBe(words.join('').length);
  });
  it('every minute of the day lights IT IS plus an hour word', () => {
    for (let t = 0; t < 1440; t++) {
      const phrase = wordGridState(Math.floor(t / 60), t % 60).words.join(' ');
      expect(phrase.startsWith('IT IS ')).toBe(true);
      expect(phrase.split(' ').length).toBeGreaterThanOrEqual(4);
    }
  });
});
