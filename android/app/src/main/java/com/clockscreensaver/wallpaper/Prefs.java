package com.clockscreensaver.wallpaper;

import android.content.Context;
import android.content.SharedPreferences;

/** Settings stored on the phone (SharedPreferences), read by the wallpaper and the settings screen. */
public final class Prefs {
  public static final String FILE = "clock";
  private final SharedPreferences p;

  public Prefs(Context c) {
    p = c.getSharedPreferences(FILE, Context.MODE_PRIVATE);
  }

  public SharedPreferences raw() {
    return p;
  }

  public String style() {
    String s = p.getString("style", "flip");
    return Themes.isStyle(s) ? s : "flip";
  }

  public void setStyle(String s) {
    p.edit().putString("style", s).apply();
  }

  public String themeFor(String style) {
    return p.getString("theme." + style, Themes.defaultTheme(style));
  }

  public void setThemeFor(String style, String theme) {
    p.edit().putString("theme." + style, theme).apply();
  }

  public boolean hour12() { return p.getBoolean("hour12", false); }
  public boolean seconds() { return p.getBoolean("seconds", true); }
  public boolean date() { return p.getBoolean("date", true); }
  public boolean nearTop() { return p.getBoolean("nearTop", true); }
  public boolean timerOnClock() { return p.getBoolean("timerOnClock", true); }
  public boolean notifyOnEnd() { return p.getBoolean("notify", true); }

  public void setBool(String key, boolean v) {
    p.edit().putBoolean(key, v).apply();
  }

  public ClockModel.Timer timer() {
    ClockModel.Timer t = new ClockModel.Timer();
    t.endsAt = p.getLong("t.endsAt", 0);
    t.pausedRemaining = p.getLong("t.paused", 0);
    t.totalMs = p.getLong("t.total", 0);
    t.finishedAt = p.getLong("t.finished", 0);
    t.label = p.getString("t.label", "");
    return t;
  }

  public void saveTimer(ClockModel.Timer t) {
    p.edit()
        .putLong("t.endsAt", t.endsAt)
        .putLong("t.paused", t.pausedRemaining)
        .putLong("t.total", t.totalMs)
        .putLong("t.finished", t.finishedAt)
        .putString("t.label", t.label == null ? "" : t.label)
        .apply();
  }

  public int getInt(String key, int d) { return p.getInt(key, d); }
  public void setInt(String key, int v) { p.edit().putInt(key, v).apply(); }
  public long getLong(String key, long d) { return p.getLong(key, d); }
  public void setLong(String key, long v) { p.edit().putLong(key, v).apply(); }
  public String getString(String key, String d) { return p.getString(key, d); }
  public void setString(String key, String v) { p.edit().putString(key, v).apply(); }

  public int nightMode() { return p.getInt("night.mode", 0); }
  public int nightFrom() { return p.getInt("night.from", 22 * 60); }
  public int nightTo() { return p.getInt("night.to", 7 * 60); }
  public int nightBrightness() { return p.getInt("night.brightness", 40); }
  public boolean nightRed() { return p.getBoolean("night.red", true); }
  public boolean pixelShift() { return p.getBoolean("pixelShift", true); }

  public ClockModel.Focus focus() {
    ClockModel.Focus f = new ClockModel.Focus();
    f.startedAt = p.getLong("f.started", 0);
    f.pausedElapsed = p.getLong("f.paused", -1);
    f.focusMin = p.getInt("f.focus", 25);
    f.breakMin = p.getInt("f.break", 5);
    f.longMin = p.getInt("f.long", 15);
    f.rounds = p.getInt("f.rounds", 4);
    return f;
  }

  public void saveFocus(ClockModel.Focus f) {
    p.edit().putLong("f.started", f.startedAt).putLong("f.paused", f.pausedElapsed).putInt("f.focus", f.focusMin)
        .putInt("f.break", f.breakMin).putInt("f.long", f.longMin).putInt("f.rounds", f.rounds).apply();
  }

  /** Stopwatch: start time (0 = stopped) and time counted before it. */
  public long swStarted() { return p.getLong("sw.started", 0); }
  public long swAccumulated() { return p.getLong("sw.acc", 0); }
  public long swElapsed(long now) { return swAccumulated() + (swStarted() > 0 ? Math.max(0, now - swStarted()) : 0); }
  public void saveStopwatch(long started, long acc) { p.edit().putLong("sw.started", started).putLong("sw.acc", acc).apply(); }

  /** Auto-start: show the full-screen clock every chosen day from {@code from} to {@code to}. */
  public boolean autoOn() { return p.getBoolean("auto.on", false); }
  public int autoFrom() { return p.getInt("auto.from", 22 * 60); }
  public int autoTo() { return p.getInt("auto.to", 7 * 60); }
  public int autoDays() { return p.getInt("auto.days", ClockModel.ALL_DAYS); }
  /** Now playing pill on the clock (needs notification access). */
  public boolean music() { return p.getBoolean("music", false); }

  public boolean alarmOn() { return p.getBoolean("alarm.on", false); }
  public int alarmTime() { return p.getInt("alarm.time", 7 * 60); }
}
