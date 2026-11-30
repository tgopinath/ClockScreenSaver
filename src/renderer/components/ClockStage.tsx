import { useEffect, useState, type CSSProperties } from 'react';
import { styleTheme, type ClockStyleId, type Settings, type ThemeId } from '../../shared/settings';
import { getClockStyle } from '../clocks/registry';
import { useNow } from '../hooks/useNow';
import { backgroundCss, FONTS, resolveColors } from '../lib/themes';
import { formatRemaining, timerState } from '../../shared/timer';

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
}

/**
 * The clock rendering surface. It sizes everything with container query units, so the
 * same component fills a 6K display or a 200 px gallery card at identical proportions.
 */
export function ClockStage({ settings, styleId, themeId, preview = false, className }: Props) {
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
      <div className="cs-layer">
        <div className="cs-slot">
          <Clock now={now} settings={settings} colors={colors} preview={preview} reducedMotion={reducedMotion} />
        </div>
        {!preview && settings.timer.showOnClock && <TimerBadge settings={settings} now={now.getTime()} reducedMotion={reducedMotion} />}
      </div>
    </div>
  );
}

/** The countdown, shown on the clock while a timer runs and as "Time's up" when it ends. */
function TimerBadge({ settings, now, reducedMotion }: { settings: Settings; now: number; reducedMotion: boolean }) {
  const t = timerState(settings.timer, now);
  if (t.phase === 'idle') return null;
  const atTop = settings.appearance.position.startsWith('bottom');
  return (
    <div className={`cs-timer ${atTop ? 'at-top' : 'at-bottom'} phase-${t.phase} ${reducedMotion ? 'still' : ''}`} role="timer" aria-live="off">
      <i aria-hidden />
      <span className="cs-timer-time">{t.phase === 'done' ? "Time's up" : formatRemaining(t.remainingMs)}</span>
      {t.phase === 'paused' && <span className="cs-timer-label">paused</span>}
      {t.label && <span className="cs-timer-label">{t.label}</span>}
    </div>
  );
}
