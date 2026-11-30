import SwiftUI
import UserNotifications
import WidgetKit

@main
struct ClockScreenSaverApp: App {
  @StateObject private var store = SettingsStore()

  var body: some Scene {
    WindowGroup {
      HomeView()
        .environmentObject(store)
        .preferredColorScheme(.dark)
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
    }
  }

  init() {
    s = ClockSettings.load()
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
