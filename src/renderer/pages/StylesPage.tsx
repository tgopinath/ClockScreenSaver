import { Check, Maximize2 } from 'lucide-react';
import { CLOCK_STYLES } from '../clocks/registry';
import { PreviewFrame } from '../components/PreviewFrame';
import { PageHeader } from '../components/ui';
import { useSettings } from '../hooks/useSettings';
import { api } from '../lib/api';

export function StylesPage() {
  const { settings, update } = useSettings();
  return (
    <div className="page">
      <PageHeader title="Clock Styles" subtitle="Eleven designs, all live. Pick one for your screensaver." />
      <div className="gallery">
        {CLOCK_STYLES.map((s) => {
          const selected = settings.clockStyle === s.id;
          return (
            <div key={s.id} className={`gallery-card ${selected ? 'selected' : ''}`}>
              <button className="gallery-hit" onClick={() => update({ clockStyle: s.id })} aria-pressed={selected} aria-label={`Use ${s.name}`}>
                <PreviewFrame settings={settings} styleId={s.id} />
              </button>
              <div className="gallery-meta">
                <div>
                  <div className="gallery-name">
                    {s.name}
                    {selected && (
                      <span className="badge">
                        <Check size={12} /> Selected
                      </span>
                    )}
                  </div>
                  <div className="muted small">{s.description}</div>
                </div>
                <button className="icon-btn" title={`Preview ${s.name} full screen`} aria-label={`Preview ${s.name} full screen`} onClick={() => void api.previewScreensaver(s.id)}>
                  <Maximize2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
