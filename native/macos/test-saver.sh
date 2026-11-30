#!/usr/bin/env bash
# Loads the built Clock Screen Saver.saver off-screen via its principal class and snapshots it.
set -euo pipefail
cd "$(dirname "$0")"
cp SaverHarness.swift build/main.swift
xcrun swiftc -O build/main.swift -o build/SaverHarness
rm build/main.swift
./build/SaverHarness "build/Clock Screen Saver.saver" build/saver-snapshot.png "${1:-4}"
