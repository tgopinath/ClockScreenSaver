import SwiftUI
import WidgetKit

struct ClockEntry: TimelineEntry {
  let date: Date
  let settings: ClockSettings
}

/// One entry per minute for the next hour, then iOS asks again.
struct MinuteProvider: TimelineProvider {
  func placeholder(in context: Context) -> ClockEntry { ClockEntry(date: .now, settings: ClockSettings()) }

  func getSnapshot(in context: Context, completion: @escaping (ClockEntry) -> Void) {
    completion(ClockEntry(date: .now, settings: ClockSettings.load()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<ClockEntry>) -> Void) {
    let s = ClockSettings.load()
    let cal = Calendar.current
    let start = cal.date(bySetting: .second, value: 0, of: .now) ?? .now
    var entries = (0..<60).compactMap { cal.date(byAdding: .minute, value: $0, to: start) }.map { ClockEntry(date: $0, settings: s) }
    if entries.first.map({ $0.date > .now }) ?? false { entries.insert(ClockEntry(date: .now, settings: s), at: 0) }
    // The timer flips to "Time's up" exactly when it ends.
    if s.phase() == .running { entries.append(ClockEntry(date: s.timerEnd, settings: s)) }
    entries.sort { $0.date < $1.date }
    completion(Timeline(entries: entries, policy: .atEnd))
  }
}

struct ClockFaceWidgetView: View {
  @Environment(\.widgetFamily) private var family
  let entry: ClockEntry
  let styleID: String

  var body: some View {
    let theme = entry.settings.theme(for: styleID)
    Group {
      switch styleID {
      case "blocks": BlocksFace(date: entry.date, theme: theme, hour12: entry.settings.hour12, size: family == .systemSmall ? .small : family == .systemLarge ? .large : .medium)
      case "minimal": MinimalFace(date: entry.date, theme: theme, hour12: entry.settings.hour12)
      default: FlipFace(date: entry.date, theme: theme, hour12: entry.settings.hour12)
      }
    }
    .containerBackground(for: .widget) { Rectangle().fill(theme.fill) }
  }
}

struct BlocksWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BlocksClock", provider: MinuteProvider()) { ClockFaceWidgetView(entry: $0, styleID: "blocks") }
      .configurationDisplayName("Blocks")
      .description("Hours and minutes as big blocks, in your Blocks theme.")
      .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
      .contentMarginsDisabled()
  }
}

struct FlipWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "FlipClock", provider: MinuteProvider()) { ClockFaceWidgetView(entry: $0, styleID: "flip") }
      .configurationDisplayName("Classic Flip")
      .description("Split-flap digits, in your Flip theme. Great in StandBy.")
      .supportedFamilies([.systemSmall, .systemMedium])
  }
}

struct MinimalWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "MinimalClock", provider: MinuteProvider()) { ClockFaceWidgetView(entry: $0, styleID: "minimal") }
      .configurationDisplayName("Minimal")
      .description("Large, light digits, in your Minimal theme.")
      .supportedFamilies([.systemSmall, .systemMedium])
  }
}

struct TimerWidgetView: View {
  @Environment(\.widgetFamily) private var family
  let entry: ClockEntry

  var body: some View {
    let theme = entry.settings.theme
    switch family {
    case .accessoryCircular:
      TimerAccessory(settings: entry.settings, date: entry.date, circular: true).containerBackground(for: .widget) { Color.clear }
    case .accessoryRectangular:
      TimerAccessory(settings: entry.settings, date: entry.date, circular: false).containerBackground(for: .widget) { Color.clear }
    case .accessoryInline:
      Group {
        if entry.settings.phase(at: entry.date) == .running {
          Text(timerInterval: entry.date...max(entry.date, entry.settings.timerEnd), countsDown: true)
        } else {
          Text(entry.settings.phase(at: entry.date) == .done ? "Time's up" : "No timer")
        }
      }
      .containerBackground(for: .widget) { Color.clear }
    default:
      TimerFace(settings: entry.settings, date: entry.date, theme: theme)
        .containerBackground(for: .widget) { Rectangle().fill(theme.fill) }
    }
  }
}

struct TimerWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "Timer", provider: MinuteProvider()) { TimerWidgetView(entry: $0) }
      .configurationDisplayName("Timer")
      .description("Your countdown, ticking live on the Home Screen, Lock Screen and in StandBy.")
      .supportedFamilies([.systemSmall, .accessoryRectangular, .accessoryCircular, .accessoryInline])
  }
}

@main
struct ClockWidgetBundle: WidgetBundle {
  var body: some Widget {
    BlocksWidget()
    FlipWidget()
    MinimalWidget()
    TimerWidget()
  }
}
