package com.clockscreensaver.wallpaper;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Pure logic shared by the wallpaper and the settings screen: word grid, timer maths, digits. Unit-tested. */
public final class ClockModel {
  private ClockModel() {}

  // ------------------------------------------------------------------ word clock (same grid as desktop)

  public static final String[] WORD_GRID = {
    "ITKISAHALFX",
    "TENQUARTERZ",
    "TWENTYFIVEX",
    "PASTUTOWONE",
    "TWOTHREEKLM",
    "FOURFIVESIX",
    "SEVENEIGHTQ",
    "NINETENZOPW",
    "ELEVENLYRSA",
    "TWELVEHBDSQ",
    "AMZOCLOCKPM",
  };

  private static final int[] IT = {0, 0, 1}, IS = {0, 3, 4}, HALF = {0, 6, 9}, M_TEN = {1, 0, 2}, QUARTER = {1, 3, 9},
      TWENTY = {2, 0, 5}, M_FIVE = {2, 6, 9}, PAST = {3, 0, 3}, TO = {3, 5, 6}, OCLOCK = {10, 3, 8};
  private static final int[][] HOURS = {
    {9, 0, 5}, {3, 8, 10}, {4, 0, 2}, {4, 3, 7}, {5, 0, 3}, {5, 4, 7}, {5, 8, 10}, {6, 0, 4}, {6, 5, 9}, {7, 0, 3}, {7, 4, 6}, {8, 0, 5},
  };

  public static final class WordState {
    public final boolean[][] lit = new boolean[11][11];
    public final List<String> words = new ArrayList<>();
    public int extraMinutes;
  }

  public static WordState wordGrid(int hour, int minute) {
    int five = (minute / 5) * 5;
    List<int[]> spans = new ArrayList<>();
    spans.add(IT);
    spans.add(IS);
    int h = hour;
    if (five == 0) spans.add(OCLOCK);
    else {
      boolean past = five <= 30;
      int m = past ? five : 60 - five;
      if (m == 5) spans.add(M_FIVE);
      else if (m == 10) spans.add(M_TEN);
      else if (m == 15) spans.add(QUARTER);
      else if (m == 20) spans.add(TWENTY);
      else if (m == 25) { spans.add(TWENTY); spans.add(M_FIVE); }
      else if (m == 30) spans.add(HALF);
      spans.add(past ? PAST : TO);
      if (!past) h += 1;
    }
    spans.add(HOURS[h % 12]);
    WordState s = new WordState();
    spans.sort((a, b) -> a[0] != b[0] ? a[0] - b[0] : a[1] - b[1]);
    for (int[] sp : spans) {
      for (int c = sp[1]; c <= sp[2]; c++) s.lit[sp[0]][c] = true;
      s.words.add(WORD_GRID[sp[0]].substring(sp[1], sp[2] + 1));
    }
    s.extraMinutes = minute - five;
    return s;
  }

  // ------------------------------------------------------------------ digits

  /** {hours, minutes, seconds, period or null}. */
  public static String[] digits(int hour, int minute, int second, boolean hour12) {
    if (!hour12) return new String[] {pad(hour), pad(minute), pad(second), null};
    int h = hour % 12 == 0 ? 12 : hour % 12;
    return new String[] {String.valueOf(h), pad(minute), pad(second), hour < 12 ? "AM" : "PM"};
  }

  static String pad(int n) {
    return n < 10 ? "0" + n : String.valueOf(n);
  }

  // ------------------------------------------------------------------ timer (same rules as src/shared/timer.ts)

  public static final long MINUTE = 60_000L, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
  public static final long MAX_TIMER_MS = 366 * DAY;
  public static final long DONE_SHOW_MS = 10 * MINUTE;

  public enum Phase { IDLE, RUNNING, PAUSED, DONE }

  public static final class Timer {
    public long endsAt; // 0 = none
    public long pausedRemaining; // 0 = not paused
    public long totalMs;
    public long finishedAt; // 0 = none
    public String label = "";
  }

  public static Phase phase(Timer t, long now) {
    if (t.pausedRemaining > 0) return Phase.PAUSED;
    if (t.endsAt > 0) return t.endsAt <= now ? Phase.DONE : Phase.RUNNING;
    if (t.finishedAt > 0 && now >= t.finishedAt && now - t.finishedAt < DONE_SHOW_MS) return Phase.DONE;
    return Phase.IDLE;
  }

  public static long remaining(Timer t, long now) {
    if (t.pausedRemaining > 0) return t.pausedRemaining;
    if (t.endsAt > 0) return Math.max(0, t.endsAt - now);
    return 0;
  }

  /** "04:05", "1:04:05", "2d 03:04:05"; seconds round up. */
  public static String formatRemaining(long ms) {
    long total = Math.max(0, (ms + 999) / 1000);
    long d = total / 86400, h = (total % 86400) / 3600, m = (total % 3600) / 60, s = total % 60;
    if (d > 0) return String.format(Locale.US, "%dd %02d:%02d:%02d", d, h, m, s);
    if (h > 0) return String.format(Locale.US, "%d:%02d:%02d", h, m, s);
    return String.format(Locale.US, "%02d:%02d", m, s);
  }

  /** Why a timer can't start, or null when it can. */
  public static String validate(long ms) {
    if (ms < 1000) return "Pick a time in the future.";
    if (ms > MAX_TIMER_MS) return "Timers can be up to one year.";
    return null;
  }

  // ------------------------------------------------------------------ stopwatch, focus, night, pixel shift (same rules as src/shared/extras.ts)

  /** "1:05", "12:03", "1:02:03". */
  public static String formatStopwatch(long ms) {
    long t = Math.max(0, ms / 1000);
    long h = t / 3600, m = (t % 3600) / 60, s = t % 60;
    if (h > 0) return String.format(Locale.US, "%d:%02d:%02d", h, m, s);
    return String.format(Locale.US, "%d:%02d", m, s);
  }

  public static final class Focus {
    public long startedAt; // 0 = not running
    public long pausedElapsed = -1; // -1 = not paused
    public int focusMin = 25, breakMin = 5, longMin = 15, rounds = 4;

    public boolean active() {
      return startedAt > 0 || pausedElapsed >= 0;
    }
  }

  public static final class FocusState {
    public String phase; // "Focus", "Break", "Long break"
    public int round;
    public long remaining;
    public boolean running;
  }

  /** The focus session at `now`, or null when none is running or paused. */
  public static FocusState focusState(Focus f, long now) {
    if (!f.active()) return null;
    long elapsed = f.pausedElapsed >= 0 ? f.pausedElapsed : Math.max(0, now - f.startedAt);
    int rounds = Math.max(1, f.rounds);
    long set = 0;
    for (int r = 1; r <= rounds; r++) set += f.focusMin * MINUTE + (r < rounds ? f.breakMin * MINUTE : 0);
    set += f.longMin * MINUTE;
    long t = elapsed % set;
    for (int r = 1; r <= rounds; r++) {
      long[] lens = r < rounds ? new long[] {f.focusMin * MINUTE, f.breakMin * MINUTE} : new long[] {f.focusMin * MINUTE, f.longMin * MINUTE};
      String[] names = {"Focus", r < rounds ? "Break" : "Long break"};
      for (int i = 0; i < 2; i++) {
        if (t < lens[i]) {
          FocusState s = new FocusState();
          s.phase = names[i];
          s.round = r;
          s.remaining = lens[i] - t;
          s.running = f.pausedElapsed < 0;
          return s;
        }
        t -= lens[i];
      }
    }
    return null;
  }

  /** Night look: mode 0 off, 1 scheduled (window may cross midnight), 2 always. */
  public static boolean nightActive(int mode, int from, int to, int minuteOfDay) {
    if (mode == 2) return true;
    if (mode != 1 || from == to) return false;
    return from < to ? minuteOfDay >= from && minuteOfDay < to : minuteOfDay >= from || minuteOfDay < to;
  }

  private static final float[][] SHIFT = {{0, 0}, {1, -0.5f}, {0.5f, 1}, {-1, 0.5f}, {-0.5f, -1}, {1, 1}, {-1, -1}, {0.5f, -1}, {-1, 1}};

  /** Burn-in protection: a step around nine spots, one a minute; x and y in -1..1. */
  public static float[] pixelShift(long now) {
    return SHIFT[(int) ((now / MINUTE) % SHIFT.length)];
  }

  /** The next time a daily alarm at `minutes` after midnight rings, strictly after `after`. */
  public static long nextAlarm(int minutes, long after, java.time.ZoneId zone) {
    java.time.ZonedDateTime base = java.time.Instant.ofEpochMilli(after).atZone(zone);
    java.time.ZonedDateTime at = base.toLocalDate().atTime(minutes / 60, minutes % 60).atZone(zone);
    if (!at.toInstant().isAfter(base.toInstant())) at = base.toLocalDate().plusDays(1).atTime(minutes / 60, minutes % 60).atZone(zone);
    return at.toInstant().toEpochMilli();
  }

  // ------------------------------------------------------------------ auto-start schedule

  /** Days are a bit mask: bit 0 = Sunday … bit 6 = Saturday (java.time's Monday=1 … Sunday=7 is mapped). */
  public static final int ALL_DAYS = 0x7f;

  static int dayBit(java.time.DayOfWeek d) {
    return 1 << (d.getValue() % 7);
  }

  /**
   * True inside the scheduled window. For a window that crosses midnight, the early-morning part
   * belongs to the day it started on (Friday 22:00–07:00 covers Saturday 03:00). Same rule as the desktop app.
   */
  public static boolean scheduleActive(boolean on, int from, int to, int days, java.time.ZonedDateTime at) {
    if (!on || from == to || (days & ALL_DAYS) == 0) return false;
    int m = at.getHour() * 60 + at.getMinute();
    int today = dayBit(at.getDayOfWeek());
    if (from < to) return (days & today) != 0 && m >= from && m < to;
    if (m >= from) return (days & today) != 0;
    if (m < to) return (days & dayBit(at.getDayOfWeek().minus(1))) != 0;
    return false;
  }

  /** Next time the window starts after {@code after}, or 0 when the schedule is off. */
  public static long nextScheduleStart(boolean on, int from, int to, int days, long after, java.time.ZoneId zone) {
    if (!on || from == to || (days & ALL_DAYS) == 0) return 0;
    java.time.ZonedDateTime base = java.time.Instant.ofEpochMilli(after).atZone(zone);
    for (int i = 0; i <= 7; i++) {
      java.time.ZonedDateTime at = base.toLocalDate().plusDays(i).atTime(from / 60, from % 60).atZone(zone);
      if (at.toInstant().toEpochMilli() > after && (days & dayBit(at.getDayOfWeek())) != 0) return at.toInstant().toEpochMilli();
    }
    return 0;
  }

  /** When the current window ends, or 0 when not inside one. */
  public static long scheduleEnd(boolean on, int from, int to, int days, long now, java.time.ZoneId zone) {
    java.time.ZonedDateTime at = java.time.Instant.ofEpochMilli(now).atZone(zone);
    if (!scheduleActive(on, from, to, days, at)) return 0;
    java.time.ZonedDateTime end = at.toLocalDate().atTime(to / 60, to % 60).atZone(zone);
    if (!end.toInstant().isAfter(at.toInstant())) end = end.plusDays(1);
    return end.toInstant().toEpochMilli();
  }

  /** "Song · Artist" for the now-playing pill, shortened so it fits beside other pills. */
  public static String[] musicPill(String title, String artist) {
    if (title == null || title.trim().isEmpty()) return null;
    String t = title.trim(), a = artist == null ? "" : artist.trim();
    if (t.length() > 32) t = t.substring(0, 31) + "…";
    if (a.length() > 24) a = a.substring(0, 23) + "…";
    return new String[] {"\u266A " + t, a, ""};
  }
}
