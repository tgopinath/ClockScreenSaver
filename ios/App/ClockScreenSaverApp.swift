import AVFoundation
import SwiftUI
import UserNotifications
import WidgetKit

@main
struct ClockScreenSaverApp: App {
  @StateObject private var store = SettingsStore()
  @StateObject private var launcher = NightClockLauncher.shared
  @StateObject private var music = NowPlayingMonitor()

  init() {
    UNUserNotificationCenter.current().delegate = NotificationRouter.shared
  }

  var body: some Scene {
    WindowGroup {
      HomeView()
        .environmentObject(store)
        .environmentObject(launcher)
        .environmentObject(music)
        .preferredColorScheme(.dark)
        .onAppear { music.setEnabled(store.s.musicWidget) }
        .onChange(of: store.s.musicWidget) { _, on in music.setEnabled(on) }
    }
  }
}

/// Holds the settings, saves them to the App Group and tells the widgets to redraw.
@MainActor
final class SettingsStore: ObservableObject {
  @Published var s: ClockSettings {
    didSet {
      guard s != oldValue else { return }
      s.save()
      WidgetCenter.shared.reloadAllTimelines()
      if s.ambient != oldValue.ambient || s.ambientVolume != oldValue.ambientVolume { ambientPlayer.play(s.ambient, volume: s.ambientVolume) }
      if s.alarmEnabled != oldValue.alarmEnabled || s.alarmTime != oldValue.alarmTime || s.alarmLabel != oldValue.alarmLabel { scheduleAlarm() }
      if s.autoStart != oldValue.autoStart || s.autoFrom != oldValue.autoFrom || s.autoTo != oldValue.autoTo || s.autoDays != oldValue.autoDays {
        AutoStartNotifications.schedule(s)
      }
    }
  }
  private let ambientPlayer = AmbientPlayer()

  // MARK: stopwatch

  func stopwatchToggle() {
    let now = Date().timeIntervalSince1970
    if s.swStartedAt > 0 {
      s.swAccumulated += now - s.swStartedAt
      s.swStartedAt = 0
    } else {
      s.swStartedAt = now
    }
  }

  func stopwatchReset() {
    s.swStartedAt = 0
    s.swAccumulated = 0
  }

  // MARK: focus

  func focusStart() {
    s.focusStartedAt = Date().timeIntervalSince1970
    s.focusPausedElapsed = -1
    scheduleFocusNotifications()
  }

  func focusPauseResume() {
    let now = Date().timeIntervalSince1970
    if s.focusPausedElapsed >= 0 {
      s.focusStartedAt = now - s.focusPausedElapsed
      s.focusPausedElapsed = -1
    } else if s.focusStartedAt > 0 {
      s.focusPausedElapsed = now - s.focusStartedAt
      s.focusStartedAt = 0
    }
    scheduleFocusNotifications()
  }

  func focusStop() {
    s.focusStartedAt = 0
    s.focusPausedElapsed = -1
    scheduleFocusNotifications()
  }

  /// (phase name, round, seconds left) for the running or paused session.
  func focusNow() -> (String, Int, Double)? {
    guard s.focusActive else { return nil }
    let elapsed = s.focusPausedElapsed >= 0 ? s.focusPausedElapsed : Date().timeIntervalSince1970 - s.focusStartedAt
    let plan = s.focusPlan
    let set = plan.reduce(0) { $0 + $1.secs }
    var t = elapsed.truncatingRemainder(dividingBy: set)
    var round = 1
    for p in plan {
      if t < p.secs { return (p.name, round, p.secs - t) }
      t -= p.secs
      if p.name != "Focus" { round += 1 }
    }
    return nil
  }

  /// Notifications for the next phase changes, so they arrive with the app closed.
  private func scheduleFocusNotifications() {
    let center = UNUserNotificationCenter.current()
    let ids = (0..<12).map { "focus\($0)" }
    center.removePendingNotificationRequests(withIdentifiers: ids)
    guard s.focusStartedAt > 0 else { return }
    let plan = s.focusPlan
    let elapsed = Date().timeIntervalSince1970 - s.focusStartedAt
    var at: Double = 0
    var i = 0, k = 0
    while k < ids.count {
      let p = plan[i % plan.count], next = plan[(i + 1) % plan.count]
      at += p.secs
      i += 1
      if at <= elapsed { continue }
      let content = UNMutableNotificationContent()
      content.title = next.name == "Focus" ? "Back to focus" : next.name == "Break" ? "Break time" : "Long break"
      content.body = "\(next.name) for \(Int(next.secs / 60)) min"
      content.sound = .default
      center.add(UNNotificationRequest(identifier: ids[k], content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: at - elapsed, repeats: false)))
      k += 1
    }
    center.requestAuthorization(options: [.alert, .sound]) { _, _ in }
  }

  // MARK: alarm

  /// A daily alarm as a notification with sound. iPhone only lets the system Clock app ring like a real alarm.
  func scheduleAlarm() {
    let center = UNUserNotificationCenter.current()
    center.removePendingNotificationRequests(withIdentifiers: ["alarm"])
    guard s.alarmEnabled else { return }
    let content = UNMutableNotificationContent()
    content.title = "Alarm"
    content.body = s.alarmLabel.isEmpty ? "Time to get up." : s.alarmLabel
    content.sound = .default
    content.interruptionLevel = .timeSensitive
    let trigger = UNCalendarNotificationTrigger(dateMatching: DateComponents(hour: s.alarmTime / 60, minute: s.alarmTime % 60), repeats: true)
    center.requestAuthorization(options: [.alert, .sound]) { ok, _ in
      if ok { center.add(UNNotificationRequest(identifier: "alarm", content: content, trigger: trigger)) }
    }
  }

  init() {
    s = ClockSettings.load()
    s.ambient = "off" // sounds never start by themselves
    // Debug builds only: lets automated tests pick a style or start a timer from the command line.
    #if DEBUG
    let args = ProcessInfo.processInfo.arguments
    if let i = args.firstIndex(of: "-style"), i + 1 < args.count { s.style = args[i + 1] }
    if args.contains("-noNotify") { s.notify = false }
    if let i = args.firstIndex(of: "-timerMinutes"), i + 1 < args.count, let m = Double(args[i + 1]) { startTimer(at: .now.addingTimeInterval(m * 60), label: "Tea") }
    #endif
  }

  func startTimer(at end: Date, label: String) {
    let now = Date()
    s.timerEndsAt = end.timeIntervalSince1970
    s.timerTotal = end.timeIntervalSince(now)
    s.timerPausedRemaining = 0
    s.timerFinishedAt = 0
    s.timerLabel = String(label.trimmingCharacters(in: .whitespaces).prefix(60))
    scheduleNotification()
  }

  func pause() {
    guard s.phase() == .running else { return }
    s.timerPausedRemaining = max(1, s.timerEndsAt - Date().timeIntervalSince1970)
    s.timerEndsAt = 0
    scheduleNotification()
  }

  func resume() {
    guard s.timerPausedRemaining > 0 else { return }
    s.timerEndsAt = Date().timeIntervalSince1970 + s.timerPausedRemaining
    s.timerPausedRemaining = 0
    scheduleNotification()
  }

  func add(minutes: Double) {
    if s.timerPausedRemaining > 0 { s.timerPausedRemaining += minutes * 60 } else if s.timerEndsAt > 0 { s.timerEndsAt += minutes * 60 }
    s.timerTotal += minutes * 60
    scheduleNotification()
  }

  func clearTimer() {
    s.timerEndsAt = 0
    s.timerPausedRemaining = 0
    s.timerFinishedAt = 0
    s.timerTotal = 0
    s.timerLabel = ""
    scheduleNotification()
  }

  /// Marks a timer that has ended as finished (shown as "Time's up").
  func tick() {
    if s.timerEndsAt > 0, s.timerEndsAt <= Date().timeIntervalSince1970 {
      s.timerFinishedAt = s.timerEndsAt
      s.timerEndsAt = 0
    }
  }

  private func scheduleNotification() {
    let center = UNUserNotificationCenter.current()
    center.removePendingNotificationRequests(withIdentifiers: ["timer"])
    guard s.notify, s.timerEndsAt > Date().timeIntervalSince1970 else { return }
    let content = UNMutableNotificationContent()
    content.title = "Time's up"
    content.body = s.timerLabel.isEmpty ? "Your timer is done." : "“\(s.timerLabel)” is done."
    content.sound = .default
    content.interruptionLevel = .timeSensitive
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, s.timerEndsAt - Date().timeIntervalSince1970), repeats: false)
    let request = UNNotificationRequest(identifier: "timer", content: content, trigger: trigger)
    center.requestAuthorization(options: [.alert, .sound]) { ok, _ in
      if ok { center.add(request) }
    }
  }
}

/// Ambient sounds made on the phone as they play (no sound files), like the desktop app's.
final class AmbientPlayer {
  private let engine = AVAudioEngine()
  private var node: AVAudioSourceNode?
  private var kind = "off"
  private var volume: Float = 0.5

  func play(_ k: String, volume v: Double) {
    volume = Float(v) * 0.6
    if k == kind, node != nil { return }
    stop()
    kind = k
    guard k != "off" else { return }
    try? AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers])
    try? AVAudioSession.sharedInstance().setActive(true)
    let rate = engine.outputNode.outputFormat(forBus: 0).sampleRate
    var b = [Float](repeating: 0, count: 7), brown: Float = 0, lp: Float = 0, hp: Float = 0, prev: Float = 0, t: Double = 0
    let src = AVAudioSourceNode { [unowned self] _, _, frames, abl -> OSStatus in
      let bufs = UnsafeMutableAudioBufferListPointer(abl)
      for f in 0..<Int(frames) {
        let w = Float.random(in: -1...1)
        func pink() -> Float {
          b[0] = 0.99886 * b[0] + w * 0.0555179; b[1] = 0.99332 * b[1] + w * 0.0750759
          b[2] = 0.969 * b[2] + w * 0.153852; b[3] = 0.8665 * b[3] + w * 0.3104856
          b[4] = 0.55 * b[4] + w * 0.5329522; b[5] = -0.7616 * b[5] - w * 0.016898
          let v = b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362
          b[6] = w * 0.115926
          return v * 0.11
        }
        brown = (brown + 0.02 * w) / 1.02
        var v: Float
        switch self.kind {
        case "white": v = w * 0.35
        case "pink": v = pink()
        case "brown": v = brown * 3.5
        case "fan": lp += (brown * 3.5 - lp) * 0.12; v = lp * 1.6
        case "rain": let p = pink(); hp = 0.92 * (hp + p - prev); prev = p; v = hp * 0.9
        default: // waves: brown noise swelling every ten seconds
          t += 1 / rate
          let s = Float(sin(t * .pi / 5) * 0.5 + 0.5)
          v = brown * 3.5 * (0.25 + 0.75 * s * s)
        }
        let out = max(-1, min(1, v)) * self.volume
        for buf in bufs { buf.mData?.assumingMemoryBound(to: Float.self)[f] = out }
      }
      return noErr
    }
    let fmt = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 1)
    engine.attach(src)
    engine.connect(src, to: engine.mainMixerNode, format: fmt)
    node = src
    try? engine.start()
  }

  func stop() {
    engine.stop()
    if let n = node { engine.detach(n) }
    node = nil
    kind = "off"
  }
}
