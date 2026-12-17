#!/bin/bash
# Build the showcase app for the simulator from the current files. Exits non-zero, and installs nothing, when the
# build fails: an older app left in build/ must never be captured instead. Prints the simulator's id on success.
# build.sh
set -euo pipefail
cd "$(dirname "$0")/../../../apps/showcase-ios"
xcodegen generate --quiet
DEV=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']
c=[x for k,v in d.items() if 'iOS' in k for x in v if 'iPhone' in x['name']]
c.sort(key=lambda x: x['name']); print(c[-1]['udid'])")
LOG=$(mktemp "${TMPDIR:-/tmp}/isomer-xcodebuild.XXXXXX")
set +e
xcodebuild -project IsomerShowcase.xcodeproj -scheme IsomerShowcase \
  -destination "platform=iOS Simulator,id=$DEV" -derivedDataPath build -quiet build > "$LOG" 2>&1
RC=$?
set -e
grep -v IDERunDestination "$LOG" >&2 || true
rm -f "$LOG"
if [ "$RC" -ne 0 ]; then
  echo "build.sh: xcodebuild failed (exit $RC); nothing installed, no frames captured" >&2
  exit "$RC"
fi
echo "$DEV"
