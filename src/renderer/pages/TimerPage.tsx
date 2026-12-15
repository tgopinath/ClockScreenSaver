import { CalendarClock, Pause, Play, Plus, Timer as TimerIcon, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  clearTimerPatch,
  describeDuration,
  durationMs,
  extendTimerPatch,
  formatRemaining,
  MINUTE,
  pauseTimerPatch,
  resumeTimerPatch,
  startTimerAtPatch,
  startTimerPatch,
  timerState,
  validateTimer,
} from '../../shared/timer';
import { Button, Card, PageHeader, Row, Segmented, Toggle } from '../components/ui';
import { FocusPanel, StopwatchPanel } from './StopwatchFocus';
import { useNow } from '../hooks/useNow';
import { useSettings } from '../hooks/useSettings';

type Mode = 'duration' | 'datetime';

const PRESETS: { label: string; days?: number; hours?: number; minutes?: number }[] = [
  { label: '1 min', minutes: 1 },
  { label: '5 min', minutes: 5 },
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '1 hour', hours: 1 },
  { label: '2 hours', hours: 2 },
  { label: '8 hours', hours: 8 },
  { label: '1 day', days: 1 },
];

const pad = (n: number) => String(n).padStart(2, '0');
const toDateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTimeInput = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** One hour from now, rounded up to the next 5 minutes. */
function defaultTarget() {
  const d = new Date(Date.now() + 60 * MINUTE);
  d.setSeconds(0, 0);
  d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5);
  return d;
}

function formatWhen(ts: number, hour12: boolean) {
  const d = new Date(ts);
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12 });
  const today = new Date();
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return `today at ${time}`;
  if (d.toDateString() === tomorrow.toDateString()) return `tomorrow at ${time}`;
  return `${d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })} at ${time}`;
}

function NumberField({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="num-field">
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        value={value}
        aria-label={label}
        onChange={(e) => {
          const v = Math.floor(Number(e.target.value));
          onChange(Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0);
        }}
        onFocus={(e) => e.target.select()}
      />
      <span>{label}</span>
    </label>
  );
}

type Tab = 'countdown' | 'stopwatch' | 'focus';

const SUBTITLES: Record<Tab, string> = {
  countdown: 'Count down a few minutes, a few hours, or to a date and time. The countdown shows on your clock.',
  stopwatch: 'Time anything, with laps. It keeps counting with this window closed.',
  focus: 'Work in focus blocks with short breaks between them, and a longer break after a set.',
};

export function TimerPage() {
  const [tab, setTab] = useState<Tab>('countdown');
  return (
    <div className="page">
      <PageHeader title="Timer" subtitle={SUBTITLES[tab]} />
      <div className="page-tabs">
        <Segmented<Tab>
          label="Timer mode"
          value={tab}
          options={[
            { value: 'countdown', label: 'Countdown' },
            { value: 'stopwatch', label: 'Stopwatch' },
            { value: 'focus', label: 'Focus' },
          ]}
          onChange={setTab}
        />
      </div>
      {tab === 'countdown' && <CountdownPanel />}
      {tab === 'stopwatch' && <StopwatchPanel />}
      {tab === 'focus' && <FocusPanel />}
    </div>
  );
}

function CountdownPanel() {
  const { settings, update } = useSettings();
  const now = useNow().getTime();
  const t = settings.timer;
  const state = timerState(t, now);
  const hour12 = settings.clock.hour12;

  const [mode, setMode] = useState<Mode>('duration');
  const [days, setDays] = useState(0);
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(25);
  const target0 = useMemo(defaultTarget, []);
  const [date, setDate] = useState(toDateInput(target0));
  const [time, setTime] = useState(toTimeInput(target0));
  const [label, setLabel] = useState('');

  const targetTs = useMemo(() => {
    if (!date || !time) return NaN;
    return new Date(`${date}T${time}:00`).getTime();
  }, [date, time]);
  const ms = mode === 'duration' ? durationMs({ days, hours, minutes }) : targetTs - now;
  const error = validateTimer(ms);
  const endsAt = mode === 'duration' ? now + ms : targetTs;
  const busy = state.phase === 'running' || state.phase === 'paused';

  const start = () => {
    if (error) return;
    const at = Date.now();
    void update(mode === 'duration' ? startTimerPatch(ms, label, at) : startTimerAtPatch(targetTs, label, at));
  };
  const apply = (p: ReturnType<typeof pauseTimerPatch>) => p && void update(p);

  return (
    <>
      {state.phase !== 'idle' && (
        <section className={`card timer-live phase-${state.phase}`} aria-live="polite">
          <div className="timer-live-main">
            <div className="eyebrow">{state.phase === 'running' ? 'Counting down' : state.phase === 'paused' ? 'Paused' : 'Finished'}</div>
            <div className="timer-big" data-testid="timer-remaining">
              {state.phase === 'done' ? "Time's up" : formatRemaining(state.remainingMs)}
            </div>
            <div className="muted">
              {state.label ? <b className="timer-label">{state.label}</b> : null}
              {state.label ? ' · ' : ''}
              {state.phase === 'running'
                ? `Ends ${formatWhen(t.endsAt!, hour12)}`
                : state.phase === 'paused'
                  ? `${describeDuration(state.remainingMs)} left`
                  : t.finishedAt
                    ? `Ended ${formatWhen(t.finishedAt, hour12)}`
                    : 'Ended'}
            </div>
            {state.phase !== 'done' && (
              <div className="timer-bar" role="progressbar" aria-label="Elapsed" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(state.progress * 100)}>
                <i style={{ width: `${state.progress * 100}%` }} />
              </div>
            )}
          </div>
          <div className="card-row-actions">
            {state.phase === 'running' && (
              <Button icon={<Pause size={14} />} onClick={() => apply(pauseTimerPatch(t, Date.now()))}>
                Pause
              </Button>
            )}
            {state.phase === 'paused' && (
              <Button variant="primary" icon={<Play size={14} />} onClick={() => apply(resumeTimerPatch(t, Date.now()))}>
                Resume
              </Button>
            )}
            {state.phase !== 'done' && (
              <>
                <Button icon={<Plus size={14} />} onClick={() => apply(extendTimerPatch(t, MINUTE, Date.now()))}>
                  1 min
                </Button>
                <Button icon={<Plus size={14} />} onClick={() => apply(extendTimerPatch(t, 5 * MINUTE, Date.now()))}>
                  5 min
                </Button>
              </>
            )}
            <Button icon={<X size={14} />} onClick={() => void update(clearTimerPatch())}>
              {state.phase === 'done' ? 'Dismiss' : 'Cancel timer'}
            </Button>
          </div>
        </section>
      )}

      <div className="two-col">
        <Card title={busy ? 'Set a new timer' : 'Set a timer'} subtitle={busy ? 'Starting a new one replaces the current timer.' : undefined}>
          <Segmented<Mode>
            label="Timer type"
            value={mode}
            options={[
              { value: 'duration', label: 'Duration' },
              { value: 'datetime', label: 'Date & time' },
            ]}
            onChange={setMode}
          />

          {mode === 'duration' ? (
            <div className="timer-form">
              <div className="num-fields">
                <NumberField label="days" value={days} max={365} onChange={setDays} />
                <NumberField label="hours" value={hours} max={23} onChange={setHours} />
                <NumberField label="minutes" value={minutes} max={59} onChange={setMinutes} />
              </div>
              <div className="preset-row" role="group" aria-label="Quick durations">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className="preset"
                    onClick={() => {
                      setDays(p.days ?? 0);
                      setHours(p.hours ?? 0);
                      setMinutes(p.minutes ?? 0);
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="timer-form">
              <div className="date-fields">
                <label className="field">
                  <span>Date</span>
                  <input type="date" value={date} min={toDateInput(new Date(now))} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
                </label>
                <label className="field">
                  <span>Time</span>
                  <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time" />
                </label>
              </div>
            </div>
          )}

          <label className="field">
            <span>Label (optional)</span>
            <input type="text" value={label} maxLength={60} placeholder="Tea, meeting, deadline…" onChange={(e) => setLabel(e.target.value)} aria-label="Label" />
          </label>

          <div className={`timer-summary ${error ? 'bad' : ''}`} role="status">
            {error ?? `${describeDuration(ms)} · ends ${formatWhen(endsAt, hour12)}`}
          </div>

          <div className="card-row-actions">
            <Button variant="primary" icon={mode === 'duration' ? <TimerIcon size={15} /> : <CalendarClock size={15} />} onClick={start} disabled={!!error}>
              {busy ? 'Replace timer' : 'Start timer'}
            </Button>
          </div>
        </Card>

        <Card title="When it runs">
          <Row label="Show on the clock" hint="The countdown appears on your screensaver and clock previews">
            <Toggle label="Show on the clock" checked={t.showOnClock} onChange={(v) => void update({ timer: { showOnClock: v } })} />
          </Row>
          <Row label="Notify me when it ends" hint="A system notification, even when the screensaver isn't running">
            <Toggle label="Notify me when it ends" checked={t.notify} onChange={(v) => void update({ timer: { notify: v } })} />
          </Row>
          <p className="muted small timer-note">
            Timers keep running when this window is closed, while Clock Screen Saver is in the menu bar or tray. A timer that ends while the app is quit or the computer is asleep notifies you the next time it runs.
          </p>
        </Card>
      </div>
    </>
  );
}
