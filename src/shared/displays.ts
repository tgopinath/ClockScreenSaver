import type { ScreensaverSettings } from './settings';

export interface DisplayLike {
  id: number;
  primary: boolean;
}

export interface DisplayPlan {
  displayId: number;
  showClock: boolean;
}

/**
 * Which displays get a clock, which get blanked, and which are left alone.
 * If none of the selected displays are connected, the primary display shows the clock.
 */
export function planDisplays(displays: DisplayLike[], ss: Pick<ScreensaverSettings, 'displayMode' | 'selectedDisplayIds' | 'blankOtherDisplays'>): DisplayPlan[] {
  if (displays.length === 0) return [];
  if (ss.displayMode === 'all') return displays.map((d) => ({ displayId: d.id, showClock: true }));

  const ids = new Set(ss.selectedDisplayIds);
  let clockIds = displays.filter((d) => ids.has(d.id)).map((d) => d.id);
  if (clockIds.length === 0) {
    const primary = displays.find((d) => d.primary) ?? displays[0];
    clockIds = [primary.id];
  }
  const plan: DisplayPlan[] = [];
  for (const d of displays) {
    const showClock = clockIds.includes(d.id);
    if (showClock || ss.blankOtherDisplays) plan.push({ displayId: d.id, showClock });
  }
  return plan;
}
