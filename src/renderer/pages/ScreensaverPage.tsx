import { Download, ExternalLink, Pause, Play, ScanEye, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { NativeIntegrationStatus, ScreensaverStatus } from '../../shared/ipc';
import { DAY_NAMES, type AutoStartSettings } from '../../shared/extras';
import { IDLE_MINUTES, type IdleMinutes } from '../../shared/settings';
import { Button, Card, PageHeader, Row, Segmented, Slider, Toggle } from '../components/ui';
import { useDisplays, useSettings } from '../hooks/useSettings';
import { api, inDesktopApp } from '../lib/api';
import { formatIdle } from './HomePage';

const toInput = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const fromInput = (v: string) => {
  const [h, m] = v.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** Start the clock by itself: on a daily schedule, when plugged in, or when a display is connected. */
function AutoStartCard({ status }: { status: ScreensaverStatus | null }) {
  const { settings, update } = useSettings();
  const a = settings.autoStart;
  const set = (patch: Partial<AutoStartSettings>) => update({ autoStart: patch });
  const toggleDay = (d: number) => {
    const days = a.days.includes(d) ? a.days.filter((x) => x !== d) : [...a.days, d];
    set({ days });
  };
  const next = status?.nextScheduledStart ?? null;
  return (
    <Card title="Auto-start" subtitle="Show the clock by itself, as a night or desk clock.">
      <Row label="On a schedule" hint="Every chosen day; leave it and it comes back after a minute of idle until the window ends">
        <Toggle label="Start on a schedule" checked={a.schedule} onChange={(v) => set({ schedule: v })} />
      </Row>
      {a.schedule && (
        <>
          <Row label="From – to" hint="May cross midnight, e.g. 22:00 to 07:00">
            <div className="btn-group">
              <input type="time" aria-label="Schedule starts" value={toInput(a.from)} onChange={(e) => {
                const m = fromInput(e.target.value);
                if (m !== null) set({ from: m });
              }} />
              <input type="time" aria-label="Schedule ends" value={toInput(a.to)} onChange={(e) => {
                const m = fromInput(e.target.value);
                if (m !== null) set({ to: m });
              }} />
            </div>
          </Row>
          <Row label="Days" hint={a.days.length === 7 ? 'Every day' : a.days.length ? a.days.map((d) => DAY_NAMES[d]).join(', ') : 'Pick at least one day'}>
            <div className="day-row" role="group" aria-label="Schedule days">
              {WEEK.map((d) => (
                <button key={d} type="button" className={`day ${a.days.includes(d) ? 'on' : ''}`} aria-pressed={a.days.includes(d)} onClick={() => toggleDay(d)}>
                  {DAY_NAMES[d].slice(0, 2)}
                </button>
              ))}
            </div>
          </Row>
          {inDesktopApp && next && (
            <p className="muted small">Next start: {new Date(next).toLocaleString([], { weekday: 'long', hour: 'numeric', minute: '2-digit' })}.</p>
          )}
        </>
      )}
      <Row label="When plugged in" hint="Laptops: the clock appears when you connect the power adapter">
        <Toggle label="Start when plugged in" checked={a.onPower} onChange={(v) => set({ onPower: v })} />
      </Row>
      <Row label="When docked" hint="Laptops: the clock appears when an external display is connected">
        <Toggle label="Start when docked" checked={a.onDock} onChange={(v) => set({ onDock: v })} />
      </Row>
    </Card>
  );
}

function DisplayMap() {
  const { settings, update } = useSettings();
  const displays = useDisplays();
  const ss = settings.screensaver;
  if (displays.length === 0) return null;
  const minX = Math.min(...displays.map((d) => d.bounds.x));
  const minY = Math.min(...displays.map((d) => d.bounds.y));
  const maxX = Math.max(...displays.map((d) => d.bounds.x + d.bounds.width));
  const maxY = Math.max(...displays.map((d) => d.bounds.y + d.bounds.height));
  const w = maxX - minX;
  const h = maxY - minY;
  const selected = (id: number) =>
    ss.displayMode === 'all' ||
    ss.selectedDisplayIds.includes(id) ||
    // Nothing valid selected → the primary display is used.
    (!displays.some((d) => ss.selectedDisplayIds.includes(d.id)) && displays.find((d) => d.id === id)?.primary);

  const toggle = (id: number) => {
    if (ss.displayMode === 'all') {
      update({ screensaver: { displayMode: 'selected', selectedDisplayIds: [id] } });
      return;
    }
    const current = displays.filter((d) => ss.selectedDisplayIds.includes(d.id)).map((d) => d.id);
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    update({ screensaver: { selectedDisplayIds: next } });
  };

  return (
    <div className="display-map" style={{ aspectRatio: `${w} / ${h}` }}>
      {displays.map((d, i) => (
        <button
          key={d.id}
          className={`display-tile ${selected(d.id) ? 'on' : ''}`}
          style={{
            left: `${((d.bounds.x - minX) / w) * 100}%`,
            top: `${((d.bounds.y - minY) / h) * 100}%`,
            width: `${(d.bounds.width / w) * 100}%`,
            height: `${(d.bounds.height / h) * 100}%`,
          }}
          aria-pressed={!!selected(d.id)}
          onClick={() => toggle(d.id)}
          title={d.label}
        >
          <span className="display-num">{i + 1}</span>
          <span className="display-label">
            {d.label}
            {d.primary ? ' · main' : ''}
          </span>
          <span className="display-res">
            {d.bounds.width}×{d.bounds.height}
          </span>
        </button>
      ))}
    </div>
  );
}

function NativeIntegrationCard() {
  const [status, setStatus] = useState<NativeIntegrationStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void api.getNativeStatus().then(setStatus);
  }, []);
  const act = async (fn: () => Promise<NativeIntegrationStatus>) => {
    setBusy(true);
    setError(null);
    try {
      setStatus(await fn());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  if (!status) return null;
  const title = status.kind === 'macos-saver' ? 'macOS Screen Saver' : status.kind === 'windows-scr' ? 'Windows Screen Saver' : 'System screen saver';
  return (
    <Card
      title={title}
      subtitle={
        status.kind === 'macos-saver'
          ? 'Adds Clock Screen Saver to System Settings › Screen Saver, so macOS itself runs it — including at the login window timeout and with “Require password after screen saver”.'
          : status.kind === 'windows-scr'
            ? 'Registers ClockScreenSaver.scr as your Windows screen saver, so Windows itself starts it.'
            : 'Available in the desktop app on macOS and Windows.'
      }
    >
      <div className="native-status">
        <span className={`chip ${status.installed ? 'ok' : ''}`}>{status.installed ? 'Installed' : status.available ? 'Not installed' : 'Unavailable'}</span>
        <span className="muted small">{status.detail}</span>
      </div>
      {error && <div className="error small">{error}</div>}
      {status.available && (
        <div className="card-row-actions">
          {status.installed ? (
            <>
              <Button icon={<Download size={14} />} disabled={busy} onClick={() => void act(() => api.installNative())}>
                Reinstall
              </Button>
              <Button variant="danger" icon={<Trash2 size={14} />} disabled={busy} onClick={() => void act(() => api.uninstallNative())}>
                Remove
              </Button>
            </>
          ) : (
            <Button variant="primary" icon={<Download size={14} />} disabled={busy} onClick={() => void act(() => api.installNative())}>
              {status.kind === 'windows-scr' ? 'Register as screen saver' : 'Install screen saver'}
            </Button>
          )}
          <Button variant="ghost" icon={<ExternalLink size={14} />} onClick={() => void api.openSystemScreensaverSettings()}>
            Open system settings
          </Button>
        </div>
      )}
      <p className="muted small note">
        Use either the system screen saver or Clock Screen Saver’s own idle activation above — not both — to avoid two screensavers starting together.
      </p>
    </Card>
  );
}

export function ScreensaverPage({ status }: { status: ScreensaverStatus | null }) {
  const { settings, update } = useSettings();
  const ss = settings.screensaver;
  const displays = useDisplays();
  const [platform, setPlatform] = useState<string>('');
  useEffect(() => {
    void api.getAppInfo().then((i) => setPlatform(i.platform));
  }, []);

  return (
    <div className="page">
      <PageHeader
        title="Screensaver Settings"
        subtitle="When and where Clock Screen Saver appears."
        actions={
          <Button variant="primary" icon={<Play size={15} />} onClick={() => void api.previewScreensaver()}>
            Preview now
          </Button>
        }
      />
      <div className="two-col">
        <div className="col">
          <Card title="Activation">
            <Row label="Start when idle" hint="Clock Screen Saver watches system idle time from the menu bar / tray">
              <Toggle label="Start when idle" checked={ss.enabled} onChange={(v) => update({ screensaver: { enabled: v } })} />
            </Row>
            <Row label="Idle time" hint="Minutes">
              <Segmented<IdleMinutes>
                label="Idle time"
                value={ss.idleMinutes}
                options={IDLE_MINUTES.map((m) => ({ value: m, label: `${m}` }))}
                onChange={(v) => update({ screensaver: { idleMinutes: v } })}
              />
            </Row>
            {platform === 'darwin' && (
              <Row label="Don’t start during video" hint="Skips activation while an app keeps the display awake">
                <Toggle label="Respect display-sleep assertions" checked={ss.respectPowerAssertions} onChange={(v) => update({ screensaver: { respectPowerAssertions: v } })} />
              </Row>
            )}
            <div className="status-inline">
              {status && (
                <span className="muted small">
                  {status.active
                    ? 'Running now.'
                    : status.paused
                      ? status.pausedUntil
                        ? `Paused until ${new Date(status.pausedUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
                        : 'Paused until resumed.'
                      : inDesktopApp
                        ? `System idle for ${formatIdle(status.idleSeconds)}.`
                        : status.blockedReason}
                  {status.blockedReason && inDesktopApp && !status.paused ? ` ${status.blockedReason}.` : ''}
                </span>
              )}
              {status?.paused ? (
                <Button icon={<Play size={14} />} onClick={() => void api.setPaused(false)}>
                  Resume
                </Button>
              ) : (
                <div className="btn-group">
                  <Button icon={<Pause size={14} />} disabled={!ss.enabled} onClick={() => void api.setPaused(true, 60)}>
                    Pause 1 h
                  </Button>
                  <Button disabled={!ss.enabled} onClick={() => void api.setPaused(true)}>
                    Until resumed
                  </Button>
                </div>
              )}
            </div>
          </Card>

          <AutoStartCard status={status} />

          <Card title="Exit">
            <Row label="Mouse sensitivity" hint="Distance the pointer must move to close the screensaver">
              <Slider
                label="Mouse sensitivity"
                min={2}
                max={120}
                step={2}
                value={ss.mouseMoveThreshold}
                format={(v) => `${v} px`}
                onChange={(v) => update({ screensaver: { mouseMoveThreshold: v } })}
              />
            </Row>
            <p className="muted small note">Any key press, click or scroll closes it immediately. Keys and clicks are swallowed, so nothing behind the screensaver is triggered by accident.</p>
          </Card>

          <Card title="Startup">
            <Row label="Open at login" hint="Starts quietly in the menu bar / tray">
              <Toggle label="Open at login" checked={ss.launchAtLogin} onChange={(v) => update({ screensaver: { launchAtLogin: v } })} />
            </Row>
          </Card>
        </div>

        <div className="col">
          <Card
            title="Displays"
            subtitle={`${displays.length} connected. Click a display to choose where the clock appears.`}
            actions={
              <Button variant="ghost" icon={<ScanEye size={14} />} onClick={() => void api.identifyDisplays()}>
                Identify
              </Button>
            }
          >
            <Row label="Show clock on">
              <Segmented
                label="Show clock on"
                value={ss.displayMode}
                options={[
                  { value: 'all', label: 'All displays' },
                  { value: 'selected', label: 'Selected' },
                ]}
                onChange={(v) =>
                  update({
                    screensaver: {
                      displayMode: v,
                      selectedDisplayIds: v === 'selected' && ss.selectedDisplayIds.length === 0 ? displays.filter((d) => d.primary).map((d) => d.id) : ss.selectedDisplayIds,
                    },
                  })
                }
              />
            </Row>
            <DisplayMap />
            {ss.displayMode === 'selected' && (
              <Row label="Black out other displays">
                <Toggle label="Black out other displays" checked={ss.blankOtherDisplays} onChange={(v) => update({ screensaver: { blankOtherDisplays: v } })} />
              </Row>
            )}
          </Card>
          <NativeIntegrationCard />
        </div>
      </div>
    </div>
  );
}
