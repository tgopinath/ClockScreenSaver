import { Fragment, useEffect, useRef, useState } from 'react';
import { clockDigits, getZonedParts } from '../lib/time';
import { DateLine } from './DateLine';
import type { ClockProps } from './types';

/** A single split-flap card. The old digit's top half falls, revealing the new one. */
function FlipCard({ value, animate }: { value: string; animate: boolean }) {
  const [state, setState] = useState({ prev: value, cur: value, n: 0 });
  const last = useRef(value);
  useEffect(() => {
    if (value === last.current) return;
    setState((s) => ({ prev: s.cur, cur: value, n: s.n + 1 }));
    last.current = value;
  }, [value]);

  return (
    <div className="flip-card">
      <div className="flip-half flip-top">
        <span>{state.cur}</span>
      </div>
      <div className="flip-half flip-bottom">
        <span>{animate ? state.prev : state.cur}</span>
      </div>
      {animate && state.n > 0 && (
        <Fragment key={state.n}>
          <div className="flip-half flip-top flap-top">
            <span>{state.prev}</span>
          </div>
          <div className="flip-half flip-bottom flap-bottom">
            <span>{state.cur}</span>
          </div>
        </Fragment>
      )}
      <div className="flip-hinge" />
    </div>
  );
}

function Group({ value, animate }: { value: string; animate: boolean }) {
  const chars = value.padStart(2, ' ').split('');
  return (
    <div className="flip-group">
      {chars.map((c, i) => (
        <FlipCard key={i} value={c} animate={animate} />
      ))}
    </div>
  );
}

export function FlipClock({ now, settings, reducedMotion }: ClockProps) {
  const p = getZonedParts(now);
  const d = clockDigits(p, settings.clock.hour12);
  const animate = !reducedMotion;
  return (
    <div className="clock flip-clock">
      <div className="flip-row">
        <Group value={d.hours} animate={animate} />
        <Group value={d.minutes} animate={animate} />
        {settings.clock.showSeconds && <Group value={d.seconds} animate={animate} />}
        {d.period && <div className="flip-period">{d.period}</div>}
      </div>
      <DateLine now={now} settings={settings} />
    </div>
  );
}
