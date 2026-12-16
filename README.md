# Clock Screen Saver

*Called ChronoScreen before version 1.1. Settings from ChronoScreen are carried over on first launch, and installing the macOS screen saver removes the old ChronoScreen.saver.*

Full-screen clock screensavers for **macOS** and **Windows**, a **live wallpaper for Android**, and a
night-clock app with widgets for **iPhone**: 11 clock styles, 16 themes, a world clock, a countdown timer, a
stopwatch, a focus (Pomodoro) timer, an alarm, night mode, burn-in protection, calming sounds and deep
customization. Runs entirely offline — no account, no network. The one exception is the weather widget, which is
off unless you turn it on (desktop only, see Widgets below). No ads.

## Download

macOS builds are on the [Releases page](https://github.com/tgopinath/ClockScreenSaver/releases/latest):
`Clock-Screen-Saver-<version>-mac-arm64.dmg` (Apple silicon) and `Clock-Screen-Saver-<version>-mac-x64.dmg` (Intel, untested).
They are **ad-hoc signed and not notarized**: open the DMG, drag Clock Screen Saver to Applications, then
right-click the app and choose **Open** the first time (on macOS 15 or later: try to open it once, then
**Open Anyway** in *System Settings › Privacy & Security*).

Windows builds are on the same page: `Clock-Screen-Saver-Setup-<version>-x64.exe` (installer, per-user),
`Clock-Screen-Saver-Setup-<version>-arm64.exe` (Windows on ARM) and `Clock-Screen-Saver-Portable-<version>.exe` (x64, no
install). They are built and tested on Windows by CI (x64; the ARM installer isn't run yet; see Testing status). They are unsigned, so
SmartScreen shows "Windows protected your PC": choose **More info → Run anyway**.

**Android** — `Clock-Screen-Saver-Android-<version>.apk` on the same page (Android 8 or later). Open it on the
phone and allow installing from your browser or Files app when asked; it isn't on Google Play. Then open
Clock Screen Saver and tap **Set as live wallpaper**.

**iPhone** — not downloadable: iOS apps can only be installed from the App Store or built yourself. Open
`ios/ClockScreenSaver.xcodeproj` in Xcode (after `npm ci && npm run build:saver-web`), choose your own team under
*Signing & Capabilities* for both targets, and run it on your iPhone.

Release DMGs are built with `CSC_IDENTITY_AUTO_DISCOVERY=false npm run dist:mac`, the `.app` bundles are
then sealed with `codesign --force --deep --sign -`, and the DMGs re-made with
`npx electron-builder --mac dmg --<arch> --prepackaged release/<dir>/Clock Screen Saver.app`. Without the deep
ad-hoc seal, a downloaded Apple-silicon build reports "Clock Screen Saver is damaged".

## Features

| Area | What's there |
| --- | --- |
| Clock styles | Classic Flip, Minimal Digital, Modern Digital, Analog, World Clock, Word Clock, Matrix, Retro LED, Calendar, Zen and Blocks (hours and minutes as rectangles that fill the whole screen, landscape or portrait) — all live-previewed |
| Themes | 16 themes. **Each clock style keeps its own theme and custom colours**, so every style has its own look (defaults: Flip → Midnight Black, Minimal → Pure White, Modern → Sunset Gradient, Analog → Apple-inspired Minimal, World → Neon Blue, Word → Warm Beige, Matrix → Terminal Green, LED → Retro Orange, Calendar → Deep Purple, Zen → Forest Green, Blocks → Carbon Lime) |
| Customization | 12/24 h, seconds, date, weekday, time zone, font family/size/weight/letter spacing, background/text/accent/secondary colours, gradient, background opacity (transparency), 9-point position, alignment, animation speed, reduce motion |
| World clock | Add cities (curated list + every IANA zone on the system), search, reorder (drag or arrows), remove, compare zones with a time slider; DST handled by the OS zone database via `Intl` |
| Timer | Count down a duration (days, hours, minutes, with presets) or to a chosen date and time; optional label; pause, resume, +1/+5 min, cancel. The countdown shows on every clock style (dashboard, screensaver and the macOS plug-in), the Home page and the tray; a system notification when it ends, and "Time's up" on the clock for 10 minutes. Up to a year ahead; survives restarts and sleep |
| Stopwatch | Start, stop, continue, laps, reset. Shows on the clock and screensaver while it runs; keeps counting with the window closed |
| Focus timer | Pomodoro-style sessions: focus blocks (25 min by default), short breaks, a long break after a set of rounds, all adjustable. Pause, skip, end; a notification at each change; shown on the clock and in the tray |
| Alarm | A daily alarm with chosen days, label, three tones made with Web Audio (Beeps, Chimes, Gentle rise), volume and snooze. It rings for up to 10 minutes with a notification (Snooze and Stop buttons on macOS) and shows on the clock; snooze or stop from the dashboard, the tray or the notification. The app has to be running and the computer awake |
| Night mode | Off, always, or on a schedule (e.g. 22:00–07:00, across midnight): dims the clock to a chosen brightness and can show it in red only. Applies to the screensaver, the macOS plug-in, the floating clock and the iPhone and Android clocks |
| Burn-in protection | Pixel shift: the whole clock moves a little every minute and drifts slowly between spots (on by default) |
| Sounds | White, pink and brown noise, rain, waves and fan, generated as they play (Web Audio on the desktop, `AVAudioEngine` on iPhone, `AudioTrack` on Android): no sound files, nothing downloaded. Volume and a sleep timer (15 min – 2 h) |
| Widgets | A month calendar beside the clock. **Weather** (optional, off by default): from [Open-Meteo](https://open-meteo.com), free and keyless. When on, the place you pick is looked up and its weather fetched every 30 minutes by the app; the clock and the macOS plug-in only show the saved reading. It is the only feature that uses the network |
| Auto-start | **On a schedule** (e.g. 22:00–07:00, chosen days; across midnight): the clock appears at the start time and comes back after a minute of idle until the window ends. **When plugged in** (laptops: power adapter connected) and **when docked** (an external display is connected). Windows and macOS; Android and iPhone, see Phones |
| Now playing | A widget beside the clock with the song and artist while music plays (off by default). Mac: Music and Spotify, read with AppleScript only while they're already running (macOS asks once). Windows: any app in the system media controls (Spotify, Media Player, browsers…). Nothing is stored or sent |
| Floating clock | Desktop: a small clock window that stays on top of other apps; drag it anywhere, resize it, close it from its own button or the tray. Android: the same over other apps (needs "Display over other apps") |
| Screensaver | Idle activation after 1/2/5/10/15/30 min, exit on key/click/scroll/mouse movement (adjustable threshold), all displays or selected displays (others blacked out or left alone), preview, pause (30 min / 1 h / 4 h / until resumed), open at login |
| Native OS integration | macOS: a real `ScreenSaver.framework` plug-in (`Clock Screen Saver.saver`). Windows: `.scr` registration with `/s` `/c` `/p` argument handling |
| Tray / menu bar | Alarm Snooze/Stop while it rings, timer status and Cancel/Set Timer, focus status and Start/Pause/End, Sound, Floating Clock, Open, Start Screensaver Now, Pause/Resume, Clock Style, Settings, Quit |

## How the screensaver works

Clock Screen Saver offers two independent ways to run. Use **one** of them.

### 1. Clock Screen Saver's own idle activation (default, both platforms)
The app lives in the menu bar / system tray and reads the OS idle counter
(`powerMonitor.getSystemIdleTime()`, which is `HIDIdleTime` on macOS and `GetLastInputInfo`
on Windows). It does not poll on a fast timer: after each check it sleeps exactly until the
threshold could next be reached (max 30 s). When idle, it opens a frameless window per display
at the `screen-saver` window level (above the menu bar, Dock and taskbar).

Exit is detected three independent ways: renderer input events, `before-input-event` on each
window (keys are swallowed, so shortcuts such as ⌘Q / Alt+F4 don't reach anything), and a
main-process watcher of the global cursor position and the OS idle counter (catches input on
uncovered displays). On macOS it skips activation while another app holds a
`PreventUserIdleDisplaySleep` assertion (e.g. video playback), configurable.

This mode does **not** lock your computer. For password protection use the system screen
saver integration below.

### 2. System screen saver
**macOS** — Screensaver Settings → *macOS Screen Saver* → **Install screen saver** copies
`Clock Screen Saver.saver` to `~/Library/Screen Savers` and writes your settings into it. Then pick
**Clock Screen Saver** in *System Settings › Screen Saver*. macOS then runs it itself, at its own
timeout, with "Require password after screen saver". Settings changes in the app are
re-synced into the installed plug-in automatically. The plug-in hosts the same clock engine in a
`WKWebView` (requires macOS 13+).

**Windows** — Screensaver Settings → *Windows Screen Saver* → **Register as screen saver**
copies the app's executable to `ClockScreenSaver.scr` (installer build: next to `Clock Screen Saver.exe`
in the per-user install folder; portable build: `%LOCALAPPDATA%\Clock Screen Saver\`) and sets
`HKCU\Control Panel\Desktop\SCRNSAVE.EXE`, `ScreenSaveActive` and `ScreenSaveTimeOut`.
Windows then launches it with `/s`. `/c` opens the dashboard; `/p` (the tiny preview in the
Control Panel dialog) is not supported and exits immediately. You can also right-click
`ClockScreenSaver.scr` → **Install**.

If you use the system screen saver, turn **Start when idle** off in Clock Screen Saver to avoid two
screensavers starting.

## Phones

### Android: a real live wallpaper (`android/`)
A native `WallpaperService` in Java (no extra libraries). All 11 clock styles are redrawn natively on a
`Canvas` (`ClockRenderer.java`) following the desktop designs, with the same 16 themes and per-style theme
choice, 12/24 h, seconds, date, and the timer. It works on the Home Screen and the Lock Screen.

- Battery: it redraws once a second, aligned to the wall clock (Matrix ~12 fps), on its own thread, and stops
  completely when the wallpaper isn't visible (screen off, an app covering it).
- It reports its colours to Android (`onComputeColors`), so the launcher and status bar switch to dark text
  on light themes, and it keeps clear of the status and navigation bars.
- On phones the compact clocks sit in the upper part of the screen, clear of the app icons (a setting).
- The settings app has a live preview, style and theme pickers, options, and the timer (presets, any date
  and time, pause, +5 min, cancel) with an alarm notification when it ends.
- Stopwatch and focus timer (shown on the wallpaper, with a notification at each focus phase), a daily alarm
  that rings with your alarm sound until you snooze or stop it, night mode (scheduled, dim, red only), pixel
  shift, and the six calming sounds (played by a foreground service with a Stop button and a sleep timer).
- **Auto-start on a schedule**: pick a start and end time and days. At the start, the full-screen night clock
  opens by itself when the phone is locked or its screen is off (a full-screen notification, the way alarm apps
  do it); while you're using the phone it's a notification you tap. It closes when the window ends.
- **Now playing**: the song and artist from any music app as a pill on the wallpaper, screen saver and night
  clock, once you allow *Notification access* (Android only shares media sessions with those apps). Nothing
  else is read or stored.
- **Night clock while charging**: the app is also an Android screen saver (`DreamService`). Pick it in
  *Settings › Display › Screen saver* and choose *While charging* or *While docked*, and the full-screen clock
  starts by itself. (Some makers, e.g. Samsung, hide this setting.)
- **Floating clock** over other apps, draggable, after you allow *Display over other apps*.
- **Home-screen widget**: the time and date in your style's theme (it uses Android's own `TextClock`, so it
  never wakes the phone).

Build: `cd android && ./gradlew testDebugUnitTest assembleRelease` (JDK 17+). The release APK is signed with
the standard Android debug key so it installs directly; for Google Play, sign it with your own upload key.

### iPhone: night clock, widgets and StandBy (`ios/`)
iOS doesn't allow third-party live wallpapers, so the iPhone version is:

- **A full-screen night clock** that runs the same web clock engine as the desktop app and the macOS screen
  saver (all 11 styles, identical), keeps the screen on while it's open, and rotates for a nightstand.
- **Widgets** (WidgetKit): Blocks (small, medium, large), Classic Flip and Minimal for the Home Screen and
  StandBy, and a **Timer** that counts down live on the Home Screen, the Lock Screen (rectangular, circular,
  inline) and in StandBy. Widgets are redrawn once a minute, so they have no seconds or animation.
- The same settings and timer as the other versions, with a notification when the timer ends. Settings are
  shared with the widgets through an App Group.
- Stopwatch, focus timer (notifications at each phase, even with the app closed), night mode, pixel shift and
  the calendar widget, all drawn by the shared web clock, plus the calming sounds (while the app is open).
- **Auto-start**: a schedule (time window and days) sends a notification at the start that opens the clock,
  and opens it by itself if the app is already open. **On charge**: the app adds a *Start Night Clock* action to
  Shortcuts; an automation *When Charger Is Connected → Start Night Clock* (Run Immediately) opens the clock
  whenever you plug in. iOS doesn't let apps start themselves any other way.
- **Now playing** beside the clock: the song from the Music app (Apple Music and your library). Other apps,
  such as Spotify, don't share what they play with iPhone apps.
- A daily alarm, delivered as a time-sensitive notification with sound. iOS only lets Apple's Clock app ring
  like a real alarm through silent mode, so this one is a notification.

Build: `npm ci && npm run build:saver-web`, then build the `ClockScreenSaver` scheme in Xcode 16 or later. For a
real iPhone, set your team on both targets; the App Group `group.com.clockscreensaver` may need renaming to
one your team can register.

## Development

Requirements: Node.js 22+ (tested with 24), npm. macOS `.saver` builds need Xcode (swiftc).

```bash
npm install
node node_modules/electron/install.js   # only if npm blocked Electron's binary download
npm run dev           # Vite + Electron with hot reload
npm test              # 116 unit tests (Vitest)
npm run test:e2e      # 22 end-to-end tests driving the real app with Playwright
npm run test:mac-saver  # loads Clock Screen Saver.saver off-screen and snapshots it (macOS)
```

End-to-end tests run with `CHRONOSCREEN_HEADLESS_TEST=1`: no window is shown, there's no tray
or Dock icon, and the global input watcher is off, so they run silently in the background and
don't disturb whoever is using the machine. They use an isolated settings folder.

### Project layout

```
src/
  shared/         settings model + validation, IPC contract, pure idle/display/.scr logic,
                  timer.ts (countdown), extras.ts (stopwatch, focus, alarm, night, pixel shift, sounds, widgets)
  main/           Electron main process
    screensaver.ts  idle monitor, saver windows, exit detection
    settingsStore.ts atomic JSON settings file
    extras.ts       alarm/focus/sound/weather scheduler, hidden sound window, floating clock window
    tray.ts, ipc.ts, index.ts
    platform/       macos.ts (.saver install, pmset) · windows.ts (.scr, registry)
  preload/        contextBridge API (window.chrono)
  renderer/
    clocks/       the 11 clock styles + registry
    components/   ClockStage (container-query sized), UI primitives
    pages/        Home, Styles, Themes, World, Timer (countdown, stopwatch, focus), Alarm, Night & Sound,
                  Widgets, Customize, Screensaver, About
    lib/          time/Intl helpers, word clock, themes, city search, sound.ts (Web Audio noise and tones)
    Background.tsx  the hidden sound window and the floating clock
    saverWeb.tsx  entry for the macOS .saver web bundle
native/macos/     ClockScreenSaverView.swift, Info.plist, build + test scripts
scripts/          esbuild main build, dev runner, icon generator, saver web build
tests/unit, tests/e2e
```

Settings are stored at `~/Library/Application Support/Clock Screen Saver/settings.json` (macOS) or
`%APPDATA%\Clock Screen Saver\settings.json` (Windows). They are validated on every load; a corrupt
file is backed up and replaced with defaults.

## Building installers

```bash
npm run dist:mac    # release/Clock-Screen-Saver-<v>-mac-{arm64,x64}.dmg and .zip (+ Clock Screen Saver.saver inside)
npm run dist:win    # release/Clock-Screen-Saver-Setup-<v>-{x64,arm64}.exe (NSIS) and Clock-Screen-Saver-Portable-<v>.exe
```

`dist:mac` must run on macOS (it compiles the Swift plug-in). Windows targets are best built
on Windows (or CI on `windows-latest`); cross-building from macOS works for NSIS/portable in
many setups but is not guaranteed.

Icons are generated by `npm run icons` (procedural, no dependencies) into `build/`.

## Code signing and notarization — read before distributing

Builds produced without certificates are **unsigned / ad-hoc signed**. They run on the machine
that built them, but they are **not ready for unrestricted distribution**:

- **macOS** — Gatekeeper blocks unsigned, un-notarized apps downloaded from the internet
  ("cannot be opened because the developer cannot be verified"). Users can right-click → Open,
  or allow it in *System Settings › Privacy & Security*, but that's not acceptable for public
  release. To distribute properly you need an Apple Developer Program membership and:
  1. A **Developer ID Application** certificate: export as `.p12`, set `CSC_LINK` and
     `CSC_KEY_PASSWORD`.
  2. Hardened runtime (already enabled in `electron-builder.yml`).
  3. **Notarization**: set `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` and set
     `mac.notarize: true`. electron-builder submits to Apple's notary service and staples the ticket.
  4. The nested `Clock Screen Saver.saver` is signed as part of the app. Note that when installed,
     the app rewrites its `settings.js` and re-signs the installed copy **ad hoc**; that copy is
     local to the user and is not quarantined, so it loads, but it no longer carries your
     Developer ID signature.
- **Windows** — unsigned executables trigger SmartScreen ("Windows protected your PC") and
  some antivirus heuristics. Sign with an Authenticode code-signing certificate (OV or EV;
  EV builds SmartScreen reputation immediately) via `CSC_LINK`/`CSC_KEY_PASSWORD` or
  `win.signtoolOptions`, or Azure Trusted Signing. The `.scr` copy is the same signed binary.

## Testing status

Verified on this development machine (macOS 26.7.1, Apple silicon, two displays):

- Unit (116): auto-start schedules (days, across midnight, next start, window end), the now-playing readers'
  output (macOS AppleScript line, Windows media-controls JSON), stopwatch, focus phases (pause, skip, long breaks), alarm times (days, snooze, never twice),
  night schedules across midnight, pixel shift, sound generation (levels, clean loops), weather staleness,
  month grid, and the original 88: clock accuracy vs system time, 12/24 h, time zones incl. DST transitions and
  date-line day shifts, word clock (every minute of the day), all 16 themes (valid colours,
  readable contrast), per-style themes, settings validation/merging, settings persistence and
  corrupt-file recovery, idle activation logic for every timeout, exit detection, multi-monitor
  plans, Windows `.scr` arguments, macOS `pmset` parsing, city search, timer maths (formatting,
  pause/resume/extend, date-and-time targets, limits, saving and repair).
- End-to-end (22, real Electron app, headless): the Auto-start card (schedule saved, next start planned at the chosen
  time, plug-in and dock options), the Now playing switch, the stopwatch (with a lap, shown on the screensaver), a focus
  session (skip, pause, end), the alarm ringing (banner, sound window, screensaver badge, snooze, stop), night
  mode (red and dimmed on the screensaver), pixel shift, a sound opening the hidden sound window, the calendar
  widget and the floating clock window (opened, closed from its own button), and every dashboard page, live time accuracy,
  12/24 switch, per-style colours, theme switching, world clock add/reorder/remove, preview on
  every display + exit by key, exit by mouse (and jitter ignored), selected-display mode with
  and without blanking, pause/resume, saver-only stop permission, a duration timer (start,
  pause, resume, +5 min, cancel), a date-and-time timer (and refusing a past time), the Blocks style filling the screen with
  its digits inside their blocks, the countdown and "Time's up" on the screensaver with the main process marking it finished, settings after restart.
- macOS `.saver`: loaded through its principal class off-screen and rendered (snapshot).
- Not yet tested on real hardware: starting on a real power-adapter plug-in or dock event, reading a real song from
  Music/Spotify (macOS) or the Windows media controls, Android's scheduled night clock and now-playing pill on a
  phone, and the iPhone schedule notification, Shortcuts action and Music-app song. Android and iPhone builds and
  Android unit tests pass.

Verified on Windows (GitHub Actions `windows-latest`, Windows Server 2025, x64), on every push
(`.github/workflows/windows.yml`):

- The same 88 unit and 15 end-to-end tests.
- The real NSIS installer, run silently, then the installed app (`tests/win/smoke.mjs`):
  files and Start-menu shortcut in place; the app starts packaged as "Clock Screen Saver" with a
  visible window; every page opens; settings saved; preview covers the display full screen,
  always on top, and closes on a key; a timer counts down and finishes; registering writes
  `ClockScreenSaver.scr` and `SCRNSAVE.EXE` / `ScreenSaveActive` / `ScreenSaveTimeOut`;
  `ClockScreenSaver.scr /s` shows the full-screen clock with no dashboard, `/c` opens the
  settings, `/p` exits; unregistering removes the file and the registry value; the portable
  `.exe` starts; the silent uninstaller removes the app.
- The release's x64 and arm64 installers and the portable `.exe` are the exact files built and
  tested by that run.

Verified for phones:

- **Android** (emulator, Android 16, 1080×2400): installed the APK, set it through Android's own live-wallpaper
  picker on the Home and Lock Screen, and checked every style as the real home-screen wallpaper, light themes
  (dark launcher text), the timer on the wallpaper, and no crashes or ANRs. Unit tests (word grid for every
  minute, digits, timer rules, themes) run on every change in CI with the release APK build.
- **iPhone** (simulator, iOS 26.1, iPhone 17): the app, the full-screen clock in all 11 styles and with a timer,
  the widget faces as drawn in the app, and that iOS registers the widget extension. CI builds the app and
  widgets on every change.

Not verified here — please check before release:

- **Android on a real phone**: battery use over a day and launcher-specific behaviour (Samsung, Xiaomi…).
- **The new features on phones**: built and unit-tested from the command line only (Android `assembleRelease`,
  `testDebugUnitTest`, `lintDebug`; iPhone simulator build). Not yet run on a device or emulator: the alarm,
  sounds, screen saver while charging, floating clock and home-screen widget on Android, and the sounds,
  alarm and focus notifications on iPhone.
- **Sounds and the alarm tone by ear**: generated and level-checked by tests, but not listened to on every OS.
- **Weather**: the Open-Meteo requests were checked by hand; the widget refresh isn't covered by automated
  tests (they stay offline).
- **iPhone on a real device**: widgets placed on the Home Screen, Lock Screen and in StandBy, and the App Group
  sharing settings with them (the simulator build is ad-hoc signed without it, so its widgets use defaults).

- **Windows on ARM**: the arm64 installer is built but has not been run.
- **Windows on a real PC**: the CI machine has one display, no user at the keyboard and no
  SmartScreen prompt, so multi-monitor layouts, the tray menu, transparency on consumer GPUs
  and the timer notification's appearance are not yet seen on a physical Windows 10/11 PC.
- **Real idle activation**: idle logic is unit-tested and wired to the OS counter, but the
  tests don't wait out a real idle period.
- **The installed macOS screen saver inside System Settings** (legacyScreenSaver host,
  password-after-screen-saver) and Intel Macs — not exercised.
- Tray menu items are not covered by automated tests.

## Known limitations

- iPhone: no live wallpaper (iOS doesn't allow it), widgets update once a minute, and there's no download;
  you build it in Xcode yourself or it would need the App Store.
- Android: the APK isn't on Google Play, and launchers place their icons over the bottom of the wallpaper.
- The desktop alarm can't wake a sleeping computer, and it only rings while Clock Screen Saver runs. An alarm
  missed by less than 10 minutes (e.g. the computer just woke) still rings; one missed by more is skipped.
- Weather and the floating clock are desktop (and, for the floating clock, Android) only. There is no "now
  playing" widget: macOS and Windows don't let a regular app read what other apps play without private APIs
  or native add-ons, and iOS doesn't allow it at all. No radio: streams would break the offline promise.

- Windows `/p` preview inside the Control Panel dialog is not rendered.
- Windows paths containing spaces in `SCRNSAVE.EXE` usually work on current Windows, but some
  older setups expect 8.3 paths.
- "Don't start during video" is macOS-only (Windows only exposes other apps' power requests
  to administrators).
- Clock Screen Saver's own idle mode does not lock the computer; use the system integration for that.
- Background opacity < 100% needs transparent windows; on some Windows GPU/driver setups the
  window may render opaque.
