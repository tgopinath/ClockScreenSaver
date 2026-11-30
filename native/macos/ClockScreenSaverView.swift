// Clock Screen Saver — macOS screen saver plug-in (ScreenSaver.framework).
//
// macOS loads .saver bundles into its own screen saver host (legacyScreenSaver), so this
// is what makes Clock Screen Saver a *real* system screen saver: it appears in
// System Settings › Screen Saver, runs at the system idle timeout, honours
// "Require password after screen saver", and the system handles exit on input.
//
// The view hosts a WKWebView that loads the same React clock engine the app uses
// (Contents/Resources/web/index.html). The app writes the user's settings to
// Contents/Resources/web/settings.js whenever they change.

import ScreenSaver
import WebKit

@objc(ClockScreenSaverView)
final class ClockScreenSaverView: ScreenSaverView {
    private var webView: WKWebView?

    override init?(frame: NSRect, isPreview: Bool) {
        super.init(frame: frame, isPreview: isPreview)
        setUp()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        setUp()
    }

    private func setUp() {
        // The page animates itself; the host does not need to call animateOneFrame often.
        animationTimeInterval = 1.0
        wantsLayer = true
        layer?.backgroundColor = NSColor.black.cgColor

        let config = WKWebViewConfiguration()
        config.suppressesIncrementalRendering = true
        config.mediaTypesRequiringUserActionForPlayback = .all

        let web = WKWebView(frame: bounds, configuration: config)
        web.autoresizingMask = [.width, .height]
        web.setValue(false, forKey: "drawsBackground")
        addSubview(web)
        webView = web

        let bundle = Bundle(for: ClockScreenSaverView.self)
        if let url = bundle.url(forResource: "index", withExtension: "html", subdirectory: "web") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
    }

    override func startAnimation() {
        super.startAnimation()
        webView?.isHidden = false
    }

    override func stopAnimation() {
        super.stopAnimation()
        // Free the renderer while the saver isn't visible (System Settings keeps instances around).
        webView?.isHidden = true
    }

    override func animateOneFrame() {}

    override var hasConfigureSheet: Bool { false }
    override var configureSheet: NSWindow? { nil }
}
