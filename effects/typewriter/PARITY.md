# typewriter: parity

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
| base t=0.18 | 100 | 0.00% | 1 | 0.00 |
| base t=0.36 | 100 | 0.00% | 1 | 0.00 |
| base t=0.68 | 100 | 0.00% | 1 | 0.00 |
| base t=1.1 | 100 | 0.00% | 1 | 0.00 |
| base t=1.8 | 100 | 0.00% | 1 | 0.00 |
| base t=2.6 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=7 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| clean-ribbon t=0 | 100 | 0.00% | 1 | 0.00 |
| clean-ribbon t=0.18 | 100 | 0.00% | 1 | 0.00 |
| clean-ribbon t=0.36 | 100 | 0.00% | 1 | 0.00 |
| clean-ribbon t=0.68 | 87 | 0.43% | 142 | 1.09 |
| clean-ribbon t=1.1 | 81.4 | 0.66% | 142 | 1.50 |
| clean-ribbon t=1.8 | 26.3 | 1.09% | 142 | 1.60 |
| clean-ribbon t=2.6 | 9.8 | 1.33% | 148 | 1.60 |
| clean-ribbon t=4 | 9.8 | 1.33% | 148 | 1.60 |
| clean-ribbon t=7 | 9.8 | 1.33% | 148 | 1.60 |
| slow-typing t=0 | 100 | 0.00% | 1 | 0.00 |
| slow-typing t=0.18 | 100 | 0.00% | 1 | 0.00 |
| slow-typing t=0.36 | 100 | 0.00% | 1 | 0.00 |
| slow-typing t=0.68 | 72.4 | 0.45% | 205 | 2.88 |
| slow-typing t=1.1 | 54 | 0.46% | 211 | 5.17 |
| slow-typing t=1.8 | 51.3 | 0.73% | 207 | 5.17 |
| slow-typing t=2.6 | 53.2 | 0.65% | 196 | 5.04 |
| slow-typing t=4 | 82.7 | 0.20% | 183 | 1.91 |
| slow-typing t=7 | 100 | 0.00% | 1 | 0.00 |

| Control | Min headline | Caught |
|---|---|---|
| clean-ribbon | 9.8 | yes |
| slow-typing | 51.3 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 12 distinct frames before settleAt=7s; attract playback may replay afterwards; demo: 12 distinct frames before settleAt=7s; attract playback may replay afterwards |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; demo: image: image replacement changes pixels; original asset restored |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.917, no white or black flash; demo: 21 startup screenshots; poster luminance 0.457, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 11 distinct frames before settleAt=7s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
