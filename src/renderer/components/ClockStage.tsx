import { useEffect, useState, type CSSProperties } from 'react';
import { styleTheme, type ClockStyleId, type Settings, type ThemeId } from '../../shared/settings';
import { getClockStyle } from '../clocks/registry';
import { useNow } from '../hooks/useNow';
import { useNowPlaying } from '../hooks/useNowPlaying';
import { backgroundCss, FONTS, resolveColors } from '../lib/themes';
import { formatRemaining, timerState } from '../../shared/timer';
import {
  alarmPhase,
  focusState,
  formatClockTime,
  formatStopwatch,
  FOCUS_PHASE_NAMES,
  formatTemp,
  monthGrid,
  nightActive,
  pixelShiftOffset,
  stopwatchElapsed,
  stopwatchPhase,
  weatherToShow,
  nowPlayingToShow,
  weatherWords,
} from '../../shared/extras';

function usePrefersReducedMotion() {
  const [v, setV] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setV(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return v;
}

interface Props {
  settings: Settings;
  /** Render a different style/theme than the saved one (gallery previews). */
  styleId?: ClockStyleId;
  themeId?: ThemeId;
  preview?: boolean;
  className?: string;
  /** Small always-on-top clock: no badges or widgets. */
  compact?: boolean;
  /** Show the night look regardless of the schedule (Night page preview). */
  forceNight?: boolean;
}

/**
 * The clock rendering surface. It sizes everything with container query units, so the
 * same component fills a 6K display or a 200 px gallery card at identical proportions.
 */
export function ClockStage({ settings, styleId, themeId, preview = false, className, compact = false, forceNight = false }: Props) {
  const now = useNow();
  const osReduced = usePrefersReducedMotion();
  const style = getClockStyle(styleId ?? settings.clockStyle);
  // Each style uses its own theme. A theme-gallery card shows that theme's plain colours.
  const own = styleTheme(settings, style.id);
  const colors = themeId ? resolveColors(themeId, {}) : resolveColors(own.themeId, own.overrides);
  const c = settings.clock;
  const a = settings.appearance;
  const fontId = c.fontFamily === 'auto' ? style.defaultFont : c.fontFamily;
  const Clock = style.component;
  const reducedMotion = a.reducedMotion || osReduced;
  const night = forceNight || (!preview && nightActive(settings.night, now));
  const shift = !preview && !compact && settings.burnIn.pixelShift ? pixelShiftOffset(now.getTime()) : null;
  const layerStyle: CSSProperties | undefined = shift
    ? { transform: `translate(${shift.x * 1.2}cqmin, ${shift.y * 1.2}cqmin)`, transition: reducedMotion ? 'none' : 'transform 40s linear' }
    : undefined;

  const vars = {
    '--cs-bg': colors.background,
    '--cs-text': colors.text,
    '--cs-accent': colors.accent,
    '--cs-muted': colors.muted,
    '--cs-font': FONTS[fontId].stack,
    '--cs-weight': c.fontWeight || style.defaultWeight,
    '--cs-spacing': `${c.letterSpacing}em`,
    '--cs-scale': c.fontScale / 100,
    '--cs-speed': 1 / a.animationSpeed,
  } as CSSProperties;

  return (
    <div
      className={`cs-stage style-${style.id} pos-${a.position} align-${a.alignment} ${preview ? 'is-preview' : ''} ${className ?? ''}`}
      style={vars}
      data-style={style.id}
    >
      <div className="cs-bg" style={{ background: backgroundCss(colors), opacity: preview ? 1 : a.backgroundOpacity }} />
      <div className="cs-layer" style={layerStyle}>
        <div className="cs-slot">
          <Clock now={now} settings={settings} colors={colors} preview={preview} reducedMotion={reducedMotion} />
        </div>
        {!preview && !compact && <Badges settings={settings} now={now.getTime()} reducedMotion={reducedMotion} />}
        {!preview && !compact && <Widgets settings={settings} now={now} />}
      </div>
      {night && settings.night.redTint && <div className="cs-night-red" aria-hidden />}
      {night && <div className="cs-night-dim" aria-hidden style={{ opacity: 1 - settings.night.brightness }} />}
    </div>
  );
}

/** Countdown, focus, stopwatch and alarm, stacked in one row above or below the clock. */
function Badges({ settings, now, reducedMotion }: { settings: Settings; now: number; reducedMotion: boolean }) {
  const atTop = settings.appearance.position.startsWith('bottom');
  const sw = settings.stopwatch;
  const swPhase = stopwatchPhase(sw);
  const focus = focusState(settings.focus, now);
  const alarm = settings.alarm;
  const ap = alarmPhase(alarm, now);
  const still = reducedMotion ? 'still' : '';
  return (
    <div className={`cs-badges ${atTop ? 'at-top' : 'at-bottom'}`}>
      {ap === 'ringing' && (
        <div className={`cs-timer cs-alarm phase-done ${still}`} role="alert">
          <i aria-hidden />
          <span className="cs-timer-time">Alarm</span>
          {alarm.label && <span className="cs-timer-label">{alarm.label}</span>}
        </div>
      )}
      {ap === 'snoozed' && (
        <div className="cs-timer cs-alarm phase-paused">
          <i aria-hidden />
          <span className="cs-timer-time">Snoozed</span>
          <span className="cs-timer-label">until {formatClockTime(minutesOf(alarm.snoozedUntil!), settings.clock.hour12)}</span>
        </div>
      )}
      {settings.timer.showOnClock && <TimerBadge settings={settings} now={now} reducedMotion={reducedMotion} />}
      {settings.focus.showOnClock && focus.phase && (
        <div className={`cs-timer cs-focus ${focus.running ? 'phase-running' : 'phase-paused'} focus-${focus.phase}`} role="timer" aria-live="off">
          <i aria-hidden />
          <span className="cs-timer-label">{FOCUS_PHASE_NAMES[focus.phase]}</span>
          <span className="cs-timer-time">{formatRemaining(focus.remainingMs)}</span>
          <span className="cs-timer-label">
            {focus.round}/{focus.rounds}
            {!focus.running && ' · paused'}
          </span>
        </div>
      )}
      {sw.showOnClock && swPhase !== 'idle' && (
        <div className={`cs-timer cs-stopwatch phase-${swPhase}`} role="timer" aria-live="off">
          <i aria-hidden />
          <span className="cs-timer-time">{formatStopwatch(stopwatchElapsed(sw, now), false)}</span>
          {swPhase === 'paused' && <span className="cs-timer-label">paused</span>}
        </div>
      )}
    </div>
  );
}

const minutesOf = (ts: number) => {
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes();
};

/** Optional calendar and weather, in the corner away from the clock. */
function Widgets({ settings, now }: { settings: Settings; now: Date }) {
  const w = settings.widgets;
  const weather = weatherToShow(w, now.getTime());
  const song = nowPlayingToShow(w, useNowPlaying(w.music));
  if (!w.calendar && !weather && !song) return null;
  const pos = settings.appearance.position;
  const corner = pos.endsWith('right') ? 'left' : 'right';
  const edge = pos.startsWith('top') ? 'bottom' : 'top';
  return (
    <div className={`cs-widgets at-${edge}-${corner}`}>
      {weather && (
        <div className="cs-widget cs-weather" aria-label="Weather">
          <div className="cs-weather-temp">{formatTemp(weather.temperatureC, w.weatherUnit)}</div>
          <div className="cs-weather-words">
            <span>{weatherWords(weather.code)}</span>
            {weather.highC !== null && weather.lowC !== null && (
              <span className="cs-dim">
                {formatTemp(weather.highC, w.weatherUnit)} / {formatTemp(weather.lowC, w.weatherUnit)}
              </span>
            )}
            <span className="cs-dim">{w.weatherPlace!.name}</span>
          </div>
        </div>
      )}
      {song && (
        <div className="cs-widget cs-music" aria-label="Now playing">
          <i className="cs-music-bars" aria-hidden>
            <b />
            <b />
            <b />
          </i>
          <div className="cs-music-words">
            <span className="cs-music-title">{song.title}</span>
            {song.artist && <span className="cs-dim">{song.artist}</span>}
            {song.app && <span className="cs-dim cs-music-app">{song.app}</span>}
          </div>
        </div>
      )}
      {w.calendar && <MonthWidget now={now} />}
    </div>
  );
}

function MonthWidget({ now }: { now: Date }) {
  const today = now.getDate();
  return (
    <div className="cs-widget cs-month" aria-label="Calendar">
      <div className="cs-month-title">{now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</div>
      <div className="cs-month-grid">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <b key={i}>{d}</b>
        ))}
        {monthGrid(now)
          .flat()
          .map((d, i) => (
            <span key={i} className={d === today ? 'today' : ''}>
              {d || ''}
            </span>
          ))}
      </div>
    </div>
  );
}

/** The countdown, shown on the clock while a timer runs and as "Time's up" when it ends. */
function TimerBadge({ settings, now, reducedMotion }: { settings: Settings; now: number; reducedMotion: boolean }) {
  const t = timerState(settings.timer, now);
  if (t.phase === 'idle') return null;
  return (
    <div className={`cs-timer phase-${t.phase} ${reducedMotion ? 'still' : ''}`} role="timer" aria-live="off">
      <i aria-hidden />
      <span className="cs-timer-time">{t.phase === 'done' ? "Time's up" : formatRemaining(t.remainingMs)}</span>
      {t.phase === 'paused' && <span className="cs-timer-label">paused</span>}
      {t.label && <span className="cs-timer-label">{t.label}</span>}
    </div>
  );
}
