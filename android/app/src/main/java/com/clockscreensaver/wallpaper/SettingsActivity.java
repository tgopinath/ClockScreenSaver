package com.clockscreensaver.wallpaper;

import android.Manifest;
import android.app.Activity;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.app.WallpaperInfo;
import android.app.WallpaperManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.net.Uri;
import android.widget.SeekBar;
import android.text.InputType;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.FormatStyle;
import java.util.Calendar;

/** Settings: pick a style and its theme, options, the timer, and set the live wallpaper. */
public class SettingsActivity extends Activity {
  private static final int BG = 0xff0e0f12, CARD = 0xff17191e, LINE = 0xff2a2d35, TEXT = 0xffeceef2, MUTED = 0xff9a9fab, ACCENT = 0xff7aa2ff;

  private Prefs prefs;
  private ClockPreviewView hero;
  private LinearLayout styleRow, themeRow, root;
  private TextView themeTitle, timerStatus, wallpaperStatus, swStatus, focusStatus, alarmStatus;
  private LinearLayout swActions, focusActions;
  private LinearLayout timerActions;
  private EditText labelField;
  private final Handler handler = new Handler(Looper.getMainLooper());
  private final Runnable tickTimer = new Runnable() {
    @Override
    public void run() {
      updateTimer();
      handler.postDelayed(this, 1000 - System.currentTimeMillis() % 1000 + 5);
    }
  };

  private int dp(float v) {
    return Math.round(v * getResources().getDisplayMetrics().density);
  }

  @Override
  protected void onCreate(Bundle b) {
    super.onCreate(b);
    NowPlaying.init(this);
    prefs = new Prefs(this);
    getWindow().setStatusBarColor(BG);
    getWindow().setNavigationBarColor(BG);

    ScrollView scroll = new ScrollView(this);
    scroll.setBackgroundColor(BG);
    scroll.setFillViewport(true);
    root = new LinearLayout(this);
    root.setOrientation(LinearLayout.VERTICAL);
    root.setPadding(dp(20), dp(20), dp(20), dp(32));
    scroll.addView(root);
    scroll.setOnApplyWindowInsetsListener((v, insets) -> {
      root.setPadding(dp(20), dp(20) + insets.getSystemWindowInsetTop(), dp(20), dp(32) + insets.getSystemWindowInsetBottom());
      return insets;
    });
    setContentView(scroll);

    TextView title = text("Clock Screen Saver", 26, TEXT, true);
    root.addView(title);
    TextView sub = text("A live wallpaper: eleven clock styles, each with its own theme, and a countdown timer.", 14, MUTED, false);
    sub.setPadding(0, dp(4), 0, dp(18));
    root.addView(sub);

    // hero preview, in the phone's own shape
    DisplayMetrics m = getResources().getDisplayMetrics();
    float aspect = Math.max(m.heightPixels, m.widthPixels) / (float) Math.min(m.heightPixels, m.widthPixels);
    hero = new ClockPreviewView(this, dp(18));
    hero.setAspect(aspect);
    hero.setContentDescription("Wallpaper preview");
    FrameLayout heroWrap = new FrameLayout(this);
    FrameLayout.LayoutParams hp = new FrameLayout.LayoutParams(Math.round(m.widthPixels * 0.56f), ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER_HORIZONTAL);
    heroWrap.addView(hero, hp);
    root.addView(heroWrap);

    Button set = button("Set as live wallpaper", true);
    set.setOnClickListener(v -> setWallpaper());
    LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52));
    sp.topMargin = dp(18);
    root.addView(set, sp);
    wallpaperStatus = text("", 13, MUTED, false);
    wallpaperStatus.setGravity(Gravity.CENTER);
    wallpaperStatus.setPadding(0, dp(8), 0, 0);
    root.addView(wallpaperStatus);

    section("Clock style");
    styleRow = hRow();
    section("");
    themeTitle = (TextView) root.getChildAt(root.getChildCount() - 1);
    themeRow = hRow();

    section("Options");
    LinearLayout opts = card();
    opts.addView(toggle("24-hour clock", !prefs.hour12(), v -> prefs.setBool("hour12", !v)));
    opts.addView(toggle("Show seconds", prefs.seconds(), v -> prefs.setBool("seconds", v)));
    opts.addView(toggle("Show the date", prefs.date(), v -> prefs.setBool("date", v)));
    opts.addView(toggle("Keep the clock near the top", prefs.nearTop(), v -> prefs.setBool("nearTop", v)));

    section("Timer");
    LinearLayout tc = card();
    timerStatus = text("", 30, TEXT, true);
    timerStatus.setContentDescription("Timer");
    tc.addView(timerStatus);
    timerActions = new LinearLayout(this);
    timerActions.setOrientation(LinearLayout.HORIZONTAL);
    tc.addView(timerActions);
    TextView hint = text("Count down a duration, or to a date and time.", 13, MUTED, false);
    hint.setPadding(0, dp(12), 0, dp(6));
    tc.addView(hint);
    labelField = new EditText(this);
    labelField.setHint("Label (optional): tea, meeting…");
    labelField.setHintTextColor(0xff6b7080);
    labelField.setTextColor(TEXT);
    labelField.setSingleLine(true);
    labelField.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
    labelField.setText(prefs.timer().label);
    tc.addView(labelField);
    LinearLayout presets = chipWrap(tc);
    long[][] p = {{1, 0}, {5, 0}, {15, 0}, {30, 0}, {0, 1}, {0, 2}, {0, 8}, {0, 24}};
    String[] names = {"1 min", "5 min", "15 min", "30 min", "1 hour", "2 hours", "8 hours", "1 day"};
    for (int i = 0; i < p.length; i++) {
      long ms = p[i][0] * ClockModel.MINUTE + p[i][1] * ClockModel.HOUR;
      Button chip = button(names[i], false);
      chip.setOnClickListener(v -> startTimer(System.currentTimeMillis() + ms));
      addChip(presets, chip);
    }
    Button custom = button("Pick date & time…", false);
    custom.setOnClickListener(v -> pickDateTime());
    LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(46));
    cp.topMargin = dp(8);
    tc.addView(custom, cp);
    tc.addView(toggle("Show on the clock", prefs.timerOnClock(), v -> prefs.setBool("timerOnClock", v)));
    tc.addView(toggle("Notify me when it ends", prefs.notifyOnEnd(), v -> prefs.setBool("notify", v)));

    buildExtras();

    TextView foot = text("Settings stay on this phone. Nothing is sent anywhere.", 12, 0xff6b7080, false);
    foot.setPadding(0, dp(20), 0, 0);
    root.addView(foot);

    refresh();
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    setIntent(intent);
  }

  /** Debug builds only: lets automated tests switch style and set a timer (adb am start --es style …). */
  private void applyTestExtras() {
    if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) == 0) return;
    Intent i = getIntent();
    if (i == null) return;
    String style = i.getStringExtra("style");
    if (style != null && Themes.isStyle(style)) prefs.setStyle(style);
    long mins = i.getLongExtra("timerMinutes", 0);
    if (mins > 0) startTimer(System.currentTimeMillis() + mins * ClockModel.MINUTE);
    if (i.hasExtra("hour12")) prefs.setBool("hour12", i.getBooleanExtra("hour12", false));
    setIntent(new Intent());
  }

  @Override
  protected void onResume() {
    super.onResume();
    applyTestExtras();
    refresh();
    handler.post(tickTimer);
  }

  @Override
  protected void onPause() {
    handler.removeCallbacks(tickTimer);
    super.onPause();
  }

  // ------------------------------------------------------------------ actions

  private void setWallpaper() {
    Intent i = new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
    i.putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, new ComponentName(this, ClockWallpaperService.class));
    try {
      startActivity(i);
    } catch (ActivityNotFoundException e) {
      try {
        startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER));
      } catch (ActivityNotFoundException e2) {
        Toast.makeText(this, "This phone doesn't offer live wallpapers.", Toast.LENGTH_LONG).show();
      }
    }
  }

  private boolean isActiveWallpaper() {
    WallpaperInfo info = WallpaperManager.getInstance(this).getWallpaperInfo();
    return info != null && getPackageName().equals(info.getPackageName());
  }

  private void startTimer(long endsAt) {
    long now = System.currentTimeMillis();
    String err = ClockModel.validate(endsAt - now);
    if (err != null) {
      Toast.makeText(this, err, Toast.LENGTH_SHORT).show();
      return;
    }
    ClockModel.Timer t = new ClockModel.Timer();
    t.endsAt = endsAt;
    t.totalMs = endsAt - now;
    t.label = labelField.getText().toString().trim();
    if (t.label.length() > 60) t.label = t.label.substring(0, 60);
    prefs.saveTimer(t);
    TimerReceiver.schedule(this, t);
    if (prefs.notifyOnEnd() && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
      requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 1);
    }
    updateTimer();
  }

  private void pickDateTime() {
    Calendar c = Calendar.getInstance();
    c.add(Calendar.HOUR_OF_DAY, 1);
    DatePickerDialog dp = new DatePickerDialog(this, (v, y, mo, d) -> {
      TimePickerDialog tp = new TimePickerDialog(this, (tv, hh, mm) -> {
        long at = LocalDateTime.of(y, mo + 1, d, hh, mm).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
        startTimer(at);
      }, c.get(Calendar.HOUR_OF_DAY), 0, !prefs.hour12());
      tp.show();
    }, c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH));
    dp.getDatePicker().setMinDate(System.currentTimeMillis() - 1000);
    dp.show();
  }

  // ------------------------------------------------------------------ stopwatch, focus, alarm, night, sound, more

  private void buildExtras() {
    section("Stopwatch and focus");
    LinearLayout sc = card();
    swStatus = text("", 26, TEXT, true);
    sc.addView(swStatus);
    swActions = new LinearLayout(this);
    sc.addView(swActions);
    focusStatus = text("", 15, TEXT, false);
    focusStatus.setPadding(0, dp(16), 0, 0);
    sc.addView(focusStatus);
    focusActions = new LinearLayout(this);
    sc.addView(focusActions);
    sc.addView(stepper("Focus", "f.focus", 25, 5, 90, 5));
    sc.addView(stepper("Short break", "f.break", 5, 1, 30, 1));
    sc.addView(stepper("Long break", "f.long", 15, 5, 60, 5));

    section("Alarm");
    LinearLayout ac = card();
    alarmStatus = text("", 26, TEXT, true);
    ac.addView(alarmStatus);
    ac.addView(toggle("Daily alarm", prefs.alarmOn(), v -> {
      prefs.setBool("alarm.on", v);
      ExtrasReceiver.scheduleAlarm(this);
      askNotifications();
    }));
    Button pick = button("Set the time…", false);
    pick.setOnClickListener(v -> new TimePickerDialog(this, (tv, hh, mm) -> {
      prefs.setInt("alarm.time", hh * 60 + mm);
      prefs.setBool("alarm.on", true);
      ExtrasReceiver.scheduleAlarm(this);
      askNotifications();
      recreate();
    }, prefs.alarmTime() / 60, prefs.alarmTime() % 60, !prefs.hour12()).show());
    ac.addView(pick, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(46)));
    ac.addView(note("Rings with your alarm sound until you stop or snooze it, even when the app is closed."));

    section("Night");
    LinearLayout nc = card();
    String[] modes = {"Off", "Scheduled 22:00–07:00", "Always"};
    LinearLayout mr = new LinearLayout(this);
    for (int i = 0; i < modes.length; i++) {
      final int m = i;
      Button b = small(modes[i], v -> {
        prefs.setInt("night.mode", m);
        recreate();
      });
      if (prefs.nightMode() == i) b.setTextColor(ACCENT);
      mr.addView(b);
    }
    nc.addView(mr);
    if (prefs.nightMode() == 1) {
      Button from = button("Night starts " + hhmm(prefs.nightFrom()), false);
      from.setOnClickListener(v -> new TimePickerDialog(this, (tv, hh, mm) -> { prefs.setInt("night.from", hh * 60 + mm); recreate(); }, prefs.nightFrom() / 60, prefs.nightFrom() % 60, !prefs.hour12()).show());
      Button to = button("Night ends " + hhmm(prefs.nightTo()), false);
      to.setOnClickListener(v -> new TimePickerDialog(this, (tv, hh, mm) -> { prefs.setInt("night.to", hh * 60 + mm); recreate(); }, prefs.nightTo() / 60, prefs.nightTo() % 60, !prefs.hour12()).show());
      LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44));
      bp.topMargin = dp(8);
      nc.addView(from, bp);
      nc.addView(to, new LinearLayout.LayoutParams(bp));
    }
    nc.addView(text("Brightness at night", 15, TEXT, false));
    nc.addView(seek(10, 100, prefs.nightBrightness(), v -> prefs.setInt("night.brightness", v)));
    nc.addView(toggle("Red only at night", prefs.nightRed(), v -> prefs.setBool("night.red", v)));
    nc.addView(toggle("Pixel shift (burn-in protection)", prefs.pixelShift(), v -> prefs.setBool("pixelShift", v)));

    section("Sound");
    LinearLayout snd = card();
    LinearLayout chips = chipWrap(snd);
    String playing = prefs.getString("ambient", "off");
    Button off = button("Off", false);
    off.setOnClickListener(v -> { prefs.setString("ambient", "off"); NoiseService.stop(this); recreate(); });
    if (playing.equals("off")) off.setTextColor(ACCENT);
    addChip(chips, off);
    for (int i = 0; i < NoiseService.KINDS.length; i++) {
      String k = NoiseService.KINDS[i];
      Button b = button(NoiseService.NAMES[i].replace(" noise", ""), false);
      if (playing.equals(k)) b.setTextColor(ACCENT);
      b.setOnClickListener(v -> {
        prefs.setString("ambient", k);
        askNotifications();
        NoiseService.start(this, k, prefs.getInt("ambient.vol", 50) / 100f, prefs.getInt("ambient.stop", 0));
        recreate();
      });
      addChip(chips, b);
    }
    snd.addView(text("Volume", 15, TEXT, false));
    snd.addView(seek(5, 100, prefs.getInt("ambient.vol", 50), v -> {
      prefs.setInt("ambient.vol", v);
      String k = prefs.getString("ambient", "off");
      if (!k.equals("off")) NoiseService.start(this, k, v / 100f, 0);
    }));
    LinearLayout sr = new LinearLayout(this);
    int[] stops = {0, 15, 30, 60};
    for (int m : stops) {
      Button b = small(m == 0 ? "Plays on" : "Stop after " + m + " min", v -> { prefs.setInt("ambient.stop", m); recreate(); });
      if (prefs.getInt("ambient.stop", 0) == m) b.setTextColor(ACCENT);
      sr.addView(b);
    }
    HorizontalScrollView srs = new HorizontalScrollView(this);
    srs.addView(sr);
    snd.addView(srs);
    snd.addView(note("Made on the phone as it plays: no sound files, nothing downloaded."));

    section("Auto-start");
    LinearLayout auc = card();
    auc.addView(toggle("Show the clock on a schedule", prefs.autoOn(), v -> {
      prefs.setBool("auto.on", v);
      askNotifications();
      ExtrasReceiver.scheduleAuto(this);
      recreate();
    }));
    if (prefs.autoOn()) {
      Button af = button("Starts " + hhmm(prefs.autoFrom()), false);
      af.setOnClickListener(v -> new TimePickerDialog(this, (tv, hh, mm) -> { prefs.setInt("auto.from", hh * 60 + mm); ExtrasReceiver.scheduleAuto(this); recreate(); }, prefs.autoFrom() / 60, prefs.autoFrom() % 60, !prefs.hour12()).show());
      Button at = button("Ends " + hhmm(prefs.autoTo()), false);
      at.setOnClickListener(v -> new TimePickerDialog(this, (tv, hh, mm) -> { prefs.setInt("auto.to", hh * 60 + mm); ExtrasReceiver.scheduleAuto(this); recreate(); }, prefs.autoTo() / 60, prefs.autoTo() % 60, !prefs.hour12()).show());
      LinearLayout.LayoutParams abp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44));
      abp.topMargin = dp(8);
      auc.addView(af, abp);
      auc.addView(at, new LinearLayout.LayoutParams(abp));
      LinearLayout days = new LinearLayout(this);
      String[] dn = {"Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"};
      int[] order = {1, 2, 3, 4, 5, 6, 0};
      for (int d : order) {
        final int bit = 1 << d;
        Button b = small(dn[d], v -> {
          int mask = prefs.autoDays() ^ bit;
          prefs.setInt("auto.days", mask);
          ExtrasReceiver.scheduleAuto(this);
          recreate();
        });
        if ((prefs.autoDays() & bit) != 0) b.setTextColor(ACCENT);
        days.addView(b);
      }
      HorizontalScrollView ds = new HorizontalScrollView(this);
      ds.addView(days);
      auc.addView(ds);
    }
    auc.addView(note("At the start time the full-screen clock opens by itself if the phone is locked or its screen is off; otherwise a notification opens it. It closes when the time ends, or tap it. For charging and docking, use the screen saver below."));

    section("Now playing");
    LinearLayout muc = card();
    muc.addView(toggle("Show the song that's playing", prefs.music() && NowPlaying.allowed(this), v -> {
      if (v && !NowPlaying.allowed(this)) {
        Toast.makeText(this, "Allow Clock Screen Saver under Notification access, then turn this on again. It only reads which song is playing.", Toast.LENGTH_LONG).show();
        try {
          startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
        } catch (ActivityNotFoundException e) {
          Toast.makeText(this, "This phone has no notification access setting.", Toast.LENGTH_LONG).show();
        }
        return;
      }
      prefs.setBool("music", v);
    }));
    muc.addView(note("Song and artist from any music app (Spotify, YouTube Music and others) on the wallpaper, the screen saver and the night clock, while something plays. Android only shares this with apps that have notification access; nothing is read or stored beyond the song name."));

    section("More ways to see the clock");
    LinearLayout mc = card();
    Button dream = button("Night clock while charging…", false);
    dream.setOnClickListener(v -> {
      try {
        startActivity(new Intent(Settings.ACTION_DREAM_SETTINGS));
      } catch (ActivityNotFoundException e) {
        Toast.makeText(this, "This phone has no screen saver setting.", Toast.LENGTH_LONG).show();
      }
    });
    mc.addView(dream, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(46)));
    mc.addView(note("Pick Clock Screen Saver as the screen saver and choose \"While charging\" or \"While docked\": the full-screen clock then starts by itself."));
    mc.addView(toggle("Floating clock over other apps", prefs.raw().getBoolean("floating", false) && FloatingClockService.allowed(this), v -> {
      if (v && !FloatingClockService.allowed(this)) {
        Toast.makeText(this, "Allow Clock Screen Saver to display over other apps, then turn this on again.", Toast.LENGTH_LONG).show();
        startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
        return;
      }
      prefs.setBool("floating", v);
      if (v) startForegroundService(new Intent(this, FloatingClockService.class));
      else stopService(new Intent(this, FloatingClockService.class));
    }));
    mc.addView(note("Home-screen widget: touch and hold the Home Screen, tap Widgets and pick Clock Screen Saver."));
  }

  private String hhmm(int m) {
    return ClockModel.pad(m / 60) + ":" + ClockModel.pad(m % 60);
  }

  private TextView note(String s) {
    TextView t = text(s, 13, MUTED, false);
    t.setPadding(0, dp(8), 0, dp(4));
    return t;
  }

  interface IntListener {
    void on(int v);
  }

  private SeekBar seek(int min, int max, int value, IntListener l) {
    SeekBar sb = new SeekBar(this);
    sb.setMin(min);
    sb.setMax(max);
    sb.setProgress(value);
    sb.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
      @Override public void onProgressChanged(SeekBar s, int p, boolean user) { if (user) l.on(p); }
      @Override public void onStartTrackingTouch(SeekBar s) {}
      @Override public void onStopTrackingTouch(SeekBar s) { refresh(); }
    });
    sb.setPadding(dp(4), dp(10), dp(4), dp(10));
    return sb;
  }

  private View stepper(String label, String key, int def, int min, int max, int step) {
    LinearLayout row = new LinearLayout(this);
    row.setGravity(Gravity.CENTER_VERTICAL);
    TextView t = text(label + ": " + prefs.getInt(key, def) + " min", 15, TEXT, false);
    row.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
    row.addView(small("−", v -> { prefs.setInt(key, Math.max(min, prefs.getInt(key, def) - step)); t.setText(label + ": " + prefs.getInt(key, def) + " min"); ExtrasReceiver.scheduleFocus(this); }));
    row.addView(small("+", v -> { prefs.setInt(key, Math.min(max, prefs.getInt(key, def) + step)); t.setText(label + ": " + prefs.getInt(key, def) + " min"); ExtrasReceiver.scheduleFocus(this); }));
    return row;
  }

  private void askNotifications() {
    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
      requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 1);
    }
  }

  private void updateExtras() {
    long now = System.currentTimeMillis();
    long started = prefs.swStarted(), acc = prefs.swAccumulated();
    swStatus.setText("Stopwatch " + ClockModel.formatStopwatch(prefs.swElapsed(now)));
    swStatus.setTextColor(started > 0 ? TEXT : MUTED);
    swActions.removeAllViews();
    swActions.addView(small(started > 0 ? "Stop" : acc > 0 ? "Continue" : "Start", v -> {
      long t = System.currentTimeMillis();
      if (prefs.swStarted() > 0) prefs.saveStopwatch(0, prefs.swElapsed(t));
      else prefs.saveStopwatch(t, prefs.swAccumulated());
      updateExtras();
    }));
    if (started == 0 && acc > 0) swActions.addView(small("Reset", v -> { prefs.saveStopwatch(0, 0); updateExtras(); }));

    ClockModel.Focus f = prefs.focus();
    ClockModel.FocusState fs = ClockModel.focusState(f, now);
    focusStatus.setText(fs == null ? "Focus: " + f.focusMin + " min, then a " + f.breakMin + " min break" : fs.phase + " · round " + fs.round + " of " + f.rounds + " · " + ClockModel.formatRemaining(fs.remaining) + (fs.running ? "" : " · paused"));
    focusActions.removeAllViews();
    if (fs == null) {
      focusActions.addView(small("Start focus", v -> {
        ClockModel.Focus x = prefs.focus();
        x.startedAt = System.currentTimeMillis();
        x.pausedElapsed = -1;
        prefs.saveFocus(x);
        ExtrasReceiver.scheduleFocus(this);
        askNotifications();
        updateExtras();
      }));
    } else {
      focusActions.addView(small(fs.running ? "Pause" : "Resume", v -> {
        ClockModel.Focus x = prefs.focus();
        long t = System.currentTimeMillis();
        if (x.pausedElapsed >= 0) { x.startedAt = t - x.pausedElapsed; x.pausedElapsed = -1; }
        else { x.pausedElapsed = t - x.startedAt; x.startedAt = 0; }
        prefs.saveFocus(x);
        ExtrasReceiver.scheduleFocus(this);
        updateExtras();
      }));
      focusActions.addView(small("End", v -> {
        ClockModel.Focus x = prefs.focus();
        x.startedAt = 0;
        x.pausedElapsed = -1;
        prefs.saveFocus(x);
        ExtrasReceiver.scheduleFocus(this);
        updateExtras();
      }));
    }
    alarmStatus.setText(prefs.alarmOn() ? "Alarm " + hhmm(prefs.alarmTime()) : "No alarm");
    alarmStatus.setTextColor(prefs.alarmOn() ? TEXT : MUTED);
  }

  private void updateTimer() {
    if (swStatus != null) updateExtras();
    ClockModel.Timer t = prefs.timer();
    long now = System.currentTimeMillis();
    ClockModel.Phase ph = ClockModel.phase(t, now);
    String lbl = t.label == null || t.label.isEmpty() ? "" : "  ·  " + t.label;
    switch (ph) {
      case RUNNING:
        timerStatus.setText(ClockModel.formatRemaining(ClockModel.remaining(t, now)));
        timerStatus.setContentDescription("Timer " + timerStatus.getText());
        break;
      case PAUSED:
        timerStatus.setText(ClockModel.formatRemaining(t.pausedRemaining) + " paused");
        break;
      case DONE:
        timerStatus.setText("Time's up");
        break;
      default:
        timerStatus.setText("No timer");
    }
    timerStatus.setTextColor(ph == ClockModel.Phase.IDLE ? MUTED : ph == ClockModel.Phase.DONE ? ACCENT : TEXT);
    String sub = ph == ClockModel.Phase.RUNNING ? "Ends " + LocalDateTime.ofInstant(java.time.Instant.ofEpochMilli(t.endsAt), ZoneId.systemDefault()).format(DateTimeFormatter.ofLocalizedDateTime(FormatStyle.MEDIUM, FormatStyle.SHORT)) + lbl : lbl.replace("  ·  ", "");
    timerActions.removeAllViews();
    if (ph == ClockModel.Phase.IDLE) return;
    TextView s = text(sub, 13, MUTED, false);
    s.setPadding(0, 0, dp(10), 0);
    LinearLayout col = new LinearLayout(this);
    col.setOrientation(LinearLayout.VERTICAL);
    col.addView(s);
    LinearLayout btns = new LinearLayout(this);
    if (ph == ClockModel.Phase.RUNNING) btns.addView(small("Pause", v -> {
      ClockModel.Timer x = prefs.timer();
      x.pausedRemaining = Math.max(1000, x.endsAt - System.currentTimeMillis());
      x.endsAt = 0;
      prefs.saveTimer(x);
      TimerReceiver.schedule(this, x);
      updateTimer();
    }));
    if (ph == ClockModel.Phase.PAUSED) btns.addView(small("Resume", v -> {
      ClockModel.Timer x = prefs.timer();
      x.endsAt = System.currentTimeMillis() + x.pausedRemaining;
      x.pausedRemaining = 0;
      prefs.saveTimer(x);
      TimerReceiver.schedule(this, x);
      updateTimer();
    }));
    if (ph != ClockModel.Phase.DONE) btns.addView(small("+5 min", v -> {
      ClockModel.Timer x = prefs.timer();
      if (x.pausedRemaining > 0) x.pausedRemaining += 5 * ClockModel.MINUTE;
      else x.endsAt += 5 * ClockModel.MINUTE;
      x.totalMs += 5 * ClockModel.MINUTE;
      prefs.saveTimer(x);
      TimerReceiver.schedule(this, x);
      updateTimer();
    }));
    btns.addView(small(ph == ClockModel.Phase.DONE ? "Dismiss" : "Cancel", v -> {
      ClockModel.Timer x = new ClockModel.Timer();
      prefs.saveTimer(x);
      TimerReceiver.schedule(this, x);
      updateTimer();
    }));
    col.addView(btns);
    timerActions.addView(col);
  }

  // ------------------------------------------------------------------ style + theme pickers

  private void refresh() {
    String style = prefs.style();
    hero.setConfig(ClockWallpaperService.config(prefs));
    ClockWidgetProvider.updateAll(this);
    wallpaperStatus.setText(isActiveWallpaper() ? "Clock Screen Saver is your wallpaper." : "Not your wallpaper yet. Tap above, then Set wallpaper.");

    styleRow.removeAllViews();
    for (int i = 0; i < Themes.STYLES.length; i++) {
      String id = Themes.STYLES[i];
      LinearLayout item = new LinearLayout(this);
      item.setOrientation(LinearLayout.VERTICAL);
      item.setPadding(dp(3), dp(3), dp(3), dp(3));
      GradientDrawable sel = new GradientDrawable();
      sel.setCornerRadius(dp(14));
      sel.setStroke(dp(2), id.equals(style) ? ACCENT : Color.TRANSPARENT);
      item.setBackground(sel);
      ClockPreviewView pv = new ClockPreviewView(this, dp(11));
      pv.setAspect(1.9f);
      pv.setThumbnail(true);
      ClockRenderer.Config c = ClockWallpaperService.config(prefs);
      c.style = id;
      c.theme = Themes.get(prefs.themeFor(id));
      c.timerOnClock = false;
      c.focus = new ClockModel.Focus();
      c.swStarted = 0;
      c.swAccumulated = 0;
      c.pixelShift = false;
      c.nightMode = 0;
      pv.setConfig(c);
      item.addView(pv, new LinearLayout.LayoutParams(dp(96), ViewGroup.LayoutParams.WRAP_CONTENT));
      TextView n = text(Themes.STYLE_NAMES[i], 12, id.equals(style) ? TEXT : MUTED, id.equals(style));
      n.setGravity(Gravity.CENTER);
      n.setPadding(0, dp(6), 0, dp(2));
      item.addView(n, new LinearLayout.LayoutParams(dp(96), ViewGroup.LayoutParams.WRAP_CONTENT));
      item.setContentDescription(Themes.STYLE_NAMES[i] + (id.equals(style) ? ", selected" : ""));
      item.setOnClickListener(v -> {
        prefs.setStyle(id);
        refresh();
      });
      LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
      lp.rightMargin = dp(8);
      styleRow.addView(item, lp);
    }

    String current = prefs.themeFor(style);
    themeTitle.setText("Theme for " + Themes.styleName(style) + " · " + Themes.get(current).name);
    themeRow.removeAllViews();
    for (Themes.Theme t : Themes.ALL) {
      FrameLayout sw = new FrameLayout(this);
      GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[] {t.gradFrom, t.gradient ? t.gradTo : t.bg});
      g.setShape(GradientDrawable.OVAL);
      g.setStroke(dp(t.id.equals(current) ? 3 : 1), t.id.equals(current) ? ACCENT : LINE);
      sw.setBackground(g);
      View dot = new View(this);
      GradientDrawable dd = new GradientDrawable();
      dd.setShape(GradientDrawable.OVAL);
      dd.setColor(t.accent);
      dot.setBackground(dd);
      sw.addView(dot, new FrameLayout.LayoutParams(dp(12), dp(12), Gravity.CENTER));
      sw.setContentDescription(t.name + (t.id.equals(current) ? ", selected" : ""));
      sw.setOnClickListener(v -> {
        prefs.setThemeFor(style, t.id);
        refresh();
      });
      LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(44), dp(44));
      lp.rightMargin = dp(10);
      themeRow.addView(sw, lp);
    }
  }

  // ------------------------------------------------------------------ small UI kit

  private TextView text(String s, float sp, int color, boolean bold) {
    TextView t = new TextView(this);
    t.setText(s);
    t.setTextSize(sp);
    t.setTextColor(color);
    if (bold) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
    return t;
  }

  private void section(String title) {
    TextView t = text(title, 15, TEXT, true);
    t.setPadding(0, dp(24), 0, dp(10));
    root.addView(t);
  }

  private LinearLayout hRow() {
    HorizontalScrollView hs = new HorizontalScrollView(this);
    hs.setHorizontalScrollBarEnabled(false);
    LinearLayout row = new LinearLayout(this);
    row.setOrientation(LinearLayout.HORIZONTAL);
    hs.addView(row);
    root.addView(hs);
    return row;
  }

  private LinearLayout card() {
    LinearLayout c = new LinearLayout(this);
    c.setOrientation(LinearLayout.VERTICAL);
    c.setPadding(dp(16), dp(12), dp(16), dp(12));
    GradientDrawable g = new GradientDrawable();
    g.setColor(CARD);
    g.setCornerRadius(dp(16));
    g.setStroke(dp(1), LINE);
    c.setBackground(g);
    root.addView(c);
    return c;
  }

  private Button button(String label, boolean primary) {
    Button b = new Button(this);
    b.setText(label);
    b.setAllCaps(false);
    b.setTextSize(primary ? 16 : 13);
    b.setTextColor(primary ? BG : TEXT);
    b.setStateListAnimator(null);
    GradientDrawable g = new GradientDrawable();
    g.setColor(primary ? TEXT : 0xff22252c);
    g.setCornerRadius(dp(primary ? 14 : 22));
    b.setBackground(g);
    b.setPadding(dp(14), 0, dp(14), 0);
    return b;
  }

  private Button small(String label, View.OnClickListener l) {
    Button b = button(label, false);
    b.setOnClickListener(l);
    b.setMinWidth(0);
    b.setMinimumWidth(0);
    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(40));
    lp.rightMargin = dp(8);
    lp.topMargin = dp(8);
    b.setLayoutParams(lp);
    return b;
  }

  private LinearLayout chipWrap(LinearLayout parent) {
    LinearLayout box = new LinearLayout(this);
    box.setOrientation(LinearLayout.VERTICAL);
    parent.addView(box);
    return box;
  }

  /** Chips in rows of four. */
  private void addChip(LinearLayout box, Button chip) {
    LinearLayout row = box.getChildCount() == 0 ? null : (LinearLayout) box.getChildAt(box.getChildCount() - 1);
    if (row == null || row.getChildCount() == 4) {
      row = new LinearLayout(this);
      row.setOrientation(LinearLayout.HORIZONTAL);
      box.addView(row);
    }
    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(40), 1);
    lp.rightMargin = dp(6);
    lp.topMargin = dp(8);
    chip.setMinWidth(0);
    chip.setMinimumWidth(0);
    row.addView(chip, lp);
  }

  interface BoolListener {
    void on(boolean v);
  }

  private View toggle(String label, boolean value, BoolListener l) {
    Switch s = new Switch(this);
    s.setText(label);
    s.setTextColor(TEXT);
    s.setTextSize(15);
    s.setChecked(value);
    s.setPadding(0, dp(12), 0, dp(12));
    s.setOnCheckedChangeListener((v, checked) -> {
      l.on(checked);
      refresh();
    });
    return s;
  }
}
