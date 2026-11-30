import { clockDigits, getZonedParts } from '../lib/time';
import { DateLine } from './DateLine';
import type { ClockProps } from './types';

/** Just the time, breathing slowly over a soft drifting light. */
export function ZenClock({ now, settings, reducedMotion }: ClockProps) {
  const p = getZonedParts(now);
  const d = clockDigits(p, settings.clock.hour12);
  return (
    <>
      <div className={`zen-light ${reducedMotion ? 'still' : ''}`} aria-hidden>
        <i />
        <i />
      </div>
      <div className={`clock zen-clock ${reducedMotion ? 'still' : ''}`}>
        <div className="zen-time">
          {d.hours}
          <span className="zen-colon">:</span>
          {d.minutes}
          {d.period && <span className="zen-period">{d.period.toLowerCase()}</span>}
        </div>
        {settings.clock.showSeconds && (
          <div className="zen-progress" aria-hidden>
            <i style={{ transform: `scaleX(${(p.second + 1) / 60})` }} />
          </div>
        )}
        <DateLine now={now} settings={settings} />
      </div>
    </>
  );
}
