# paperfall: parity

**PASS: min headline 100 >= 95, and 3 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 0 | 0.00 |
| base t=0.12 | 100 | 0.00% | 17 | 0.00 |
| base t=0.4 | 100 | 0.00% | 16 | 0.00 |
| base t=0.85 | 100 | 0.00% | 11 | 0.00 |
| base t=1.6 | 100 | 0.00% | 4 | 0.00 |
| base t=2.8 | 100 | 0.00% | 7 | 0.00 |
| base t=6 | 100 | 0.00% | 0 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| cream-paper t=0 | 100 | 0.00% | 0 | 0.00 |
| cream-paper t=0.12 | 88 | 0.41% | 65 | 0.98 |
| cream-paper t=0.4 | 17.3 | 0.94% | 76 | 3.92 |
| cream-paper t=0.85 | 25.2 | 1.02% | 76 | 1.58 |
| cream-paper t=1.6 | 74.1 | 0.79% | 75 | 0.75 |
| cream-paper t=2.8 | 93.7 | 0.30% | 70 | 0.42 |
| cream-paper t=6 | 100 | 0.00% | 0 | 0.00 |
| broad-burst t=0 | 100 | 0.00% | 0 | 0.00 |
| broad-burst t=0.12 | 80.9 | 0.56% | 255 | 1.69 |
| broad-burst t=0.4 | 0 | 1.85% | 255 | 2.29 |
| broad-burst t=0.85 | 0 | 2.08% | 255 | 1.11 |
| broad-burst t=1.6 | 0 | 1.51% | 255 | 0.72 |
| broad-burst t=2.8 | 91.6 | 0.54% | 238 | 0.37 |
| broad-burst t=6 | 100 | 0.00% | 0 | 0.00 |
| heavy-paper t=0 | 100 | 0.00% | 0 | 0.00 |
| heavy-paper t=0.12 | 97.2 | 0.21% | 235 | 0.09 |
| heavy-paper t=0.4 | 0 | 1.66% | 255 | 1.26 |
| heavy-paper t=0.85 | 0 | 2.01% | 255 | 2.21 |
| heavy-paper t=1.6 | 0 | 1.65% | 255 | 1.75 |
| heavy-paper t=2.8 | 90 | 0.30% | 238 | 0.88 |
| heavy-paper t=6 | 100 | 0.00% | 0 | 0.00 |

| Control | Min headline | Caught |
|---|---|---|
| cream-paper | 17.3 | yes |
| broad-burst | 0 | yes |
| heavy-paper | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 17 distinct frames before settleAt=6s; attract playback may replay afterwards; demo: 17 distinct frames before settleAt=6s; attract playback may replay afterwards |
| responds | pass | runtime: px: pixels change at t=0.12; py: pixels change at t=0.12; demo: px: pixels change at t=0.12; py: pixels change at t=0.12 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.000, no white or black flash; demo: 21 startup screenshots; poster luminance 0.060, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 11 distinct frames before settleAt=6s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
