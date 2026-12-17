# lathe: parity

**PASS: min headline 100 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=0.1 | 100 | 0.00% | 1 | 0.00 |
| base t=0.3 | 100 | 0.00% | 1 | 0.00 |
| base t=0.8 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| brass t=0 | 0 | 3.18% | 135 | 13.61 |
| brass t=0.1 | 0 | 3.17% | 135 | 13.61 |
| brass t=0.3 | 0 | 3.17% | 135 | 13.56 |
| brass t=0.8 | 0 | 3.16% | 135 | 13.57 |
| brass t=2 | 0 | 3.16% | 135 | 13.57 |
| shallow-knurl t=0 | 90.1 | 0.47% | 125 | 0.64 |
| shallow-knurl t=0.1 | 90.2 | 0.47% | 125 | 0.63 |
| shallow-knurl t=0.3 | 90.2 | 0.47% | 125 | 0.63 |
| shallow-knurl t=0.8 | 90.3 | 0.47% | 126 | 0.62 |
| shallow-knurl t=2 | 90.3 | 0.47% | 126 | 0.62 |

| Control | Min headline | Caught |
|---|---|---|
| brass | 0 | yes |
| shallow-knurl | 90.1 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 11 distinct frames over at least 3s (19 samples); expected at least 3; demo: 11 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: angle: pixels change at t=0.1; fromAngle: pixels change at t=0; demo: angle: pixels change at t=0.1; fromAngle: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.015, no white or black flash; demo: 21 startup screenshots; poster luminance 0.067, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 14 distinct frames over at least 3s (19 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 6 knobs change pixels across their ranges (default endpoints excluded) |
