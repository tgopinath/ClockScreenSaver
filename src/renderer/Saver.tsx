import { useEffect, useRef, useState } from 'react';
import type { SaverContext } from '../shared/ipc';
import { CLOCK_STYLE_IDS, type ClockStyleId } from '../shared/settings';
import { ClockStage } from './components/ClockStage';
import { useSettings } from './hooks/useSettings';
import { api } from './lib/api';

/**
 * Full-screen screensaver page, one per display. Input handling here is the first line of
 * exit detection; the main process also watches keys, the global cursor and system idle time.
 */
export function Saver() {
  const { settings } = useSettings();
  const params = new URLSearchParams(location.search);
  const blank = params.get('blank') === '1';
  const styleParam = params.get('style') as ClockStyleId | null;
  const styleId = styleParam && CLOCK_STYLE_IDS.includes(styleParam) ? styleParam : undefined;
  const [ctx, setCtx] = useState<SaverContext | null>(null);
  const [visible, setVisible] = useState(false);
  const stopped = useRef(false);

  useEffect(() => {
    void api.getSaverContext().then(setCtx);
    const t = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(t);
  }, []);

  useEffect(() => {
    const started = performance.now();
    const grace = ctx?.graceMs ?? 800;
    const threshold = ctx?.mouseMoveThreshold ?? settings.screensaver.mouseMoveThreshold;
    let origin: { x: number; y: number } | null = null;

    const exit = (reason: string) => {
      if (stopped.current || performance.now() - started < grace) return;
      stopped.current = true;
      console.info(`[saver] exit: ${reason}`);
      api.stopScreensaver();
    };
    const swallow = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      exit(e.type);
    };
    const onMove = (e: MouseEvent) => {
      if (!origin) {
        origin = { x: e.screenX, y: e.screenY };
        return;
      }
      if (Math.hypot(e.screenX - origin.x, e.screenY - origin.y) > threshold) exit(`mousemove ${origin.x},${origin.y}→${e.screenX},${e.screenY}`);
    };
    const opts = { capture: true, passive: false } as const;
    window.addEventListener('keydown', swallow, opts);
    window.addEventListener('mousedown', swallow, opts);
    window.addEventListener('wheel', swallow, opts);
    window.addEventListener('touchstart', swallow, opts);
    window.addEventListener('contextmenu', swallow, opts);
    window.addEventListener('mousemove', onMove, true);
    return () => {
      window.removeEventListener('keydown', swallow, opts);
      window.removeEventListener('mousedown', swallow, opts);
      window.removeEventListener('wheel', swallow, opts);
      window.removeEventListener('touchstart', swallow, opts);
      window.removeEventListener('contextmenu', swallow, opts);
      window.removeEventListener('mousemove', onMove, true);
    };
  }, [ctx, settings.screensaver.mouseMoveThreshold]);

  return (
    <div className={`saver ${visible ? 'in' : ''} ${blank ? 'blank' : ''}`} data-testid="saver">
      {!blank && <ClockStage settings={settings} styleId={styleId} />}
    </div>
  );
}

/** Large display number shown briefly by "Identify displays". */
export function Identify() {
  const p = new URLSearchParams(location.search);
  return (
    <div className="identify">
      <div className="identify-num">{p.get('n')}</div>
      <div className="identify-label">{p.get('label')}</div>
    </div>
  );
}
