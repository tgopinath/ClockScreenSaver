import { useEffect, useRef } from 'react';
import { clockDigits, getZonedParts, systemTimeZone } from '../lib/time';
import type { ClockProps } from './types';

const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789:.=+<>';

/**
 * Falling-glyph background drawn on a canvas at a deliberately low frame rate
 * (≈16 fps full-screen, 8 fps in previews) and paused when the page is hidden.
 */
function GlyphRain({ color, speed, preview, still }: { color: string; speed: number; preview: boolean; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, preview ? 1 : 1.5);
    let cols: number[] = [];
    let size = 16;
    let w = 0;
    let h = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = Math.max(1, Math.floor(r.width));
      h = Math.max(1, Math.floor(r.height));
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      size = Math.max(8, Math.round(Math.min(w, h) / 42));
      const n = Math.ceil(w / size);
      cols = Array.from({ length: n }, () => Math.floor(Math.random() * (h / size)));
      ctx.clearRect(0, 0, w, h);
    };

    const draw = () => {
      // Fade previous frame to leave trails, then draw one glyph per column.
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = `${size}px "JetBrains Mono Variable", ui-monospace, monospace`;
      for (let i = 0; i < cols.length; i++) {
        const ch = GLYPHS[(Math.random() * GLYPHS.length) | 0];
        const y = cols[i] * size;
        ctx.fillStyle = color;
        ctx.globalAlpha = Math.random() > 0.96 ? 0.9 : 0.35;
        ctx.fillText(ch, i * size, y);
        if (y > h && Math.random() > 0.975) cols[i] = 0;
        else cols[i]++;
      }
      ctx.globalAlpha = 1;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    if (still) {
      for (let i = 0; i < 40; i++) draw();
      return () => ro.disconnect();
    }

    const fps = (preview ? 8 : 16) * speed;
    const interval = 1000 / Math.max(2, fps);
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || t - last < interval) return;
      last = t;
      draw();
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [color, speed, preview, still]);

  return <canvas ref={ref} className="matrix-canvas" aria-hidden />;
}

export function MatrixClock({ now, settings, colors, preview, reducedMotion }: ClockProps) {
  const p = getZonedParts(now);
  const d = clockDigits(p, settings.clock.hour12);
  const dateParts: string[] = [];
  if (settings.clock.showDate) dateParts.push(`${p.year}.${String(p.month).padStart(2, '0')}.${String(p.day).padStart(2, '0')}`);
  if (settings.clock.showWeekday) dateParts.push(['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][p.weekday]);
  if (settings.clock.showTimezone) dateParts.push(systemTimeZone().toUpperCase());

  return (
    <>
      <GlyphRain color={colors.muted} speed={settings.appearance.animationSpeed} preview={preview} still={reducedMotion} />
      <div className="clock matrix-clock">
        <div className="matrix-time">
          {d.hours}
          <span className="matrix-colon">:</span>
          {d.minutes}
          {settings.clock.showSeconds && (
            <>
              <span className="matrix-colon">:</span>
              {d.seconds}
            </>
          )}
          {d.period && <span className="matrix-period">{d.period}</span>}
        </div>
        {dateParts.length > 0 && <div className="matrix-date">{`> ${dateParts.join('  //  ')}`}<span className="matrix-cursor">_</span></div>}
      </div>
    </>
  );
}
