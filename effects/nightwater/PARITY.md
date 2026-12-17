# nightwater: parity

**PASS: min headline 100 >= 95, and 4 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=0.5 | 100 | 0.00% | 1 | 0.00 |
| base t=1 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=8 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| amber-water t=0 | 0 | 2.96% | 66 | 4.58 |
| amber-water t=0.5 | 0 | 2.99% | 67 | 4.91 |
| amber-water t=1 | 0 | 3.03% | 68 | 5.09 |
| amber-water t=2 | 0 | 3.18% | 66 | 5.10 |
| amber-water t=4 | 0 | 2.98% | 68 | 4.47 |
| amber-water t=8 | 0 | 2.41% | 68 | 3.42 |
| long-swells t=0 | 0 | 5.42% | 102 | 3.05 |
| long-swells t=0.5 | 0 | 5.49% | 105 | 3.05 |
| long-swells t=1 | 0 | 5.59% | 112 | 2.98 |
| long-swells t=2 | 0 | 5.47% | 103 | 2.76 |
| long-swells t=4 | 0 | 4.97% | 110 | 2.43 |
| long-swells t=8 | 0 | 4.62% | 93 | 1.56 |
| dark-water t=0 | 0 | 5.13% | 92 | 3.74 |
| dark-water t=0.5 | 0 | 5.11% | 95 | 4.00 |
| dark-water t=1 | 0 | 5.08% | 96 | 4.13 |
| dark-water t=2 | 0 | 4.99% | 94 | 4.21 |
| dark-water t=4 | 0 | 4.73% | 95 | 3.70 |
| dark-water t=8 | 0 | 4.06% | 97 | 2.83 |
| stirred t=0 | 0 | 7.46% | 137 | 18.32 |
| stirred t=0.5 | 0 | 7.45% | 140 | 19.11 |
| stirred t=1 | 0 | 7.43% | 140 | 19.65 |
| stirred t=2 | 0 | 7.35% | 144 | 19.68 |
| stirred t=4 | 0 | 6.92% | 150 | 21.32 |
| stirred t=8 | 0 | 6.68% | 143 | 18.84 |

| Control | Min headline | Caught |
|---|---|---|
| amber-water | 0 | yes |
| long-swells | 0 | yes |
| dark-water | 0 | yes |
| stirred | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 13 distinct frames over at least 3s (13 samples); expected at least 3; demo: 13 distinct frames over at least 3s (13 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; moveT: pixels change at t=0; demo: px: pixels change; py: pixels change; moveT: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.024, no white or black flash; demo: 21 startup screenshots; poster luminance 0.036, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 13 distinct frames over at least 3s (13 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 5 knobs change pixels across their ranges (default endpoints excluded) |
