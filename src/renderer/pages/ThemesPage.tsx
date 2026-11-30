import { Check, RotateCcw } from 'lucide-react';
import { PreviewFrame } from '../components/PreviewFrame';
import { Button, PageHeader, Segmented } from '../components/ui';
import { useSettings } from '../hooks/useSettings';
import { THEMES } from '../lib/themes';
import { getClockStyle } from '../clocks/registry';
import { setStyleOverridesPatch, setStyleThemePatch, styleTheme } from '../../shared/settings';

export function ThemesPage() {
  const { settings, update } = useSettings();
  const style = getClockStyle(settings.clockStyle);
  const current = styleTheme(settings);
  const customized = Object.keys(current.overrides).length > 0;
  return (
    <div className="page">
      <PageHeader
        title="Themes"
        subtitle={`Every clock style keeps its own theme. Choosing a theme here applies it to ${style.name}.`}
        actions={
          <div className="inline-field">
            <span className="muted small">App appearance</span>
            <Segmented
              label="App appearance"
              value={settings.ui.colorScheme}
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
              onChange={(v) => update({ ui: { colorScheme: v } })}
            />
          </div>
        }
      />
      {customized && (
        <div className="notice">
          <span>Your custom colours are applied on top of the selected theme.</span>
          <Button variant="ghost" icon={<RotateCcw size={14} />} onClick={() => update(setStyleOverridesPatch(settings.clockStyle, {}))}>
            Reset to theme colours
          </Button>
        </div>
      )}
      <div className="gallery themes">
        {THEMES.map((t) => {
          const selected = current.themeId === t.id;
          return (
            <div key={t.id} className={`gallery-card ${selected ? 'selected' : ''}`}>
              <button
                className="gallery-hit"
                aria-pressed={selected}
                aria-label={`Use ${t.name} theme`}
                onClick={() => update(setStyleThemePatch(settings.clockStyle, t.id))}
              >
                <PreviewFrame settings={settings} themeId={t.id} />
              </button>
              <div className="gallery-meta">
                <div>
                  <div className="gallery-name">
                    {t.name}
                    {selected && (
                      <span className="badge">
                        <Check size={12} /> Active
                      </span>
                    )}
                  </div>
                  <div className="muted small">{t.description}</div>
                </div>
                <div className="theme-dots" aria-hidden>
                  {[t.colors.background, t.colors.text, t.colors.accent].map((c, i) => (
                    <i key={i} style={{ background: c }} />
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
