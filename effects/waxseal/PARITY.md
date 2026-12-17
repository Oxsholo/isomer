# waxseal: parity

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
| base t=0.12 | 100 | 0.00% | 1 | 0.00 |
| base t=0.25 | 100 | 0.00% | 1 | 0.00 |
| base t=0.45 | 100 | 0.00% | 2 | 0.00 |
| base t=1.2 | 100 | 0.00% | 2 | 0.00 |
| base t=3 | 100 | 0.00% | 2 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| orange-wax t=0 | 0 | 3.94% | 97 | 13.37 |
| orange-wax t=0.12 | 0 | 1.82% | 95 | 10.61 |
| orange-wax t=0.25 | 0 | 2.31% | 98 | 9.54 |
| orange-wax t=0.45 | 0 | 5.06% | 98 | 15.12 |
| orange-wax t=1.2 | 0 | 5.96% | 98 | 15.13 |
| orange-wax t=3 | 0 | 5.96% | 98 | 15.13 |
| heavier-press t=0 | 100 | 0.00% | 1 | 0.00 |
| heavier-press t=0.12 | 0 | 3.18% | 191 | 8.97 |
| heavier-press t=0.25 | 0 | 2.88% | 228 | 5.94 |
| heavier-press t=0.45 | 0 | 6.32% | 244 | 10.21 |
| heavier-press t=1.2 | 99.9 | 0.00% | 115 | 0.00 |
| heavier-press t=3 | 100 | 0.00% | 2 | 0.00 |
| long-spill t=0 | 92.4 | 0.09% | 147 | 0.83 |
| long-spill t=0.12 | 91.1 | 0.09% | 147 | 1.00 |
| long-spill t=0.25 | 69.9 | 0.54% | 176 | 1.33 |
| long-spill t=0.45 | 73.4 | 0.58% | 181 | 0.85 |
| long-spill t=1.2 | 68.2 | 0.70% | 180 | 0.85 |
| long-spill t=3 | 68.2 | 0.70% | 180 | 0.85 |
| lit-wax t=0 | 0 | 3.28% | 66 | 7.48 |
| lit-wax t=0.12 | 0 | 1.70% | 66 | 7.38 |
| lit-wax t=0.25 | 0 | 1.93% | 67 | 3.29 |
| lit-wax t=0.45 | 0 | 2.89% | 68 | 4.04 |
| lit-wax t=1.2 | 0 | 3.66% | 68 | 4.12 |
| lit-wax t=3 | 0 | 3.66% | 68 | 4.12 |

| Control | Min headline | Caught |
|---|---|---|
| orange-wax | 0 | yes |
| heavier-press | 0 | yes |
| long-spill | 68.2 | yes |
| lit-wax | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 11 distinct frames before settleAt=3s; attract playback may replay afterwards; demo: 11 distinct frames before settleAt=3s; attract playback may replay afterwards |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.013, no white or black flash; demo: 21 startup screenshots; poster luminance 0.077, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 11 distinct frames before settleAt=3s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
