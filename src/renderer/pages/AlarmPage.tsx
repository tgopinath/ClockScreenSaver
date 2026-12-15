import { AlarmClockOff, BellOff, Volume2 } from 'lucide-react';
import {
  alarmPhase,
  ALARM_SOUNDS,
  DAY_NAMES,
  describeDays,
  dismissAlarmPatch,
  formatClockTime,
  nextAlarmAt,
  snoozeAlarmPatch,
  type AlarmSettings,
  type AlarmSound,
} from '../../shared/extras';
import { describeDuration } from '../../shared/timer';
import { Button, Card, PageHeader, Row, Segmented, Slider, Toggle } from '../components/ui';
import { useNow } from '../hooks/useNow';
import { useSettings } from '../hooks/useSettings';
import { engine } from '../lib/sound';

const SOUND_NAMES: Record<AlarmSound, string> = { beeps: 'Beeps', chimes: 'Chimes', rise: 'Gentle rise' };
const toInput = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const fromInput = (v: string) => {
  const [h, m] = v.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};
/** Monday first, as on most calendars outside the US. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

export function AlarmPage() {
  const { settings, update } = useSettings();
  const now = useNow().getTime();
  const a = settings.alarm;
  const phase = alarmPhase(a, now);
  const next = nextAlarmAt(a, now);
  const hour12 = settings.clock.hour12;
  const set = (p: Partial<AlarmSettings>) => update({ alarm: p });

  const toggleDay = (d: number) => {
    const all = a.days.length ? a.days : [0, 1, 2, 3, 4, 5, 6];
    const days = all.includes(d) ? all.filter((x) => x !== d) : [...all, d];
    if (days.length) set({ days: days.length === 7 ? [] : days });
  };

  return (
    <div className="page">
      <PageHeader title="Alarm" subtitle="A daily wake-up alarm that rings on this computer, with snooze." />

      {(phase === 'ringing' || phase === 'snoozed') && <AlarmControls />}

      <div className="two-col">
        <Card title="Alarm" actions={<Toggle label="Alarm on" checked={a.enabled} onChange={(v) => set({ enabled: v })} />}>
          <div className="alarm-time">
            <input type="time" aria-label="Alarm time" value={toInput(a.time)} onChange={(e) => {
              const m = fromInput(e.target.value);
              if (m !== null) set({ time: m, enabled: true });
            }} />
            <div className="muted" role="status">
              {!a.enabled
                ? 'Off'
                : next
                  ? `Rings ${new Date(next).toLocaleDateString([], { weekday: 'long' })} at ${formatClockTime(a.time, hour12)}, in ${describeDuration(next - now)}`
                  : 'Pick at least one day'}
            </div>
          </div>
          <Row label="Days" hint={describeDays(a.days)}>
            <div className="day-row" role="group" aria-label="Days">
              {WEEK.map((d) => {
                const on = !a.days.length || a.days.includes(d);
                return (
                  <button key={d} type="button" className={`day ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggleDay(d)}>
                    {DAY_NAMES[d].slice(0, 2)}
                  </button>
                );
              })}
            </div>
          </Row>
          <label className="field">
            <span>Label (optional)</span>
            <input type="text" value={a.label} maxLength={60} placeholder="Wake up, gym…" onChange={(e) => set({ label: e.target.value })} aria-label="Alarm label" />
          </label>
        </Card>

        <Card title="Sound">
          <Row label="Tone">
            <Segmented<AlarmSound> label="Alarm sound" value={a.sound} options={ALARM_SOUNDS.map((s) => ({ value: s, label: SOUND_NAMES[s] }))} onChange={(v) => set({ sound: v })} />
          </Row>
          <Row label="Volume">
            <Slider label="Alarm volume" value={a.volume} min={0.1} max={1} step={0.05} onChange={(v) => set({ volume: v })} format={(v) => `${Math.round(v * 100)}%`} />
          </Row>
          <Row label="Snooze for">
            <Slider label="Snooze minutes" value={a.snoozeMinutes} min={1} max={30} step={1} onChange={(v) => set({ snoozeMinutes: v })} format={(v) => `${v} min`} />
          </Row>
          <div className="card-row-actions">
            <Button icon={<Volume2 size={14} />} onClick={() => engine?.preview(a.sound, a.volume)}>
              Play a sample
            </Button>
          </div>
          <p className="muted small timer-note">
            It rings for up to 10 minutes, with a notification, while Clock Screen Saver is open or in the menu bar or tray. It can't wake a computer that is asleep, so keep it awake (and the sound on) overnight.
          </p>
        </Card>
      </div>
    </div>
  );
}

/** Snooze and stop, shown on every page while the alarm rings. */
export function AlarmControls() {
  const { settings, update } = useSettings();
  const now = useNow().getTime();
  const a = settings.alarm;
  const phase = alarmPhase(a, now);
  if (phase !== 'ringing' && phase !== 'snoozed') return null;
  return (
    <section className={`card alarm-banner ${phase}`} role={phase === 'ringing' ? 'alert' : 'status'}>
      <div>
        <div className="eyebrow">{phase === 'ringing' ? 'Alarm' : 'Snoozed'}</div>
        <b>
          {phase === 'ringing'
            ? a.label || formatClockTime(a.time, settings.clock.hour12)
            : `Rings again at ${new Date(a.snoozedUntil!).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: settings.clock.hour12 })}`}
        </b>
      </div>
      <div className="card-row-actions">
        {phase === 'ringing' && (
          <Button icon={<BellOff size={14} />} onClick={() => update(snoozeAlarmPatch(a, Date.now()))}>
            Snooze {a.snoozeMinutes} min
          </Button>
        )}
        <Button variant="primary" icon={<AlarmClockOff size={14} />} onClick={() => update(dismissAlarmPatch())}>
          {phase === 'ringing' ? 'Stop' : 'Cancel snooze'}
        </Button>
      </div>
    </section>
  );
}
