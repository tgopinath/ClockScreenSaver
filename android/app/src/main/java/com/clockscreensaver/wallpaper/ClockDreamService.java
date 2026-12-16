package com.clockscreensaver.wallpaper;

import android.service.dreams.DreamService;

/**
 * Android's screen saver ("Daydream"): the system starts it by itself while the phone charges or
 * sits in a dock (Settings › Display › Screen saver). It shows the full-screen clock.
 */
public class ClockDreamService extends DreamService {
  @Override
  public void onAttachedToWindow() {
    super.onAttachedToWindow();
    setInteractive(false);
    setFullscreen(true);
    setScreenBright(false);
    NowPlaying.init(this);
    ClockPreviewView v = new ClockPreviewView(this, 0);
    v.setFill(true);
    ClockRenderer.Config c = ClockWallpaperService.config(new Prefs(this));
    c.nearTop = false;
    v.setConfig(c);
    v.setContentDescription("Clock");
    setContentView(v);
  }
}
