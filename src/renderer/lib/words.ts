/** Word clock: exact-minute sentences and a 5-minute letter grid. */

const NUMBERS = [
  'ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN',
  'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN', 'TWENTY',
];

export function numberToWords(n: number): string {
  if (n <= 20) return NUMBERS[n];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  const t = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY'][tens];
  return ones ? `${t}-${NUMBERS[ones]}` : t;
}

function hourWord(h: number): string {
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return NUMBERS[h12];
}

/** "IT IS TEN PAST THREE", "IT IS TWENTY-THREE MINUTES TO FOUR", "IT IS NOON"… */
export function timeToWords(hour: number, minute: number): string {
  if (minute === 0) {
    if (hour === 0) return 'IT IS MIDNIGHT';
    if (hour === 12) return 'IT IS NOON';
    return `IT IS ${hourWord(hour)} O’CLOCK`;
  }
  const past = minute <= 30;
  const m = past ? minute : 60 - minute;
  const target = hourWord(past ? hour : hour + 1);
  let phrase: string;
  if (m === 15) phrase = 'QUARTER';
  else if (m === 30) phrase = 'HALF';
  else if (m % 5 === 0) phrase = numberToWords(m);
  else phrase = `${numberToWords(m)} ${m === 1 ? 'MINUTE' : 'MINUTES'}`;
  return `IT IS ${phrase} ${past ? 'PAST' : 'TO'} ${target}`;
}

// ------------------------------------------------------------------ letter grid

export const WORD_GRID = [
  'ITKISAHALFX',
  'TENQUARTERZ',
  'TWENTYFIVEX',
  'PASTUTOWONE',
  'TWOTHREEKLM',
  'FOURFIVESIX',
  'SEVENEIGHTQ',
  'NINETENZOPW',
  'ELEVENLYRSA',
  'TWELVEHBDSQ',
  'AMZOCLOCKPM',
];

type Span = [row: number, start: number, end: number];

const W: Record<string, Span> = {
  IT: [0, 0, 1],
  IS: [0, 3, 4],
  HALF: [0, 6, 9],
  M_TEN: [1, 0, 2],
  QUARTER: [1, 3, 9],
  TWENTY: [2, 0, 5],
  M_FIVE: [2, 6, 9],
  PAST: [3, 0, 3],
  TO: [3, 5, 6],
  OCLOCK: [10, 3, 8],
};
const HOURS: Span[] = [
  [9, 0, 5], // TWELVE (index 0 → 12)
  [3, 8, 10], // ONE
  [4, 0, 2], // TWO
  [4, 3, 7], // THREE
  [5, 0, 3], // FOUR
  [5, 4, 7], // FIVE
  [5, 8, 10], // SIX
  [6, 0, 4], // SEVEN
  [6, 5, 9], // EIGHT
  [7, 0, 3], // NINE
  [7, 4, 6], // TEN
  [8, 0, 5], // ELEVEN
];

/** Lit cells ("row:col") for the grid, using 5-minute steps, plus the 0–4 leftover minutes. */
export function wordGridState(hour: number, minute: number): { lit: Set<string>; words: string[]; extraMinutes: number } {
  const five = Math.floor(minute / 5) * 5;
  const spans: Span[] = [W.IT, W.IS];
  let h = hour;
  if (five === 0) spans.push(W.OCLOCK);
  else {
    const past = five <= 30;
    const m = past ? five : 60 - five;
    if (m === 5) spans.push(W.M_FIVE);
    else if (m === 10) spans.push(W.M_TEN);
    else if (m === 15) spans.push(W.QUARTER);
    else if (m === 20) spans.push(W.TWENTY);
    else if (m === 25) spans.push(W.TWENTY, W.M_FIVE);
    else if (m === 30) spans.push(W.HALF);
    spans.push(past ? W.PAST : W.TO);
    if (!past) h += 1;
  }
  spans.push(HOURS[h % 12]);
  const lit = new Set<string>();
  for (const [r, s, e] of spans) for (let c = s; c <= e; c++) lit.add(`${r}:${c}`);
  // Words in reading order (row, then column).
  const words = [...spans].sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([r, s, e]) => WORD_GRID[r].slice(s, e + 1));
  return { lit, words, extraMinutes: minute - five };
}
