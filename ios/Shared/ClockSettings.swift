import Foundation
import SwiftUI

/// The App Group both the app and the widgets read. Without it (an unsigned build) each falls
/// back to its own defaults, so widgets still work with default styles.
let appGroup = "group.com.clockscreensaver"

/// The same 16 themes as the desktop app (src/renderer/lib/themes.ts).
struct ClockTheme: Identifiable, Hashable {
  let id: String
  let name: String
  let bg: UInt32, text: UInt32, accent: UInt32, muted: UInt32
  let gradient: (UInt32, UInt32)?

  static func == (a: ClockTheme, b: ClockTheme) -> Bool { a.id == b.id }
  func hash(into h: inout Hasher) { h.combine(id) }

  var background: Color { Color(hex: bg) }
  var textColor: Color { Color(hex: text) }
  var accentColor: Color { Color(hex: accent) }
  var mutedColor: Color { Color(hex: muted) }
  var fill: AnyShapeStyle {
    if let g = gradient {
      return AnyShapeStyle(LinearGradient(colors: [Color(hex: g.0), Color(hex: g.1)], startPoint: .top, endPoint: .bottom))
    }
    return AnyShapeStyle(Color(hex: bg))
  }

  static let all: [ClockTheme] = [
    .init(id: "midnight-black", name: "Midnight Black", bg: 0x07080b, text: 0xf4f5f7, accent: 0x7aa2ff, muted: 0x6b7280, gradient: nil),
    .init(id: "pure-white", name: "Pure White", bg: 0xfafafa, text: 0x111214, accent: 0x2563eb, muted: 0x9ca3af, gradient: nil),
    .init(id: "retro-orange", name: "Retro Orange", bg: 0x1a120b, text: 0xff9f43, accent: 0xffd28a, muted: 0x8a5a2b, gradient: nil),
    .init(id: "neon-blue", name: "Neon Blue", bg: 0x030b1a, text: 0x7df9ff, accent: 0x2f7bff, muted: 0x2a5c8f, gradient: (0x030b1a, 0x06213f)),
    .init(id: "cyberpunk", name: "Cyberpunk", bg: 0x0d0221, text: 0xfcee0a, accent: 0xff2a6d, muted: 0x05d9e8, gradient: (0x0d0221, 0x2a0a4a)),
    .init(id: "minimal-grey", name: "Minimal Grey", bg: 0x2b2d31, text: 0xe7e7e9, accent: 0xa1a1aa, muted: 0x71717a, gradient: nil),
    .init(id: "forest-green", name: "Forest Green", bg: 0x0f1f17, text: 0xe3efe6, accent: 0x7fc98f, muted: 0x5d7f69, gradient: (0x0c1a13, 0x1b3526)),
    .init(id: "warm-beige", name: "Warm Beige", bg: 0xefe6d8, text: 0x3b2f25, accent: 0xb5703a, muted: 0x9c8b77, gradient: nil),
    .init(id: "deep-purple", name: "Deep Purple", bg: 0x160c2b, text: 0xece6ff, accent: 0xb28dff, muted: 0x7a68a6, gradient: (0x120925, 0x2b1452)),
    .init(id: "oled-black", name: "OLED Black", bg: 0x000000, text: 0xd9d9d9, accent: 0xffffff, muted: 0x4a4a4a, gradient: nil),
    .init(id: "vintage-cream", name: "Vintage Cream", bg: 0xf3ead3, text: 0x4a3b2a, accent: 0xa23b2a, muted: 0xa8977a, gradient: nil),
    .init(id: "apple-minimal", name: "Apple-inspired Minimal", bg: 0xf5f5f7, text: 0x1d1d1f, accent: 0x0071e3, muted: 0x86868b, gradient: nil),
    .init(id: "terminal-green", name: "Terminal Green", bg: 0x020a04, text: 0x33ff66, accent: 0xa8ffbf, muted: 0x1d7a37, gradient: nil),
    .init(id: "sunset-gradient", name: "Sunset Gradient", bg: 0x5a2a5e, text: 0xfff6ee, accent: 0xffd3a5, muted: 0xf6c1b3, gradient: (0xc4553f, 0x3f2270)),
    .init(id: "monochrome", name: "Monochrome", bg: 0x121212, text: 0xffffff, accent: 0xbdbdbd, muted: 0x5c5c5c, gradient: nil),
    .init(id: "carbon-lime", name: "Carbon Lime", bg: 0x111214, text: 0xf1f2ec, accent: 0xd2ff3d, muted: 0x70747c, gradient: nil),
  ]

  static func get(_ id: String) -> ClockTheme { all.first { $0.id == id } ?? all[0] }
}

struct ClockStyle: Identifiable, Hashable {
  let id: String
  let name: String
  let defaultTheme: String
  static let all: [ClockStyle] = [
    .init(id: "flip", name: "Classic Flip", defaultTheme: "midnight-black"),
    .init(id: "minimal", name: "Minimal Digital", defaultTheme: "pure-white"),
    .init(id: "modern", name: "Modern Digital", defaultTheme: "sunset-gradient"),
    .init(id: "analog", name: "Analog", defaultTheme: "apple-minimal"),
    .init(id: "world", name: "World Clock", defaultTheme: "neon-blue"),
    .init(id: "word", name: "Word Clock", defaultTheme: "warm-beige"),
    .init(id: "matrix", name: "Matrix", defaultTheme: "terminal-green"),
    .init(id: "led", name: "Retro LED", defaultTheme: "retro-orange"),
    .init(id: "calendar", name: "Calendar", defaultTheme: "deep-purple"),
    .init(id: "zen", name: "Zen", defaultTheme: "forest-green"),
    .init(id: "blocks", name: "Blocks", defaultTheme: "carbon-lime"),
  ]
  static func get(_ id: String) -> ClockStyle { all.first { $0.id == id } ?? all[0] }
}

/// Everything the app and widgets share, saved as JSON in the App Group.
struct ClockSettings: Codable, Equatable {
  var style = "flip"
  var themes: [String: String] = [:]
  var hour12 = false
  var seconds = true
  var date = true
  var timerOnClock = true
  var notify = true
  var timerEndsAt: Double = 0 // seconds since 1970; 0 = none
  var timerPausedRemaining: Double = 0
  var timerTotal: Double = 0
  var timerFinishedAt: Double = 0
  var timerLabel = ""
  // Night mode (same rules as src/shared/extras.ts): 0 off, 1 scheduled, 2 always.
  var nightMode = 0
  var nightFrom = 22 * 60
  var nightTo = 7 * 60
  var nightBrightness = 0.4
  var nightRed = true
  var pixelShift = true
  var calendarWidget = false
  /// Now playing beside the clock (Apple Music / the Music app; read by the app while the clock shows).
  var musicWidget = false
  // Auto-start: open the full-screen clock on a schedule (same rules as src/shared/extras.ts).
  var autoStart = false
  var autoFrom = 22 * 60
  var autoTo = 7 * 60
  /// 0 = Sunday … 6 = Saturday: the days the window starts on.
  var autoDays = [0, 1, 2, 3, 4, 5, 6]
  // Stopwatch and focus timer, as timestamps (seconds since 1970; 0 = none).
  var swStartedAt: Double = 0
  var swAccumulated: Double = 0
  var focusStartedAt: Double = 0
  var focusPausedElapsed: Double = -1
  var focusMinutes = 25
  var breakMinutes = 5
  var longBreakMinutes = 15
  var focusRounds = 4
  // Sound and alarm.
  var ambient = "off"
  var ambientVolume = 0.5
  var alarmEnabled = false
  var alarmTime = 7 * 60
  var alarmLabel = ""

  init() {}

  /// Older saved settings lack the newer keys; each missing key keeps its default.
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    func v<T: Decodable>(_ k: CodingKeys, _ d: T) -> T { (try? c.decodeIfPresent(T.self, forKey: k)) ?? d }
    let d = ClockSettings()
    style = v(.style, d.style); themes = v(.themes, d.themes); hour12 = v(.hour12, d.hour12)
    seconds = v(.seconds, d.seconds); date = v(.date, d.date); timerOnClock = v(.timerOnClock, d.timerOnClock)
    notify = v(.notify, d.notify); timerEndsAt = v(.timerEndsAt, d.timerEndsAt)
    timerPausedRemaining = v(.timerPausedRemaining, d.timerPausedRemaining); timerTotal = v(.timerTotal, d.timerTotal)
    timerFinishedAt = v(.timerFinishedAt, d.timerFinishedAt); timerLabel = v(.timerLabel, d.timerLabel)
    nightMode = v(.nightMode, d.nightMode); nightFrom = v(.nightFrom, d.nightFrom); nightTo = v(.nightTo, d.nightTo)
    nightBrightness = v(.nightBrightness, d.nightBrightness); nightRed = v(.nightRed, d.nightRed)
    pixelShift = v(.pixelShift, d.pixelShift); calendarWidget = v(.calendarWidget, d.calendarWidget)
    musicWidget = v(.musicWidget, d.musicWidget); autoStart = v(.autoStart, d.autoStart)
    autoFrom = v(.autoFrom, d.autoFrom); autoTo = v(.autoTo, d.autoTo); autoDays = v(.autoDays, d.autoDays)
    swStartedAt = v(.swStartedAt, d.swStartedAt); swAccumulated = v(.swAccumulated, d.swAccumulated)
    focusStartedAt = v(.focusStartedAt, d.focusStartedAt); focusPausedElapsed = v(.focusPausedElapsed, d.focusPausedElapsed)
    focusMinutes = v(.focusMinutes, d.focusMinutes); breakMinutes = v(.breakMinutes, d.breakMinutes)
    longBreakMinutes = v(.longBreakMinutes, d.longBreakMinutes); focusRounds = v(.focusRounds, d.focusRounds)
    ambient = v(.ambient, d.ambient); ambientVolume = v(.ambientVolume, d.ambientVolume)
    alarmEnabled = v(.alarmEnabled, d.alarmEnabled); alarmTime = v(.alarmTime, d.alarmTime); alarmLabel = v(.alarmLabel, d.alarmLabel)
  }

  var stopwatchElapsed: Double { swAccumulated + (swStartedAt > 0 ? max(0, Date().timeIntervalSince1970 - swStartedAt) : 0) }
  var focusActive: Bool { focusStartedAt > 0 || focusPausedElapsed >= 0 }

  /// Phase boundaries (seconds into a session) of one set: focus, break … focus, long break.
  var focusPlan: [(name: String, secs: Double)] {
    var out: [(String, Double)] = []
    for r in 1...max(1, focusRounds) {
      out.append(("Focus", Double(focusMinutes * 60)))
      if r < focusRounds { out.append(("Break", Double(breakMinutes * 60))) }
    }
    out.append(("Long break", Double(longBreakMinutes * 60)))
    return out
  }

  func theme(for style: String) -> ClockTheme { ClockTheme.get(themes[style] ?? ClockStyle.get(style).defaultTheme) }
  var theme: ClockTheme { theme(for: style) }

  static let key = "settings.v1"
  static var defaults: UserDefaults { UserDefaults(suiteName: appGroup) ?? .standard }

  static func load() -> ClockSettings {
    guard let data = defaults.data(forKey: key), let s = try? JSONDecoder().decode(ClockSettings.self, from: data) else { return ClockSettings() }
    return s
  }

  func save() {
    if let data = try? JSONEncoder().encode(self) { Self.defaults.set(data, forKey: Self.key) }
  }

  // MARK: timer (same rules as src/shared/timer.ts)

  enum Phase { case idle, running, paused, done }
  static let doneShow: Double = 10 * 60

  func phase(at now: Date = .now) -> Phase {
    let t = now.timeIntervalSince1970
    if timerPausedRemaining > 0 { return .paused }
    if timerEndsAt > 0 { return timerEndsAt <= t ? .done : .running }
    if timerFinishedAt > 0, t >= timerFinishedAt, t - timerFinishedAt < Self.doneShow { return .done }
    return .idle
  }

  var timerEnd: Date { Date(timeIntervalSince1970: timerEndsAt) }

  /// The settings object the web clock expects (src/shared/settings.ts), so it renders identically.
  func webJSON() -> String {
    var styleThemes: [String: String] = [:]
    for s in ClockStyle.all { styleThemes[s.id] = theme(for: s.id).id }
    let obj: [String: Any] = [
      "clockStyle": style,
      "clock": ["hour12": hour12, "showSeconds": seconds, "showDate": date, "showWeekday": date],
      "appearance": ["styleThemes": styleThemes],
      "night": ["mode": ["off", "schedule", "always"][min(2, max(0, nightMode))], "from": nightFrom, "to": nightTo, "brightness": nightBrightness, "redTint": nightRed],
      "burnIn": ["pixelShift": pixelShift],
      "widgets": ["calendar": calendarWidget, "music": musicWidget],
      "stopwatch": ["startedAt": swStartedAt > 0 ? (swStartedAt * 1000) as Any : NSNull(), "accumulatedMs": swAccumulated * 1000 as Double],
      "focus": [
        "startedAt": focusStartedAt > 0 ? (focusStartedAt * 1000) as Any : NSNull(),
        "pausedElapsedMs": focusPausedElapsed >= 0 ? (focusPausedElapsed * 1000) as Any : NSNull(),
        "focusMinutes": focusMinutes, "breakMinutes": breakMinutes, "longBreakMinutes": longBreakMinutes, "rounds": focusRounds,
      ],
      "timer": [
        "endsAt": timerEndsAt > 0 ? timerEndsAt * 1000 : NSNull(),
        "pausedRemainingMs": timerPausedRemaining > 0 ? timerPausedRemaining * 1000 : NSNull(),
        "totalMs": timerTotal * 1000,
        "label": timerLabel,
        "showOnClock": timerOnClock,
        "notify": notify,
        "finishedAt": timerFinishedAt > 0 ? timerFinishedAt * 1000 : NSNull(),
        "finishedLabel": timerLabel,
      ],
    ]
    let data = (try? JSONSerialization.data(withJSONObject: obj)) ?? Data("{}".utf8)
    return String(decoding: data, as: UTF8.self)
  }
}

/// The auto-start window. Crossing midnight, the early-morning part belongs to the day it started
/// (Friday 22:00–07:00 covers Saturday 03:00), as on the desktop and Android.
enum AutoStartSchedule {
  static func active(on: Bool, from: Int, to: Int, days: [Int], at date: Date, calendar: Calendar = .current) -> Bool {
    guard on, from != to, !days.isEmpty else { return false }
    let c = calendar.dateComponents([.hour, .minute, .weekday], from: date)
    let m = (c.hour ?? 0) * 60 + (c.minute ?? 0)
    let day = (c.weekday ?? 1) - 1 // Calendar: 1 = Sunday
    if from < to { return days.contains(day) && m >= from && m < to }
    if m >= from { return days.contains(day) }
    if m < to { return days.contains((day + 6) % 7) }
    return false
  }

  static func active(_ s: ClockSettings, at date: Date = .now) -> Bool {
    active(on: s.autoStart, from: s.autoFrom, to: s.autoTo, days: s.autoDays, at: date)
  }
}

extension Color {
  init(hex: UInt32) {
    self.init(red: Double((hex >> 16) & 255) / 255, green: Double((hex >> 8) & 255) / 255, blue: Double(hex & 255) / 255)
  }
}

/// "04:05", "1:04:05", "2d 03:04:05".
func formatRemaining(_ seconds: Double) -> String {
  let total = max(0, Int(seconds.rounded(.up)))
  let d = total / 86400, h = (total % 86400) / 3600, m = (total % 3600) / 60, s = total % 60
  if d > 0 { return String(format: "%dd %02d:%02d:%02d", d, h, m, s) }
  if h > 0 { return String(format: "%d:%02d:%02d", h, m, s) }
  return String(format: "%02d:%02d", m, s)
}
