import { clockDigits, formatDateLine, getZonedParts } from '../lib/time';
import type { ClockProps } from './types';

/**
 * Full-screen blocks: the screen is cut into rectangles that fill it edge to edge —
 * one for the hours, one for the minutes, and a strip with the date and a seconds bar.
 * Landscape screens put hours and minutes side by side; portrait screens stack them.
 */
export function BlocksClock({ now, settings }: ClockProps) {
  const p = getZonedParts(now);
  const d = clockDigits(p, settings.clock.hour12);
  const { showSeconds, showDate, showWeekday } = settings.clock;
  const date = formatDateLine(now, { weekday: showWeekday, date: showDate });
  const strip = showSeconds || !!date || !!d.period;
  return (
    <div className={`clock blocks-clock ${strip ? 'has-strip' : ''}`} aria-label={`${d.hours}:${d.minutes}${d.period ? ` ${d.period}` : ''}`}>
      <div className="blocks-tile blocks-hours">
        <span className="blocks-digits">{d.hours}</span>
        <span className="blocks-tag">hours</span>
      </div>
      <div className="blocks-tile blocks-minutes">
        <span className="blocks-digits">{d.minutes}</span>
        <span className="blocks-tag">minutes</span>
      </div>
      {strip && (
        <div className="blocks-strip">
          {(date || d.period) && (
            <div className="blocks-tile blocks-date">
              {d.period && <b>{d.period}</b>}
              {date && <span>{date}</span>}
            </div>
          )}
          {showSeconds && (
            <div className="blocks-tile blocks-seconds">
              <i style={{ width: `${((p.second + 1) / 60) * 100}%` }} />
              <span>{d.seconds}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
