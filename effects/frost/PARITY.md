# frost: parity

**PASS: min headline 100 >= 95, and 5 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 13 | 0.00 |
| base t=6 | 100 | 0.00% | 32 | 0.00 |
| base t=11 | 100 | 0.00% | 32 | 0.00 |
| base t=14 | 100 | 0.00% | 32 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| sparse t=0 | 100 | 0.00% | 1 | 0.00 |
| sparse t=2 | 71.4 | 0.76% | 93 | 0.62 |
| sparse t=6 | 0 | 4.70% | 186 | 2.81 |
| sparse t=11 | 0 | 9.07% | 192 | 6.54 |
| sparse t=14 | 0 | 9.61% | 192 | 6.45 |
| unbranched t=0 | 100 | 0.00% | 1 | 0.00 |
| unbranched t=2 | 63.3 | 0.86% | 150 | 1.01 |
| unbranched t=6 | 0 | 4.05% | 188 | 3.06 |
| unbranched t=11 | 0 | 7.51% | 189 | 5.00 |
| unbranched t=14 | 0 | 8.05% | 189 | 5.19 |
| slow-growth t=0 | 100 | 0.00% | 1 | 0.00 |
| slow-growth t=2 | 79 | 0.56% | 69 | 0.43 |
| slow-growth t=6 | 0 | 4.21% | 158 | 2.07 |
| slow-growth t=11 | 0 | 6.96% | 190 | 4.05 |
| slow-growth t=14 | 0 | 5.39% | 184 | 2.62 |
| icy-white t=0 | 0 | 97.92% | 27 | 8.08 |
| icy-white t=2 | 0 | 97.47% | 27 | 8.08 |
| icy-white t=6 | 0 | 95.46% | 35 | 8.08 |
| icy-white t=11 | 0 | 93.31% | 35 | 8.06 |
| icy-white t=14 | 0 | 93.06% | 35 | 8.04 |
| torn-front t=0 | 100 | 0.00% | 1 | 0.00 |
| torn-front t=2 | 65.3 | 0.80% | 181 | 1.09 |
| torn-front t=6 | 27.9 | 1.83% | 189 | 0.98 |
| torn-front t=11 | 0 | 2.57% | 189 | 0.74 |
| torn-front t=14 | 0 | 2.68% | 189 | 0.70 |

| Control | Min headline | Caught |
|---|---|---|
| sparse | 0 | yes |
| unbranched | 0 | yes |
| slow-growth | 0 | yes |
| icy-white | 0 | yes |
| torn-front | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 20 distinct frames before settleAt=20s; attract playback may replay afterwards; demo: 20 distinct frames before settleAt=20s; attract playback may replay afterwards |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.134, no white or black flash; demo: 21 startup screenshots; poster luminance 0.123, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 21 distinct frames before settleAt=20s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
