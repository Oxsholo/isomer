#!/bin/bash
# Capture one effect at one time under several knob sets on the simulator, building once.
#   capture-knobs.sh <effect> <t> <outdir> <knobsJSON> [<knobsJSON> ...]   writes ios-<effect>-k<i>.png, i from 0
set -euo pipefail
EFFECT="$1"; T="$2"; OUT="$3"; shift 3; mkdir -p "$OUT"
# A failed build stops here (build.sh exits non-zero), so an older app is never installed.
DEV=$("$(dirname "$0")/build.sh")
cd "$(dirname "$0")/../../../apps/showcase-ios"
xcrun simctl boot "$DEV" 2>/dev/null || true
xcrun simctl bootstatus "$DEV" -b >/dev/null
xcrun simctl status_bar "$DEV" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
APP=$(find build -name IsomerShowcase.app -path '*iphonesimulator*' | head -1)
xcrun simctl install "$DEV" "$APP"
I=0
for K in "$@"; do
  xcrun simctl terminate "$DEV" sh.isomer.showcase 2>/dev/null || true
  SIMCTL_CHILD_ISOMER_EFFECT="$EFFECT" SIMCTL_CHILD_ISOMER_T="$T" SIMCTL_CHILD_ISOMER_KNOBS="$K" \
    xcrun simctl launch "$DEV" sh.isomer.showcase >/dev/null
  sleep 3
  xcrun simctl io "$DEV" screenshot --type png --mask ignored "$OUT/ios-$EFFECT-k$I.png" >/dev/null
  echo "$OUT/ios-$EFFECT-k$I.png"
  I=$((I+1))
done
