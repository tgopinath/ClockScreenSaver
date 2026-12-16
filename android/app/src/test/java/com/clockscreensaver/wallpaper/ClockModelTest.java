package com.clockscreensaver.wallpaper;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class ClockModelTest {
  private static String sentence(int h, int m) {
    return String.join(" ", ClockModel.wordGrid(h, m).words);
  }

  @Test
  public void wordGridMatchesDesktop() {
    assertEquals("IT IS TEN PAST THREE", sentence(15, 10));
    assertEquals("IT IS QUARTER TO FOUR", sentence(15, 45));
    assertEquals("IT IS TWENTY FIVE PAST THREE", sentence(15, 25));
    assertEquals("IT IS HALF PAST THREE", sentence(15, 30));
    assertEquals("IT IS TWELVE OCLOCK", sentence(0, 0));
    assertEquals(3, ClockModel.wordGrid(15, 13).extraMinutes);
  }

  @Test
  public void everyMinuteLightsAnHour() {
    for (int h = 0; h < 24; h++) {
      for (int m = 0; m < 60; m++) {
        ClockModel.WordState s = ClockModel.wordGrid(h, m);
        assertTrue("IT IS at " + h + ":" + m, s.words.get(0).equals("IT") && s.words.get(1).equals("IS"));
        assertTrue(s.extraMinutes >= 0 && s.extraMinutes < 5);
      }
    }
  }

  @Test
  public void digitsIn12And24Hours() {
    String[] d = ClockModel.digits(0, 5, 9, true);
    assertEquals("12", d[0]);
    assertEquals("05", d[1]);
    assertEquals("AM", d[3]);
    assertEquals("PM", ClockModel.digits(13, 0, 0, true)[3]);
    assertEquals("1", ClockModel.digits(13, 0, 0, true)[0]);
    assertNull(ClockModel.digits(13, 0, 0, false)[3]);
    assertEquals("13", ClockModel.digits(13, 0, 0, false)[0]);
  }

  @Test
  public void timerFormatAndPhases() {
    assertEquals("00:01", ClockModel.formatRemaining(200));
    assertEquals("01:05", ClockModel.formatRemaining(65_000));
    assertEquals("1:04:05", ClockModel.formatRemaining(ClockModel.HOUR + 4 * ClockModel.MINUTE + 5_000));
    assertEquals("2d 03:04:05", ClockModel.formatRemaining(2 * ClockModel.DAY + 3 * ClockModel.HOUR + 4 * ClockModel.MINUTE + 5_000));
    long now = 1_000_000_000_000L;
    ClockModel.Timer t = new ClockModel.Timer();
    assertEquals(ClockModel.Phase.IDLE, ClockModel.phase(t, now));
    t.endsAt = now + 60_000;
    assertEquals(ClockModel.Phase.RUNNING, ClockModel.phase(t, now));
    assertEquals(60_000, ClockModel.remaining(t, now));
    assertEquals(ClockModel.Phase.DONE, ClockModel.phase(t, now + 61_000));
    t.endsAt = 0;
    t.pausedRemaining = 30_000;
    assertEquals(ClockModel.Phase.PAUSED, ClockModel.phase(t, now + ClockModel.DAY));
    t.pausedRemaining = 0;
    t.finishedAt = now;
    assertEquals(ClockModel.Phase.DONE, ClockModel.phase(t, now + 60_000));
    assertEquals(ClockModel.Phase.IDLE, ClockModel.phase(t, now + ClockModel.DONE_SHOW_MS + 1));
    assertNotNull(ClockModel.validate(0));
    assertNotNull(ClockModel.validate(ClockModel.MAX_TIMER_MS + 1));
    assertNull(ClockModel.validate(5 * ClockModel.MINUTE));
  }

  @Test
  public void themesMatchDesktop() {
    assertEquals(16, Themes.ALL.length);
    assertEquals(11, Themes.STYLES.length);
    assertEquals("carbon-lime", Themes.defaultTheme("blocks"));
    assertEquals("Carbon Lime", Themes.get("carbon-lime").name);
    assertEquals(0xffd2ff3d, Themes.get("carbon-lime").accent);
  }

  // ------------------------------------------------------------------ extras (same rules as src/shared/extras.ts)

  @Test
  public void focusWalksThroughPhases() {
    ClockModel.Focus f = new ClockModel.Focus();
    long t0 = 1_000_000_000_000L;
    assertNull(ClockModel.focusState(f, t0));
    f.startedAt = t0;
    ClockModel.FocusState s = ClockModel.focusState(f, t0 + 10 * ClockModel.MINUTE);
    assertEquals("Focus", s.phase);
    assertEquals(15 * ClockModel.MINUTE, s.remaining);
    assertEquals("Break", ClockModel.focusState(f, t0 + 27 * ClockModel.MINUTE).phase);
    assertEquals(2, ClockModel.focusState(f, t0 + 30 * ClockModel.MINUTE).round);
    assertEquals("Long break", ClockModel.focusState(f, t0 + 116 * ClockModel.MINUTE).phase);
    assertEquals(1, ClockModel.focusState(f, t0 + 131 * ClockModel.MINUTE).round);
    f.startedAt = 0;
    f.pausedElapsed = 5 * ClockModel.MINUTE;
    assertEquals(false, ClockModel.focusState(f, t0).running);
  }

  @Test
  public void nightScheduleCrossesMidnight() {
    assertTrue(ClockModel.nightActive(1, 22 * 60, 7 * 60, 23 * 60));
    assertTrue(ClockModel.nightActive(1, 22 * 60, 7 * 60, 3 * 60));
    assertEquals(false, ClockModel.nightActive(1, 22 * 60, 7 * 60, 12 * 60));
    assertTrue(ClockModel.nightActive(2, 0, 0, 12 * 60));
    assertEquals(false, ClockModel.nightActive(0, 22 * 60, 7 * 60, 23 * 60));
  }

  @Test
  public void pixelShiftStaysSmall() {
    for (int i = 0; i < 20; i++) {
      float[] o = ClockModel.pixelShift(i * ClockModel.MINUTE);
      assertTrue(Math.abs(o[0]) <= 1 && Math.abs(o[1]) <= 1);
    }
  }

  @Test
  public void alarmRingsTomorrowOnceTimeHasPassed() {
    java.time.ZoneId z = java.time.ZoneId.of("Europe/London");
    long noon = java.time.ZonedDateTime.of(2026, 12, 14, 12, 0, 0, 0, z).toInstant().toEpochMilli();
    long seven = java.time.ZonedDateTime.of(2026, 12, 15, 7, 0, 0, 0, z).toInstant().toEpochMilli();
    assertEquals(seven, ClockModel.nextAlarm(7 * 60, noon, z));
    assertEquals(seven, ClockModel.nextAlarm(7 * 60, seven - 1000, z));
    assertEquals(seven + ClockModel.DAY, ClockModel.nextAlarm(7 * 60, seven, z));
  }

  @Test
  public void stopwatchFormat() {
    assertEquals("1:05", ClockModel.formatStopwatch(65_000));
    assertEquals("1:02:03", ClockModel.formatStopwatch(3_723_000));
  }

  private static java.time.ZonedDateTime at(int y, int mo, int d, int h, int mi) {
    return java.time.ZonedDateTime.of(y, mo, d, h, mi, 0, 0, java.time.ZoneId.of("UTC"));
  }

  @Test
  public void scheduleCrossesMidnightLikeDesktop() {
    int fridays = 1 << 5;
    // 2026-12-18 is a Friday.
    assertTrue(!ClockModel.scheduleActive(true, 22 * 60, 7 * 60, fridays, at(2026, 12, 18, 21, 59)));
    assertTrue(ClockModel.scheduleActive(true, 22 * 60, 7 * 60, fridays, at(2026, 12, 18, 22, 0)));
    assertTrue(ClockModel.scheduleActive(true, 22 * 60, 7 * 60, fridays, at(2026, 12, 19, 3, 0)));
    assertTrue(!ClockModel.scheduleActive(true, 22 * 60, 7 * 60, fridays, at(2026, 12, 19, 7, 0)));
    assertTrue(!ClockModel.scheduleActive(true, 22 * 60, 7 * 60, fridays, at(2026, 12, 19, 22, 30)));
    assertTrue(!ClockModel.scheduleActive(false, 22 * 60, 7 * 60, fridays, at(2026, 12, 18, 23, 0)));
    assertTrue(ClockModel.scheduleActive(true, 12 * 60, 13 * 60, ClockModel.ALL_DAYS, at(2026, 12, 16, 12, 30)));
  }

  @Test
  public void nextScheduleStartAndEnd() {
    java.time.ZoneId utc = java.time.ZoneId.of("UTC");
    long wed = at(2026, 12, 16, 9, 0).toInstant().toEpochMilli();
    assertEquals(at(2026, 12, 18, 22, 0).toInstant().toEpochMilli(), ClockModel.nextScheduleStart(true, 22 * 60, 7 * 60, 1 << 5, wed, utc));
    assertEquals(0, ClockModel.nextScheduleStart(false, 22 * 60, 7 * 60, 1 << 5, wed, utc));
    long sat3 = at(2026, 12, 19, 3, 0).toInstant().toEpochMilli();
    assertEquals(at(2026, 12, 19, 7, 0).toInstant().toEpochMilli(), ClockModel.scheduleEnd(true, 22 * 60, 7 * 60, 1 << 5, sat3, utc));
    assertEquals(0, ClockModel.scheduleEnd(true, 22 * 60, 7 * 60, 1 << 5, wed, utc));
  }

  @Test
  public void musicPillShortens() {
    assertNull(ClockModel.musicPill("  ", "x"));
    String[] p = ClockModel.musicPill("A very long song title that goes on and on", "Artist");
    assertNotNull(p);
    assertTrue(p[0].length() <= 34);
    assertEquals("Artist", p[1]);
  }
}
