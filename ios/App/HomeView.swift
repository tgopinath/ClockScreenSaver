import SwiftUI

struct HomeView: View {
  @EnvironmentObject private var store: SettingsStore
  @EnvironmentObject private var launcher: NightClockLauncher
  @EnvironmentObject private var music: NowPlayingMonitor
  @State private var autoOpenedFor: Date?
  @State private var showClock = false
  @State private var showGallery = false
  @State private var label = ""
  @State private var target = Date().addingTimeInterval(3600)
  @State private var days = 0
  @State private var hours = 0
  @State private var minutes = 25

  private let bg = Color(hex: 0x0e0f12), card = Color(hex: 0x17191e), line = Color(hex: 0x2a2d35)

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 22) {
        VStack(alignment: .leading, spacing: 4) {
          Text("Clock Screen Saver").font(.largeTitle.weight(.bold))
          Text("Eleven clock styles, each with its own theme, a countdown timer, and widgets for the Lock Screen and StandBy.")
            .font(.subheadline).foregroundStyle(.secondary)
        }

        ClockWebView(settings: store.s, nowPlaying: music.json)
          .aspectRatio(16 / 10, contentMode: .fit)
          .clipShape(RoundedRectangle(cornerRadius: 18))
          .overlay(RoundedRectangle(cornerRadius: 18).stroke(line))
          .accessibilityLabel("\(ClockStyle.get(store.s.style).name) clock preview")

        Button { showClock = true } label: {
          Label("Open full-screen clock", systemImage: "rectangle.inset.filled")
            .font(.headline).frame(maxWidth: .infinity).padding(.vertical, 14)
        }
        .buttonStyle(.borderedProminent).tint(.white).foregroundStyle(.black)
        Text("Keeps the screen on while it's open. Turn your iPhone on its side while charging for a nightstand clock.")
          .font(.footnote).foregroundStyle(.secondary)

        section("Clock style") {
          LazyVGrid(columns: [GridItem(.adaptive(minimum: 104), spacing: 8)], spacing: 8) {
            ForEach(ClockStyle.all) { st in
              let t = store.s.theme(for: st.id)
              Button { store.s.style = st.id } label: {
                VStack(spacing: 6) {
                  RoundedRectangle(cornerRadius: 8).fill(t.fill)
                    .overlay(Circle().fill(t.accentColor).frame(width: 10))
                    .frame(height: 38)
                  Text(st.name).font(.caption.weight(store.s.style == st.id ? .semibold : .regular)).lineLimit(1).minimumScaleFactor(0.8)
                }
                .padding(6)
                .background(RoundedRectangle(cornerRadius: 12).stroke(store.s.style == st.id ? Color(hex: 0x7aa2ff) : line, lineWidth: store.s.style == st.id ? 2 : 1))
              }
              .buttonStyle(.plain)
              .accessibilityLabel(st.name)
              .accessibilityAddTraits(store.s.style == st.id ? .isSelected : [])
            }
          }
        }

        section("Theme for \(ClockStyle.get(store.s.style).name) · \(store.s.theme.name)") {
          LazyVGrid(columns: [GridItem(.adaptive(minimum: 40), spacing: 10)], spacing: 10) {
            ForEach(ClockTheme.all) { t in
              Button { store.s.themes[store.s.style] = t.id } label: {
                Circle().fill(t.fill)
                  .overlay(Circle().fill(t.accentColor).frame(width: 11))
                  .overlay(Circle().stroke(store.s.theme.id == t.id ? Color(hex: 0x7aa2ff) : line, lineWidth: store.s.theme.id == t.id ? 3 : 1))
                  .frame(width: 40, height: 40)
              }
              .buttonStyle(.plain)
              .accessibilityLabel(t.name)
              .accessibilityAddTraits(store.s.theme.id == t.id ? .isSelected : [])
            }
          }
        }

        section("Options") {
          VStack(spacing: 0) {
            Toggle("24-hour clock", isOn: Binding(get: { !store.s.hour12 }, set: { store.s.hour12 = !$0 }))
            Divider().padding(.vertical, 8)
            Toggle("Show seconds", isOn: $store.s.seconds)
            Divider().padding(.vertical, 8)
            Toggle("Show the date", isOn: $store.s.date)
          }
          .padding(16).background(card, in: RoundedRectangle(cornerRadius: 16))
        }

        timerSection

        stopwatchFocusSection

        nightSection

        soundAlarmSection

        autoStartSection

        section("Widgets") {
          VStack(alignment: .leading, spacing: 12) {
            Text("Add them from the Home Screen or Lock Screen: touch and hold, tap Edit, then Add Widget and pick Clock Screen Saver. Small widgets also appear in StandBy when your iPhone charges on its side.")
              .font(.footnote).foregroundStyle(.secondary)
            WidgetGallery(settings: store.s)
          }
        }

        Text("iPhone doesn't let apps set a moving wallpaper, so the clock lives in this app, in widgets and in StandBy. Settings stay on this phone.")
          .font(.footnote).foregroundStyle(.secondary)
      }
      .padding(20)
    }
    .background(bg.ignoresSafeArea())
    .fullScreenCover(isPresented: $showClock) { FullScreenClock().environmentObject(store).environmentObject(music) }
    .onChange(of: launcher.requested) { _, asked in
      if asked { showClock = true; launcher.requested = false }
    }
    .onReceive(Timer.publish(every: 30, on: .main, in: .common).autoconnect()) { now in
      // While the app is open (e.g. on a nightstand charger), open the clock once when the window starts.
      guard AutoStartSchedule.active(store.s, at: now), !showClock else { return }
      let windowKey = Calendar.current.startOfDay(for: now.addingTimeInterval(-Double(store.s.autoTo) * 60))
      guard autoOpenedFor != windowKey else { return }
      autoOpenedFor = windowKey
      showClock = true
    }
    .sheet(isPresented: $showGallery) {
      ScrollView { WidgetGallery(settings: store.s).padding(20) }.background(bg)
    }
    .onAppear {
      #if DEBUG
      if ProcessInfo.processInfo.arguments.contains("-fullscreen") { showClock = true }
      if ProcessInfo.processInfo.arguments.contains("-gallery") { showGallery = true }
      #endif
    }
  }

  private var timerSection: some View {
    section("Timer") {
      VStack(alignment: .leading, spacing: 12) {
        TimelineView(.periodic(from: .now, by: 1)) { ctx in
          let phase = store.s.phase(at: ctx.date)
          VStack(alignment: .leading, spacing: 4) {
            Text(phaseText(phase, ctx.date))
              .font(.system(size: 40, weight: .semibold)).monospacedDigit()
              .foregroundStyle(phase == .idle ? .secondary : phase == .done ? Color(hex: 0x7aa2ff) : .primary)
              .accessibilityIdentifier("timerRemaining")
            if phase == .running {
              Text("\(store.s.timerLabel.isEmpty ? "" : store.s.timerLabel + " · ")Ends \(store.s.timerEnd.formatted(date: .abbreviated, time: .shortened))")
                .font(.footnote).foregroundStyle(.secondary)
            }
          }
          .onChange(of: ctx.date) { store.tick() }
        }
        let phase = store.s.phase()
        if phase != .idle {
          HStack {
            if phase == .running { Button("Pause") { store.pause() } }
            if phase == .paused { Button("Resume") { store.resume() } }
            if phase != .done { Button("+5 min") { store.add(minutes: 5) } }
            Button(phase == .done ? "Dismiss" : "Cancel", role: .destructive) { store.clearTimer() }
          }
          .buttonStyle(.bordered)
        }
        Divider()
        TextField("Label (optional): tea, meeting…", text: $label).textFieldStyle(.roundedBorder)
        Text("Duration").font(.subheadline.weight(.semibold))
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 72), spacing: 8)], spacing: 8) {
          ForEach([(1, "1 min"), (5, "5 min"), (15, "15 min"), (30, "30 min"), (60, "1 hour"), (120, "2 hours"), (480, "8 hours"), (1440, "1 day")], id: \.0) { m, name in
            Button(name) { store.startTimer(at: .now.addingTimeInterval(Double(m) * 60), label: label) }
              .buttonStyle(.bordered).font(.footnote)
          }
        }
        HStack {
          Stepper("\(days) d", value: $days, in: 0...365).fixedSize()
          Stepper("\(hours) h", value: $hours, in: 0...23).fixedSize()
        }
        HStack {
          Stepper("\(minutes) min", value: $minutes, in: 0...59).fixedSize()
          Spacer()
          Button("Start") {
            let secs = Double(days * 86400 + hours * 3600 + minutes * 60)
            if secs >= 1 { store.startTimer(at: .now.addingTimeInterval(secs), label: label) }
          }
          .buttonStyle(.borderedProminent)
        }
        Text("Or count down to a date and time").font(.subheadline.weight(.semibold))
        DatePicker("Ends", selection: $target, in: Date()...Date().addingTimeInterval(366 * 86400), displayedComponents: [.date, .hourAndMinute])
        Button("Start countdown to this time") { store.startTimer(at: target, label: label) }
          .buttonStyle(.borderedProminent)
          .disabled(target <= Date())
        Divider()
        Toggle("Show on the clock", isOn: $store.s.timerOnClock)
        Toggle("Notify me when it ends", isOn: $store.s.notify)
      }
      .padding(16).background(card, in: RoundedRectangle(cornerRadius: 16))
    }
  }

  private var stopwatchFocusSection: some View {
    section("Stopwatch and focus") {
      VStack(alignment: .leading, spacing: 12) {
        TimelineView(.periodic(from: .now, by: 0.1)) { _ in
          let e = store.s.stopwatchElapsed
          Text(String(format: "%d:%02d.%d", Int(e) / 60, Int(e) % 60, Int(e * 10) % 10))
            .font(.system(size: 34, weight: .semibold)).monospacedDigit()
            .foregroundStyle(e > 0 ? .primary : .secondary)
            .accessibilityIdentifier("stopwatch")
        }
        HStack {
          Button(store.s.swStartedAt > 0 ? "Stop" : (store.s.swAccumulated > 0 ? "Continue" : "Start stopwatch")) { store.stopwatchToggle() }
            .buttonStyle(.borderedProminent)
          if store.s.swStartedAt == 0, store.s.swAccumulated > 0 { Button("Reset") { store.stopwatchReset() }.buttonStyle(.bordered) }
        }
        Divider()
        TimelineView(.periodic(from: .now, by: 1)) { _ in
          if let (name, round, left) = store.focusNow() {
            VStack(alignment: .leading, spacing: 2) {
              Text("\(name) · round \(round) of \(store.s.focusRounds)\(store.s.focusPausedElapsed >= 0 ? " · paused" : "")")
                .font(.footnote).foregroundStyle(.secondary)
              Text(formatRemaining(left)).font(.system(size: 34, weight: .semibold)).monospacedDigit()
            }
          } else {
            Text("Focus \(store.s.focusMinutes) min, breaks \(store.s.breakMinutes) min, a \(store.s.longBreakMinutes) min break after \(store.s.focusRounds) rounds")
              .font(.footnote).foregroundStyle(.secondary)
          }
        }
        HStack {
          if store.s.focusActive {
            Button(store.s.focusPausedElapsed >= 0 ? "Resume" : "Pause") { store.focusPauseResume() }.buttonStyle(.bordered)
            Button("End", role: .destructive) { store.focusStop() }.buttonStyle(.bordered)
          } else {
            Button("Start focus") { store.focusStart() }.buttonStyle(.borderedProminent)
          }
        }
        Stepper("Focus \(store.s.focusMinutes) min", value: $store.s.focusMinutes, in: 5...90, step: 5)
        Stepper("Break \(store.s.breakMinutes) min", value: $store.s.breakMinutes, in: 1...30)
        Stepper("Long break \(store.s.longBreakMinutes) min", value: $store.s.longBreakMinutes, in: 5...60, step: 5)
        Stepper("\(store.s.focusRounds) rounds", value: $store.s.focusRounds, in: 1...8)
      }
      .padding(16).background(card, in: RoundedRectangle(cornerRadius: 16))
    }
  }

  private var nightSection: some View {
    section("Night") {
      VStack(alignment: .leading, spacing: 12) {
        Picker("Night mode", selection: $store.s.nightMode) {
          Text("Off").tag(0)
          Text("Scheduled").tag(1)
          Text("Always").tag(2)
        }
        .pickerStyle(.segmented)
        if store.s.nightMode == 1 {
          DatePicker("From", selection: minutesBinding(\.nightFrom), displayedComponents: .hourAndMinute)
          DatePicker("To", selection: minutesBinding(\.nightTo), displayedComponents: .hourAndMinute)
        }
        HStack {
          Text("Brightness")
          Slider(value: $store.s.nightBrightness, in: 0.1...1)
          Text("\(Int(store.s.nightBrightness * 100))%").monospacedDigit().foregroundStyle(.secondary)
        }
        Toggle("Red only", isOn: $store.s.nightRed)
        Divider()
        Toggle("Pixel shift (burn-in protection)", isOn: $store.s.pixelShift)
        Toggle("Calendar beside the clock", isOn: $store.s.calendarWidget)
        Toggle("Now playing beside the clock", isOn: $store.s.musicWidget)
        if store.s.musicWidget {
          Text("Shows the song from the Music app (Apple Music and your library) while it plays. Other apps, such as Spotify, don't share what they play with iPhone apps.")
            .font(.footnote).foregroundStyle(.secondary)
        }
      }
      .padding(16).background(card, in: RoundedRectangle(cornerRadius: 16))
    }
  }

  private var autoStartSection: some View {
    section("Auto-start") {
      VStack(alignment: .leading, spacing: 12) {
        Toggle("Show the clock on a schedule", isOn: $store.s.autoStart)
        if store.s.autoStart {
          DatePicker("From", selection: minutesBinding(\.autoFrom), displayedComponents: .hourAndMinute)
          DatePicker("To", selection: minutesBinding(\.autoTo), displayedComponents: .hourAndMinute)
          HStack(spacing: 6) {
            ForEach([1, 2, 3, 4, 5, 6, 0], id: \.self) { d in
              let on = store.s.autoDays.contains(d)
              Button(Calendar.current.veryShortWeekdaySymbols[d]) {
                if on { store.s.autoDays.removeAll { $0 == d } } else { store.s.autoDays.append(d); store.s.autoDays.sort() }
              }
              .frame(maxWidth: .infinity, minHeight: 36)
              .background(on ? Color(hex: 0x7aa2ff).opacity(0.25) : Color.clear, in: Capsule())
              .overlay(Capsule().stroke(on ? Color(hex: 0x7aa2ff) : line))
              .accessibilityAddTraits(on ? .isSelected : [])
            }
          }
          .buttonStyle(.plain)
          Text("At the start time you get a notification that opens the clock; if the app is already open, the clock opens by itself.")
            .font(.footnote).foregroundStyle(.secondary)
        }
        Divider()
        Text("Start on charge: in the Shortcuts app, tap Automation › New Automation › Charger › Is Connected, choose Run Immediately, and add Clock Screen Saver's Start Night Clock action. The clock then opens whenever you plug in (MagSafe stands included).")
          .font(.footnote).foregroundStyle(.secondary)
      }
      .padding(16).background(card, in: RoundedRectangle(cornerRadius: 16))
    }
  }

  private var soundAlarmSection: some View {
    section("Sound and alarm") {
      VStack(alignment: .leading, spacing: 12) {
        Picker("Sound", selection: $store.s.ambient) {
          ForEach([("off", "Off"), ("white", "White noise"), ("pink", "Pink noise"), ("brown", "Brown noise"), ("rain", "Rain"), ("waves", "Waves"), ("fan", "Fan")], id: \.0) { id, name in
            Text(name).tag(id)
          }
        }
        HStack {
          Text("Volume")
          Slider(value: $store.s.ambientVolume, in: 0.05...1)
        }
        Text("Made on your iPhone as it plays, no sound files. It plays while this app is open.")
          .font(.footnote).foregroundStyle(.secondary)
        Divider()
        Toggle("Daily alarm", isOn: $store.s.alarmEnabled)
        DatePicker("Time", selection: minutesBinding(\.alarmTime), displayedComponents: .hourAndMinute)
        TextField("Label (optional)", text: $store.s.alarmLabel).textFieldStyle(.roundedBorder)
        Text("Arrives as a notification with sound, even when the app is closed. Only Apple's Clock app can ring through silent mode.")
          .font(.footnote).foregroundStyle(.secondary)
      }
      .padding(16).background(card, in: RoundedRectangle(cornerRadius: 16))
    }
  }

  /// A Date binding for a "minutes after midnight" setting.
  private func minutesBinding(_ key: WritableKeyPath<ClockSettings, Int>) -> Binding<Date> {
    Binding(
      get: { Calendar.current.date(bySettingHour: store.s[keyPath: key] / 60, minute: store.s[keyPath: key] % 60, second: 0, of: .now) ?? .now },
      set: { d in
        let c = Calendar.current.dateComponents([.hour, .minute], from: d)
        store.s[keyPath: key] = (c.hour ?? 0) * 60 + (c.minute ?? 0)
      })
  }

  private func phaseText(_ p: ClockSettings.Phase, _ now: Date) -> String {
    switch p {
    case .running: return formatRemaining(store.s.timerEndsAt - now.timeIntervalSince1970)
    case .paused: return formatRemaining(store.s.timerPausedRemaining) + " paused"
    case .done: return "Time's up"
    case .idle: return "No timer"
    }
  }

  private func section<C: View>(_ title: String, @ViewBuilder _ content: () -> C) -> some View {
    VStack(alignment: .leading, spacing: 10) {
      Text(title).font(.headline)
      content()
    }
  }
}

/// The widgets as they look on the Home Screen, drawn with the same views the widget uses.
struct WidgetGallery: View {
  let settings: ClockSettings

  var body: some View {
    TimelineView(.everyMinute) { ctx in
      VStack(alignment: .leading, spacing: 12) {
        HStack(spacing: 12) {
          tile(BlocksFace(date: ctx.date, theme: settings.theme(for: "blocks"), hour12: settings.hour12, size: .small), theme: settings.theme(for: "blocks"), w: 158, padding: 0, name: "Blocks")
          tile(TimerFace(settings: settings, date: ctx.date, theme: settings.theme), theme: settings.theme, w: 158, padding: 14, name: "Timer")
        }
        tile(BlocksFace(date: ctx.date, theme: settings.theme(for: "blocks"), hour12: settings.hour12, size: .medium), theme: settings.theme(for: "blocks"), w: 338, padding: 0, name: "Blocks, medium")
        HStack(spacing: 12) {
          tile(FlipFace(date: ctx.date, theme: settings.theme(for: "flip"), hour12: settings.hour12), theme: settings.theme(for: "flip"), w: 158, padding: 12, name: "Classic Flip")
          tile(MinimalFace(date: ctx.date, theme: settings.theme(for: "minimal"), hour12: settings.hour12), theme: settings.theme(for: "minimal"), w: 158, padding: 12, name: "Minimal")
        }
      }
    }
  }

  private func tile<V: View>(_ v: V, theme: ClockTheme, w: CGFloat, padding: CGFloat, name: String) -> some View {
    v.padding(padding)
      .frame(width: w, height: 158)
      .background(theme.fill)
      .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
      .accessibilityElement(children: .ignore)
      .accessibilityLabel("\(name) widget")
  }
}

struct FullScreenClock: View {
  @EnvironmentObject private var store: SettingsStore
  @EnvironmentObject private var music: NowPlayingMonitor
  @Environment(\.dismiss) private var dismiss
  @State private var controls = false

  var body: some View {
    ZStack(alignment: .topTrailing) {
      ClockWebView(settings: store.s, nowPlaying: music.json).ignoresSafeArea()
      if controls {
        Button { dismiss() } label: {
          Label("Done", systemImage: "xmark").font(.headline).padding(.horizontal, 16).padding(.vertical, 10)
        }
        .background(.ultraThinMaterial, in: Capsule())
        .padding(24)
        .transition(.opacity)
      }
    }
    .contentShape(Rectangle())
    .onTapGesture { withAnimation { controls.toggle() } }
    .statusBarHidden()
    .persistentSystemOverlays(.hidden)
    .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
    .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
    .accessibilityAction(named: "Close clock") { dismiss() }
  }
}
