#!/usr/bin/env bash
set -euo pipefail

# This script uploads to App Store Connect. Run deliberately after enrollment.
# API-key alternative: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (private .p8).
# Uploads made any other way (altool, Transporter) are not supported: see docs/continuity.md.
fail() { printf 'testflight: %s\n' "$*" >&2; exit 2; }

# Usage: scripts/testflight.sh <archive folder>, the folder archive.sh wrote beside a release (<release>-archive). It
# uploads only an archive made from a release whose manifest still verifies.
HERE="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ARCHIVE_DIR="${1:-}"
# the release's manifest still verifies, and Isomer.xcarchive is byte for byte the archive archive.sh made from it
node "$HERE/../../../scripts/release/archive-receipt.mjs" verify "$ARCHIVE_DIR" || exit 2

[[ -n "${TEAM:-}" ]] || fail 'TEAM is unset. Set TEAM to your 10-character Apple team ID. No upload was attempted.'
[[ "$TEAM" =~ ^[A-Z0-9]{10}$ ]] || fail 'TEAM must be a ten-character Apple Developer team ID.'
[[ "${APPLE_DEVELOPER_MEMBERSHIP:-}" == active ]] || fail 'No active paid Apple Developer membership has been confirmed. TestFlight requires it. After enrollment, set APPLE_DEVELOPER_MEMBERSHIP=active.'

# Keep this array nonempty for macOS's system Bash 3.2 with nounset enabled.
auth=(-allowProvisioningUpdates)
if [[ -n "${ASC_KEY_ID:-}${ASC_ISSUER_ID:-}${ASC_KEY_PATH:-}" ]]; then
    [[ -n "${ASC_KEY_ID:-}" && -n "${ASC_ISSUER_ID:-}" && -r "${ASC_KEY_PATH:-}" ]] || fail 'API credentials are incomplete. Set ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_PATH to a readable App Store Connect .p8 key outside the repo.'
    auth+=(-authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID" -authenticationKeyPath "$ASC_KEY_PATH")
else
    [[ "${XCODE_ACCOUNT_READY:-}" == 1 ]] || fail 'No credentials supplied. Sign in to the paid team in Xcode Settings > Accounts, then set XCODE_ACCOUNT_READY=1, or provide ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_PATH. No upload was attempted.'
fi

[[ "$(uname -s)" == Darwin ]] || fail 'Run this on the Mac with Xcode 26.3. Linux cannot export iOS archives.'
command -v xcodebuild >/dev/null || fail 'xcodebuild is missing. Select the full Xcode installation.'
cd "$HERE/.."

if ! xcodebuild -exportArchive -archivePath "$ARCHIVE_DIR/Isomer.xcarchive" \
    -exportPath "$ARCHIVE_DIR/TestFlight" -exportOptionsPlist continuity/ExportOptions.plist \
    "DEVELOPMENT_TEAM=$TEAM" "${auth[@]}"; then
    fail 'Export/upload failed; see the Xcode output above. Confirm paid membership, App Store Connect permissions and the sh.isomer.showcase app record. No TestFlight availability is claimed.'
fi
printf 'Upload accepted by App Store Connect. Wait for processing, then configure the TestFlight group and public invite link.\n'
