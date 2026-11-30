import { Clock3, Monitor, Palette, Pause, Play, Timer } from 'lucide-react';
import { formatRemaining, timerState } from '../../shared/timer';
import { useNow } from '../hooks/useNow';
import type { PageId, ScreensaverStatus } from '../../shared/ipc';
import { IDLE_MINUTES, setStyleThemePatch, styleTheme, type IdleMinutes } from '../../shared/settings';
import { getClockStyle } from '../clocks/registry';
import { PreviewFrame } from '../components/PreviewFrame';
import { Button, Card, PageHeader, Segmented, Toggle } from '../components/ui';
import { useDisplays, useSettings } from '../hooks/useSettings';
import { api } from '../lib/api';
import { backgroundCss, getTheme, THEMES } from '../lib/themes';

export function formatIdle(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function HomePage({ go, status }: { go: (p: PageId) => void; status: ScreensaverStatus | null }) {
  const { settings, update } = useSettings();
  const displays = useDisplays();
  const timer = timerState(settings.timer, useNow().getTime());
  const style = getClockStyle(settings.clockStyle);
  const own = styleTheme(settings);
  const theme = getTheme(own.themeId);
  const customized = Object.keys(own.overrides).length > 0;
  const ss = settings.screensaver;
  const clockDisplays = ss.displayMode === 'all' ? displays.length : Math.max(1, displays.filter((d) => ss.selectedDisplayIds.includes(d.id)).length);

  return (
    <div className="page">
      <PageHeader
        title="Home"
        subtitle="Your screensaver at a glance."
        actions={
          <Button variant="primary" icon={<Play size={15} />} onClick={() => void api.previewScreensaver()}>
            Preview full screen
          </Button>
        }
      />

      <div className="home-grid">
        <section className="hero card">
          <PreviewFrame settings={settings} preview={false} aspect="16 / 9" className="hero-preview" />
          <div className="hero-meta">
            <div>
              <div className="eyebrow">Current clock</div>
              <div className="hero-title">{style.name}</div>
              <div className="muted">
                {theme.name}
                {customized ? ' · customized' : ''} · {settings.clock.hour12 ? '12-hour' : '24-hour'}
              </div>
            </div>
            <div className="hero-actions">
              <Button icon={<Clock3 size={15} />} onClick={() => go('styles')}>
                Change style
              </Button>
              <Button icon={<Palette size={15} />} onClick={() => go('themes')}>
                Change theme
              </Button>
            </div>
          </div>
        </section>

        <div className="home-side">
          <Card
            title="Screensaver"
            actions={<Toggle label="Start when idle" checked={ss.enabled} onChange={(v) => update({ screensaver: { enabled: v } })} />}
          >
            <div className="status-block">
              <div className={`status-dot ${status?.active ? 'live' : !ss.enabled || status?.paused ? 'off' : 'on'}`} />
              <div>
                <div className="status-title">
                  {status?.active
                    ? 'Running now'
                    : !ss.enabled
                      ? 'Off — start it manually or from the tray'
                      : status?.paused
                        ? status.pausedUntil
                          ? `Paused until ${new Date(status.pausedUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
                          : 'Paused until you resume'
                        : `Starts after ${ss.idleMinutes} minute${ss.idleMinutes > 1 ? 's' : ''} idle`}
                </div>
                {status && ss.enabled && !status.paused && !status.active && (
                  <div className="muted small">
                    Idle for {formatIdle(status.idleSeconds)}
                    {status.blockedReason ? ` · ${status.blockedReason}` : ''}
                  </div>
                )}
              </div>
            </div>
            <div className="card-row-actions">
              {status?.paused ? (
                <Button icon={<Play size={14} />} onClick={() => void api.setPaused(false)}>
                  Resume
                </Button>
              ) : (
                <Button icon={<Pause size={14} />} onClick={() => void api.setPaused(true, 60)} disabled={!ss.enabled}>
                  Pause 1 hour
                </Button>
              )}
            </div>
          </Card>

          <Card title="Timer" actions={<Button variant="ghost" onClick={() => go('timer')}>{timer.phase === 'idle' ? 'Set timer' : 'Open'}</Button>}>
            <div className="display-summary">
              <Timer size={18} />
              <span data-testid="home-timer">
                {timer.phase === 'idle'
                  ? 'No timer running'
                  : timer.phase === 'done'
                    ? `Time's up${timer.label ? ` · ${timer.label}` : ''}`
                    : `${formatRemaining(timer.remainingMs)} left${timer.phase === 'paused' ? ' (paused)' : ''}${timer.label ? ` · ${timer.label}` : ''}`}
              </span>
            </div>
          </Card>

          <Card title="Idle timeout" subtitle="Minutes without keyboard or mouse input">
            <Segmented<IdleMinutes>
              label="Idle timeout"
              value={ss.idleMinutes}
              options={IDLE_MINUTES.map((m) => ({ value: m, label: `${m}` }))}
              onChange={(v) => update({ screensaver: { idleMinutes: v } })}
            />
          </Card>

          <Card title="Displays" actions={<Button variant="ghost" onClick={() => go('screensaver')}>Configure</Button>}>
            <div className="display-summary">
              <Monitor size={18} />
              <span>
                {displays.length} display{displays.length === 1 ? '' : 's'} connected · clock on{' '}
                {ss.displayMode === 'all' ? 'all' : `${clockDisplays} selected`}
              </span>
            </div>
          </Card>

          <Card title="Quick theme" subtitle={`For ${style.name}`} actions={<Button variant="ghost" onClick={() => go('themes')}>All themes</Button>}>
            <div className="swatches">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  className={`swatch-btn ${own.themeId === t.id ? 'active' : ''}`}
                  title={t.name}
                  aria-label={t.name}
                  style={{ background: backgroundCss(t.colors), color: t.colors.text }}
                  onClick={() => update(setStyleThemePatch(settings.clockStyle, t.id))}
                >
                  <i style={{ background: t.colors.accent }} />
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <div className="hint-row">
              <Timer size={16} />
              <span>Any key, click or mouse movement closes the screensaver.</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
