import { useRef } from 'react';
import { useFrameTime } from '../hooks/useNow';
import { getZonedParts, offsetMinutes } from '../lib/time';
import { DateLine } from './DateLine';
import type { ClockProps } from './types';

const TICKS = Array.from({ length: 60 }, (_, i) => i);

export function AnalogClock({ now, settings, preview, reducedMotion }: ClockProps) {
  // Full-screen: the second hand sweeps smoothly (one transform per frame).
  // Previews / reduced motion: it ticks once per second.
  const sweep = !preview && !reducedMotion && settings.clock.showSeconds;
  const frameMs = useFrameTime(sweep);
  const ms = sweep ? Math.max(frameMs, now.getTime()) : now.getTime();
  const p = getZonedParts(new Date(ms));
  const frac = sweep ? (ms % 1000) / 1000 : 0;

  const sec = p.second + frac;
  const min = p.minute + sec / 60;
  const hr = (p.hour % 12) + min / 60;

  // For ticking mode use an ever-increasing angle so the CSS transition never spins backwards.
  const localSeconds = Math.floor(ms / 1000) + offsetMinutes(now) * 60;
  const tickAngle = (localSeconds % 86400) * 6;
  const prevTick = useRef(tickAngle);
  const wrapped = tickAngle < prevTick.current;
  prevTick.current = tickAngle;
  const secAngle = sweep ? sec * 6 : tickAngle;

  return (
    <div className="clock analog-clock">
      <svg className="analog-face" viewBox="0 0 200 200" role="img" aria-label="Analog clock">
        <circle cx="100" cy="100" r="96" className="analog-rim" />
        {TICKS.map((i) => {
          const major = i % 5 === 0;
          return (
            <line
              key={i}
              x1="100"
              y1={major ? 10 : 11}
              x2="100"
              y2={major ? 22 : 16}
              className={major ? 'analog-tick major' : 'analog-tick'}
              transform={`rotate(${i * 6} 100 100)`}
            />
          );
        })}
        <line x1="100" y1="112" x2="100" y2="52" className="analog-hand hour" transform={`rotate(${hr * 30} 100 100)`} />
        <line x1="100" y1="114" x2="100" y2="28" className="analog-hand minute" transform={`rotate(${min * 6} 100 100)`} />
        {settings.clock.showSeconds && (
          <g
            className={`analog-second ${!sweep && !wrapped && !reducedMotion ? 'ticking' : ''}`}
            style={{ transform: `rotate(${secAngle}deg)` }}
          >
            <line x1="100" y1="124" x2="100" y2="18" className="analog-hand second" />
            <circle cx="100" cy="100" r="3.2" className="analog-second-cap" />
          </g>
        )}
        <circle cx="100" cy="100" r="4.5" className="analog-cap" />
      </svg>
      <DateLine now={now} settings={settings} />
    </div>
  );
}
