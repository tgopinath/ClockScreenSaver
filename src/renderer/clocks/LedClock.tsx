import { clockDigits, getZonedParts, systemTimeZone } from '../lib/time';
import type { ClockProps } from './types';

type Seg = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g';
const T = 9; // segment thickness
const G = 2; // gap between segments

function hseg(x1: number, x2: number, y: number) {
  const h = T / 2;
  return `${x1},${y} ${x1 + h},${y - h} ${x2 - h},${y - h} ${x2},${y} ${x2 - h},${y + h} ${x1 + h},${y + h}`;
}
function vseg(x: number, y1: number, y2: number) {
  const h = T / 2;
  return `${x},${y1} ${x + h},${y1 + h} ${x + h},${y2 - h} ${x},${y2} ${x - h},${y2 - h} ${x - h},${y1 + h}`;
}

const SEGMENTS: Record<Seg, string> = {
  a: hseg(6 + G, 54 - G, 6),
  b: vseg(54, 6 + G, 50 - G),
  c: vseg(54, 50 + G, 94 - G),
  d: hseg(6 + G, 54 - G, 94),
  e: vseg(6, 50 + G, 94 - G),
  f: vseg(6, 6 + G, 50 - G),
  g: hseg(6 + G, 54 - G, 50),
};

export const DIGIT_SEGMENTS: Record<string, Seg[]> = {
  '0': ['a', 'b', 'c', 'd', 'e', 'f'],
  '1': ['b', 'c'],
  '2': ['a', 'b', 'g', 'e', 'd'],
  '3': ['a', 'b', 'g', 'c', 'd'],
  '4': ['f', 'g', 'b', 'c'],
  '5': ['a', 'f', 'g', 'c', 'd'],
  '6': ['a', 'f', 'g', 'e', 'd', 'c'],
  '7': ['a', 'b', 'c'],
  '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  '9': ['a', 'b', 'c', 'd', 'f', 'g'],
  ' ': [],
};

function SevenSeg({ ch }: { ch: string }) {
  const on = new Set(DIGIT_SEGMENTS[ch] ?? []);
  return (
    <svg className="led-digit" viewBox="-2 0 64 100" aria-hidden>
      {(Object.keys(SEGMENTS) as Seg[]).map((s) => (
        <polygon key={s} points={SEGMENTS[s]} className={on.has(s) ? 'on' : 'off'} />
      ))}
    </svg>
  );
}

function Colon({ lit }: { lit: boolean }) {
  return (
    <svg className={`led-colon ${lit ? 'on' : 'off'}`} viewBox="0 0 20 100" aria-hidden>
      <circle cx="10" cy="32" r="5.5" />
      <circle cx="10" cy="68" r="5.5" />
    </svg>
  );
}

export function LedClock({ now, settings }: ClockProps) {
  const p = getZonedParts(now);
  const d = clockDigits(p, settings.clock.hour12);
  const blink = p.second % 2 === 0;
  const chars = d.hours.padStart(2, ' ');
  const label = `${d.hours}:${d.minutes}${settings.clock.showSeconds ? `:${d.seconds}` : ''} ${d.period ?? ''}`;
  const date = new Intl.DateTimeFormat(undefined, {
    weekday: settings.clock.showWeekday ? 'short' : undefined,
    day: settings.clock.showDate ? '2-digit' : undefined,
    month: settings.clock.showDate ? 'short' : undefined,
    year: settings.clock.showDate ? 'numeric' : undefined,
  });
  const showDate = settings.clock.showDate || settings.clock.showWeekday;

  return (
    <div className="clock led-clock" role="img" aria-label={label}>
      <div className="led-panel">
        <div className="led-row">
          {chars.split('').map((c, i) => (
            <SevenSeg key={`h${i}`} ch={c} />
          ))}
          <Colon lit={blink} />
          {d.minutes.split('').map((c, i) => (
            <SevenSeg key={`m${i}`} ch={c} />
          ))}
          {settings.clock.showSeconds && (
            <div className="led-seconds">
              {d.seconds.split('').map((c, i) => (
                <SevenSeg key={`s${i}`} ch={c} />
              ))}
            </div>
          )}
          {settings.clock.hour12 && (
            <div className="led-ampm">
              <span className={d.period === 'AM' ? 'on' : ''}>AM</span>
              <span className={d.period === 'PM' ? 'on' : ''}>PM</span>
            </div>
          )}
        </div>
        {(showDate || settings.clock.showTimezone) && (
          <div className="led-date">
            {showDate && <span>{date.format(now).toUpperCase()}</span>}
            {settings.clock.showTimezone && <span>{systemTimeZone().toUpperCase()}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
