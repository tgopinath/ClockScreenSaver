import { getZonedParts } from '../lib/time';
import { timeToWords, WORD_GRID, wordGridState } from '../lib/words';
import { DateLine } from './DateLine';
import type { ClockProps } from './types';

export function WordClock({ now, settings }: ClockProps) {
  const p = getZonedParts(now);
  const { lit, extraMinutes } = wordGridState(p.hour, p.minute);
  const sentence = timeToWords(p.hour, p.minute);
  return (
    <div className="clock word-clock">
      <div className="word-grid" role="img" aria-label={sentence}>
        {WORD_GRID.map((row, r) =>
          row.split('').map((ch, c) => (
            <span key={`${r}-${c}`} className={lit.has(`${r}:${c}`) ? 'on' : ''}>
              {ch}
            </span>
          )),
        )}
      </div>
      <div className="word-dots" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <i key={i} className={i <= extraMinutes ? 'on' : ''} />
        ))}
      </div>
      <div className="word-sentence">{sentence}</div>
      <DateLine now={now} settings={settings} />
    </div>
  );
}
