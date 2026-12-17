# dunes: parity

**PASS: min headline 100 >= 95, and 4 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 30 | 0.00 |
| base t=2 | 100 | 0.00% | 29 | 0.00 |
| base t=5 | 100 | 0.00% | 27 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| sun-replaced t=0 | 0 | 71.88% | 52 | 25.61 |
| sun-replaced t=2 | 0 | 71.98% | 51 | 25.61 |
| sun-replaced t=5 | 0 | 72.19% | 50 | 25.61 |
| sun-higher t=0 | 0 | 40.62% | 133 | 22.65 |
| sun-higher t=2 | 0 | 40.62% | 133 | 22.65 |
| sun-higher t=5 | 0 | 40.62% | 133 | 22.65 |
| bigger-dunes t=0 | 0 | 34.64% | 138 | 35.26 |
| bigger-dunes t=2 | 0 | 34.67% | 138 | 35.27 |
| bigger-dunes t=5 | 0 | 34.67% | 138 | 35.28 |
| tilted t=0 | 0 | 56.12% | 157 | 39.58 |
| tilted t=2 | 0 | 56.00% | 157 | 39.58 |
| tilted t=5 | 0 | 56.02% | 156 | 39.58 |

| Control | Min headline | Caught |
|---|---|---|
| sun-replaced | 0 | yes |
| sun-higher | 0 | yes |
| bigger-dunes | 0 | yes |
| tilted | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 13 distinct frames over at least 3s (13 samples); expected at least 3; demo: 13 distinct frames over at least 3s (13 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.395, no white or black flash; demo: 21 startup screenshots; poster luminance 0.311, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 13 distinct frames over at least 3s (13 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 14 knobs change pixels across their ranges (default endpoints excluded) |
