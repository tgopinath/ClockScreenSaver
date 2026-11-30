#!/usr/bin/env bash
# Builds native/macos/build/Clock Screen Saver.saver — a universal (arm64 + x86_64)
# ScreenSaver.framework plug-in that renders the web build in native/macos/build/web.
# Requires Xcode command line tools (swiftc). Run `npm run build:saver-web` first
# (npm run build:mac-saver does both).
set -euo pipefail
cd "$(dirname "$0")"

VERSION=$(node -p "require('../../package.json').version")
OUT="build/Clock Screen Saver.saver"
WEB=build/web

if [[ ! -f "$WEB/index.html" ]]; then
  echo "error: $WEB/index.html missing — run 'npm run build:saver-web' first" >&2
  exit 1
fi

rm -rf "$OUT" build/obj
mkdir -p "$OUT/Contents/MacOS" "$OUT/Contents/Resources" build/obj

for ARCH in arm64 x86_64; do
  xcrun swiftc -O \
    -target "$ARCH-apple-macos13.0" \
    -module-name ClockScreenSaver \
    -parse-as-library \
    -framework ScreenSaver -framework WebKit -framework AppKit \
    -Xlinker -bundle \
    -o "build/obj/ClockScreenSaver-$ARCH" \
    ClockScreenSaverView.swift
done
lipo -create build/obj/ClockScreenSaver-arm64 build/obj/ClockScreenSaver-x86_64 -output "$OUT/Contents/MacOS/ClockScreenSaver"
rm -rf build/obj

sed "s/__VERSION__/$VERSION/g" Info.plist > "$OUT/Contents/Info.plist"
cp -R "$WEB" "$OUT/Contents/Resources/web"
if [[ -f ../../build/icon.icns ]]; then cp ../../build/icon.icns "$OUT/Contents/Resources/thumbnail.icns"; fi

# Ad-hoc signature so Apple silicon will load it locally. Distribution builds should be
# re-signed with a Developer ID certificate and notarized (see README).
codesign --force --sign - "$OUT"

file "$OUT/Contents/MacOS/ClockScreenSaver"
echo "built $(pwd)/$OUT"
