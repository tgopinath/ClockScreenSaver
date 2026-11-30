import type { ComponentType } from 'react';
import type { ClockStyleId } from '../../shared/settings';
import { AnalogClock } from './AnalogClock';
import { BlocksClock } from './BlocksClock';
import { CalendarClock } from './CalendarClock';
import { FlipClock } from './FlipClock';
import { LedClock } from './LedClock';
import { MatrixClock } from './MatrixClock';
import { MinimalClock } from './MinimalClock';
import { ModernClock } from './ModernClock';
import type { ClockProps, ClockStyleMeta } from './types';
import { WordClock } from './WordClock';
import { WorldClock } from './WorldClock';
import { ZenClock } from './ZenClock';

export const CLOCK_STYLES: (ClockStyleMeta & { component: ComponentType<ClockProps> })[] = [
  { id: 'flip', name: 'Classic Flip', description: 'Split-flap cards that fall into place', defaultFont: 'inter', defaultWeight: 700, component: FlipClock },
  { id: 'minimal', name: 'Minimal Digital', description: 'Large, light HH:MM:SS', defaultFont: 'inter', defaultWeight: 200, component: MinimalClock },
  { id: 'modern', name: 'Modern Digital', description: 'Contemporary type over a soft gradient aura', defaultFont: 'space-grotesk', defaultWeight: 600, component: ModernClock },
  { id: 'analog', name: 'Analog', description: 'Sweeping hands on a minimal dial', defaultFont: 'system', defaultWeight: 500, component: AnalogClock },
  { id: 'world', name: 'World Clock', description: 'Your cities side by side', defaultFont: 'inter', defaultWeight: 400, component: WorldClock },
  { id: 'word', name: 'Word Clock', description: 'The time, spelled out in a letter grid', defaultFont: 'outfit', defaultWeight: 600, component: WordClock },
  { id: 'matrix', name: 'Matrix', description: 'Terminal time over falling glyphs', defaultFont: 'jetbrains-mono', defaultWeight: 500, component: MatrixClock },
  { id: 'led', name: 'Retro LED', description: 'Glowing seven-segment display', defaultFont: 'orbitron', defaultWeight: 600, component: LedClock },
  { id: 'calendar', name: 'Calendar', description: 'Large time with the month at a glance', defaultFont: 'outfit', defaultWeight: 300, component: CalendarClock },
  { id: 'zen', name: 'Zen', description: 'Only the time, breathing slowly', defaultFont: 'outfit', defaultWeight: 200, component: ZenClock },
  { id: 'blocks', name: 'Blocks', description: 'Hours and minutes as rectangles that fill the screen', defaultFont: 'space-grotesk', defaultWeight: 700, component: BlocksClock },
];

export function getClockStyle(id: ClockStyleId) {
  return CLOCK_STYLES.find((s) => s.id === id) ?? CLOCK_STYLES[0];
}
