import { RefreshCw, Search } from 'lucide-react';
import { useState } from 'react';
import { formatTemp, weatherWords, type WeatherPlace } from '../../shared/extras';
import { PreviewFrame } from '../components/PreviewFrame';
import { Button, Card, PageHeader, Row, Segmented, Toggle } from '../components/ui';
import { useSettings } from '../hooks/useSettings';
import { api, inDesktopApp } from '../lib/api';

export function WidgetsPage() {
  const { settings, update } = useSettings();
  const w = settings.widgets;
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<WeatherPlace[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const search = async () => {
    setBusy(true);
    setNote('');
    const r = await api.searchWeatherPlaces(query).catch(() => []);
    setResults(r);
    if (!r.length) setNote(inDesktopApp ? 'No places found, or no internet connection.' : 'Weather works in the desktop app.');
    setBusy(false);
  };
  const choose = async (p: WeatherPlace) => {
    update({ widgets: { weatherPlace: p, weatherNow: null } });
    setResults(null);
    setQuery('');
    setBusy(true);
    const now = await api.refreshWeather();
    setNote(now ? '' : "Couldn't get the weather. It will try again in a few minutes.");
    setBusy(false);
  };
  const refresh = async () => {
    setBusy(true);
    const now = await api.refreshWeather();
    setNote(now ? '' : "Couldn't get the weather. Check your internet connection.");
    setBusy(false);
  };

  return (
    <div className="page">
      <PageHeader title="Widgets" subtitle="Add a calendar, the song that's playing or the weather beside your clock, or keep a small clock on top of your other windows." />

      <div className="two-col">
        <div className="stack">
          <Card title="On the clock">
            <PreviewFrame settings={settings} preview={false} className="widgets-preview" />
            <Row label="Calendar" hint="This month, with today marked">
              <Toggle label="Calendar widget" checked={w.calendar} onChange={(v) => update({ widgets: { calendar: v } })} />
            </Row>
            <Row
              label="Now playing"
              hint={
                inDesktopApp
                  ? 'The song and artist while music plays. Mac: Music and Spotify (macOS asks once to let it read them). Windows: any app that shows in the media controls.'
                  : 'Shows the song while music plays (desktop app and phones).'
              }
            >
              <Toggle label="Now playing widget" checked={w.music} onChange={(v) => update({ widgets: { music: v } })} />
            </Row>
            <Row label="Weather" hint="Optional, and the only feature that uses the internet">
              <Toggle label="Weather widget" checked={w.weather} onChange={(v) => update({ widgets: { weather: v } })} />
            </Row>
          </Card>

          <Card title="Floating clock">
            <Row label="Keep a small clock on top" hint={inDesktopApp ? 'Stays above other windows. Drag it anywhere; point at it to close it.' : 'Available in the desktop app.'}>
              <Toggle label="Floating clock" checked={settings.floating.enabled} disabled={!inDesktopApp} onChange={(v) => update({ floating: { enabled: v } })} />
            </Row>
          </Card>
        </div>

        <Card title="Weather" subtitle="From Open-Meteo, free and without an account.">
          {!w.weather ? (
            <p className="muted">
              Weather is off. Clock Screen Saver works fully offline; turn weather on only if you want it. When on, the place you pick (not your location) is sent to Open-Meteo every 30 minutes. Nothing else leaves this computer.
            </p>
          ) : (
            <>
              {w.weatherPlace ? (
                <div className="weather-now">
                  {w.weatherNow ? (
                    <>
                      <b className="weather-temp">{formatTemp(w.weatherNow.temperatureC, w.weatherUnit)}</b>
                      <div>
                        <div>
                          {weatherWords(w.weatherNow.code)} in {w.weatherPlace.name}
                        </div>
                        <small className="muted">
                          Updated {new Date(w.weatherNow.fetchedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: settings.clock.hour12 })}
                        </small>
                      </div>
                    </>
                  ) : (
                    <div>{w.weatherPlace.name}: no reading yet</div>
                  )}
                  <Button icon={<RefreshCw size={14} />} title="Refresh weather" disabled={busy} onClick={() => void refresh()} />
                </div>
              ) : (
                <p className="muted">Pick a place to show its weather.</p>
              )}
              <form
                className="place-search"
                onSubmit={(e) => {
                  e.preventDefault();
                  void search();
                }}
              >
                <input type="search" value={query} placeholder="Town or city" aria-label="Weather place" onChange={(e) => setQuery(e.target.value)} />
                <Button type="submit" icon={<Search size={14} />} disabled={busy || query.trim().length < 2}>
                  Find
                </Button>
              </form>
              {results && results.length > 0 && (
                <ul className="place-results" aria-label="Places">
                  {results.map((p) => (
                    <li key={`${p.latitude},${p.longitude}`}>
                      <button type="button" onClick={() => void choose(p)}>
                        {p.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {note && (
                <p className="muted small" role="status">
                  {note}
                </p>
              )}
              <Row label="Units">
                <Segmented<'c' | 'f'>
                  label="Temperature units"
                  value={w.weatherUnit}
                  options={[
                    { value: 'c', label: '°C' },
                    { value: 'f', label: '°F' },
                  ]}
                  onChange={(v) => update({ widgets: { weatherUnit: v } })}
                />
              </Row>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
