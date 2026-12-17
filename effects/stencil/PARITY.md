# stencil: parity

**PASS: min headline 99.9 >= 95, and 3 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 99.9, mean 99.9)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=0.3 | 100 | 0.00% | 63 | 0.00 |
| base t=0.8 | 99.9 | 0.01% | 111 | 0.00 |
| base t=1.4 | 99.9 | 0.01% | 83 | 0.00 |
| base t=2 | 99.9 | 0.01% | 74 | 0.00 |
| base t=2.6 | 99.9 | 0.01% | 74 | 0.00 |
| base t=4 | 99.9 | 0.01% | 74 | 0.00 |
| base t=6 | 99.9 | 0.01% | 74 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| pale-wall t=0 | 0 | 99.49% | 209 | 70.78 |
| pale-wall t=0.3 | 0 | 99.50% | 209 | 70.78 |
| pale-wall t=0.8 | 0 | 99.51% | 209 | 70.78 |
| pale-wall t=1.4 | 0 | 99.52% | 209 | 70.78 |
| pale-wall t=2 | 0 | 99.52% | 209 | 70.78 |
| pale-wall t=2.6 | 0 | 99.52% | 209 | 70.78 |
| pale-wall t=4 | 0 | 99.52% | 209 | 70.78 |
| pale-wall t=6 | 0 | 99.52% | 209 | 70.78 |
| slow-spray t=0 | 100 | 0.00% | 1 | 0.00 |
| slow-spray t=0.3 | 90.7 | 0.11% | 72 | 1.02 |
| slow-spray t=0.8 | 0 | 1.81% | 165 | 13.24 |
| slow-spray t=1.4 | 0 | 2.31% | 164 | 12.89 |
| slow-spray t=2 | 0 | 1.24% | 164 | 9.96 |
| slow-spray t=2.6 | 78.5 | 0.28% | 162 | 2.35 |
| slow-spray t=4 | 99.9 | 0.01% | 74 | 0.00 |
| slow-spray t=6 | 99.9 | 0.01% | 74 | 0.00 |
| dry-spray t=0 | 100 | 0.00% | 1 | 0.00 |
| dry-spray t=0.3 | 99.2 | 0.02% | 62 | 0.06 |
| dry-spray t=0.8 | 35.2 | 0.96% | 162 | 2.15 |
| dry-spray t=1.4 | 0 | 1.82% | 163 | 2.61 |
| dry-spray t=2 | 0 | 1.83% | 163 | 2.67 |
| dry-spray t=2.6 | 0 | 1.84% | 163 | 2.73 |
| dry-spray t=4 | 0 | 1.84% | 163 | 2.73 |
| dry-spray t=6 | 0 | 1.84% | 163 | 2.73 |

| Control | Min headline | Caught |
|---|---|---|
| pale-wall | 0 | yes |
| slow-spray | 0 | yes |
| dry-spray | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 16 distinct frames before settleAt=4s; attract playback may replay afterwards; demo: 16 distinct frames before settleAt=4s; attract playback may replay afterwards |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; demo: image: image replacement changes pixels; original asset restored |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.163, no white or black flash; demo: 21 startup screenshots; poster luminance 0.134, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 16 distinct frames before settleAt=4s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
