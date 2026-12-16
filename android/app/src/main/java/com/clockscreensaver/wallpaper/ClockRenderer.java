package com.clockscreensaver.wallpaper;

import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.RadialGradient;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.Locale;

/**
 * Draws every clock style natively on a Canvas, following the desktop designs. Everything is
 * sized from the canvas size, so the same code draws the full-screen wallpaper and the small
 * previews in the settings screen.
 */
public final class ClockRenderer {

  public static final class Config {
    public String style = "flip";
    public Themes.Theme theme = Themes.ALL[0];
    public boolean hour12, seconds = true, date = true, timerOnClock = true;
    /** Phones: draw compact clocks in the upper part, clear of the home-screen icons. */
    public boolean nearTop = true;
    /** Pixels covered by the status bar (top) and navigation/search bar (bottom). */
    public int insetTop, insetBottom;
    public ClockModel.Timer timer = new ClockModel.Timer();
    public ZoneId zone = ZoneId.systemDefault();
    /** Night look: 0 off, 1 scheduled, 2 always; brightness in percent. */
    public int nightMode, nightFrom = 22 * 60, nightTo = 7 * 60, nightBrightness = 40;
    public boolean nightRed = true, pixelShift = true;
    public ClockModel.Focus focus = new ClockModel.Focus();
    public long swStarted, swAccumulated;
    /** Now playing: {title, artist} or null; read each frame while the pill is on. */
    public java.util.function.Supplier<String[]> music;
  }

  /** True when the theme's background is light (for dark status-bar and launcher text). */
  public static boolean isLight(Themes.Theme t) {
    int c = t.gradient ? Themes.mix(t.gradFrom, t.gradTo, 0.5f) : t.bg;
    double r = ((c >> 16) & 255) / 255.0, g = ((c >> 8) & 255) / 255.0, b = (c & 255) / 255.0;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6;
  }

  /** How often a style needs a new frame. */
  public static long frameMs(String style) {
    return "matrix".equals(style) ? 80 : 1000;
  }

  private static final Typeface THIN = Typeface.create("sans-serif-thin", Typeface.NORMAL);
  private static final Typeface LIGHT = Typeface.create("sans-serif-light", Typeface.NORMAL);
  private static final Typeface REGULAR = Typeface.create("sans-serif", Typeface.NORMAL);
  private static final Typeface MEDIUM = Typeface.create("sans-serif-medium", Typeface.NORMAL);
  private static final Typeface BOLD = Typeface.create("sans-serif", Typeface.BOLD);
  private static final Typeface BLACK = Typeface.create("sans-serif-black", Typeface.NORMAL);
  private static final Typeface MONO = Typeface.MONOSPACE;
  private static final Typeface MONO_BOLD = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD);

  private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint f = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Rect tb = new Rect();
  private final RectF r = new RectF();
  private final Path path = new Path();

  private int w, h;
  private boolean compactTop;
  private float u;
  private Config cfg;
  private Themes.Theme t;
  private ZonedDateTime now;
  private long nowMs;
  private String[] d;

  public void draw(Canvas c, int width, int height, long nowMillis, Config config) {
    w = width;
    h = height;
    u = Math.min(w, h);
    cfg = config;
    t = config.theme;
    nowMs = nowMillis;
    now = ZonedDateTime.ofInstant(Instant.ofEpochMilli(nowMillis), config.zone);
    d = ClockModel.digits(now.getHour(), now.getMinute(), now.getSecond(), config.hour12);
    background(c);
    c.save();
    if (config.pixelShift) {
      float[] o = ClockModel.pixelShift(nowMillis);
      c.translate(o[0] * u * 0.012f, o[1] * u * 0.012f);
    }
    int fullH = h;
    boolean compact = !"matrix".equals(config.style) && !"blocks".equals(config.style) && !"world".equals(config.style) && !"calendar".equals(config.style);
    compactTop = config.nearTop && compact && h > w * 1.3f;
    if (compactTop) {
      h = Math.round(h * 0.58f);
      u = Math.min(w, h);
    }
    switch (config.style) {
      case "minimal": minimal(c); break;
      case "modern": modern(c); break;
      case "analog": analog(c); break;
      case "world": world(c); break;
      case "word": word(c); break;
      case "matrix": matrix(c); break;
      case "led": led(c); break;
      case "calendar": calendar(c); break;
      case "zen": zen(c); break;
      case "blocks": blocks(c); break;
      default: flip(c);
    }
    h = fullH;
    u = Math.min(w, h);
    badges(c);
    c.restore();
    if (ClockModel.nightActive(config.nightMode, config.nightFrom, config.nightTo, now.getHour() * 60 + now.getMinute())) {
      // Multiplying by pure red keeps only the red channel; then dim.
      if (config.nightRed) c.drawColor(0xffff0000, PorterDuff.Mode.MULTIPLY);
      int a = Math.round(255 * (1 - Math.max(10, Math.min(100, config.nightBrightness)) / 100f));
      c.drawColor(a << 24);
    }
  }

  /** Countdown, focus and stopwatch pills, side by side. */
  private void badges(Canvas c) {
    java.util.List<String[]> items = new java.util.ArrayList<>(); // {time, label, "done"?}
    if (cfg.timerOnClock) {
      ClockModel.Phase ph = ClockModel.phase(cfg.timer, nowMs);
      if (ph != ClockModel.Phase.IDLE) {
        boolean done = ph == ClockModel.Phase.DONE;
        String label = cfg.timer.label == null ? "" : cfg.timer.label;
        if (ph == ClockModel.Phase.PAUSED) label = label.isEmpty() ? "paused" : label + " · paused";
        items.add(new String[] {done ? "Time's up" : ClockModel.formatRemaining(ClockModel.remaining(cfg.timer, nowMs)), label, done ? "1" : ""});
      }
    }
    ClockModel.FocusState fs = ClockModel.focusState(cfg.focus, nowMs);
    if (fs != null) items.add(new String[] {ClockModel.formatRemaining(fs.remaining), fs.phase + " " + fs.round + "/" + cfg.focus.rounds + (fs.running ? "" : " · paused"), ""});
    if (cfg.swStarted > 0 || cfg.swAccumulated > 0) {
      long e = cfg.swAccumulated + (cfg.swStarted > 0 ? Math.max(0, nowMs - cfg.swStarted) : 0);
      items.add(new String[] {ClockModel.formatStopwatch(e), cfg.swStarted > 0 ? "stopwatch" : "stopwatch · paused", ""});
    }
    if (cfg.music != null) {
      String[] song = cfg.music.get();
      String[] pill = song == null ? null : ClockModel.musicPill(song[0], song[1]);
      if (pill != null) items.add(pill);
    }
    if (items.isEmpty()) return;
    float size = u * 0.034f, gapBetween = size * 0.8f;
    float[] widths = new float[items.size()];
    float total = 0;
    for (int i = 0; i < items.size(); i++) {
      widths[i] = pillWidth(items.get(i), size);
      total += widths[i] + (i > 0 ? gapBetween : 0);
    }
    float scale = total > w * 0.94f ? w * 0.94f / total : 1;
    float x = (w - total * scale) / 2f;
    for (int i = 0; i < items.size(); i++) {
      pill(c, items.get(i), size * scale, x);
      x += (widths[i] + gapBetween) * scale;
    }
  }

  private float pillWidth(String[] it, float size) {
    Paint tp = text(BOLD, size, t.text);
    float tw = tp.measureText(it[0]);
    tp.setTypeface(MEDIUM);
    float lw = it[1].isEmpty() ? 0 : tp.measureText(it[1]) + size * 0.45f;
    return size * 0.5f + size * 0.45f + tw + lw + size * 1.4f;
  }

  // ------------------------------------------------------------------ helpers

  private void background(Canvas c) {
    p.reset();
    p.setAntiAlias(true);
    if (t.gradient) {
      // CSS angle: 0deg points up, 90deg points right.
      double a = Math.toRadians(t.angle);
      float dx = (float) Math.sin(a), dy = (float) -Math.cos(a);
      float half = Math.abs(w / 2f * dx) + Math.abs(h / 2f * dy);
      p.setShader(new LinearGradient(w / 2f - dx * half, h / 2f - dy * half, w / 2f + dx * half, h / 2f + dy * half, t.gradFrom, t.gradTo, Shader.TileMode.CLAMP));
    } else p.setColor(t.bg);
    c.drawRect(0, 0, w, h, p);
    p.setShader(null);
  }

  private Paint text(Typeface tf, float size, int color) {
    p.reset();
    p.setAntiAlias(true);
    p.setTypeface(tf);
    p.setTextSize(size);
    p.setColor(color);
    p.setTextAlign(Paint.Align.LEFT);
    return p;
  }

  /** Size at which `s` fits maxW wide and whose digit height fits maxH. */
  private float fit(Typeface tf, String s, float maxW, float maxH) {
    p.reset();
    p.setTypeface(tf);
    p.setTextSize(100);
    float tw = p.measureText(s);
    p.getTextBounds("0", 0, 1, tb);
    float th = tb.height();
    return Math.min(maxW / Math.max(1, tw) * 100, maxH / Math.max(1, th) * 100);
  }

  /** Draws centred horizontally at cx with the digit cap centred vertically on cy. */
  private void center(Canvas c, String s, float cx, float cy, Paint paint) {
    paint.getTextBounds("0", 0, 1, tb);
    float wdt = paint.measureText(s);
    c.drawText(s, cx - wdt / 2f, cy + tb.height() / 2f, paint);
  }

  private String dateLine() {
    if (!cfg.date) return "";
    return now.format(DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", Locale.getDefault()));
  }

  private void rrect(Canvas c, float l, float tp, float rt, float b, float rad, int color) {
    f.reset();
    f.setAntiAlias(true);
    f.setColor(color);
    r.set(l, tp, rt, b);
    c.drawRoundRect(r, rad, rad, f);
  }

  // ------------------------------------------------------------------ styles

  private void flip(Canvas c) {
    String[] groups = cfg.seconds ? new String[] {d[0], d[1], d[2]} : new String[] {d[0], d[1]};
    int cards = 0;
    for (String g : groups) cards += g.length();
    float gap = u * 0.012f, groupGap = u * 0.05f;
    float avail = w * 0.88f - gap * (cards - groups.length) - groupGap * (groups.length - 1);
    float cw = Math.min(avail / cards, h * 0.42f / 1.45f);
    float ch = cw * 1.45f;
    float total = cw * cards + gap * (cards - groups.length) + groupGap * (groups.length - 1);
    float x = (w - total) / 2f, cy = h / 2f - (cfg.date ? u * 0.03f : 0);
    int card = Themes.mix(t.text, t.bg, 0.1f);
    for (int gi = 0; gi < groups.length; gi++) {
      String g = groups[gi];
      for (int i = 0; i < g.length(); i++) {
        rrect(c, x, cy - ch / 2, x + cw, cy + ch / 2, cw * 0.1f, card);
        Paint tp = text(BOLD, ch * 0.74f, t.text);
        center(c, String.valueOf(g.charAt(i)), x + cw / 2, cy, tp);
        f.setColor(t.bg);
        f.setStrokeWidth(Math.max(1, ch * 0.012f));
        c.drawLine(x, cy, x + cw, cy, f);
        x += cw + gap;
      }
      x += groupGap - gap;
    }
    if (d[3] != null) {
      Paint tp = text(MEDIUM, ch * 0.16f, t.muted);
      c.drawText(d[3], x - groupGap + gap * 2, cy + ch / 2, tp);
    }
    String dl = dateLine();
    if (!dl.isEmpty()) {
      Paint tp = text(REGULAR, u * 0.034f, t.muted);
      tp.setTextAlign(Paint.Align.CENTER);
      c.drawText(dl, w / 2f, cy + ch / 2 + u * 0.09f, tp);
    }
  }

  private void minimal(Canvas c) {
    String[] parts = cfg.seconds ? new String[] {d[0], ":", d[1], ":", d[2]} : new String[] {d[0], ":", d[1]};
    StringBuilder all = new StringBuilder();
    for (String s : parts) all.append(s);
    float size = fit(THIN, all.toString() + (d[3] != null ? " AM" : ""), w * 0.86f, h * 0.2f);
    Paint tp = text(THIN, size, t.text);
    float total = tp.measureText(all.toString());
    float x = (w - total) / 2f;
    tp.getTextBounds("0", 0, 1, tb);
    float base = h / 2f + tb.height() / 2f;
    for (int i = 0; i < parts.length; i++) {
      tp.setColor(":".equals(parts[i]) ? Themes.alpha(t.text, 0.35f) : i == 4 ? Themes.alpha(t.text, 0.55f) : t.text);
      c.drawText(parts[i], x, base, tp);
      x += tp.measureText(parts[i]);
    }
    if (d[3] != null) {
      Paint pp = text(LIGHT, size * 0.22f, t.muted);
      c.drawText(d[3], x + size * 0.08f, base, pp);
    }
    String dl = dateLine();
    if (!dl.isEmpty()) {
      Paint dp = text(REGULAR, u * 0.034f, t.muted);
      dp.setTextAlign(Paint.Align.CENTER);
      c.drawText(dl, w / 2f, base + u * 0.1f, dp);
    }
  }

  private void modern(Canvas c) {
    f.reset();
    f.setAntiAlias(true);
    f.setShader(new RadialGradient(w * 0.42f, h * 0.45f, u * 0.62f, Themes.alpha(t.accent, 0.28f), Themes.alpha(t.accent, 0f), Shader.TileMode.CLAMP));
    c.drawRect(0, 0, w, h, f);
    f.setShader(null);
    String time = d[0] + ":" + d[1];
    float size = fit(BLACK, time + "  00", w * 0.82f, h * 0.24f);
    Paint tp = text(BLACK, size, t.text);
    tp.setLetterSpacing(-0.03f);
    float tw = tp.measureText(time);
    tp.getTextBounds("0", 0, 1, tb);
    float x = (w - tw) / 2f - size * 0.2f, base = h / 2f + tb.height() / 2f;
    float capTop = base - tb.height();
    // the colon in the accent colour
    int colon = time.indexOf(':');
    c.drawText(time.substring(0, colon), x, base, tp);
    float cx = x + tp.measureText(time.substring(0, colon));
    tp.setColor(t.accent);
    c.drawText(":", cx, base, tp);
    tp.setColor(t.text);
    c.drawText(time.substring(colon + 1), cx + tp.measureText(":"), base, tp);
    float right = x + tw + size * 0.08f;
    String badge = cfg.seconds ? d[2] : d[3];
    if (badge != null) {
      Paint bp = text(BOLD, size * 0.2f, t.accent);
      float bw = bp.measureText(badge) + size * 0.16f, bh = size * 0.28f;
      rrect(c, right, capTop, right + bw, capTop + bh, bh * 0.25f, Themes.alpha(t.accent, 0.2f));
      bp.getTextBounds("0", 0, 1, tb);
      c.drawText(badge, right + size * 0.08f, capTop + bh / 2 + tb.height() / 2f, bp);
    }
    String dl = dateLine().toUpperCase(Locale.getDefault());
    if (!dl.isEmpty()) {
      Paint dp = text(MEDIUM, u * 0.03f, t.muted);
      dp.setLetterSpacing(0.14f);
      dp.setTextAlign(Paint.Align.CENTER);
      c.drawText(dl, w / 2f, base + u * 0.11f, dp);
    }
  }

  private void analog(Canvas c) {
    float rad = Math.min(w, h * 0.82f) * 0.38f;
    float cx = w / 2f, cy = h * (cfg.date ? 0.46f : 0.5f);
    f.reset();
    f.setAntiAlias(true);
    f.setColor(Themes.mix(t.text, t.bg, 0.04f));
    c.drawCircle(cx, cy, rad * 1.04f, f);
    f.setStyle(Paint.Style.STROKE);
    f.setStrokeWidth(rad * 0.006f);
    f.setColor(Themes.alpha(t.muted, 0.35f));
    c.drawCircle(cx, cy, rad * 1.04f, f);
    f.setStrokeCap(Paint.Cap.ROUND);
    for (int i = 0; i < 60; i++) {
      boolean hourTick = i % 5 == 0;
      double a = Math.toRadians(i * 6);
      float len = hourTick ? rad * 0.09f : rad * 0.035f;
      f.setStrokeWidth(hourTick ? rad * 0.02f : rad * 0.007f);
      f.setColor(hourTick ? Themes.alpha(t.text, 0.85f) : Themes.alpha(t.text, 0.35f));
      float sx = (float) Math.sin(a), sy = (float) -Math.cos(a);
      c.drawLine(cx + sx * (rad - len), cy + sy * (rad - len), cx + sx * rad * 0.97f, cy + sy * rad * 0.97f, f);
    }
    double sec = now.getSecond() + (nowMs % 1000) / 1000.0;
    double min = now.getMinute() + sec / 60.0;
    double hr = (now.getHour() % 12) + min / 60.0;
    hand(c, cx, cy, hr * 30, rad * 0.5f, rad * 0.05f, t.text, 0);
    hand(c, cx, cy, min * 6, rad * 0.76f, rad * 0.032f, t.text, 0);
    if (cfg.seconds) hand(c, cx, cy, Math.floor(sec) * 6, rad * 0.86f, rad * 0.011f, t.accent, rad * 0.16f);
    f.setStyle(Paint.Style.FILL);
    f.setColor(cfg.seconds ? t.accent : t.text);
    c.drawCircle(cx, cy, rad * 0.035f, f);
    String dl = dateLine();
    if (!dl.isEmpty()) {
      Paint dp = text(REGULAR, u * 0.032f, t.muted);
      dp.setTextAlign(Paint.Align.CENTER);
      c.drawText(dl, cx, cy + rad * 1.04f + u * 0.08f, dp);
    }
  }

  private void hand(Canvas c, float cx, float cy, double deg, float len, float width, int color, float tail) {
    double a = Math.toRadians(deg);
    float sx = (float) Math.sin(a), sy = (float) -Math.cos(a);
    f.setStyle(Paint.Style.STROKE);
    f.setStrokeCap(Paint.Cap.ROUND);
    f.setStrokeWidth(width);
    f.setColor(color);
    c.drawLine(cx - sx * tail, cy - sy * tail, cx + sx * len, cy + sy * len, f);
  }

  private static final String[][] CITIES = {
    {"Chennai", "Asia/Kolkata"}, {"London", "Europe/London"}, {"New York", "America/New_York"},
    {"Tokyo", "Asia/Tokyo"}, {"Singapore", "Asia/Singapore"}, {"Dubai", "Asia/Dubai"},
  };

  private void world(Canvas c) {
    boolean portrait = h > w;
    String local = cfg.zone.getId();
    String city = local.contains("/") ? local.substring(local.lastIndexOf('/') + 1).replace('_', ' ') : local;
    Paint kp = text(MEDIUM, u * 0.026f, t.accent);
    kp.setLetterSpacing(0.16f);
    kp.setTextAlign(Paint.Align.CENTER);
    float top = cfg.insetTop + (portrait ? h * 0.12f : h * 0.1f);
    c.drawText(("Local · " + city).toUpperCase(Locale.getDefault()), w / 2f, top, kp);
    String time = d[0] + ":" + d[1] + (cfg.seconds ? ":" + d[2] : "") + (d[3] != null ? " " + d[3] : "");
    float size = fit(LIGHT, time, w * 0.8f, h * (portrait ? 0.08f : 0.13f));
    Paint tp = text(LIGHT, size, t.text);
    tp.getTextBounds("0", 0, 1, tb);
    float base = top + u * 0.04f + tb.height();
    tp.setTextAlign(Paint.Align.CENTER);
    c.drawText(time, w / 2f, base, tp);
    String dl = dateLine();
    if (!dl.isEmpty()) {
      Paint dp = text(REGULAR, u * 0.028f, t.muted);
      dp.setTextAlign(Paint.Align.CENTER);
      c.drawText(dl, w / 2f, base + u * 0.06f, dp);
    }
    int cols = portrait ? 2 : 3, rows = portrait ? 3 : 2;
    float gx = u * 0.025f;
    float areaTop = base + u * (dl.isEmpty() ? 0.07f : 0.12f), areaBottom = h * (portrait ? 0.9f : 0.92f);
    float areaW = Math.min(w * 0.86f, (areaBottom - areaTop) * (portrait ? 0.95f : 2.6f));
    float left = (w - areaW) / 2f;
    float tw = (areaW - gx * (cols - 1)) / cols, th = Math.min((areaBottom - areaTop - gx * (rows - 1)) / rows, tw * 0.62f);
    LocalDate today = now.toLocalDate();
    for (int i = 0; i < CITIES.length; i++) {
      int col = i % cols, row = i / cols;
      float x = left + col * (tw + gx), y = areaTop + row * (th + gx);
      rrect(c, x, y, x + tw, y + th, th * 0.12f, Themes.alpha(t.text, 0.06f));
      ZonedDateTime z = now.withZoneSameInstant(ZoneId.of(CITIES[i][1]));
      String[] zd = ClockModel.digits(z.getHour(), z.getMinute(), z.getSecond(), cfg.hour12);
      Paint np = text(MEDIUM, th * 0.15f, t.muted);
      c.drawText(CITIES[i][0], x + th * 0.14f, y + th * 0.28f, np);
      Paint zp = text(LIGHT, th * 0.36f, t.text);
      c.drawText(zd[0] + ":" + zd[1] + (zd[3] != null ? " " + zd[3] : ""), x + th * 0.12f, y + th * 0.68f, zp);
      long delta = z.toLocalDate().toEpochDay() - today.toEpochDay();
      String day = delta == 0 ? "Today" : delta > 0 ? "Tomorrow" : "Yesterday";
      Paint yp = text(REGULAR, th * 0.12f, Themes.alpha(t.muted, 0.9f));
      c.drawText(day, x + th * 0.14f, y + th * 0.88f, yp);
    }
  }

  private void word(Canvas c) {
    ClockModel.WordState s = ClockModel.wordGrid(now.getHour(), now.getMinute());
    float size = Math.min(w * 0.88f, h * 0.7f);
    float cell = size / 11f;
    float left = (w - size) / 2f, top = (h - size) / 2f - u * 0.04f;
    Paint lp = text(MEDIUM, cell * 0.5f, t.text);
    lp.setTextAlign(Paint.Align.CENTER);
    lp.getTextBounds("M", 0, 1, tb);
    for (int row = 0; row < 11; row++) {
      for (int col = 0; col < 11; col++) {
        boolean on = s.lit[row][col];
        lp.setColor(on ? t.text : Themes.alpha(t.text, 0.14f));
        lp.setTypeface(on ? BOLD : MEDIUM);
        c.drawText(String.valueOf(ClockModel.WORD_GRID[row].charAt(col)), left + cell * (col + 0.5f), top + cell * (row + 0.5f) + tb.height() / 2f, lp);
      }
    }
    float dotY = top + size + cell * 0.5f;
    for (int i = 0; i < 4; i++) {
      f.reset();
      f.setAntiAlias(true);
      f.setColor(i < s.extraMinutes ? t.accent : Themes.alpha(t.text, 0.14f));
      c.drawCircle(w / 2f + (i - 1.5f) * cell * 0.5f, dotY, cell * 0.08f, f);
    }
    String dl = dateLine();
    if (!dl.isEmpty()) {
      Paint dp = text(REGULAR, u * 0.03f, t.muted);
      dp.setTextAlign(Paint.Align.CENTER);
      c.drawText(dl, w / 2f, dotY + u * 0.07f, dp);
    }
  }

  private static final String GLYPHS = "アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789ABCDEF:<>*+=";

  private void matrix(Canvas c) {
    float gs = u * 0.034f;
    int cols = (int) (w / gs);
    Paint gp = text(MONO, gs * 0.9f, t.muted);
    gp.setTextAlign(Paint.Align.CENTER);
    int trail = 16;
    for (int col = 0; col < cols; col++) {
      long seed = col * 2654435761L;
      float speed = 4 + (Math.abs(seed) % 9); // glyphs per second
      float offset = Math.abs(seed % 1000) / 1000f * (h / gs + trail);
      float head = (nowMs / 1000f * speed + offset) % (h / gs + trail);
      for (int k = 0; k < trail; k++) {
        float row = (float) Math.floor(head) - k;
        if (row < 0 || row * gs > h) continue;
        int ch = (int) Math.abs((col * 31 + (long) row * 17 + nowMs / 450 * (k == 0 ? 7 : 1)) % GLYPHS.length());
        float a = k == 0 ? 0.95f : 0.55f * (1 - k / (float) trail);
        gp.setColor(k == 0 ? Themes.alpha(t.accent, a) : Themes.alpha(t.text, a * 0.6f));
        c.drawText(String.valueOf(GLYPHS.charAt(ch)), col * gs + gs / 2, row * gs, gp);
      }
    }
    String time = d[0] + ":" + d[1] + (cfg.seconds ? ":" + d[2] : "");
    float size = fit(MONO_BOLD, time, w * 0.7f, h * 0.12f);
    Paint tp = text(MONO_BOLD, size, t.text);
    float tw = tp.measureText(time);
    tp.getTextBounds("0", 0, 1, tb);
    float bx = (w - tw) / 2f, base = h / 2f + tb.height() / 2f;
    rrect(c, bx - size * 0.3f, base - tb.height() - size * 0.3f, bx + tw + size * 0.3f, base + size * (cfg.date ? 0.75f : 0.3f), size * 0.08f, Themes.alpha(t.bg, 0.86f));
    tp.setShadowLayer(size * 0.18f, 0, 0, Themes.alpha(t.text, 0.55f));
    c.drawText(time, bx, base, tp);
    tp.clearShadowLayer();
    if (cfg.date) {
      String dl = "> " + now.format(DateTimeFormatter.ofPattern("yyyy.MM.dd", Locale.US)) + " // " + now.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.US).toUpperCase(Locale.US) + "_";
      Paint dp = text(MONO, size * 0.18f, t.accent);
      c.drawText(dl, bx, base + size * 0.45f, dp);
    }
  }

  // seven-segment: a b c d e f g
  private static final int[] SEG = {0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f};

  private void led(Canvas c) {
    boolean secs = cfg.seconds;
    float big = 1f, small = 0.55f;
    // widths in "digit widths": HH colon MM [ss]
    float units = 4 * big + 0.6f + (secs ? 2 * small + 0.3f : 0) + 0.35f * 3;
    float dw = Math.min(w * 0.78f / units, h * 0.28f / 1.8f);
    float dh = dw * 1.8f;
    float panelW = dw * units + dw * 0.9f, panelH = dh + dw * (cfg.date ? 1.2f : 0.8f);
    float px = (w - panelW) / 2f, py = (h - panelH) / 2f;
    rrect(c, px, py, px + panelW, py + panelH, dw * 0.25f, Themes.alpha(0xff000000, 0.38f));
    f.reset();
    f.setAntiAlias(true);
    f.setStyle(Paint.Style.STROKE);
    f.setStrokeWidth(Math.max(1, dw * 0.02f));
    f.setColor(Themes.alpha(t.text, 0.1f));
    r.set(px, py, px + panelW, py + panelH);
    c.drawRoundRect(r, dw * 0.25f, dw * 0.25f, f);
    float x = px + dw * 0.45f, top = py + dw * 0.4f;
    String hh = d[0].length() == 1 ? " " + d[0] : d[0];
    x = digit(c, hh.charAt(0), x, top, dw, dh) + dw * 0.35f;
    x = digit(c, hh.charAt(1), x, top, dw, dh) + dw * 0.2f;
    // colon
    f.reset();
    f.setAntiAlias(true);
    f.setColor(t.text);
    f.setShadowLayer(dw * 0.25f, 0, 0, Themes.alpha(t.text, 0.6f));
    c.drawCircle(x + dw * 0.1f, top + dh * 0.32f, dw * 0.09f, f);
    c.drawCircle(x + dw * 0.1f, top + dh * 0.68f, dw * 0.09f, f);
    f.clearShadowLayer();
    x += dw * 0.55f;
    x = digit(c, d[1].charAt(0), x, top, dw, dh) + dw * 0.35f;
    x = digit(c, d[1].charAt(1), x, top, dw, dh) + dw * 0.3f;
    if (secs) {
      float sw = dw * small, sh = dh * small, st = top + dh - sh;
      x = digit(c, d[2].charAt(0), x, st, sw, sh) + sw * 0.3f;
      digit(c, d[2].charAt(1), x, st, sw, sh);
    }
    if (cfg.date) {
      String dl = now.format(DateTimeFormatter.ofPattern("EEE, MMM d, yyyy", Locale.US)).toUpperCase(Locale.US) + (d[3] != null ? "  " + d[3] : "");
      Paint dp = text(MONO_BOLD, dw * 0.26f, t.accent);
      dp.setLetterSpacing(0.12f);
      c.drawText(dl, px + dw * 0.45f, py + panelH - dw * 0.35f, dp);
    }
  }

  /** Draws one seven-segment digit (space = all ghost) and returns its right edge. */
  private float digit(Canvas c, char ch, float x, float y, float dw, float dh) {
    int mask = ch >= '0' && ch <= '9' ? SEG[ch - '0'] : 0;
    float th = dw * 0.17f, half = dh / 2f, slant = dw * 0.06f;
    for (int s = 0; s < 7; s++) {
      boolean on = (mask & (1 << s)) != 0;
      path.reset();
      float x0 = x, y0 = y;
      switch (s) {
        case 0: seg(x0 + th * 0.6f, y0, dw - th * 1.2f, th, true); break; // a
        case 1: seg(x0 + dw - th, y0 + th * 0.6f, th, half - th * 0.9f, false); break; // b
        case 2: seg(x0 + dw - th, y0 + half + th * 0.3f, th, half - th * 0.9f, false); break; // c
        case 3: seg(x0 + th * 0.6f, y0 + dh - th, dw - th * 1.2f, th, true); break; // d
        case 4: seg(x0, y0 + half + th * 0.3f, th, half - th * 0.9f, false); break; // e
        case 5: seg(x0, y0 + th * 0.6f, th, half - th * 0.9f, false); break; // f
        default: seg(x0 + th * 0.6f, y0 + half - th / 2, dw - th * 1.2f, th, true); // g
      }
      f.reset();
      f.setAntiAlias(true);
      f.setColor(on ? t.text : Themes.alpha(t.text, 0.07f));
      if (on) f.setShadowLayer(dw * 0.18f, 0, 0, Themes.alpha(t.text, 0.55f));
      c.save();
      c.skew(-slant / dh, 0);
      c.translate(slant * (y + dh) / dh, 0);
      c.drawPath(path, f);
      c.restore();
    }
    return x + dw;
  }

  /** A segment as a hexagon (pointed ends). */
  private void seg(float x, float y, float sw, float sh, boolean horizontal) {
    if (horizontal) {
      float k = sh / 2;
      path.moveTo(x, y + k);
      path.lineTo(x + k, y);
      path.lineTo(x + sw - k, y);
      path.lineTo(x + sw, y + k);
      path.lineTo(x + sw - k, y + sh);
      path.lineTo(x + k, y + sh);
    } else {
      float k = sw / 2;
      path.moveTo(x + k, y);
      path.lineTo(x + sw, y + k);
      path.lineTo(x + sw, y + sh - k);
      path.lineTo(x + k, y + sh);
      path.lineTo(x, y + sh - k);
      path.lineTo(x, y + k);
    }
    path.close();
  }

  private void calendar(Canvas c) {
    boolean portrait = h > w;
    String time = d[0] + ":" + d[1];
    float timeSize = fit(LIGHT, time + "00", portrait ? w * 0.7f : w * 0.36f, h * (portrait ? 0.12f : 0.2f));
    float tx = portrait ? w * 0.1f : w * 0.1f, tyBase;
    Paint tp = text(LIGHT, timeSize, t.text);
    tp.getTextBounds("0", 0, 1, tb);
    tyBase = portrait ? cfg.insetTop + h * 0.14f + tb.height() : h * 0.42f;
    c.drawText(time, tx, tyBase, tp);
    if (cfg.seconds) {
      Paint sp = text(MEDIUM, timeSize * 0.2f, t.accent);
      c.drawText(d[2], tx + tp.measureText(time) + timeSize * 0.05f, tyBase - tb.height() + timeSize * 0.15f, sp);
    }
    Paint wp = text(MEDIUM, timeSize * 0.16f, t.accent);
    c.drawText(now.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.getDefault()) + (d[3] != null ? " · " + d[3] : ""), tx, tyBase + timeSize * 0.3f, wp);
    if (cfg.date) {
      Paint dp = text(REGULAR, timeSize * 0.13f, t.text);
      c.drawText(now.format(DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.getDefault())), tx, tyBase + timeSize * 0.52f, dp);
    }
    // month card
    float cw = portrait ? w * 0.8f : Math.min(w * 0.36f, h * 0.62f);
    float chh = cw * 0.92f;
    float cx0 = portrait ? (w - cw) / 2f : w * 0.56f, cy0 = portrait ? tyBase + timeSize * 0.8f : (h - chh) / 2f;
    rrect(c, cx0, cy0, cx0 + cw, cy0 + chh, cw * 0.05f, Themes.alpha(t.text, 0.06f));
    float pad = cw * 0.07f;
    Paint mp = text(BOLD, cw * 0.055f, t.text);
    c.drawText(now.format(DateTimeFormatter.ofPattern("MMMM yyyy", Locale.getDefault())), cx0 + pad, cy0 + pad + cw * 0.05f, mp);
    float gridTop = cy0 + pad + cw * 0.12f, cell = (cw - pad * 2) / 7f;
    String[] heads = {"S", "M", "T", "W", "T", "F", "S"};
    Paint hp = text(MEDIUM, cell * 0.32f, t.muted);
    hp.setTextAlign(Paint.Align.CENTER);
    for (int i = 0; i < 7; i++) c.drawText(heads[i], cx0 + pad + cell * (i + 0.5f), gridTop + cell * 0.4f, hp);
    LocalDate first = now.toLocalDate().withDayOfMonth(1);
    int lead = first.getDayOfWeek().getValue() % 7; // Sunday first
    int days = first.lengthOfMonth(), today = now.getDayOfMonth();
    Paint np = text(REGULAR, cell * 0.36f, t.text);
    np.setTextAlign(Paint.Align.CENTER);
    np.getTextBounds("0", 0, 1, tb);
    float rowH = cell * 0.86f;
    for (int day = 1; day <= days; day++) {
      int idx = lead + day - 1, col = idx % 7, row = idx / 7;
      float x = cx0 + pad + cell * (col + 0.5f), y = gridTop + cell * 0.9f + rowH * (row + 0.5f);
      if (day == today) {
        f.reset();
        f.setAntiAlias(true);
        f.setColor(t.accent);
        c.drawCircle(x, y, cell * 0.36f, f);
        np.setColor(t.bg);
        np.setTypeface(BOLD);
      } else {
        np.setColor(col == 0 || col == 6 ? t.muted : t.text);
        np.setTypeface(REGULAR);
      }
      c.drawText(String.valueOf(day), x, y + tb.height() / 2f, np);
    }
  }

  private void zen(Canvas c) {
    double ph = (nowMs % 16000) / 16000.0 * Math.PI * 2;
    float gx = (float) (w * (0.5 + 0.18 * Math.sin(ph))), gy = (float) (h * (0.45 + 0.12 * Math.cos(ph * 0.5)));
    f.reset();
    f.setAntiAlias(true);
    f.setShader(new RadialGradient(gx, gy, u * 0.8f, Themes.alpha(t.accent, 0.16f + 0.05f * (float) Math.sin(ph)), Themes.alpha(t.accent, 0f), Shader.TileMode.CLAMP));
    c.drawRect(0, 0, w, h, f);
    f.setShader(null);
    String time = d[0] + ":" + d[1];
    float size = fit(THIN, time, w * 0.72f, h * 0.2f);
    Paint tp = text(THIN, size, t.text);
    tp.setTextAlign(Paint.Align.CENTER);
    tp.getTextBounds("0", 0, 1, tb);
    float base = h / 2f + tb.height() / 2f;
    c.drawText(time, w / 2f, base, tp);
    f.setColor(Themes.alpha(t.accent, 0.55f));
    f.setStrokeWidth(Math.max(1, u * 0.003f));
    c.drawLine(w / 2f - u * 0.05f, base + u * 0.05f, w / 2f + u * 0.05f, base + u * 0.05f, f);
    String dl = dateLine();
    if (!dl.isEmpty()) {
      Paint dp = text(LIGHT, u * 0.028f, t.muted);
      dp.setTextAlign(Paint.Align.CENTER);
      dp.setLetterSpacing(0.06f);
      c.drawText(dl, w / 2f, base + u * 0.11f, dp);
    }
  }

  private void blocks(Canvas c) {
    boolean portrait = h > w;
    float g = u * 0.014f, rad = u * 0.018f;
    float top0 = cfg.insetTop, bottom0 = h - cfg.insetBottom;
    String dl = dateLine();
    boolean strip = cfg.seconds || !dl.isEmpty() || d[3] != null;
    float stripH = strip ? h * (portrait ? 0.11f : 0.16f) : 0;
    float areaB = bottom0 - g - (strip ? stripH + g : 0);
    float[][] tiles;
    if (portrait) {
      float th = (areaB - top0 - g * 2) / 2f;
      tiles = new float[][] {{g, top0 + g, w - g, top0 + g + th}, {g, top0 + g * 2 + th, w - g, top0 + g * 2 + th * 2}};
    } else {
      float tw = (w - g * 3) / 2f;
      tiles = new float[][] {{g, top0 + g, g + tw, areaB}, {g * 2 + tw, top0 + g, w - g, areaB}};
    }
    String[] nums = {d[0], d[1]};
    String[] tags = {"HOURS", "MINUTES"};
    for (int i = 0; i < 2; i++) {
      float[] tl = tiles[i];
      rrect(c, tl[0], tl[1], tl[2], tl[3], rad, i == 0 ? Themes.mix(t.text, t.bg, 0.07f) : t.accent);
      float tw = tl[2] - tl[0], th = tl[3] - tl[1];
      float size = fit(BOLD, "00", tw * 0.8f, th * 0.62f);
      Paint np = text(BOLD, size, i == 0 ? t.text : t.bg);
      np.setLetterSpacing(-0.04f);
      center(c, nums[i], (tl[0] + tl[2]) / 2f, (tl[1] + tl[3]) / 2f, np);
      Paint gp = text(MEDIUM, u * 0.022f, Themes.alpha(i == 0 ? t.text : t.bg, 0.55f));
      gp.setLetterSpacing(0.16f);
      c.drawText(tags[i], tl[0] + u * 0.03f, tl[1] + u * 0.05f, gp);
    }
    if (!strip) return;
    float st = bottom0 - g - stripH;
    boolean both = cfg.seconds && (!dl.isEmpty() || d[3] != null);
    float split = both ? (portrait ? (w - g * 3) * 0.58f : (w - g * 3) / 2f) : w - g * 2;
    if (!dl.isEmpty() || d[3] != null) {
      rrect(c, g, st, g + split, st + stripH, rad, Themes.mix(t.text, t.bg, 0.07f));
      float x = g + u * 0.035f;
      Paint pp = text(BOLD, Math.min(stripH * 0.3f, u * 0.042f), t.accent);
      pp.getTextBounds("0", 0, 1, tb);
      float base = st + stripH / 2f + tb.height() / 2f;
      if (d[3] != null) {
        c.drawText(d[3], x, base, pp);
        x += pp.measureText(d[3]) + u * 0.02f;
      }
      if (!dl.isEmpty()) {
        Paint dp = text(MEDIUM, Math.min(stripH * 0.3f, u * 0.042f), t.text);
        float maxW = g + split - x - u * 0.03f;
        while (dp.measureText(dl) > maxW && dp.getTextSize() > 8) dp.setTextSize(dp.getTextSize() * 0.92f);
        c.drawText(dl, x, base, dp);
      }
    }
    if (cfg.seconds) {
      float sx = both ? g * 2 + split : g;
      float sr = w - g;
      rrect(c, sx, st, sr, st + stripH, rad, Themes.mix(t.text, t.bg, 0.07f));
      float frac = (now.getSecond() + 1) / 60f;
      c.save();
      r.set(sx, st, sr, st + stripH);
      path.reset();
      path.addRoundRect(r, rad, rad, Path.Direction.CW);
      c.clipPath(path);
      f.reset();
      f.setColor(Themes.alpha(t.accent, 0.3f));
      c.drawRect(sx, st, sx + (sr - sx) * frac, st + stripH, f);
      c.restore();
      Paint sp = text(BOLD, Math.min(stripH * 0.5f, u * 0.08f), t.text);
      sp.setTextAlign(Paint.Align.RIGHT);
      sp.getTextBounds("0", 0, 1, tb);
      c.drawText(d[2], sr - u * 0.035f, st + stripH / 2f + tb.height() / 2f, sp);
    }
  }

  // ------------------------------------------------------------------ timer

  private void pill(Canvas c, String[] it, float size, float px) {
    boolean done = !it[2].isEmpty();
    String time = it[0], label = it[1];
    Paint tp = text(BOLD, size, done ? t.bg : t.text);
    Paint lp = new Paint(tp);
    lp.setTypeface(MEDIUM);
    lp.setColor(Themes.alpha(done ? t.bg : t.text, 0.7f));
    float dot = size * 0.5f, gap = size * 0.45f;
    float tw = tp.measureText(time), lw = label.isEmpty() ? 0 : lp.measureText(label) + gap;
    float pw = dot + gap + tw + lw + size * 1.4f, phh = size * 2f;
    boolean portrait = h > w * 1.3f;
    float py;
    if (compactTop) py = Math.round(h * 0.58f) - phh - u * 0.04f; // under the clock, above the app icons
    else if ("blocks".equals(cfg.style) || portrait) py = cfg.insetTop + u * 0.035f;
    else py = h - cfg.insetBottom - u * 0.06f - phh;
    rrect(c, px, py, px + pw, py + phh, phh / 2, done ? t.accent : Themes.alpha(t.text, 0.1f));
    f.reset();
    f.setAntiAlias(true);
    f.setColor(done ? t.bg : t.accent);
    float x = px + size * 0.7f;
    c.drawCircle(x + dot / 2, py + phh / 2, dot / 2, f);
    x += dot + gap;
    tp.getTextBounds("0", 0, 1, tb);
    float base = py + phh / 2 + tb.height() / 2f;
    c.drawText(time, x, base, tp);
    if (!label.isEmpty()) c.drawText(label, x + tw + gap, base, lp);
  }
}
