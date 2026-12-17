# orbit: parity

**PASS: min headline 100 >= 95, and 3 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=0.08 | 100 | 0.00% | 1 | 0.00 |
| base t=0.18 | 100 | 0.00% | 1 | 0.00 |
| base t=0.4 | 100 | 0.00% | 1 | 0.00 |
| base t=0.8 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=5 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| blue t=0 | 58.8 | 0.71% | 109 | 1.51 |
| blue t=0.08 | 51.9 | 0.73% | 109 | 2.35 |
| blue t=0.18 | 44.5 | 0.79% | 109 | 3.20 |
| blue t=0.4 | 46.1 | 0.87% | 109 | 2.90 |
| blue t=0.8 | 44.1 | 0.88% | 109 | 2.90 |
| blue t=2 | 46.1 | 0.88% | 109 | 2.90 |
| blue t=5 | 46.1 | 0.88% | 109 | 2.90 |
| empty t=0 | 91.7 | 0.09% | 215 | 0.93 |
| empty t=0.08 | 85.1 | 0.18% | 215 | 1.64 |
| empty t=0.18 | 78.4 | 0.37% | 215 | 2.23 |
| empty t=0.4 | 74.3 | 0.63% | 215 | 1.92 |
| empty t=0.8 | 74.1 | 0.66% | 215 | 1.92 |
| empty t=2 | 74.1 | 0.66% | 215 | 1.92 |
| empty t=5 | 74.1 | 0.66% | 215 | 1.92 |
| complete t=0 | 74.2 | 0.65% | 215 | 1.92 |
| complete t=0.08 | 73.4 | 0.65% | 215 | 1.77 |
| complete t=0.18 | 65.8 | 0.57% | 214 | 2.57 |
| complete t=0.4 | 50 | 0.55% | 215 | 2.31 |
| complete t=0.8 | 65.8 | 0.44% | 213 | 1.97 |
| complete t=2 | 80.6 | 0.42% | 213 | 1.65 |
| complete t=5 | 80.6 | 0.42% | 213 | 1.65 |

| Control | Min headline | Caught |
|---|---|---|
| blue | 44.1 | yes |
| empty | 74.1 | yes |
| complete | 50 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 23 distinct frames before settleAt=5s; attract playback may replay afterwards; demo: 23 distinct frames before settleAt=5s; attract playback may replay afterwards |
| responds | pass | runtime: progress: pixels change at t=0.08; fromProgress: pixels change at t=0; demo: progress: pixels change at t=0.08; fromProgress: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.004, no white or black flash; demo: 21 startup screenshots; poster luminance 0.093, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 17 distinct frames before settleAt=5s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
