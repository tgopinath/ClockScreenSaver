package com.clockscreensaver.wallpaper;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;

import java.time.ZoneId;

/**
 * The full-screen night clock started by the schedule (Auto-start). Shows over the lock screen,
 * keeps the screen on, and closes by itself when the scheduled window ends. Tap to close.
 */
public class NightClockActivity extends Activity {
  private final Handler handler = new Handler(Looper.getMainLooper());

  @Override
  protected void onCreate(Bundle b) {
    super.onCreate(b);
    setShowWhenLocked(true);
    setTurnScreenOn(true);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    NowPlaying.init(this);
    ClockPreviewView v = new ClockPreviewView(this, 0);
    v.setFill(true);
    ClockRenderer.Config c = ClockWallpaperService.config(new Prefs(this));
    c.nearTop = false;
    v.setConfig(c);
    v.setContentDescription("Clock. Tap to close.");
    v.setOnClickListener(x -> finish());
    setContentView(v);
    WindowInsetsController ic = getWindow().getInsetsController();
    if (ic != null) {
      ic.hide(WindowInsets.Type.systemBars());
      ic.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
    Prefs p = new Prefs(this);
    long end = ClockModel.scheduleEnd(p.autoOn(), p.autoFrom(), p.autoTo(), p.autoDays(), System.currentTimeMillis(), ZoneId.systemDefault());
    if (end > 0) handler.postDelayed(this::finish, end - System.currentTimeMillis());
    v.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LOW_PROFILE);
  }

  @Override
  protected void onDestroy() {
    handler.removeCallbacksAndMessages(null);
    super.onDestroy();
  }
}
