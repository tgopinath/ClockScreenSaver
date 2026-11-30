// Test harness: loads Clock Screen Saver.saver exactly as the system does (NSBundle principal
// class → ScreenSaverView), hosts it in an off-screen window, and writes a PNG snapshot of
// what it renders. Lets CI / developers verify the plug-in without activating the real
// screen saver.
//
// Usage: SaverHarness <path/to/Clock Screen Saver.saver> <out.png> [seconds]
import AppKit
import ScreenSaver
import WebKit

let args = CommandLine.arguments
guard args.count >= 3 else {
    FileHandle.standardError.write("usage: SaverHarness <bundle.saver> <out.png> [seconds]\n".data(using: .utf8)!)
    exit(2)
}
let wait = args.count > 3 ? Double(args[3]) ?? 4 : 4

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)

guard let bundle = Bundle(path: args[1]), bundle.load(),
      let cls = bundle.principalClass as? ScreenSaverView.Type else {
    FileHandle.standardError.write("failed to load principal ScreenSaverView class\n".data(using: .utf8)!)
    exit(1)
}

let frame = NSRect(x: 0, y: 0, width: 1280, height: 800)
guard let view = cls.init(frame: frame, isPreview: false) else {
    FileHandle.standardError.write("principal class returned nil\n".data(using: .utf8)!)
    exit(1)
}
// Off-screen window: never shown on any display.
let window = NSWindow(contentRect: NSRect(x: -10000, y: -10000, width: 1280, height: 800),
                      styleMask: [.borderless], backing: .buffered, defer: false)
window.contentView = view
window.orderBack(nil)
view.startAnimation()
print("loaded \(NSStringFromClass(cls)) from \(bundle.bundleIdentifier ?? "?")")

DispatchQueue.main.asyncAfter(deadline: .now() + wait) {
    guard let web = view.subviews.compactMap({ $0 as? WKWebView }).first else {
        FileHandle.standardError.write("no WKWebView inside the saver view\n".data(using: .utf8)!)
        exit(1)
    }
    web.evaluateJavaScript("document.querySelector('.cs-stage')?.dataset.style ?? 'none'") { result, _ in
        print("rendered clock style: \(result ?? "nil")")
        web.takeSnapshot(with: nil) { image, error in
            guard let image, let tiff = image.tiffRepresentation,
                  let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]) else {
                FileHandle.standardError.write("snapshot failed: \(String(describing: error))\n".data(using: .utf8)!)
                exit(1)
            }
            try? png.write(to: URL(fileURLWithPath: args[2]))
            print("snapshot written to \(args[2])")
            exit(result as? String == "none" ? 1 : 0)
        }
    }
}
app.run()
