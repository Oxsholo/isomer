# oxide: parity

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

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| blue-film t=0 | 0 | 96.63% | 139 | 38.14 |
| blue-film t=0.5 | 0 | 96.64% | 139 | 38.22 |
| blue-film t=1 | 0 | 96.63% | 138 | 38.30 |
| blue-film t=2 | 0 | 96.62% | 138 | 38.43 |
| blue-film t=4 | 0 | 96.63% | 137 | 38.58 |
| tilted t=0 | 0 | 62.07% | 115 | 24.53 |
| tilted t=0.5 | 0 | 62.09% | 114 | 24.48 |
| tilted t=1 | 0 | 62.12% | 113 | 24.42 |
| tilted t=2 | 0 | 62.18% | 112 | 24.30 |
| tilted t=4 | 0 | 62.19% | 112 | 24.16 |
| faded-broad-glow t=0 | 0 | 98.13% | 195 | 45.15 |
| faded-broad-glow t=0.5 | 0 | 98.14% | 195 | 45.06 |
| faded-broad-glow t=1 | 0 | 98.14% | 195 | 44.95 |
| faded-broad-glow t=2 | 0 | 98.14% | 195 | 44.74 |
| faded-broad-glow t=4 | 0 | 98.14% | 195 | 44.52 |
| key-right t=0 | 0 | 83.06% | 128 | 21.35 |
| key-right t=0.5 | 0 | 83.22% | 129 | 21.52 |
| key-right t=1 | 0 | 83.33% | 129 | 21.73 |
| key-right t=2 | 0 | 83.50% | 129 | 22.06 |
| key-right t=4 | 0 | 83.57% | 130 | 22.23 |

| Control | Min headline | Caught |
|---|---|---|
| blue-film | 0 | yes |
| tilted | 0 | yes |
| faded-broad-glow | 0 | yes |
| key-right | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 19 distinct frames over at least 3s (19 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.277, no white or black flash; demo: 21 startup screenshots; poster luminance 0.096, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
