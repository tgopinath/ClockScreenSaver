import { AlignCenter, AlignLeft, AlignRight, Play, RotateCcw } from 'lucide-react';
import { FONT_IDS, POSITIONS, setStyleOverridesPatch, styleTheme, type Alignment, type FontId, type ThemeColors } from '../../shared/settings';
import { getClockStyle } from '../clocks/registry';
import { PreviewFrame } from '../components/PreviewFrame';
import { Button, Card, ColorField, PageHeader, Row, Segmented, Select, Slider, Toggle } from '../components/ui';
import { useSettings } from '../hooks/useSettings';
import { api } from '../lib/api';
import { contrastRatio, FONTS, getTheme, resolveColors } from '../lib/themes';

const WEIGHTS = [
  [0, 'Style default'],
  [100, 'Thin'],
  [200, 'Extra light'],
  [300, 'Light'],
  [400, 'Regular'],
  [500, 'Medium'],
  [600, 'Semibold'],
  [700, 'Bold'],
  [800, 'Extra bold'],
  [900, 'Black'],
] as const;

export function CustomizePage() {
  const { settings, update } = useSettings();
  const c = settings.clock;
  const a = settings.appearance;
  const style = getClockStyle(settings.clockStyle);
  const own = styleTheme(settings);
  const colors = resolveColors(own.themeId, own.overrides);
  const theme = getTheme(own.themeId);
  const setColor = (patch: Partial<ThemeColors>) => update(setStyleOverridesPatch(settings.clockStyle, { ...own.overrides, ...patch }));
  const contrast = contrastRatio(colors.text, colors.gradient.enabled ? colors.gradient.from : colors.background);

  return (
    <div className="page">
      <PageHeader
        title="Customization"
        subtitle={`Clock, typography, layout and motion apply to every style. Colours belong to ${style.name}.`}
        actions={
          <Button variant="primary" icon={<Play size={15} />} onClick={() => void api.previewScreensaver()}>
            Preview full screen
          </Button>
        }
      />
      <div className="customize-layout">
        <div className="customize-controls">
          <Card title="Clock">
            <Row label="Time format">
              <Segmented
                label="Time format"
                value={c.hour12 ? '12' : '24'}
                options={[
                  { value: '12', label: '12-hour' },
                  { value: '24', label: '24-hour' },
                ]}
                onChange={(v) => update({ clock: { hour12: v === '12' } })}
              />
            </Row>
            <Row label="Seconds">
              <Toggle label="Show seconds" checked={c.showSeconds} onChange={(v) => update({ clock: { showSeconds: v } })} />
            </Row>
            <Row label="Date">
              <Toggle label="Show date" checked={c.showDate} onChange={(v) => update({ clock: { showDate: v } })} />
            </Row>
            <Row label="Weekday">
              <Toggle label="Show weekday" checked={c.showWeekday} onChange={(v) => update({ clock: { showWeekday: v } })} />
            </Row>
            <Row label="Time zone">
              <Toggle label="Show time zone" checked={c.showTimezone} onChange={(v) => update({ clock: { showTimezone: v } })} />
            </Row>
          </Card>

          <Card title="Typography">
            <Row label="Font family">
              <Select<FontId>
                label="Font family"
                value={c.fontFamily}
                options={FONT_IDS.map((id) => ({
                  value: id,
                  label: id === 'auto' ? `Style default (${FONTS[style.defaultFont].name})` : FONTS[id].name,
                }))}
                onChange={(v) => update({ clock: { fontFamily: v } })}
              />
            </Row>
            <Row label="Font size">
              <Slider label="Font size" min={40} max={160} step={5} value={c.fontScale} format={(v) => `${v}%`} onChange={(v) => update({ clock: { fontScale: v } })} />
            </Row>
            <Row label="Font weight">
              <Select
                label="Font weight"
                value={String(c.fontWeight)}
                options={WEIGHTS.map(([v, l]) => ({ value: String(v), label: v === 0 ? `${l} (${style.defaultWeight})` : `${l} (${v})` }))}
                onChange={(v) => update({ clock: { fontWeight: Number(v) } })}
              />
            </Row>
            <Row label="Letter spacing">
              <Slider
                label="Letter spacing"
                min={-0.1}
                max={0.5}
                step={0.01}
                value={c.letterSpacing}
                format={(v) => `${v.toFixed(2)} em`}
                onChange={(v) => update({ clock: { letterSpacing: v } })}
              />
            </Row>
          </Card>

          <Card
            title="Colours"
            subtitle={`${style.name} · based on ${theme.name}`}
            actions={
              Object.keys(own.overrides).length > 0 && (
                <Button variant="ghost" icon={<RotateCcw size={14} />} onClick={() => update(setStyleOverridesPatch(settings.clockStyle, {}))}>
                  Reset
                </Button>
              )
            }
          >
            <Row label="Background">
              <ColorField label="Background colour" value={colors.background} onChange={(v) => setColor({ background: v })} />
            </Row>
            <Row label="Text" hint={contrast < 3 ? `Low contrast (${contrast.toFixed(1)}:1)` : undefined}>
              <ColorField label="Text colour" value={colors.text} onChange={(v) => setColor({ text: v })} />
            </Row>
            <Row label="Accent">
              <ColorField label="Accent colour" value={colors.accent} onChange={(v) => setColor({ accent: v })} />
            </Row>
            <Row label="Secondary text">
              <ColorField label="Secondary text colour" value={colors.muted} onChange={(v) => setColor({ muted: v })} />
            </Row>
            <Row label="Gradient background">
              <Toggle
                label="Gradient background"
                checked={colors.gradient.enabled}
                onChange={(v) =>
                  setColor({
                    gradient: {
                      ...colors.gradient,
                      enabled: v,
                      // Turning a gradient on for a flat theme starts from its background colour.
                      ...(v && colors.gradient.from === colors.gradient.to ? { from: colors.background, to: colors.accent } : {}),
                    },
                  })
                }
              />
            </Row>
            {colors.gradient.enabled && (
              <>
                <Row label="Gradient from">
                  <ColorField label="Gradient start" value={colors.gradient.from} onChange={(v) => setColor({ gradient: { ...colors.gradient, from: v } })} />
                </Row>
                <Row label="Gradient to">
                  <ColorField label="Gradient end" value={colors.gradient.to} onChange={(v) => setColor({ gradient: { ...colors.gradient, to: v } })} />
                </Row>
                <Row label="Gradient angle">
                  <Slider label="Gradient angle" min={0} max={360} step={5} value={colors.gradient.angle} format={(v) => `${v}°`} onChange={(v) => setColor({ gradient: { ...colors.gradient, angle: v } })} />
                </Row>
              </>
            )}
            <Row label="Background opacity" hint="Below 100% your desktop shows through">
              <Slider
                label="Background opacity"
                min={0}
                max={1}
                step={0.05}
                value={a.backgroundOpacity}
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => update({ appearance: { backgroundOpacity: v } })}
              />
            </Row>
          </Card>

          <Card title="Layout">
            <Row label="Clock position">
              <div className="position-grid" role="radiogroup" aria-label="Clock position">
                {POSITIONS.map((p) => (
                  <button
                    key={p}
                    role="radio"
                    aria-checked={a.position === p}
                    aria-label={p.replace('-', ' ')}
                    title={p.replace('-', ' ')}
                    className={a.position === p ? 'active' : ''}
                    onClick={() => update({ appearance: { position: p } })}
                  >
                    <i />
                  </button>
                ))}
              </div>
            </Row>
            <Row label="Alignment">
              <Segmented<Alignment>
                label="Alignment"
                value={a.alignment}
                options={[
                  { value: 'left', label: <AlignLeft size={15} />, title: 'Left' },
                  { value: 'center', label: <AlignCenter size={15} />, title: 'Center' },
                  { value: 'right', label: <AlignRight size={15} />, title: 'Right' },
                ]}
                onChange={(v) => update({ appearance: { alignment: v } })}
              />
            </Row>
          </Card>

          <Card title="Motion">
            <Row label="Animation speed">
              <Slider
                label="Animation speed"
                min={0.25}
                max={3}
                step={0.25}
                value={a.animationSpeed}
                format={(v) => `${v.toFixed(2).replace(/0$/, '')}×`}
                onChange={(v) => update({ appearance: { animationSpeed: v } })}
              />
            </Row>
            <Row label="Reduce motion" hint="Turns off flips, drifting light and glyph rain">
              <Toggle label="Reduce motion" checked={a.reducedMotion} onChange={(v) => update({ appearance: { reducedMotion: v } })} />
            </Row>
          </Card>
        </div>
        <aside className="customize-preview">
          <PreviewFrame settings={settings} preview={false} />
          <p className="muted small">Live preview. The screensaver uses these exact settings.</p>
        </aside>
      </div>
    </div>
  );
}
