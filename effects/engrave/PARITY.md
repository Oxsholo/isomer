# engrave: parity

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
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=5 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| steel t=0 | 0 | 85.63% | 142 | 25.59 |
| steel t=2 | 0 | 85.27% | 142 | 25.48 |
| steel t=5 | 0 | 83.91% | 142 | 24.67 |
| light-from-right t=0 | 0 | 66.40% | 227 | 36.17 |
| light-from-right t=2 | 0 | 66.32% | 227 | 35.50 |
| light-from-right t=5 | 0 | 66.55% | 226 | 30.88 |
| deeper-cut t=0 | 80.2 | 0.41% | 86 | 0.71 |
| deeper-cut t=2 | 80 | 0.43% | 86 | 0.71 |
| deeper-cut t=5 | 82.6 | 0.41% | 87 | 0.66 |
| tilted t=0 | 0 | 82.45% | 212 | 33.05 |
| tilted t=2 | 0 | 82.04% | 214 | 34.47 |
| tilted t=5 | 0 | 80.31% | 216 | 36.38 |

| Control | Min headline | Caught |
|---|---|---|
| steel | 0 | yes |
| light-from-right | 0 | yes |
| deeper-cut | 80 | yes |
| tilted | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 17 distinct frames over at least 3s (17 samples); expected at least 3; demo: 17 distinct frames over at least 3s (17 samples); expected at least 3 |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: image: image replacement changes pixels; original asset restored; tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.298, no white or black flash; demo: 21 startup screenshots; poster luminance 0.110, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 13 distinct frames over at least 3s (13 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
