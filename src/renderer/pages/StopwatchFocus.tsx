import { Flag, Pause, Play, RotateCcw, SkipForward, Square } from 'lucide-react';
import {
  focusState,
  FOCUS_PHASE_NAMES,
  formatStopwatch,
  lapStopwatchPatch,
  pauseFocusPatch,
  pauseStopwatchPatch,
  resetStopwatchPatch,
  resumeFocusPatch,
  skipFocusPatch,
  startFocusPatch,
  startStopwatchPatch,
  stopFocusPatch,
  stopwatchElapsed,
  stopwatchPhase,
  type FocusSettings,
} from '../../shared/extras';
import { formatRemaining } from '../../shared/timer';
import { Button, Card, Row, Slider, Toggle } from '../components/ui';
import { useFrameTime, useNow } from '../hooks/useNow';
import { useSettings } from '../hooks/useSettings';

export function StopwatchPanel() {
  const { settings, update } = useSettings();
  const sw = settings.stopwatch;
  const phase = stopwatchPhase(sw);
  const now = useFrameTime(phase === 'running');
  const elapsed = stopwatchElapsed(sw, phase === 'running' ? now : Date.now());
  const apply = (p: ReturnType<typeof startStopwatchPatch>) => p && update(p);
  const laps = sw.laps.map((t, i) => ({ n: i + 1, t, split: t - (sw.laps[i - 1] ?? 0) })).reverse();

  return (
    <div className="two-col">
      <section className={`card timer-live phase-${phase === 'running' ? 'running' : 'paused'}`}>
        <div className="timer-live-main">
          <div className="eyebrow">{phase === 'running' ? 'Running' : phase === 'paused' ? 'Paused' : 'Stopwatch'}</div>
          <div className="timer-big" data-testid="stopwatch-elapsed">
            {formatStopwatch(elapsed)}
          </div>
        </div>
        <div className="card-row-actions">
          {phase === 'running' ? (
            <>
              <Button icon={<Pause size={14} />} onClick={() => apply(pauseStopwatchPatch(sw, Date.now()))}>
                Stop
              </Button>
              <Button icon={<Flag size={14} />} onClick={() => apply(lapStopwatchPatch(sw, Date.now()))}>
                Lap
              </Button>
            </>
          ) : (
            <Button variant="primary" icon={<Play size={14} />} onClick={() => apply(startStopwatchPatch(sw, Date.now()))}>
              {phase === 'paused' ? 'Continue' : 'Start'}
            </Button>
          )}
          {phase !== 'idle' && (
            <Button icon={<RotateCcw size={14} />} onClick={() => update(resetStopwatchPatch())}>
              Reset
            </Button>
          )}
        </div>
        {laps.length > 0 && (
          <ol className="laps" aria-label="Laps">
            {laps.map((l) => (
              <li key={l.n}>
                <span>Lap {l.n}</span>
                <span className="muted">+{formatStopwatch(l.split)}</span>
                <b>{formatStopwatch(l.t)}</b>
              </li>
            ))}
          </ol>
        )}
      </section>
      <Card title="On the clock">
        <Row label="Show on the clock" hint="The stopwatch appears on your screensaver while it runs">
          <Toggle label="Show stopwatch on the clock" checked={sw.showOnClock} onChange={(v) => update({ stopwatch: { showOnClock: v } })} />
        </Row>
      </Card>
    </div>
  );
}

export function FocusPanel() {
  const { settings, update } = useSettings();
  const now = useNow().getTime();
  const f = settings.focus;
  const s = focusState(f, now);
  const apply = (p: ReturnType<typeof pauseFocusPatch>) => p && update(p);
  const set = (patch: Partial<FocusSettings>) => update({ focus: patch });

  return (
    <div className="two-col">
      <section className={`card timer-live phase-${s.phase ? (s.running ? 'running' : 'paused') : 'idle'}`} aria-live="polite">
        <div className="timer-live-main">
          <div className="eyebrow">{s.phase ? `${FOCUS_PHASE_NAMES[s.phase]} · round ${s.round} of ${s.rounds}${s.running ? '' : ' · paused'}` : 'Ready'}</div>
          <div className="timer-big" data-testid="focus-remaining">
            {s.phase ? formatRemaining(s.remainingMs) : formatRemaining(f.focusMinutes * 60_000)}
          </div>
          <div className="muted">
            {s.phase
              ? `${s.completed} focus ${s.completed === 1 ? 'block' : 'blocks'} done`
              : `${f.focusMinutes} min focus, ${f.breakMinutes} min breaks, ${f.longBreakMinutes} min after ${f.rounds} rounds`}
          </div>
          {s.phase && (
            <div className="timer-bar" role="progressbar" aria-label="Phase progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s.progress * 100)}>
              <i style={{ width: `${s.progress * 100}%` }} />
            </div>
          )}
        </div>
        <div className="card-row-actions">
          {!s.phase && (
            <Button variant="primary" icon={<Play size={14} />} onClick={() => update(startFocusPatch(Date.now()))}>
              Start focus
            </Button>
          )}
          {s.phase && s.running && (
            <Button icon={<Pause size={14} />} onClick={() => apply(pauseFocusPatch(f, Date.now()))}>
              Pause
            </Button>
          )}
          {s.phase && !s.running && (
            <Button variant="primary" icon={<Play size={14} />} onClick={() => apply(resumeFocusPatch(f, Date.now()))}>
              Resume
            </Button>
          )}
          {s.phase && (
            <>
              <Button icon={<SkipForward size={14} />} onClick={() => apply(skipFocusPatch(f, Date.now()))}>
                Skip to {s.phase === 'focus' ? 'break' : 'focus'}
              </Button>
              <Button icon={<Square size={13} />} onClick={() => update(stopFocusPatch())}>
                End session
              </Button>
            </>
          )}
        </div>
      </section>
      <Card title="Lengths" subtitle={s.phase ? 'Changes apply to the session that is running.' : undefined}>
        <Row label="Focus">
          <Slider label="Focus minutes" value={f.focusMinutes} min={5} max={90} step={5} onChange={(v) => set({ focusMinutes: v })} format={(v) => `${v} min`} />
        </Row>
        <Row label="Short break">
          <Slider label="Short break minutes" value={f.breakMinutes} min={1} max={30} step={1} onChange={(v) => set({ breakMinutes: v })} format={(v) => `${v} min`} />
        </Row>
        <Row label="Long break">
          <Slider label="Long break minutes" value={f.longBreakMinutes} min={5} max={60} step={5} onChange={(v) => set({ longBreakMinutes: v })} format={(v) => `${v} min`} />
        </Row>
        <Row label="Rounds before a long break">
          <Slider label="Rounds" value={f.rounds} min={1} max={8} step={1} onChange={(v) => set({ rounds: v })} />
        </Row>
        <Row label="Show on the clock" hint="Phase and time left appear on your screensaver">
          <Toggle label="Show focus on the clock" checked={f.showOnClock} onChange={(v) => set({ showOnClock: v })} />
        </Row>
        <Row label="Notify me" hint="A notification when a break starts or ends">
          <Toggle label="Notify at each phase" checked={f.notify} onChange={(v) => set({ notify: v })} />
        </Row>
      </Card>
    </div>
  );
}
