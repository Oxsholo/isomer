#!/bin/bash
# Phase 0 gate (runs on the Mac): build the showcase app for the simulator with no GUI,
# launch it with an injected time, screenshot the framebuffer. Usage: gate.sh [t] [outdir]
set -euo pipefail
T="${1:-1.05}"; OUT="${2:-$PWD/out}"; mkdir -p "$OUT"
cd "$(dirname "$0")/../../../apps/showcase-ios"
xcodegen generate --quiet
DEV=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']
c=[x for k,v in d.items() if 'iOS' in k for x in v if 'iPhone' in x['name']]
c.sort(key=lambda x: x['name']); print(c[-1]['udid'])")
echo "device $DEV"
xcrun simctl boot "$DEV" 2>/dev/null || true
xcrun simctl bootstatus "$DEV" -b
xcrun simctl status_bar "$DEV" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
xcodebuild -project IsomerShowcase.xcodeproj -scheme IsomerShowcase \
  -destination "platform=iOS Simulator,id=$DEV" -derivedDataPath build -quiet build
APP=$(find build -name IsomerShowcase.app -path '*iphonesimulator*' | head -1)
xcrun simctl install "$DEV" "$APP"
xcrun simctl terminate "$DEV" sh.isomer.showcase 2>/dev/null || true
SIMCTL_CHILD_ISOMER_EFFECT=gate SIMCTL_CHILD_ISOMER_T="$T" xcrun simctl launch "$DEV" sh.isomer.showcase
sleep 4
xcrun simctl io "$DEV" screenshot --type png --mask ignored "$OUT/ios-t$T.png"
echo "wrote $OUT/ios-t$T.png"
