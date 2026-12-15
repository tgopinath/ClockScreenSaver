package com.clockscreensaver.wallpaper;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/**
 * Home-screen widget: time and date in the chosen style's theme. The system's TextClock keeps it
 * current, so the widget itself never wakes the phone.
 */
public class ClockWidgetProvider extends AppWidgetProvider {
  @Override
  public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
    for (int id : ids) mgr.updateAppWidget(id, views(ctx));
  }

  static RemoteViews views(Context ctx) {
    Prefs prefs = new Prefs(ctx);
    Themes.Theme t = Themes.get(prefs.themeFor(prefs.style()));
    RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.clock_widget);
    v.setInt(R.id.widget_root, "setBackgroundColor", t.gradient ? t.gradFrom : t.bg);
    v.setTextColor(R.id.widget_time, t.text);
    v.setTextColor(R.id.widget_date, Themes.alpha(t.text, 0.7f));
    String fmt = prefs.hour12() ? "h:mm" : "HH:mm";
    v.setCharSequence(R.id.widget_time, "setFormat12Hour", fmt);
    v.setCharSequence(R.id.widget_time, "setFormat24Hour", fmt);
    v.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(ctx, 0, new Intent(ctx, SettingsActivity.class), PendingIntent.FLAG_IMMUTABLE));
    return v;
  }

  /** Redraw placed widgets after a settings change. */
  static void updateAll(Context ctx) {
    AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
    int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, ClockWidgetProvider.class));
    if (ids.length > 0) mgr.updateAppWidget(ids, views(ctx));
  }
}
