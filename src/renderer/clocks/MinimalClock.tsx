import { clockDigits, getZonedParts } from '../lib/time';
import { DateLine } from './DateLine';
import type { ClockProps } from './types';

export function MinimalClock({ now, settings }: ClockProps) {
  const d = clockDigits(getZonedParts(now), settings.clock.hour12);
  return (
    <div className="clock minimal-clock">
      <div className="minimal-time">
        <span>{d.hours}</span>
        <span className="minimal-sep">:</span>
        <span>{d.minutes}</span>
        {settings.clock.showSeconds && (
          <>
            <span className="minimal-sep">:</span>
            <span className="minimal-sec">{d.seconds}</span>
          </>
        )}
        {d.period && <span className="minimal-period">{d.period}</span>}
      </div>
      <DateLine now={now} settings={settings} />
    </div>
  );
}
