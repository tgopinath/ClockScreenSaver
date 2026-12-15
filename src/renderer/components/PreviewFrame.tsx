import type { ClockStyleId, Settings, ThemeId } from '../../shared/settings';
import { ClockStage } from './ClockStage';

/** A rounded, display-shaped window onto a live ClockStage. */
export function PreviewFrame({ settings, styleId, themeId, preview = true, aspect = '16 / 10', className, forceNight }: {
  settings: Settings;
  styleId?: ClockStyleId;
  themeId?: ThemeId;
  preview?: boolean;
  aspect?: string;
  className?: string;
  forceNight?: boolean;
}) {
  return (
    <div className={`preview-frame ${className ?? ''}`} style={{ aspectRatio: aspect }}>
      <ClockStage settings={settings} styleId={styleId} themeId={themeId} preview={preview} forceNight={forceNight} />
    </div>
  );
}
