import { clockDigits, getZonedParts } from '../lib/time';
import { DateLine } from './DateLine';
import type { ClockProps } from './types';

/** Each digit slides up when it changes (keyed by value so React remounts it). */
function Digits({ value }: { value: string }) {
  return (
    <span className="modern-digits">
      {value.split('').map((ch, i) => (
        <span className="modern-digit" key={`${i}-${ch}`}>
          {ch}
        </span>
      ))}
    </span>
  );
}

export function ModernClock({ now, settings, reducedMotion }: ClockProps) {
  const d = clockDigits(getZonedParts(now), settings.clock.hour12);
  return (
    <div className={`clock modern-clock ${reducedMotion ? 'no-motion' : ''}`}>
      <div className="modern-aura" aria-hidden />
      <div className="modern-main">
        <Digits value={d.hours} />
        <span className="modern-colon">:</span>
        <Digits value={d.minutes} />
        <div className="modern-side">
          {settings.clock.showSeconds && (
            <span className="modern-sec">
              <Digits value={d.seconds} />
            </span>
          )}
          {d.period && <span className="modern-period">{d.period}</span>}
        </div>
      </div>
      <DateLine now={now} settings={settings} />
    </div>
  );
}
