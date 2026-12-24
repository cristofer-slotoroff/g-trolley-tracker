#!/bin/bash
# Draws every widget in every state to PNG, without a home screen. Needs a booted simulator.
# Usage: ./native/widget-pictures/run.sh <folder for the pictures>
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; W="$HERE/../ios/App/TrolleyWidget"; OUT="$(mkdir -p "$1" && cd "$1" && pwd)"; APP="$(mktemp -d)/Pics.app"
mkdir -p "$APP"
plutil -create xml1 "$APP/Info.plist"; plutil -insert CFBundleIdentifier -string local.pics "$APP/Info.plist"; plutil -insert CFBundleExecutable -string pics "$APP/Info.plist"
xcrun actool "$W/Assets.xcassets" --compile "$APP" --platform iphonesimulator --minimum-deployment-target 17.0 >/dev/null
xcrun --sdk iphonesimulator swiftc -D PICTURES -target arm64-apple-ios17.0-simulator "$W/TrolleyWidget.swift" "$HERE/main.swift" -o "$APP/pics"
xcrun simctl spawn booted "$APP/pics" "$OUT"
