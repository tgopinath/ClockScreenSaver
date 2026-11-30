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
}
