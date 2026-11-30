package com.clockscreensaver.wallpaper;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** Fires when the timer ends: marks it finished (the wallpaper then shows "Time's up") and notifies. */
public class TimerReceiver extends BroadcastReceiver {
  static final String CHANNEL = "timer";

  @Override
  public void onReceive(Context ctx, Intent intent) {
    Prefs prefs = new Prefs(ctx);
    ClockModel.Timer t = prefs.timer();
    if (t.endsAt == 0) return;
    if (t.endsAt > System.currentTimeMillis() + 1500) {
      schedule(ctx, t); // the timer was changed after this alarm was set
      return;
    }
    t.finishedAt = t.endsAt;
    t.endsAt = 0;
    t.pausedRemaining = 0;
    prefs.saveTimer(t);
    if (prefs.notifyOnEnd()) notify(ctx, t.label);
  }

  static void notify(Context ctx, String label) {
    NotificationManager nm = ctx.getSystemService(NotificationManager.class);
    if (nm == null) return;
    nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Timer", NotificationManager.IMPORTANCE_HIGH));
    PendingIntent open = PendingIntent.getActivity(ctx, 0, new Intent(ctx, SettingsActivity.class), PendingIntent.FLAG_IMMUTABLE);
    Notification n = new Notification.Builder(ctx, CHANNEL)
        .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
        .setContentTitle("Time's up")
        .setContentText(label == null || label.isEmpty() ? "Your timer is done." : "“" + label + "” is done.")
        .setContentIntent(open)
        .setAutoCancel(true)
        .setCategory(Notification.CATEGORY_ALARM)
        .build();
    nm.notify(1, n);
  }

  private static PendingIntent pending(Context ctx) {
    return PendingIntent.getBroadcast(ctx, 0, new Intent(ctx, TimerReceiver.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }

  /** Schedule (or clear) the alarm for the saved timer. */
  static void schedule(Context ctx, ClockModel.Timer t) {
    AlarmManager am = ctx.getSystemService(AlarmManager.class);
    if (am == null) return;
    PendingIntent pi = pending(ctx);
    am.cancel(pi);
    if (t.endsAt == 0) return;
    boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
    if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.endsAt, pi);
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.endsAt, pi);
  }
}
