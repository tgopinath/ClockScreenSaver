import { describe, expect, it } from 'vitest';
import { cursorMoved, decideIdle, MAX_CHECK_DELAY_MS, shouldExitOnIdleDrop } from '../../src/shared/idle';

const base = { thresholdSeconds: 300, enabled: true, paused: false, active: false, armed: true };

describe('idle activation', () => {
  it('activates at the threshold', () => {
    expect(decideIdle({ ...base, idleSeconds: 300 })).toEqual({ action: 'activate' });
    expect(decideIdle({ ...base, idleSeconds: 299 }).action).toBe('wait');
  });
  it('sleeps until the threshold could be reached (capped)', () => {
    expect(decideIdle({ ...base, idleSeconds: 290 })).toMatchObject({ delayMs: 10_000 });
    expect(decideIdle({ ...base, idleSeconds: 0 })).toMatchObject({ delayMs: MAX_CHECK_DELAY_MS });
  });
  it('never activates when disabled, paused or already active', () => {
    for (const k of ['paused', 'active'] as const) expect(decideIdle({ ...base, [k]: true, idleSeconds: 999 }).action).toBe('wait');
    expect(decideIdle({ ...base, enabled: false, idleSeconds: 999 }).action).toBe('wait');
  });
  it('does not re-trigger right after closing until the user is active again', () => {
    const afterStop = { ...base, armed: false, idleSeconds: 400 };
    expect(decideIdle(afterStop)).toMatchObject({ action: 'wait', armed: false });
    const userBack = decideIdle({ ...afterStop, idleSeconds: 2 });
    expect(userBack).toMatchObject({ action: 'wait', armed: true });
  });
  it.each([1, 2, 5, 10, 15, 30])('works for %i minute timeout', (m) => {
    expect(decideIdle({ ...base, thresholdSeconds: m * 60, idleSeconds: m * 60 }).action).toBe('activate');
    expect(decideIdle({ ...base, thresholdSeconds: m * 60, idleSeconds: m * 60 - 1 }).action).toBe('wait');
  });
});

describe('exit detection', () => {
  it('idle counter reset means input happened (after grace)', () => {
    expect(shouldExitOnIdleDrop(40, 0, 2000, 600)).toBe(true);
    expect(shouldExitOnIdleDrop(40, 0, 100, 600)).toBe(false);
    expect(shouldExitOnIdleDrop(40, 41, 2000, 600)).toBe(false);
  });
  it('mouse must move past the threshold', () => {
    expect(cursorMoved({ x: 0, y: 0 }, { x: 5, y: 5 }, 12)).toBe(false);
    expect(cursorMoved({ x: 0, y: 0 }, { x: 10, y: 10 }, 12)).toBe(true);
  });
});
