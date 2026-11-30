import { formatDateLine, systemTimeZone, zoneAbbreviation } from '../lib/time';
import type { Settings } from '../../shared/settings';

/** Weekday / date / time zone line, each part controlled by the user's settings. */
export function DateLine({ now, settings, className }: { now: Date; settings: Settings; className?: string }) {
  const { showDate, showWeekday, showTimezone } = settings.clock;
  const text = formatDateLine(now, { weekday: showWeekday, date: showDate });
  const tz = showTimezone ? `${systemTimeZone().replace(/_/g, ' ')} · ${zoneAbbreviation(now)}` : '';
  if (!text && !tz) return null;
  return (
    <div className={`cs-dateline ${className ?? ''}`}>
      {text && <span>{text}</span>}
      {tz && <span className="cs-tz">{tz}</span>}
    </div>
  );
}
