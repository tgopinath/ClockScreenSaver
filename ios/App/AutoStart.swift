import AppIntents
import MediaPlayer
import SwiftUI
import UserNotifications

/// Opens the full-screen clock. Asked for by the schedule's notification, the in-app schedule
/// and the "Start Night Clock" shortcut (which Shortcuts automations can run when the iPhone is
/// connected to power or at a time of day).
@MainActor
final class NightClockLauncher: ObservableObject {
  static let shared = NightClockLauncher()
  @Published var requested = false

  func request() { requested = true }
}

/// Siri / Shortcuts action. With openAppWhenRun the app comes to the front and shows the clock.
struct StartNightClockIntent: AppIntent {
  static let title: LocalizedStringResource = "Start Night Clock"
  static let description = IntentDescription("Opens Clock Screen Saver's full-screen clock. Use it in a Shortcuts automation, for example When iPhone Is Connected to Power.")
  static let openAppWhenRun = true

  @MainActor
  func perform() async throws -> some IntentResult {
    NightClockLauncher.shared.request()
    return .result()
  }
}

struct ClockShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(intent: StartNightClockIntent(), phrases: ["Start night clock in \(.applicationName)", "Open \(.applicationName) clock"],
                shortTitle: "Night Clock", systemImageName: "clock")
  }
}

/// Repeating notifications at the start of each scheduled window (iOS can't open an app by itself).
enum AutoStartNotifications {
  static let prefix = "autostart"

  static func schedule(_ s: ClockSettings) {
    let center = UNUserNotificationCenter.current()
    center.removePendingNotificationRequests(withIdentifiers: (0..<7).map { "\(prefix)\($0)" })
    guard s.autoStart, s.autoFrom != s.autoTo else { return }
    for day in s.autoDays {
      let content = UNMutableNotificationContent()
      content.title = "Night clock"
      content.body = "Tap to show the clock."
      content.userInfo = ["action": "nightclock"]
      content.interruptionLevel = .timeSensitive
      var when = DateComponents()
      when.weekday = day + 1
      when.hour = s.autoFrom / 60
      when.minute = s.autoFrom % 60
      center.add(UNNotificationRequest(identifier: "\(prefix)\(day)", content: content,
                                       trigger: UNCalendarNotificationTrigger(dateMatching: when, repeats: true)))
    }
    center.requestAuthorization(options: [.alert, .sound]) { _, _ in }
  }
}

/// Tapping the schedule notification opens the clock.
final class NotificationRouter: NSObject, UNUserNotificationCenterDelegate {
  static let shared = NotificationRouter()

  func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
    if response.notification.request.content.userInfo["action"] as? String == "nightclock" {
      await MainActor.run { NightClockLauncher.shared.request() }
    }
  }

  func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
    if notification.request.content.userInfo["action"] as? String == "nightclock" {
      await MainActor.run { NightClockLauncher.shared.request() }
      return []
    }
    return [.banner, .sound]
  }
}

/// The song playing in the Music app (Apple Music and your library). Other apps such as Spotify
/// don't share what they play with iPhone apps, so they can't be shown.
@MainActor
final class NowPlayingMonitor: ObservableObject {
  @Published private(set) var json = "null"
  private let player = MPMusicPlayerController.systemMusicPlayer
  private var observers: [NSObjectProtocol] = []
  private var running = false

  func setEnabled(_ on: Bool) {
    if on == running { return }
    running = on
    if on { start() } else { stop() }
  }

  private func start() {
    MPMediaLibrary.requestAuthorization { _ in
      Task { @MainActor in
        guard self.running else { return }
        self.player.beginGeneratingPlaybackNotifications()
        let nc = NotificationCenter.default
        for name in [Notification.Name.MPMusicPlayerControllerNowPlayingItemDidChange, .MPMusicPlayerControllerPlaybackStateDidChange] {
          self.observers.append(nc.addObserver(forName: name, object: self.player, queue: .main) { _ in
            Task { @MainActor in self.read() }
          })
        }
        self.read()
      }
    }
  }

  private func stop() {
    observers.forEach(NotificationCenter.default.removeObserver)
    observers.removeAll()
    player.endGeneratingPlaybackNotifications()
    json = "null"
  }

  private func read() {
    guard MPMediaLibrary.authorizationStatus() == .authorized, let item = player.nowPlayingItem,
          let title = item.title, !title.isEmpty else { json = "null"; return }
    let obj: [String: Any] = ["title": title, "artist": item.artist ?? "", "app": "Music", "playing": player.playbackState == .playing]
    let data = (try? JSONSerialization.data(withJSONObject: obj)) ?? Data("null".utf8)
    json = String(decoding: data, as: UTF8.self)
  }
}
