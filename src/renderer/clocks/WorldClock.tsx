import { Moon, Sun } from 'lucide-react';
import { clockDigits, dayDelta, dayLabel, formatDifference, getZonedParts, offsetMinutes, systemTimeZone, zoneAbbreviation, zoneCityName } from '../lib/time';
import { DateLine } from './DateLine';
import type { ClockProps } from './types';

export function WorldClock({ now, settings }: ClockProps) {
  const cities = settings.worldClock.cities;
  const local = clockDigits(getZonedParts(now), settings.clock.hour12);
  const localOffset = offsetMinutes(now);
  const localZone = systemTimeZone();

  return (
    <div className="clock world-clock">
      <div className="world-local">
        <div className="world-local-label">Local · {zoneCityName(localZone)}</div>
        <div className="world-local-time">
          {local.hours}:{local.minutes}
          {settings.clock.showSeconds && <span className="world-sec">:{local.seconds}</span>}
          {local.period && <span className="world-period">{local.period}</span>}
        </div>
        <DateLine now={now} settings={settings} />
      </div>
      {cities.length === 0 ? (
        <div className="world-empty">Add cities in World Clock settings.</div>
      ) : (
        <div className={`world-grid n${Math.min(cities.length, 8)}`}>
          {cities.slice(0, 8).map((c) => {
            const p = getZonedParts(now, c.timeZone);
            const d = clockDigits(p, settings.clock.hour12);
            const diff = offsetMinutes(now, c.timeZone) - localOffset;
            const day = p.hour >= 6 && p.hour < 18;
            return (
              <div className="world-city" key={c.id}>
                <div className="world-city-head">
                  <span className="world-city-name">{c.name}</span>
                  {day ? <Sun className="world-icon" /> : <Moon className="world-icon" />}
                </div>
                <div className="world-city-time">
                  {d.hours}:{d.minutes}
                  {d.period && <span className="world-period">{d.period}</span>}
                </div>
                <div className="world-city-meta">
                  <span>{dayLabel(dayDelta(now, c.timeZone))}</span>
                  <span>{formatDifference(diff)}</span>
                  {settings.clock.showTimezone && <span>{zoneAbbreviation(now, c.timeZone)}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
