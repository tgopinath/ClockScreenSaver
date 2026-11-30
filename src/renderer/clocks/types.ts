import type { ClockStyleId, FontId, Settings, ThemeColors } from '../../shared/settings';

export interface ClockProps {
  now: Date;
  settings: Settings;
  colors: ThemeColors;
  /** Small dashboard preview: animations are cheaper and decorative motion is reduced. */
  preview: boolean;
  /** Effective "reduce motion" (user setting or OS preference). */
  reducedMotion: boolean;
}

export interface ClockStyleMeta {
  id: ClockStyleId;
  name: string;
  description: string;
  defaultFont: Exclude<FontId, 'auto'>;
  defaultWeight: number;
}
