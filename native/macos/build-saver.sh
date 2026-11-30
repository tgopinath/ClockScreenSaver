#!/usr/bin/env bash
# Builds native/macos/build/ChronoScreen.saver — a universal (arm64 + x86_64)
# ScreenSaver.framework plug-in that renders the web build in native/macos/build/web.
# Requires Xcode command line tools (swiftc). Run `npm run build:saver-web` first
# (npm run build:mac-saver does both).
set -euo pipefail
cd "$(dirname "$0")"

VERSION=$(node -p "require('../../package.json').version")
OUT=build/ChronoScreen.saver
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
    -module-name ChronoScreenSaver \
    -parse-as-library \
    -framework ScreenSaver -framework WebKit -framework AppKit \
    -Xlinker -bundle \
    -o "build/obj/ChronoScreen-$ARCH" \
    ChronoScreenView.swift
done
lipo -create build/obj/ChronoScreen-arm64 build/obj/ChronoScreen-x86_64 -output "$OUT/Contents/MacOS/ChronoScreen"
rm -rf build/obj

sed "s/__VERSION__/$VERSION/g" Info.plist > "$OUT/Contents/Info.plist"
cp -R "$WEB" "$OUT/Contents/Resources/web"
if [[ -f ../../build/icon.icns ]]; then cp ../../build/icon.icns "$OUT/Contents/Resources/thumbnail.icns"; fi

# Ad-hoc signature so Apple silicon will load it locally. Distribution builds should be
# re-signed with a Developer ID certificate and notarized (see README).
codesign --force --sign - "$OUT"

file "$OUT/Contents/MacOS/ChronoScreen"
echo "built $(pwd)/$OUT"
