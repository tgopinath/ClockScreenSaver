import SwiftUI
import WidgetKit

/// Widget faces, shared by the widget extension and the app's widget gallery. Widgets are
/// pictures iOS redraws on a schedule (once a minute here), so these are still versions of the
/// clock styles: no seconds, no animation. The timer uses iOS's own live countdown text.

struct ClockParts {
  let hours: String, minutes: String, period: String?
  init(_ date: Date, hour12: Bool) {
    let c = Calendar.current.dateComponents([.hour, .minute], from: date)
    let h = c.hour ?? 0, m = c.minute ?? 0
    if hour12 {
      hours = String(h % 12 == 0 ? 12 : h % 12)
      period = h < 12 ? "AM" : "PM"
    } else {
      hours = String(format: "%02d", h)
      period = nil
    }
    minutes = String(format: "%02d", m)
  }
}

enum FaceSize { case small, medium, large }

struct BlocksFace: View {
  let date: Date
  let theme: ClockTheme
  let hour12: Bool
  var size: FaceSize = .medium

  var body: some View {
    let p = ClockParts(date, hour12: hour12)
    GeometryReader { geo in
      let g = max(4, min(geo.size.width, geo.size.height) * 0.04)
      let horizontal = size != .small
      let layout = horizontal ? AnyLayout(HStackLayout(spacing: g)) : AnyLayout(VStackLayout(spacing: g))
      VStack(spacing: g) {
        layout {
          tile(p.hours, "HOURS", fill: theme.textColor.opacity(0.08), ink: theme.textColor)
          tile(p.minutes, "MINUTES", fill: theme.accentColor, ink: theme.background)
        }
        if size == .large {
          HStack {
            if let pp = p.period { Text(pp).foregroundStyle(theme.accentColor).fontWeight(.bold) }
            Text(date, format: .dateTime.weekday(.wide).day().month(.wide))
              .foregroundStyle(theme.textColor)
            Spacer()
          }
          .font(.system(size: geo.size.height * 0.06, weight: .medium))
          .padding(.horizontal, g * 2)
          .frame(height: geo.size.height * 0.16)
          .background(theme.textColor.opacity(0.08), in: RoundedRectangle(cornerRadius: g * 1.4))
        }
      }
    }
  }

  private func tile(_ digits: String, _ tag: String, fill: Color, ink: Color) -> some View {
    GeometryReader { geo in
      ZStack(alignment: .topLeading) {
        RoundedRectangle(cornerRadius: min(geo.size.width, geo.size.height) * 0.1).fill(fill)
        Text(digits)
          .font(.system(size: min(geo.size.width * 0.62, geo.size.height * 0.92), weight: .bold, design: .default))
          .monospacedDigit()
          .tracking(-2)
          .minimumScaleFactor(0.4)
          .lineLimit(1)
          .foregroundStyle(ink)
          .frame(maxWidth: .infinity, maxHeight: .infinity)
        if size != .small {
          Text(tag)
            .font(.system(size: max(7, geo.size.height * 0.07), weight: .semibold))
            .tracking(1.5)
            .foregroundStyle(ink.opacity(0.55))
            .padding(geo.size.height * 0.07)
        }
      }
    }
  }
}

struct FlipFace: View {
  let date: Date
  let theme: ClockTheme
  let hour12: Bool

  var body: some View {
    let p = ClockParts(date, hour12: hour12)
    GeometryReader { geo in
      let digits = Array(p.hours) + [" "] + Array(p.minutes)
      let cw = geo.size.width / CGFloat(digits.count + 1)
      VStack(spacing: geo.size.height * 0.06) {
        HStack(spacing: cw * 0.08) {
          ForEach(Array(digits.enumerated()), id: \.offset) { _, ch in
            if ch == " " {
              Color.clear.frame(width: cw * 0.3)
            } else {
              ZStack {
                RoundedRectangle(cornerRadius: cw * 0.12).fill(theme.textColor.opacity(0.1))
                Text(String(ch)).font(.system(size: cw * 1.05, weight: .bold)).foregroundStyle(theme.textColor)
                Rectangle().fill(theme.background).frame(height: max(1, cw * 0.03))
              }
              .frame(width: cw, height: cw * 1.45)
            }
          }
        }
        HStack(spacing: 6) {
          if let pp = p.period { Text(pp).fontWeight(.semibold) }
          Text(date, format: .dateTime.weekday(.abbreviated).day().month(.abbreviated))
        }
        .font(.system(size: max(9, geo.size.height * 0.08)))
        .foregroundStyle(theme.mutedColor)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
  }
}

struct MinimalFace: View {
  let date: Date
  let theme: ClockTheme
  let hour12: Bool

  var body: some View {
    let p = ClockParts(date, hour12: hour12)
    GeometryReader { geo in
      VStack(spacing: geo.size.height * 0.04) {
        HStack(alignment: .firstTextBaseline, spacing: 0) {
          Text(p.hours)
          Text(":").opacity(0.35)
          Text(p.minutes)
          if let pp = p.period { Text(" " + pp).font(.system(size: geo.size.height * 0.1, weight: .light)).foregroundStyle(theme.mutedColor) }
        }
        .font(.system(size: min(geo.size.width * 0.32, geo.size.height * 0.5), weight: .thin))
        .monospacedDigit()
        .minimumScaleFactor(0.5)
        .lineLimit(1)
        .foregroundStyle(theme.textColor)
        Text(date, format: .dateTime.weekday(.wide).day().month(.wide))
          .font(.system(size: max(9, geo.size.height * 0.08)))
          .foregroundStyle(theme.mutedColor)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
  }
}

/// The timer: iOS counts it down live in the widget, even on the Lock Screen and in StandBy.
struct TimerFace: View {
  let settings: ClockSettings
  let date: Date
  let theme: ClockTheme

  var body: some View {
    let phase = settings.phase(at: date)
    VStack(alignment: .leading, spacing: 4) {
      Label(settings.timerLabel.isEmpty ? "Timer" : settings.timerLabel, systemImage: "timer")
        .font(.caption.weight(.semibold))
        .foregroundStyle(theme.accentColor)
        .lineLimit(1)
      switch phase {
      case .running:
        Text(timerInterval: date...max(date, settings.timerEnd), countsDown: true)
          .font(.system(size: 34, weight: .semibold))
          .monospacedDigit()
          .foregroundStyle(theme.textColor)
          .minimumScaleFactor(0.5)
        Text("Ends \(settings.timerEnd, format: .dateTime.hour().minute())")
          .font(.caption)
          .foregroundStyle(theme.mutedColor)
      case .paused:
        Text(formatRemaining(settings.timerPausedRemaining)).font(.system(size: 34, weight: .semibold)).monospacedDigit().foregroundStyle(theme.textColor.opacity(0.6))
        Text("Paused").font(.caption).foregroundStyle(theme.mutedColor)
      case .done:
        Text("Time's up").font(.system(size: 28, weight: .bold)).foregroundStyle(theme.accentColor)
      case .idle:
        Text("No timer").font(.system(size: 24, weight: .medium)).foregroundStyle(theme.mutedColor)
        Text("Set one in the app").font(.caption).foregroundStyle(theme.mutedColor)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}

/// Lock Screen accessory: monochrome, tinted by iOS.
struct TimerAccessory: View {
  let settings: ClockSettings
  let date: Date
  let circular: Bool

  var body: some View {
    let phase = settings.phase(at: date)
    if circular {
      ZStack {
        AccessoryWidgetBackground()
        if phase == .running {
          Text(timerInterval: date...max(date, settings.timerEnd), countsDown: true)
            .font(.system(size: 13, weight: .semibold))
            .monospacedDigit()
            .multilineTextAlignment(.center)
            .padding(4)
        } else {
          Image(systemName: phase == .done ? "bell.fill" : "timer").font(.title3)
        }
      }
    } else {
      VStack(alignment: .leading, spacing: 1) {
        Text(settings.timerLabel.isEmpty ? "Timer" : settings.timerLabel).font(.headline).lineLimit(1)
        switch phase {
        case .running: Text(timerInterval: date...max(date, settings.timerEnd), countsDown: true).font(.title2.weight(.semibold)).monospacedDigit()
        case .paused: Text("\(formatRemaining(settings.timerPausedRemaining)) paused")
        case .done: Text("Time's up").font(.title3.weight(.bold))
        case .idle: Text("No timer running").foregroundStyle(.secondary)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
  }
}
