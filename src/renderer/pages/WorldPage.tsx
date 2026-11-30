import { ArrowDown, ArrowUp, GripVertical, Plus, RotateCcw, Search, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { PageId } from '../../shared/ipc';
import type { City } from '../../shared/settings';
import { PreviewFrame } from '../components/PreviewFrame';
import { Button, Card, PageHeader, Select } from '../components/ui';
import { useNow } from '../hooks/useNow';
import { useSettings } from '../hooks/useSettings';
import { searchCities } from '../lib/cities';
import {
  clockDigits,
  dayDelta,
  dayLabel,
  formatDifference,
  formatOffset,
  getZonedParts,
  offsetMinutes,
  systemTimeZone,
  zonedTimeToInstant,
  zoneAbbreviation,
  zoneCityName,
} from '../lib/time';

const MAX_CITIES = 24;

/** "EST (GMT−5)", or just "GMT+5:30" when the OS has no abbreviation for the zone. */
function zoneLabel(now: Date, tz: string) {
  const abbr = zoneAbbreviation(now, tz);
  const off = formatOffset(offsetMinutes(now, tz));
  return !abbr || abbr.replace('-', '−') === off || abbr === off ? off : `${abbr} (${off})`;
}

function CitySearch({ existing, onAdd }: { existing: City[]; onAdd: (c: City) => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const results = useMemo(() => (q.trim() ? searchCities(q, 10) : []), [q]);
  const taken = new Set(existing.map((c) => c.id));
  const add = (c: City) => {
    if (taken.has(c.id)) return;
    onAdd(c);
    setQ('');
    setOpen(false);
  };
  return (
    <div className="city-search">
      <div className="search-box">
        <Search size={15} />
        <input
          placeholder="Search a city, country or time zone…"
          aria-label="Search cities"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setHi(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setHi((h) => Math.min(h + 1, results.length - 1));
            else if (e.key === 'ArrowUp') setHi((h) => Math.max(h - 1, 0));
            else if (e.key === 'Enter' && results[hi]) add(results[hi]);
            else if (e.key === 'Escape') setOpen(false);
          }}
        />
      </div>
      {open && results.length > 0 && (
        <ul className="search-results" role="listbox">
          {results.map((c, i) => (
            <li key={c.id} role="option" aria-selected={i === hi}>
              <button
                className={i === hi ? 'hi' : ''}
                disabled={taken.has(c.id)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => add(c)}
              >
                <span>
                  <strong>{c.name}</strong> <span className="muted">{c.country}</span>
                </span>
                <span className="muted small">{taken.has(c.id) ? 'Added' : `${c.timeZone} · ${formatOffset(offsetMinutes(new Date(), c.timeZone))}`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function HourStrip({ timeZone, instant }: { timeZone: string; instant: Date }) {
  const p = getZonedParts(instant, timeZone);
  const pos = ((p.hour * 60 + p.minute) / 1440) * 100;
  return (
    <div className="hour-strip" aria-hidden>
      {Array.from({ length: 24 }, (_, h) => (
        <i key={h} className={h >= 9 && h < 18 ? 'work' : h >= 7 && h < 22 ? 'day' : 'night'} />
      ))}
      <b style={{ left: `${pos}%` }} />
    </div>
  );
}

export function WorldPage({ go }: { go: (p: PageId) => void }) {
  const { settings, update } = useSettings();
  const now = useNow();
  const cities = settings.worldClock.cities;
  const [refId, setRefId] = useState<string>('local');
  const [minutes, setMinutes] = useState<number | null>(null);
  const dragIndex = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const setCities = (next: City[]) => update({ worldClock: { cities: next } });
  const move = (from: number, to: number) => {
    if (to < 0 || to >= cities.length || from === to) return;
    const next = [...cities];
    const [c] = next.splice(from, 1);
    next.splice(to, 0, c);
    setCities(next);
  };

  const refZone = refId === 'local' ? undefined : cities.find((c) => c.id === refId)?.timeZone;
  const refParts = getZonedParts(now, refZone);
  const sliderValue = minutes ?? refParts.hour * 60 + refParts.minute;
  const instant =
    minutes === null
      ? now
      : zonedTimeToInstant({ year: refParts.year, month: refParts.month, day: refParts.day, hour: Math.floor(minutes / 60), minute: minutes % 60 }, refZone);
  const refOffset = offsetMinutes(instant, refZone);
  const fmt = (d: Date, tz?: string) => {
    const x = clockDigits(getZonedParts(d, tz), settings.clock.hour12);
    return `${x.hours}:${x.minutes}${x.period ? ` ${x.period}` : ''}`;
  };

  return (
    <div className="page">
      <PageHeader
        title="World Clock"
        subtitle="Cities shown by the World Clock style. Daylight saving is handled by your system's time zone database."
        actions={
          settings.clockStyle !== 'world' ? (
            <Button onClick={() => update({ clockStyle: 'world' })}>Use World Clock style</Button>
          ) : (
            <Button onClick={() => go('styles')}>Clock styles</Button>
          )
        }
      />
      <div className="world-layout">
        <Card title="Your cities" subtitle={`${cities.length} of ${MAX_CITIES} · the screensaver shows the first 8 · drag to reorder`}>
          {cities.length < MAX_CITIES && <CitySearch existing={cities} onAdd={(c) => setCities([...cities, c])} />}
          <ul className="city-list">
            {cities.map((c, i) => {
              const off = offsetMinutes(now, c.timeZone);
              return (
                <li
                  key={c.id}
                  className={`city-row ${dragOver === i ? 'drag-over' : ''}`}
                  draggable
                  onDragStart={(e) => {
                    dragIndex.current = i;
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(i);
                  }}
                  onDragLeave={() => setDragOver((v) => (v === i ? null : v))}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex.current !== null) move(dragIndex.current, i);
                    dragIndex.current = null;
                    setDragOver(null);
                  }}
                  onDragEnd={() => setDragOver(null)}
                >
                  <GripVertical size={16} className="grip" />
                  <div className="city-info">
                    <div className="city-name">{c.name}</div>
                    <div className="muted small">
                      {c.country ? `${c.country} · ` : ''}
                      {zoneLabel(now, c.timeZone)}
                    </div>
                  </div>
                  <div className="city-time">
                    <div>{fmt(now, c.timeZone)}</div>
                    <div className="muted small">
                      {dayLabel(dayDelta(now, c.timeZone))} · {formatDifference(off - offsetMinutes(now))}
                    </div>
                  </div>
                  <div className="city-actions">
                    <button className="icon-btn" aria-label={`Move ${c.name} up`} title="Move up" disabled={i === 0} onClick={() => move(i, i - 1)}>
                      <ArrowUp size={14} />
                    </button>
                    <button className="icon-btn" aria-label={`Move ${c.name} down`} title="Move down" disabled={i === cities.length - 1} onClick={() => move(i, i + 1)}>
                      <ArrowDown size={14} />
                    </button>
                    <button className="icon-btn danger" aria-label={`Remove ${c.name}`} title="Remove" onClick={() => setCities(cities.filter((x) => x.id !== c.id))}>
                      <X size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
            {cities.length === 0 && (
              <li className="empty">
                <Plus size={16} /> Search above to add your first city.
              </li>
            )}
          </ul>
        </Card>

        <div className="world-side">
          <Card
            title="Compare time zones"
            subtitle="Slide to see the same moment everywhere."
            actions={
              minutes !== null && (
                <Button variant="ghost" icon={<RotateCcw size={14} />} onClick={() => setMinutes(null)}>
                  Now
                </Button>
              )
            }
          >
            <div className="compare-head">
              <Select
                label="Reference city"
                value={refId}
                options={[
                  { value: 'local', label: `Local (${zoneCityName(systemTimeZone())})` },
                  ...cities.map((c) => ({ value: c.id, label: c.name })),
                ]}
                onChange={(v) => {
                  setRefId(v);
                  setMinutes(null);
                }}
              />
              <div className="compare-time">{fmt(instant, refZone)}</div>
            </div>
            <input
              className="compare-slider"
              type="range"
              aria-label="Compare time"
              min={0}
              max={1425}
              step={15}
              value={sliderValue - (sliderValue % 15)}
              style={{ ['--pct' as string]: `${(sliderValue / 1425) * 100}%` }}
              onChange={(e) => setMinutes(Number(e.target.value))}
            />
            <ul className="compare-list">
              {cities.map((c) => {
                const p = getZonedParts(instant, c.timeZone);
                const working = p.hour >= 9 && p.hour < 18;
                return (
                  <li key={c.id}>
                    <div className="compare-city">
                      <span>{c.name}</span>
                      <span className="muted small">
                        {formatDifference(offsetMinutes(instant, c.timeZone) - refOffset)} · {dayLabel(dayDelta(instant, c.timeZone, refZone))}
                      </span>
                    </div>
                    <HourStrip timeZone={c.timeZone} instant={instant} />
                    <div className={`compare-value ${working ? 'work' : ''}`}>{fmt(instant, c.timeZone)}</div>
                  </li>
                );
              })}
            </ul>
            <div className="legend muted small">
              <i className="work" /> 9:00–18:00 <i className="day" /> daytime <i className="night" /> night
            </div>
          </Card>
          <PreviewFrame settings={settings} styleId="world" />
        </div>
      </div>
    </div>
  );
}
