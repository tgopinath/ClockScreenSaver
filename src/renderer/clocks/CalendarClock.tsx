import { clockDigits, daysInMonth, getZonedParts, isoWeek, systemTimeZone, zoneAbbreviation } from '../lib/time';
import type { ClockProps } from './types';

/** First day of week from the locale where the browser exposes it; Monday otherwise. */
function firstDayOfWeek(): number {
  try {
    const loc = new Intl.Locale(navigator.language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const info = loc.getWeekInfo?.() ?? loc.weekInfo;
    if (info) return info.firstDay % 7; // 7 = Sunday → 0
  } catch {
    /* fall through */
  }
  return 1;
}

export function CalendarClock({ now, settings }: ClockProps) {
  const p = getZonedParts(now);
  const d = clockDigits(p, settings.clock.hour12);
  const first = firstDayOfWeek();
  const startDow = new Date(Date.UTC(p.year, p.month - 1, 1)).getUTCDay();
  const lead = (startDow - first + 7) % 7;
  const total = daysInMonth(p.year, p.month);
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'narrow', timeZone: 'UTC' });
  const heads = Array.from({ length: 7 }, (_, i) => weekdayFmt.format(new Date(Date.UTC(2024, 0, 7 + ((first + i) % 7)))));
  const monthName = new Intl.DateTimeFormat(undefined, { month: 'long' }).format(now);
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(now);
  const dayOfYear = Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(p.year, 0, 1)) / 86_400_000) + 1;

  return (
    <div className="clock calendar-clock">
      <div className="cal-left">
        <div className="cal-time">
          {d.hours}:{d.minutes}
          {settings.clock.showSeconds && <span className="cal-sec">{d.seconds}</span>}
          {d.period && <span className="cal-period">{d.period}</span>}
        </div>
        {settings.clock.showWeekday && <div className="cal-weekday">{weekday}</div>}
        {settings.clock.showDate && (
          <div className="cal-date">
            <span className="cal-day">{p.day}</span>
            <span>
              {monthName} {p.year}
            </span>
          </div>
        )}
        <div className="cal-meta">
          <span>Week {isoWeek(p.year, p.month, p.day)}</span>
          <span>Day {dayOfYear}</span>
          {settings.clock.showTimezone && <span>{`${systemTimeZone().replace(/_/g, ' ')} · ${zoneAbbreviation(now)}`}</span>}
        </div>
      </div>
      <div className="cal-month">
        <div className="cal-month-title">
          {monthName} <span>{p.year}</span>
        </div>
        <div className="cal-grid">
          {heads.map((h, i) => (
            <span key={`h${i}`} className="cal-head">
              {h}
            </span>
          ))}
          {cells.map((c, i) => (
            <span key={i} className={c === p.day ? 'cal-cell today' : c ? 'cal-cell' : 'cal-cell empty'}>
              {c ?? ''}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
