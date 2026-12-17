# App links and signing

The showcase app (`apps/showcase-ios`) opens an effect from a link, with the knobs and the moment it should start
from. This page is the contract for those links and the steps to sign and distribute the app. The website does not
offer a link to the app: the app is not distributed yet.

## URL and clock contract

```text
isomer://effect/<name>?knobs=<urlencoded json>&t0=<elapsed seconds>
https://<domain>/effects/<name>?knobs=<urlencoded json>&t0=<elapsed seconds>
https://<domain>/open/<name>?knobs=<urlencoded json>&t0=<elapsed seconds>
```

`knobs` is a JSON object with catalog names and values: numbers for numeric knobs, `#RRGGBB` strings for colours.
Encode it once with `URLSearchParams` or `encodeURIComponent(JSON.stringify(knobs))`; `#` in colours must be escaped.
The app decodes it once through `URLComponents.queryItems`, then parses the JSON. Supplied values are merged into the
catalog defaults, unknown effects are rejected, knob names, types and ranges are validated and malformed state is
ignored. Missing knobs mean defaults; a missing or invalid `t0` means zero. Only a finite, nonnegative time is
accepted.

`t0` is elapsed effect time in seconds, not a Unix timestamp and not an angle. On receipt the app sets its clock to
`start = Date().addingTimeInterval(-t0)` and renders at `max(0, now.timeIntervalSince(start))`. The clock is reset
on every link, even for the effect already on screen. A sender takes the time from the effect's own clock, including
any loop, not from page uptime. Transit time is not compensated.

Spring effects keep their spring knobs and the same initial conditions (mass 1, initial velocity 0, from rest), and
evaluate the closed-form spring at `t0` before advancing. A link cannot carry arbitrary retargeting history.

`DeepLink.swift` parses the links, `ShowcaseHome.swift` routes them (`onOpenURL`, a new id for each link so the
effect already on screen rebuilds its state) and `EffectDetail.swift` starts the knobs and clock from them. The
`https` forms need the Associated Domains entitlement (`continuity/IsomerShowcase.entitlements`) and a signed app;
`isomer://` works in the simulator.

### Try a link in the simulator

With a simulator booted and the app installed (see the app's README for the build), launched normally (without the
`ISOMER_EFFECT` or `ISOMER_T` test overrides):

```bash
xcrun simctl openurl booted 'isomer://effect/aurora?knobs=%7B%22speed%22%3A1.5%2C%22height%22%3A0.4%2C%22accent%22%3A%22%23FF8800%22%7D&t0=1.25'
```

Aurora opens with speed 1.5, height 0.4, accent `#FF8800`, and its time starting at 1.25 rather than zero. Repeat
with the app terminated, running, and already showing Aurora. For a spring, `isomer://effect/swing?knobs=%7B%7D&t0=0.3`
starts Swing mid-swing.

## Signing and distribution

`project.yml` keeps `CODE_SIGNING_ALLOWED: "NO"` for ordinary builds, including the simulator. Only the archive
script passes `CODE_SIGNING_ALLOWED=YES`, `CODE_SIGN_STYLE=Automatic`, `DEVELOPMENT_TEAM` and
`-allowProvisioningUpdates`, so the archive's app and extension are signed without changing the project defaults.
Only the main app gets `CODE_SIGN_ENTITLEMENTS`.

A paid Apple Developer membership is needed for Associated Domains, device archives and TestFlight. TestFlight also
needs an app record for the bundle id, a processed build and a tester group. With those, on a Mac:

```bash
export TEAM=<your 10-character Apple team ID>
export APPLE_DEVELOPER_MEMBERSHIP=active
# Sign into this team in Xcode Settings > Accounts first.
export XCODE_ACCOUNT_READY=1
npm run release:build -- --out ../isomer-release      # the archive is made only from a release folder
bash apps/showcase-ios/scripts/archive.sh ../isomer-release   # verifies it; writes ../isomer-release-archive
bash apps/showcase-ios/scripts/testflight.sh ../isomer-release-archive
```

Both scripts explain a missing team, membership confirmation or credentials and exit 2 before running Apple tooling.
The readiness variables are explicit assertions, not credentials. Signing and upload errors keep Xcode's own output
and also exit 2. No credential files are written to the repo.

For an App Store Connect API key instead of an Xcode account, set all of `ASC_KEY_ID`, `ASC_ISSUER_ID` and
`ASC_KEY_PATH` (an absolute path to the private `.p8`, outside the repository). Both scripts pass them as
`-authenticationKeyID`, `-authenticationKeyIssuerID` and `-authenticationKeyPath`. A partial key configuration fails
rather than falling back to an account.

`continuity/ExportOptions.plist` uses `method=app-store-connect`, `destination=upload` and automatic signing.
`testflight.sh` is the only supported upload: it uploads nothing until the archive matches its release receipt (see
`scripts/release/archive-receipt.mjs`). An IPA exported or uploaded any other way (altool, Transporter, the
Organizer) skips that check and is not supported.

To serve the `https` links, the site must publish `/.well-known/apple-app-site-association` naming
`<team id>.<bundle id>` for `/effects/*` and `/open/*`, as JSON over HTTPS without redirects. The site does not
publish it while the app is not distributed. See Apple's
[associated domains guidance](https://developer.apple.com/documentation/xcode/supporting-associated-domains).
