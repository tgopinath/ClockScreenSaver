import { AMBIENT_NAMES, AMBIENT_SOUNDS, ambientNow, nightActive, type AmbientSound, type NightSettings } from '../../shared/extras';
import { MINUTE } from '../../shared/timer';
import { PreviewFrame } from '../components/PreviewFrame';
import { Card, PageHeader, Row, Segmented, Slider, Toggle } from '../components/ui';
import { useNow } from '../hooks/useNow';
import { useSettings } from '../hooks/useSettings';

const toInput = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const fromInput = (v: string) => {
  const [h, m] = v.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};
const SLEEP = [0, 15, 30, 60, 120] as const;

export function NightPage() {
  const { settings, update } = useSettings();
  const now = useNow();
  const n = settings.night;
  const amb = settings.ambient;
  const playing = ambientNow(amb, now.getTime());
  const setNight = (p: Partial<NightSettings>) => update({ night: p });
  const leftMin = amb.stopAt ? Math.max(0, Math.ceil((amb.stopAt - now.getTime()) / MINUTE)) : 0;
  const sleepValue = !amb.stopAt ? 0 : (SLEEP.find((s) => s >= leftMin) ?? 120);

  return (
    <div className="page">
      <PageHeader title="Night & Sound" subtitle="Dim the clock and turn it red at night, protect your screen from burn-in, and play a calming sound." />

      <div className="two-col">
        <Card title="Night mode" subtitle={n.mode === 'off' ? undefined : nightActive(n, now) ? 'On now' : 'Not on now'}>
          <PreviewFrame settings={settings} forceNight={n.mode !== 'off'} className="night-preview" />
          <Row label="When">
            <Segmented<NightSettings['mode']>
              label="Night mode"
              value={n.mode}
              options={[
                { value: 'off', label: 'Off' },
                { value: 'schedule', label: 'Scheduled' },
                { value: 'always', label: 'Always' },
              ]}
              onChange={(v) => setNight({ mode: v })}
            />
          </Row>
          {n.mode === 'schedule' && (
            <Row label="From – to" hint="Every night, in your local time">
              <div className="time-range">
                <input type="time" aria-label="Night starts" value={toInput(n.from)} onChange={(e) => {
                  const m = fromInput(e.target.value);
                  if (m !== null) setNight({ from: m });
                }} />
                <span>–</span>
                <input type="time" aria-label="Night ends" value={toInput(n.to)} onChange={(e) => {
                  const m = fromInput(e.target.value);
                  if (m !== null) setNight({ to: m });
                }} />
              </div>
            </Row>
          )}
          <Row label="Brightness at night">
            <Slider label="Night brightness" value={n.brightness} min={0.1} max={1} step={0.05} onChange={(v) => setNight({ brightness: v })} format={(v) => `${Math.round(v * 100)}%`} />
          </Row>
          <Row label="Red only" hint="Red light is gentler on your eyes in the dark">
            <Toggle label="Red only at night" checked={n.redTint} onChange={(v) => setNight({ redTint: v })} />
          </Row>
        </Card>

        <div className="stack">
          <Card title="Burn-in protection">
            <Row label="Pixel shift" hint="Moves the clock a few pixels every minute, slowly, so OLED and plasma screens don't keep an image">
              <Toggle label="Pixel shift" checked={settings.burnIn.pixelShift} onChange={(v) => update({ burnIn: { pixelShift: v } })} />
            </Row>
          </Card>

          <Card title="Sound" subtitle="Made on this computer as it plays: no sound files, nothing downloaded.">
            <div className="preset-row" role="radiogroup" aria-label="Sound">
              {AMBIENT_SOUNDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={amb.sound === s}
                  className={`preset ${amb.sound === s ? 'active' : ''}`}
                  onClick={() => update({ ambient: { sound: s as AmbientSound, stopAt: s === 'off' || !amb.stopAt ? null : amb.stopAt } })}
                >
                  {AMBIENT_NAMES[s]}
                </button>
              ))}
            </div>
            <Row label="Volume">
              <Slider label="Sound volume" value={amb.volume} min={0.05} max={1} step={0.05} onChange={(v) => update({ ambient: { volume: v } })} format={(v) => `${Math.round(v * 100)}%`} />
            </Row>
            <Row label="Stop after" hint={playing !== 'off' && amb.stopAt ? `Stops in ${leftMin} min` : undefined}>
              <Segmented<number>
                label="Stop after"
                value={sleepValue}
                options={SLEEP.map((m) => ({ value: m, label: m === 0 ? 'Never' : m < 60 ? `${m} min` : `${m / 60} h` }))}
                onChange={(m) => update({ ambient: { stopAt: m ? Date.now() + m * MINUTE : null } })}
              />
            </Row>
            <p className="muted small timer-note">It keeps playing with this window closed, until you turn it off or the time runs out.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
