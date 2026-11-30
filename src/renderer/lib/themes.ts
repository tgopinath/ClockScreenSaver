import type { FontId, ThemeColors, ThemeId } from '../../shared/settings';

export interface ThemeDef {
  id: ThemeId;
  name: string;
  description: string;
  colors: ThemeColors;
  /** true when the background is light (used for the dashboard's preview chrome). */
  light: boolean;
}

const noGradient = (from: string) => ({ enabled: false, from, to: from, angle: 135 });

export const THEMES: ThemeDef[] = [
  {
    id: 'midnight-black',
    name: 'Midnight Black',
    description: 'Deep ink with crisp white type',
    light: false,
    colors: { background: '#07080b', text: '#f4f5f7', accent: '#7aa2ff', muted: '#6b7280', gradient: noGradient('#07080b') },
  },
  {
    id: 'pure-white',
    name: 'Pure White',
    description: 'Paper-bright and calm',
    light: true,
    colors: { background: '#fafafa', text: '#111214', accent: '#2563eb', muted: '#9ca3af', gradient: noGradient('#fafafa') },
  },
  {
    id: 'retro-orange',
    name: 'Retro Orange',
    description: 'Warm amber on espresso',
    light: false,
    colors: { background: '#1a120b', text: '#ff9f43', accent: '#ffd28a', muted: '#8a5a2b', gradient: noGradient('#1a120b') },
  },
  {
    id: 'neon-blue',
    name: 'Neon Blue',
    description: 'Electric cyan glow',
    light: false,
    colors: {
      background: '#030b1a',
      text: '#7df9ff',
      accent: '#2f7bff',
      muted: '#2a5c8f',
      gradient: { enabled: true, from: '#030b1a', to: '#06213f', angle: 160 },
    },
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    description: 'Hot magenta, acid yellow',
    light: false,
    colors: {
      background: '#0d0221',
      text: '#fcee0a',
      accent: '#ff2a6d',
      muted: '#05d9e8',
      gradient: { enabled: true, from: '#0d0221', to: '#2a0a4a', angle: 145 },
    },
  },
  {
    id: 'minimal-grey',
    name: 'Minimal Grey',
    description: 'Quiet graphite',
    light: false,
    colors: { background: '#2b2d31', text: '#e7e7e9', accent: '#a1a1aa', muted: '#71717a', gradient: noGradient('#2b2d31') },
  },
  {
    id: 'forest-green',
    name: 'Forest Green',
    description: 'Moss and morning light',
    light: false,
    colors: {
      background: '#0f1f17',
      text: '#e3efe6',
      accent: '#7fc98f',
      muted: '#5d7f69',
      gradient: { enabled: true, from: '#0c1a13', to: '#1b3526', angle: 170 },
    },
  },
  {
    id: 'warm-beige',
    name: 'Warm Beige',
    description: 'Linen, clay and cocoa',
    light: true,
    colors: { background: '#efe6d8', text: '#3b2f25', accent: '#b5703a', muted: '#9c8b77', gradient: noGradient('#efe6d8') },
  },
  {
    id: 'deep-purple',
    name: 'Deep Purple',
    description: 'Velvet violet',
    light: false,
    colors: {
      background: '#160c2b',
      text: '#ece6ff',
      accent: '#b28dff',
      muted: '#7a68a6',
      gradient: { enabled: true, from: '#120925', to: '#2b1452', angle: 150 },
    },
  },
  {
    id: 'oled-black',
    name: 'OLED Black',
    description: 'True black, dimmed type',
    light: false,
    colors: { background: '#000000', text: '#d9d9d9', accent: '#ffffff', muted: '#4a4a4a', gradient: noGradient('#000000') },
  },
  {
    id: 'vintage-cream',
    name: 'Vintage Cream',
    description: 'Old print, brick red',
    light: true,
    colors: { background: '#f3ead3', text: '#4a3b2a', accent: '#a23b2a', muted: '#a8977a', gradient: noGradient('#f3ead3') },
  },
  {
    id: 'apple-minimal',
    name: 'Apple-inspired Minimal',
    description: 'Soft silver, precise blue',
    light: true,
    colors: { background: '#f5f5f7', text: '#1d1d1f', accent: '#0071e3', muted: '#86868b', gradient: noGradient('#f5f5f7') },
  },
  {
    id: 'terminal-green',
    name: 'Terminal Green',
    description: 'Phosphor on black',
    light: false,
    colors: { background: '#020a04', text: '#33ff66', accent: '#a8ffbf', muted: '#1d7a37', gradient: noGradient('#020a04') },
  },
  {
    id: 'sunset-gradient',
    name: 'Sunset Gradient',
    description: 'Peach dusk into violet',
    light: false,
    colors: {
      background: '#5a2a5e',
      text: '#fff6ee',
      accent: '#ffd3a5',
      muted: '#f6c1b3',
      gradient: { enabled: true, from: '#c4553f', to: '#3f2270', angle: 165 },
    },
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    description: 'Pure greyscale contrast',
    light: false,
    colors: { background: '#121212', text: '#ffffff', accent: '#bdbdbd', muted: '#5c5c5c', gradient: noGradient('#121212') },
  },
  {
    id: 'carbon-lime',
    name: 'Carbon Lime',
    description: 'Graphite blocks with an electric lime',
    light: false,
    colors: { background: '#111214', text: '#f1f2ec', accent: '#d2ff3d', muted: '#70747c', gradient: noGradient('#111214') },
  },
];

export function getTheme(id: ThemeId): ThemeDef {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

/** Theme colours with the user's overrides applied on top. */
export function resolveColors(themeId: ThemeId, overrides: Partial<ThemeColors>): ThemeColors {
  const base = getTheme(themeId).colors;
  return {
    background: overrides.background ?? base.background,
    text: overrides.text ?? base.text,
    accent: overrides.accent ?? base.accent,
    muted: overrides.muted ?? base.muted,
    gradient: overrides.gradient ? { ...overrides.gradient } : { ...base.gradient },
  };
}

export function backgroundCss(c: ThemeColors): string {
  return c.gradient.enabled
    ? `linear-gradient(${c.gradient.angle}deg, ${c.gradient.from}, ${c.gradient.to})`
    : c.background;
}

/** Relative luminance (WCAG) of a #rrggbb colour. */
export function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

// ------------------------------------------------------------------ fonts

export const FONTS: Record<Exclude<FontId, 'auto'>, { name: string; stack: string }> = {
  system: {
    name: 'System',
    stack: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif',
  },
  inter: { name: 'Inter', stack: '"Inter Variable", "Inter", system-ui, sans-serif' },
  'space-grotesk': { name: 'Space Grotesk', stack: '"Space Grotesk Variable", system-ui, sans-serif' },
  outfit: { name: 'Outfit', stack: '"Outfit Variable", system-ui, sans-serif' },
  'jetbrains-mono': { name: 'JetBrains Mono', stack: '"JetBrains Mono Variable", ui-monospace, "SF Mono", Consolas, monospace' },
  playfair: { name: 'Playfair Display', stack: '"Playfair Display Variable", Georgia, "Times New Roman", serif' },
  orbitron: { name: 'Orbitron', stack: '"Orbitron Variable", system-ui, sans-serif' },
};
