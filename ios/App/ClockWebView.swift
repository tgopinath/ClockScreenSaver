import SwiftUI
import WebKit

/// Runs the same clock engine as the desktop app and the macOS screen saver (the web bundle in
/// native/macos/build/web, copied into the app at build time), so all 11 styles look identical.
struct ClockWebView: UIViewRepresentable {
  let settings: ClockSettings

  func makeCoordinator() -> Coordinator { Coordinator() }

  func makeUIView(context: Context) -> WKWebView {
    let config = WKWebViewConfiguration()
    config.mediaTypesRequiringUserActionForPlayback = .all
    let web = WKWebView(frame: .zero, configuration: config)
    web.isOpaque = false
    web.backgroundColor = .black
    web.scrollView.isScrollEnabled = false
    web.scrollView.contentInsetAdjustmentBehavior = .never
    web.isUserInteractionEnabled = false
    web.accessibilityLabel = "Clock"
    load(web, context: context)
    return web
  }

  func updateUIView(_ web: WKWebView, context: Context) {
    if context.coordinator.loaded != settings.webJSON() { load(web, context: context) }
  }

  private func load(_ web: WKWebView, context: Context) {
    let json = settings.webJSON()
    context.coordinator.loaded = json
    let ucc = web.configuration.userContentController
    ucc.removeAllUserScripts()
    ucc.addUserScript(WKUserScript(source: "window.__CHRONO_SETTINGS__ = \(json);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    guard let dir = Bundle.main.url(forResource: "web", withExtension: nil) else { return }
    web.loadFileURL(dir.appendingPathComponent("index.html"), allowingReadAccessTo: dir)
  }

  final class Coordinator {
    var loaded: String?
  }
}
