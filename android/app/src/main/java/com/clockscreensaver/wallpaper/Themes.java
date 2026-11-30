package com.clockscreensaver.wallpaper;

/** The same 16 themes and per-style defaults as the desktop app (src/renderer/lib/themes.ts). */
public final class Themes {
  private Themes() {}

  public static final class Theme {
    public final String id, name;
    public final int bg, text, accent, muted, gradFrom, gradTo;
    public final boolean gradient;
    public final float angle;

    Theme(String id, String name, String bg, String text, String accent, String muted, String from, String to, float angle) {
      this.id = id;
      this.name = name;
      this.bg = color(bg);
      this.text = color(text);
      this.accent = color(accent);
      this.muted = color(muted);
      this.gradient = from != null;
      this.gradFrom = from != null ? color(from) : this.bg;
      this.gradTo = to != null ? color(to) : this.bg;
      this.angle = angle;
    }
  }

  static int color(String hex) {
    return 0xff000000 | Integer.parseInt(hex.substring(1), 16);
  }

  public static final Theme[] ALL = {
    new Theme("midnight-black", "Midnight Black", "#07080b", "#f4f5f7", "#7aa2ff", "#6b7280", null, null, 0),
    new Theme("pure-white", "Pure White", "#fafafa", "#111214", "#2563eb", "#9ca3af", null, null, 0),
    new Theme("retro-orange", "Retro Orange", "#1a120b", "#ff9f43", "#ffd28a", "#8a5a2b", null, null, 0),
    new Theme("neon-blue", "Neon Blue", "#030b1a", "#7df9ff", "#2f7bff", "#2a5c8f", "#030b1a", "#06213f", 160),
    new Theme("cyberpunk", "Cyberpunk", "#0d0221", "#fcee0a", "#ff2a6d", "#05d9e8", "#0d0221", "#2a0a4a", 145),
    new Theme("minimal-grey", "Minimal Grey", "#2b2d31", "#e7e7e9", "#a1a1aa", "#71717a", null, null, 0),
    new Theme("forest-green", "Forest Green", "#0f1f17", "#e3efe6", "#7fc98f", "#5d7f69", "#0c1a13", "#1b3526", 170),
    new Theme("warm-beige", "Warm Beige", "#efe6d8", "#3b2f25", "#b5703a", "#9c8b77", null, null, 0),
    new Theme("deep-purple", "Deep Purple", "#160c2b", "#ece6ff", "#b28dff", "#7a68a6", "#120925", "#2b1452", 150),
    new Theme("oled-black", "OLED Black", "#000000", "#d9d9d9", "#ffffff", "#4a4a4a", null, null, 0),
    new Theme("vintage-cream", "Vintage Cream", "#f3ead3", "#4a3b2a", "#a23b2a", "#a8977a", null, null, 0),
    new Theme("apple-minimal", "Apple-inspired Minimal", "#f5f5f7", "#1d1d1f", "#0071e3", "#86868b", null, null, 0),
    new Theme("terminal-green", "Terminal Green", "#020a04", "#33ff66", "#a8ffbf", "#1d7a37", null, null, 0),
    new Theme("sunset-gradient", "Sunset Gradient", "#5a2a5e", "#fff6ee", "#ffd3a5", "#f6c1b3", "#c4553f", "#3f2270", 165),
    new Theme("monochrome", "Monochrome", "#121212", "#ffffff", "#bdbdbd", "#5c5c5c", null, null, 0),
    new Theme("carbon-lime", "Carbon Lime", "#111214", "#f1f2ec", "#d2ff3d", "#70747c", null, null, 0),
  };

  public static Theme get(String id) {
    for (Theme t : ALL) if (t.id.equals(id)) return t;
    return ALL[0];
  }

  public static final String[] STYLES = {"flip", "minimal", "modern", "analog", "world", "word", "matrix", "led", "calendar", "zen", "blocks"};
  public static final String[] STYLE_NAMES = {"Classic Flip", "Minimal Digital", "Modern Digital", "Analog", "World Clock", "Word Clock", "Matrix", "Retro LED", "Calendar", "Zen", "Blocks"};
  private static final String[] DEFAULT_THEMES = {"midnight-black", "pure-white", "sunset-gradient", "apple-minimal", "neon-blue", "warm-beige", "terminal-green", "retro-orange", "deep-purple", "forest-green", "carbon-lime"};

  public static String defaultTheme(String style) {
    for (int i = 0; i < STYLES.length; i++) if (STYLES[i].equals(style)) return DEFAULT_THEMES[i];
    return DEFAULT_THEMES[0];
  }

  public static String styleName(String style) {
    for (int i = 0; i < STYLES.length; i++) if (STYLES[i].equals(style)) return STYLE_NAMES[i];
    return STYLE_NAMES[0];
  }

  public static boolean isStyle(String s) {
    for (String x : STYLES) if (x.equals(s)) return true;
    return false;
  }

  /** a over b at fraction t (0..1), ignoring alpha. */
  public static int mix(int a, int b, float t) {
    int ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    int br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    return 0xff000000 | (Math.round(br + (ar - br) * t) << 16) | (Math.round(bg + (ag - bg) * t) << 8) | Math.round(bb + (ab - bb) * t);
  }

  public static int alpha(int c, float a) {
    return (Math.round(Math.max(0, Math.min(1, a)) * 255) << 24) | (c & 0xffffff);
  }
}
