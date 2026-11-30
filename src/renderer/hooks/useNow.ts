import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * One shared ticker for the whole page. It fires just after each wall-clock second
 * boundary (re-aligned on every tick, so it never drifts from system time) and stops
 * completely when nothing is subscribed.
 */
const listeners = new Set<() => void>();
let current = Date.now();
let timer: ReturnType<typeof setTimeout> | null = null;

function schedule() {
  const delay = 1000 - (Date.now() % 1000) + 8;
  timer = setTimeout(() => {
    current = Date.now();
    listeners.forEach((l) => l());
    schedule();
  }, delay);
}

function subscribe(l: () => void) {
  listeners.add(l);
  if (!timer) {
    current = Date.now();
    schedule();
  }
  return () => {
    listeners.delete(l);
    if (listeners.size === 0 && timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

if (typeof document !== 'undefined') {
  // After sleep or a clock change, refresh immediately instead of waiting for the next tick.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && timer) {
      clearTimeout(timer);
      current = Date.now();
      listeners.forEach((l) => l());
      schedule();
    }
  });
}

/** Current time, updated once per second. */
export function useNow(): Date {
  const ms = useSyncExternalStore(subscribe, () => current);
  return new Date(ms);
}

/** Milliseconds timestamp updated every animation frame (only while `enabled`). */
export function useFrameTime(enabled: boolean): number {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    const loop = () => {
      setT(Date.now());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [enabled]);
  return t;
}
