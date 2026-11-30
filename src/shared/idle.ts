/**
 * Pure idle-activation logic, separated from Electron so it can be unit tested.
 *
 * The monitor never polls on a fixed fast interval: after each check it sleeps
 * exactly until the moment the idle threshold could next be reached, so CPU use
 * while waiting is effectively zero.
 */

export interface IdleDecisionInput {
  idleSeconds: number;
  thresholdSeconds: number;
  enabled: boolean;
  paused: boolean;
  active: boolean;
  /** False right after the screensaver closes, until the user is seen to be active again. */
  armed: boolean;
}

export type IdleDecision =
  | { action: 'activate' }
  | { action: 'wait'; delayMs: number; armed: boolean };

export const MAX_CHECK_DELAY_MS = 30_000;
export const MIN_CHECK_DELAY_MS = 1_000;

export function decideIdle(i: IdleDecisionInput): IdleDecision {
  // Re-arm once we observe the user has been active more recently than the threshold.
  const armed = i.armed || i.idleSeconds < i.thresholdSeconds;

  if (!i.enabled || i.paused || i.active) {
    return { action: 'wait', delayMs: MAX_CHECK_DELAY_MS, armed };
  }
  if (armed && i.idleSeconds >= i.thresholdSeconds) {
    return { action: 'activate' };
  }
  const remaining = (i.thresholdSeconds - i.idleSeconds) * 1000;
  const delayMs = Math.min(MAX_CHECK_DELAY_MS, Math.max(MIN_CHECK_DELAY_MS, remaining));
  return { action: 'wait', delayMs, armed };
}

/** Decide whether input observed while the screensaver is showing should close it. */
export function shouldExitOnIdleDrop(prevIdle: number, idle: number, elapsedMs: number, graceMs: number): boolean {
  if (elapsedMs < graceMs) return false;
  return idle < prevIdle;
}

export function cursorMoved(
  start: { x: number; y: number },
  now: { x: number; y: number },
  threshold: number,
): boolean {
  return Math.hypot(now.x - start.x, now.y - start.y) > threshold;
}
