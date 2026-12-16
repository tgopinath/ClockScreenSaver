package com.clockscreensaver.wallpaper;

import android.content.SharedPreferences;
import android.app.WallpaperColors;
import android.graphics.Canvas;
import android.graphics.Color;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.SystemClock;
import android.service.wallpaper.WallpaperService;
import android.view.SurfaceHolder;
import android.view.WindowInsets;

/**
 * The live wallpaper. It redraws once a second (aligned to the wall clock), the Matrix style a
 * little faster, and stops completely whenever the wallpaper isn't visible (screen off, an app
 * covering it), so it costs almost no battery.
 */
public class ClockWallpaperService extends WallpaperService {

  @Override
  public Engine onCreateEngine() {
    NowPlaying.init(this);
    return new ClockEngine();
  }

  /** Reads the saved settings into a renderer config. */
  static ClockRenderer.Config config(Prefs prefs) {
    ClockRenderer.Config c = new ClockRenderer.Config();
    c.style = prefs.style();
    c.theme = Themes.get(prefs.themeFor(c.style));
    c.hour12 = prefs.hour12();
    c.seconds = prefs.seconds();
    c.date = prefs.date();
    c.timerOnClock = prefs.timerOnClock();
    c.timer = prefs.timer();
    c.nearTop = prefs.nearTop();
    c.nightMode = prefs.nightMode();
    c.nightFrom = prefs.nightFrom();
    c.nightTo = prefs.nightTo();
    c.nightBrightness = prefs.nightBrightness();
    c.nightRed = prefs.nightRed();
    c.pixelShift = prefs.pixelShift();
    c.focus = prefs.focus();
    c.swStarted = prefs.swStarted();
    c.swAccumulated = prefs.swAccumulated();
    c.music = prefs.music() ? NowPlaying::get : null;
    return c;
  }

  class ClockEngine extends Engine implements SharedPreferences.OnSharedPreferenceChangeListener {
    // Drawing happens on its own thread, so the wallpaper never blocks the app's main thread.
    private final HandlerThread thread = new HandlerThread("clock-wallpaper");
    private Handler handler;
    private final ClockRenderer renderer = new ClockRenderer();
    private Prefs prefs;
    private volatile ClockRenderer.Config cfg;
    private volatile boolean visible, surfaceReady;
    private volatile int width, height, insetTop, insetBottom;
    private final Object surfaceLock = new Object();
    private final Runnable tick = this::frame;

    @Override
    public void onCreate(SurfaceHolder holder) {
      super.onCreate(holder);
      thread.start();
      handler = new Handler(thread.getLooper());
      prefs = new Prefs(ClockWallpaperService.this);
      cfg = withInsets(config(prefs));
      prefs.raw().registerOnSharedPreferenceChangeListener(this);
      setTouchEventsEnabled(false);
    }

    @Override
    public void onDestroy() {
      handler.removeCallbacks(tick);
      prefs.raw().unregisterOnSharedPreferenceChangeListener(this);
      thread.quitSafely();
      super.onDestroy();
    }

    /** Tells the launcher and status bar our colours, so text stays readable on light themes. */
    @Override
    public WallpaperColors onComputeColors() {
      if (android.os.Build.VERSION.SDK_INT < 27) return super.onComputeColors();
      Themes.Theme t = cfg != null ? cfg.theme : Themes.ALL[0];
      // The constructor with hints is public from Android 12; before that, colours only.
      if (android.os.Build.VERSION.SDK_INT < 31) return new WallpaperColors(Color.valueOf(t.bg), Color.valueOf(t.accent), Color.valueOf(t.text));
      int hints = ClockRenderer.isLight(t) ? WallpaperColors.HINT_SUPPORTS_DARK_TEXT | WallpaperColors.HINT_SUPPORTS_DARK_THEME : 0;
      return new WallpaperColors(Color.valueOf(t.bg), Color.valueOf(t.accent), Color.valueOf(t.text), hints);
    }

    @Override
    public void onSharedPreferenceChanged(SharedPreferences sp, String key) {
      String before = cfg.theme.id;
      cfg = withInsets(config(prefs));
      if (!before.equals(cfg.theme.id) && android.os.Build.VERSION.SDK_INT >= 27) notifyColorsChanged();
      if (visible) {
        handler.removeCallbacks(tick);
        handler.post(tick);
      }
    }

    @Override
    public void onVisibilityChanged(boolean v) {
      visible = v;
      handler.removeCallbacks(tick);
      if (v) {
        cfg = withInsets(config(prefs));
        handler.post(tick);
      }
    }

    @Override
    public void onApplyWindowInsets(WindowInsets insets) {
      super.onApplyWindowInsets(insets);
      insetTop = insets.getSystemWindowInsetTop();
      insetBottom = insets.getSystemWindowInsetBottom();
      if (cfg != null) {
        cfg.insetTop = insetTop;
        cfg.insetBottom = insetBottom;
      }
    }

    @Override
    public void onSurfaceCreated(SurfaceHolder holder) {
      super.onSurfaceCreated(holder);
      surfaceReady = true;
    }

    @Override
    public void onSurfaceChanged(SurfaceHolder holder, int format, int w, int h) {
      super.onSurfaceChanged(holder, format, w, h);
      surfaceReady = true;
      width = w;
      height = h;
      if (visible) {
        handler.removeCallbacks(tick);
        handler.post(tick);
      }
    }

    @Override
    public void onSurfaceDestroyed(SurfaceHolder holder) {
      handler.removeCallbacks(tick);
      synchronized (surfaceLock) {
        surfaceReady = false; // waits for a frame in progress to finish
      }
      super.onSurfaceDestroyed(holder);
    }

    private ClockRenderer.Config withInsets(ClockRenderer.Config c) {
      // Wallpapers don't always receive insets; fall back to the system's bar heights.
      c.insetTop = insetTop > 0 ? insetTop : systemDimen("status_bar_height");
      c.insetBottom = insetBottom > 0 ? insetBottom : systemDimen("navigation_bar_height");
      return c;
    }

    private int systemDimen(String name) {
      int id = getResources().getIdentifier(name, "dimen", "android");
      return id > 0 ? getResources().getDimensionPixelSize(id) : 0;
    }

    private void frame() {
      synchronized (surfaceLock) {
        if (!visible || !surfaceReady) return;
        draw();
      }
      long step = ClockRenderer.frameMs(cfg.style);
      long delay = step >= 1000 ? 1000 - (System.currentTimeMillis() % 1000) + 5 : step;
      if (visible) handler.postAtTime(tick, SystemClock.uptimeMillis() + delay);
    }

    private void draw() {
      SurfaceHolder holder = getSurfaceHolder();
      Canvas c = null;
      try {
        c = holder.lockHardwareCanvas();
        if (c != null && width > 0 && height > 0) renderer.draw(c, width, height, System.currentTimeMillis(), cfg);
      } catch (IllegalStateException | IllegalArgumentException ignored) {
        // surface went away between visibility and drawing
      } finally {
        if (c != null) {
          try {
            holder.unlockCanvasAndPost(c);
          } catch (IllegalStateException ignored) {
          }
        }
      }
    }
  }
}
