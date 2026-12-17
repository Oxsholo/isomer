#!/usr/bin/env bash
set -euo pipefail

# Simulator builds use project.yml's CODE_SIGNING_ALLOWED=NO. Only this device
# archive explicitly enables signing. Never put credentials in this repository.
fail() { printf 'archive: %s\n' "$*" >&2; exit 2; }

# Usage: scripts/archive.sh <release folder>. An archive is made only from a release folder written by
# `npm run release:build` and verified against its manifest here; the working folder is never archived.
HERE="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
RELEASE="${1:-}"
[[ -n "$RELEASE" ]] || fail 'give the release folder made by npm run release:build (the working folder is never archived).'
node "$HERE/../../../scripts/release/manifest.mjs" "$RELEASE" archive || exit 2
[[ -d "$RELEASE/ios/apps/showcase-ios" ]] || fail "$RELEASE has no iPhone archive inputs (build it with the ios part)."
RELEASE="$(cd -- "$RELEASE" && pwd)"

[[ -n "${TEAM:-}" ]] || fail "TEAM is unset. Set TEAM to your Apple Developer team ID (ten characters). Simulator builds need no TEAM."
[[ "$TEAM" =~ ^[A-Z0-9]{10}$ ]] || fail 'TEAM must be a ten-character Apple Developer team ID.'
[[ "${APPLE_DEVELOPER_MEMBERSHIP:-}" == active ]] || fail 'No active paid Apple Developer membership has been confirmed. Associated Domains and TestFlight need it. After enrollment, set APPLE_DEVELOPER_MEMBERSHIP=active.'

# Keep this array nonempty for macOS's system Bash 3.2 with nounset enabled.
auth=(-allowProvisioningUpdates)
if [[ -n "${ASC_KEY_ID:-}${ASC_ISSUER_ID:-}${ASC_KEY_PATH:-}" ]]; then
    [[ -n "${ASC_KEY_ID:-}" && -n "${ASC_ISSUER_ID:-}" && -r "${ASC_KEY_PATH:-}" ]] || fail 'API credentials are incomplete. Set ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_PATH to a readable App Store Connect .p8 key outside the repo.'
    auth+=(-authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID" -authenticationKeyPath "$ASC_KEY_PATH")
else
    [[ "${XCODE_ACCOUNT_READY:-}" == 1 ]] || fail 'No credentials supplied. Sign in to the paid team in Xcode Settings > Accounts, then set XCODE_ACCOUNT_READY=1, or provide ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_PATH.'
fi

[[ "$(uname -s)" == Darwin ]] || fail 'Run this on the Mac with Xcode 26.3 and XcodeGen. Linux cannot archive iOS apps.'
command -v xcodegen >/dev/null || fail 'xcodegen is missing on the Mac.'
command -v xcodebuild >/dev/null || fail 'xcodebuild is missing. Select the full Xcode installation.'
# Build from a copy of the release's inputs, so the release folder itself stays exactly as its manifest says. The
# score tables are the committed ones release:build checked; ISOMER_RELEASE_ARCHIVE tells the Xcode step to keep them.
WORK="$(mktemp -d "${TMPDIR:-/tmp}/isomer-archive.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT
cp -R "$RELEASE/ios/." "$WORK/"
OUTDIR="${RELEASE%/}-archive"
[[ ! -e "$OUTDIR" ]] || fail "$OUTDIR exists; move it away first."
cd "$WORK/apps/showcase-ios"
xcodegen generate || fail 'XcodeGen failed. Fix the project error above before archiving.'
mkdir -p "$OUTDIR"
if ! ISOMER_RELEASE_ARCHIVE=1 xcodebuild -scheme IsomerShowcase -configuration Release \
    -destination 'generic/platform=iOS' -archivePath "$OUTDIR/Isomer.xcarchive" archive \
    "DEVELOPMENT_TEAM=$TEAM" CODE_SIGNING_ALLOWED=YES CODE_SIGN_STYLE=Automatic CODE_SIGN_IDENTITY="Apple Development" \
    "${auth[@]}"; then
    fail 'Archive failed; see the Xcode output above. If signing failed, confirm active paid membership, the selected team, Xcode/API credentials, and Associated Domains provisioning. The readiness variables do not verify membership.'
fi
# the receipt testflight.sh checks: the release this came from, and a content hash of the archive itself
node "$HERE/../../../scripts/release/archive-receipt.mjs" write "$RELEASE" "$OUTDIR" || fail 'The archive receipt could not be written.'
printf 'Archive ready: %s/Isomer.xcarchive\n' "$OUTDIR"
