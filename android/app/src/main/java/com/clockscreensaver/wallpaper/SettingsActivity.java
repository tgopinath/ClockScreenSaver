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
  private TextView themeTitle, timerStatus, wallpaperStatus;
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

  private void updateTimer() {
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
