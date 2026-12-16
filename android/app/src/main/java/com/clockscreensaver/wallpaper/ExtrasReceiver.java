package com.clockscreensaver.wallpaper;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;

import java.time.ZoneId;

/** The daily alarm (ring, snooze, stop) and focus-phase notifications, scheduled with AlarmManager. */
public class ExtrasReceiver extends BroadcastReceiver {
  static final String RING = "ring", SNOOZE = "snooze", STOP = "stop", FOCUS = "focus", AUTO = "autostart";
  static final int ALARM_ID = 20, FOCUS_ID = 21, AUTO_ID = 22;

  @Override
  public void onReceive(Context ctx, Intent intent) {
    String a = intent.getAction() == null ? "" : intent.getAction();
    Prefs prefs = new Prefs(ctx);
    NotificationManager nm = ctx.getSystemService(NotificationManager.class);
    switch (a) {
      case Intent.ACTION_BOOT_COMPLETED:
      case "android.intent.action.MY_PACKAGE_REPLACED":
        scheduleAlarm(ctx);
        scheduleFocus(ctx);
        scheduleAuto(ctx);
        TimerReceiver.schedule(ctx, prefs.timer());
        break;
      case AUTO:
        if (ClockModel.scheduleActive(prefs.autoOn(), prefs.autoFrom(), prefs.autoTo(), prefs.autoDays(),
            java.time.ZonedDateTime.now(ZoneId.systemDefault()))) {
          showNightClock(ctx);
        }
        scheduleAuto(ctx); // the next one
        break;
      case RING:
        ring(ctx, prefs);
        scheduleAlarm(ctx); // tomorrow
        break;
      case SNOOZE:
        if (nm != null) nm.cancel(ALARM_ID);
        set(ctx, System.currentTimeMillis() + 9 * ClockModel.MINUTE, pending(ctx, RING, 1));
        break;
      case STOP:
        if (nm != null) nm.cancel(ALARM_ID);
        break;
      case FOCUS:
        ClockModel.FocusState s = ClockModel.focusState(prefs.focus(), System.currentTimeMillis() + 1000);
        if (s != null && s.running && nm != null) {
          channel(nm, "focus", "Focus", NotificationManager.IMPORTANCE_DEFAULT, false);
          String title = s.phase.equals("Focus") ? "Back to focus" : s.phase.equals("Break") ? "Break time" : "Long break";
          nm.notify(FOCUS_ID, new Notification.Builder(ctx, "focus").setSmallIcon(android.R.drawable.ic_popup_reminder)
              .setContentTitle(title).setContentText(s.phase + " for " + Math.round(s.remaining / 60000.0) + " min · round " + s.round)
              .setContentIntent(open(ctx)).setAutoCancel(true).build());
        }
        scheduleFocus(ctx);
        break;
      default:
    }
  }

  private static void channel(NotificationManager nm, String id, String name, int importance, boolean alarmSound) {
    NotificationChannel ch = new NotificationChannel(id, name, importance);
    if (alarmSound) {
      ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
          new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
    }
    nm.createNotificationChannel(ch);
  }

  private static void ring(Context ctx, Prefs prefs) {
    NotificationManager nm = ctx.getSystemService(NotificationManager.class);
    if (nm == null) return;
    channel(nm, "alarm", "Alarm", NotificationManager.IMPORTANCE_HIGH, true);
    String label = prefs.getString("alarm.label", "");
    Notification n = new Notification.Builder(ctx, "alarm")
        .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
        .setContentTitle("Alarm")
        .setContentText(label.isEmpty() ? "Time to get up." : label)
        .setCategory(Notification.CATEGORY_ALARM)
        .setContentIntent(open(ctx))
        .setTimeoutAfter(10 * ClockModel.MINUTE)
        .addAction(new Notification.Action.Builder(null, "Snooze 9 min", pending(ctx, SNOOZE, 2)).build())
        .addAction(new Notification.Action.Builder(null, "Stop", pending(ctx, STOP, 3)).build())
        .setDeleteIntent(pending(ctx, STOP, 4))
        .build();
    n.flags |= Notification.FLAG_INSISTENT; // keeps ringing until answered (or ten minutes)
    nm.notify(ALARM_ID, n);
  }

  private static PendingIntent open(Context ctx) {
    return PendingIntent.getActivity(ctx, 5, new Intent(ctx, SettingsActivity.class), PendingIntent.FLAG_IMMUTABLE);
  }

  private static PendingIntent pending(Context ctx, String action, int code) {
    return PendingIntent.getBroadcast(ctx, code, new Intent(ctx, ExtrasReceiver.class).setAction(action), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }

  private static void set(Context ctx, long at, PendingIntent pi) {
    AlarmManager am = ctx.getSystemService(AlarmManager.class);
    if (am == null) return;
    boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
    if (exact) am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, open(ctx)), pi);
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
  }

  /** Set (or clear) the next daily alarm. */
  static void scheduleAlarm(Context ctx) {
    Prefs prefs = new Prefs(ctx);
    AlarmManager am = ctx.getSystemService(AlarmManager.class);
    if (am == null) return;
    PendingIntent pi = pending(ctx, RING, 0);
    am.cancel(pi);
    if (prefs.alarmOn()) set(ctx, ClockModel.nextAlarm(prefs.alarmTime(), System.currentTimeMillis(), ZoneId.systemDefault()), pi);
  }

  /**
   * Starts the full-screen night clock. Android doesn't let apps open screens from the background,
   * so this uses a full-screen notification: with the screen off or locked the clock opens by itself;
   * while the phone is in use it shows as a banner you tap.
   */
  private static void showNightClock(Context ctx) {
    NotificationManager nm = ctx.getSystemService(NotificationManager.class);
    if (nm == null) return;
    channel(nm, "nightclock", "Night clock (schedule)", NotificationManager.IMPORTANCE_HIGH, false);
    Intent open = new Intent(ctx, NightClockActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    PendingIntent pi = PendingIntent.getActivity(ctx, 7, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    nm.notify(AUTO_ID, new Notification.Builder(ctx, "nightclock")
        .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
        .setContentTitle("Night clock")
        .setContentText("Tap to show the clock.")
        .setCategory(Notification.CATEGORY_REMINDER)
        .setFullScreenIntent(pi, true)
        .setContentIntent(pi)
        .setAutoCancel(true)
        .setTimeoutAfter(5 * ClockModel.MINUTE)
        .build());
  }

  /** Set (or clear) the next scheduled start of the night clock. */
  static void scheduleAuto(Context ctx) {
    Prefs prefs = new Prefs(ctx);
    AlarmManager am = ctx.getSystemService(AlarmManager.class);
    if (am == null) return;
    PendingIntent pi = pending(ctx, AUTO, 8);
    am.cancel(pi);
    long next = ClockModel.nextScheduleStart(prefs.autoOn(), prefs.autoFrom(), prefs.autoTo(), prefs.autoDays(), System.currentTimeMillis(), ZoneId.systemDefault());
    if (next <= 0) return;
    boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
    if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi);
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi);
  }

  /** Wake up at the end of the current focus phase to say what's next. */
  static void scheduleFocus(Context ctx) {
    Prefs prefs = new Prefs(ctx);
    AlarmManager am = ctx.getSystemService(AlarmManager.class);
    if (am == null) return;
    PendingIntent pi = pending(ctx, FOCUS, 6);
    am.cancel(pi);
    long now = System.currentTimeMillis();
    ClockModel.FocusState s = ClockModel.focusState(prefs.focus(), now);
    if (s == null || !s.running) return;
    boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
    if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, now + s.remaining, pi);
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, now + s.remaining, pi);
  }
}
