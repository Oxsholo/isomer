# embers: parity

**PASS: min headline 100 >= 95, and 6 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 0 | 0.00 |
| base t=0.12 | 100 | 0.00% | 1 | 0.00 |
| base t=0.3 | 100 | 0.00% | 1 | 0.00 |
| base t=0.65 | 100 | 0.00% | 1 | 0.00 |
| base t=1.2 | 100 | 0.00% | 1 | 0.00 |
| base t=2.9 | 100 | 0.00% | 0 | 0.00 |
| base t=4.5 | 100 | 0.00% | 0 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| cold-embers t=0 | 100 | 0.00% | 0 | 0.00 |
| cold-embers t=0.12 | 75.6 | 0.38% | 169 | 2.58 |
| cold-embers t=0.3 | 64.8 | 0.58% | 152 | 3.67 |
| cold-embers t=0.65 | 27.8 | 0.87% | 164 | 4.94 |
| cold-embers t=1.2 | 50.5 | 0.69% | 173 | 2.83 |
| cold-embers t=2.9 | 100 | 0.00% | 0 | 0.00 |
| cold-embers t=4.5 | 100 | 0.00% | 0 | 0.00 |
| extinguished t=0 | 100 | 0.00% | 0 | 0.00 |
| extinguished t=0.12 | 81 | 0.41% | 255 | 1.86 |
| extinguished t=0.3 | 72.9 | 0.64% | 254 | 2.59 |
| extinguished t=0.65 | 31.4 | 0.98% | 251 | 3.35 |
| extinguished t=1.2 | 48.2 | 0.88% | 224 | 1.87 |
| extinguished t=2.9 | 100 | 0.00% | 0 | 0.00 |
| extinguished t=4.5 | 100 | 0.00% | 0 | 0.00 |
| rising-high t=0 | 100 | 0.00% | 0 | 0.00 |
| rising-high t=0.12 | 87.5 | 0.67% | 255 | 0.72 |
| rising-high t=0.3 | 0 | 1.47% | 254 | 0.79 |
| rising-high t=0.65 | 0 | 2.17% | 251 | 3.35 |
| rising-high t=1.2 | 0 | 1.80% | 224 | 1.70 |
| rising-high t=2.9 | 100 | 0.00% | 0 | 0.00 |
| rising-high t=4.5 | 100 | 0.00% | 0 | 0.00 |
| short-lived t=0 | 100 | 0.00% | 0 | 0.00 |
| short-lived t=0.12 | 98.1 | 0.08% | 49 | 0.14 |
| short-lived t=0.3 | 89.9 | 0.51% | 143 | 0.63 |
| short-lived t=0.65 | 31.4 | 0.98% | 250 | 3.35 |
| short-lived t=1.2 | 48.2 | 0.88% | 224 | 1.87 |
| short-lived t=2.9 | 100 | 0.00% | 0 | 0.00 |
| short-lived t=4.5 | 100 | 0.00% | 0 | 0.00 |
| white-hot t=0 | 100 | 0.00% | 0 | 0.00 |
| white-hot t=0.12 | 87.5 | 0.37% | 91 | 1.10 |
| white-hot t=0.3 | 76.6 | 0.62% | 91 | 2.15 |
| white-hot t=0.65 | 15.4 | 1.08% | 90 | 3.73 |
| white-hot t=1.2 | 31.2 | 1.13% | 81 | 1.70 |
| white-hot t=2.9 | 100 | 0.00% | 0 | 0.00 |
| white-hot t=4.5 | 100 | 0.00% | 0 | 0.00 |
| wide-fan t=0 | 100 | 0.00% | 0 | 0.00 |
| wide-fan t=0.12 | 96.3 | 0.22% | 196 | 0.19 |
| wide-fan t=0.3 | 90.4 | 0.62% | 246 | 0.42 |
| wide-fan t=0.65 | 29.7 | 1.23% | 249 | 0.49 |
| wide-fan t=1.2 | 36.3 | 1.29% | 224 | 0.10 |
| wide-fan t=2.9 | 100 | 0.00% | 0 | 0.00 |
| wide-fan t=4.5 | 100 | 0.00% | 0 | 0.00 |

| Control | Min headline | Caught |
|---|---|---|
| cold-embers | 27.8 | yes |
| extinguished | 31.4 | yes |
| rising-high | 0 | yes |
| short-lived | 31.4 | yes |
| white-hot | 15.4 | yes |
| wide-fan | 29.7 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 14 distinct frames before settleAt=4.5s; attract playback may replay afterwards; demo: 14 distinct frames before settleAt=4.5s; attract playback may replay afterwards |
| responds | pass | runtime: px: pixels change at t=0.12; py: pixels change at t=0.12; demo: px: pixels change at t=0.12; py: pixels change at t=0.12 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.000, no white or black flash; demo: 21 startup screenshots; poster luminance 0.078, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 17 distinct frames before settleAt=4.5s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 9 knobs change pixels across their ranges (default endpoints excluded) |
