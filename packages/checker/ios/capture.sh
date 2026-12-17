#!/bin/bash
# Capture an effect at fixed times on the simulator. capture.sh <effect> "<t1 t2 ...>" <outdir> [knobsJSON]
set -euo pipefail
EFFECT="$1"; TLIST="$2"; OUT="$3"; KNOBS="${4:-{\}}"; mkdir -p "$OUT"
# A failed build stops here (build.sh exits non-zero), so an older app is never installed.
DEV=$("$(dirname "$0")/build.sh")
cd "$(dirname "$0")/../../../apps/showcase-ios"
xcrun simctl boot "$DEV" 2>/dev/null || true
xcrun simctl bootstatus "$DEV" -b >/dev/null
xcrun simctl status_bar "$DEV" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
APP=$(find build -name IsomerShowcase.app -path '*iphonesimulator*' | head -1)
xcrun simctl install "$DEV" "$APP"
for T in $TLIST; do
  xcrun simctl terminate "$DEV" sh.isomer.showcase 2>/dev/null || true
  SIMCTL_CHILD_ISOMER_EFFECT="$EFFECT" SIMCTL_CHILD_ISOMER_T="$T" SIMCTL_CHILD_ISOMER_KNOBS="$KNOBS" \
    xcrun simctl launch "$DEV" sh.isomer.showcase >/dev/null
  sleep 3
  if [[ "$EFFECT" == native-island* ]]; then
    # Show the compact Dynamic Island: the app's own Live Activity is hidden while it is frontmost.
    xcrun simctl launch "$DEV" com.apple.Preferences >/dev/null
    sleep 2
  fi
  xcrun simctl io "$DEV" screenshot --type png --mask ignored "$OUT/ios-$EFFECT-t$T.png" >/dev/null
  echo "$OUT/ios-$EFFECT-t$T.png"
done
