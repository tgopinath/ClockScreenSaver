import { describe, expect, it } from 'vitest';
import { planDisplays } from '../../src/shared/displays';

const displays = [{ id: 1, primary: true }, { id: 2, primary: false }, { id: 3, primary: false }];

describe('multi-monitor plan', () => {
  it('all displays get a clock', () => {
    expect(planDisplays(displays, { displayMode: 'all', selectedDisplayIds: [], blankOtherDisplays: true })).toEqual([
      { displayId: 1, showClock: true }, { displayId: 2, showClock: true }, { displayId: 3, showClock: true },
    ]);
  });
  it('selected display shows clock, others blanked', () => {
    expect(planDisplays(displays, { displayMode: 'selected', selectedDisplayIds: [2], blankOtherDisplays: true })).toEqual([
      { displayId: 1, showClock: false }, { displayId: 2, showClock: true }, { displayId: 3, showClock: false },
    ]);
  });
  it('others left alone when blanking is off', () => {
    expect(planDisplays(displays, { displayMode: 'selected', selectedDisplayIds: [2, 3], blankOtherDisplays: false })).toEqual([
      { displayId: 2, showClock: true }, { displayId: 3, showClock: true },
    ]);
  });
  it('falls back to the primary display when the chosen one is disconnected', () => {
    expect(planDisplays(displays, { displayMode: 'selected', selectedDisplayIds: [99], blankOtherDisplays: false })).toEqual([{ displayId: 1, showClock: true }]);
  });
  it('no displays → nothing', () => {
    expect(planDisplays([], { displayMode: 'all', selectedDisplayIds: [], blankOtherDisplays: true })).toEqual([]);
  });
});
