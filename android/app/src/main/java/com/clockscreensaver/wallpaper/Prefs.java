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
}
