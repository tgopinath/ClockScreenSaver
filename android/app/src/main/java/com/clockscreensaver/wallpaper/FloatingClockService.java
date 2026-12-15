package com.clockscreensaver.wallpaper;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.WindowManager;
import android.widget.TextView;

import java.time.LocalTime;

/** A small clock floating over other apps. Needs "Display over other apps"; drag it to move it. */
public class FloatingClockService extends Service {
  private WindowManager wm;
  private TextView view;
  private WindowManager.LayoutParams lp;
  private final Handler handler = new Handler(Looper.getMainLooper());
  private final Runnable tick = new Runnable() {
    @Override
    public void run() {
      update();
      handler.postDelayed(this, 1000 - System.currentTimeMillis() % 1000 + 5);
    }
  };

  static boolean allowed(Context ctx) {
    return Settings.canDrawOverlays(ctx);
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    if (intent != null && "stop".equals(intent.getAction())) {
      new Prefs(this).setBool("floating", false);
      stopSelf();
      return START_NOT_STICKY;
    }
    if (!allowed(this)) {
      stopSelf();
      return START_NOT_STICKY;
    }
    NotificationManager nm = getSystemService(NotificationManager.class);
    nm.createNotificationChannel(new NotificationChannel("floating", "Floating clock", NotificationManager.IMPORTANCE_MIN));
    PendingIntent stop = PendingIntent.getService(this, 0, new Intent(this, FloatingClockService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE);
    Notification n = new Notification.Builder(this, "floating")
        .setSmallIcon(android.R.drawable.ic_menu_recent_history)
        .setContentTitle("Floating clock is on")
        .addAction(new Notification.Action.Builder(null, "Hide", stop).build())
        .setOngoing(true)
        .build();
    if (Build.VERSION.SDK_INT >= 34) startForeground(4, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
    else startForeground(4, n);
    if (view == null) show();
    return START_STICKY;
  }

  @SuppressLint("ClickableViewAccessibility")
  private void show() {
    wm = getSystemService(WindowManager.class);
    Prefs prefs = new Prefs(this);
    Themes.Theme t = Themes.get(prefs.themeFor(prefs.style()));
    view = new TextView(this);
    view.setTextColor(t.text);
    view.setTextSize(22);
    view.setTypeface(android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.NORMAL));
    view.setFontFeatureSettings("tnum");
    float d = getResources().getDisplayMetrics().density;
    view.setPadding(Math.round(14 * d), Math.round(6 * d), Math.round(14 * d), Math.round(6 * d));
    GradientDrawable bg = new GradientDrawable();
    bg.setColor(Themes.alpha(t.bg, 0.88f));
    bg.setCornerRadius(18 * d);
    view.setBackground(bg);
    view.setContentDescription("Floating clock");
    lp = new WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
    lp.gravity = Gravity.TOP | Gravity.START;
    lp.x = prefs.getInt("floating.x", Math.round(16 * d));
    lp.y = prefs.getInt("floating.y", Math.round(80 * d));
    final float[] down = new float[4];
    view.setOnTouchListener((v, e) -> {
      switch (e.getActionMasked()) {
        case MotionEvent.ACTION_DOWN:
          down[0] = e.getRawX(); down[1] = e.getRawY(); down[2] = lp.x; down[3] = lp.y;
          return true;
        case MotionEvent.ACTION_MOVE:
          lp.x = Math.round(down[2] + e.getRawX() - down[0]);
          lp.y = Math.round(down[3] + e.getRawY() - down[1]);
          wm.updateViewLayout(view, lp);
          return true;
        case MotionEvent.ACTION_UP:
          prefs.setInt("floating.x", lp.x);
          prefs.setInt("floating.y", lp.y);
          return true;
        default:
          return false;
      }
    });
    wm.addView(view, lp);
    handler.post(tick);
  }

  private void update() {
    Prefs prefs = new Prefs(this);
    LocalTime now = LocalTime.now();
    String[] dg = ClockModel.digits(now.getHour(), now.getMinute(), now.getSecond(), prefs.hour12());
    String s = dg[0] + ":" + dg[1] + (dg[3] != null ? " " + dg[3] : "");
    ClockModel.Timer t = prefs.timer();
    if (ClockModel.phase(t, System.currentTimeMillis()) == ClockModel.Phase.RUNNING) s += "  ·  " + ClockModel.formatRemaining(ClockModel.remaining(t, System.currentTimeMillis()));
    view.setText(s);
  }

  @Override
  public void onDestroy() {
    handler.removeCallbacks(tick);
    if (view != null && wm != null) wm.removeView(view);
    view = null;
    super.onDestroy();
  }

  @Override
  public IBinder onBind(Intent intent) {
    return null;
  }
}
