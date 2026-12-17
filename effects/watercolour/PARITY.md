# watercolour: parity

**PASS: min headline 100 >= 95, and 6 wrong-knob controls caught.**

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
| base t=0.35 | 100 | 0.00% | 1 | 0.00 |
| base t=0.75 | 100 | 0.00% | 1 | 0.00 |
| base t=1.3 | 100 | 0.00% | 1 | 0.00 |
| base t=2.6 | 100 | 0.00% | 1 | 0.00 |
| base t=4.5 | 100 | 0.00% | 1 | 0.00 |
| base t=7 | 100 | 0.00% | 1 | 0.00 |
| base t=11 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| rose-madder t=0 | 100 | 0.00% | 1 | 0.00 |
| rose-madder t=0.18 | 100 | 0.00% | 1 | 0.00 |
| rose-madder t=0.35 | 99.4 | 0.00% | 29 | 0.07 |
| rose-madder t=0.75 | 68.9 | 0.57% | 85 | 3.17 |
| rose-madder t=1.3 | 0 | 1.64% | 87 | 8.94 |
| rose-madder t=2.6 | 0 | 1.80% | 93 | 9.51 |
| rose-madder t=4.5 | 0 | 1.76% | 93 | 9.08 |
| rose-madder t=7 | 0 | 1.76% | 93 | 9.08 |
| rose-madder t=11 | 0 | 1.76% | 93 | 9.08 |
| pigment-swap t=0 | 100 | 0.00% | 1 | 0.00 |
| pigment-swap t=0.18 | 100 | 0.00% | 1 | 0.00 |
| pigment-swap t=0.35 | 99.8 | 0.00% | 6 | 0.02 |
| pigment-swap t=0.75 | 94.8 | 0.00% | 23 | 0.65 |
| pigment-swap t=1.3 | 82.4 | 0.00% | 27 | 1.45 |
| pigment-swap t=2.6 | 80.3 | 0.00% | 29 | 1.47 |
| pigment-swap t=4.5 | 82.8 | 0.00% | 29 | 1.40 |
| pigment-swap t=7 | 82.8 | 0.00% | 29 | 1.40 |
| pigment-swap t=11 | 82.8 | 0.00% | 29 | 1.40 |
| edge-ring-off t=0 | 100 | 0.00% | 1 | 0.00 |
| edge-ring-off t=0.18 | 100 | 0.00% | 1 | 0.00 |
| edge-ring-off t=0.35 | 100 | 0.00% | 4 | 0.00 |
| edge-ring-off t=0.75 | 99.4 | 0.00% | 13 | 0.08 |
| edge-ring-off t=1.3 | 96.5 | 0.18% | 35 | 0.22 |
| edge-ring-off t=2.6 | 84.9 | 0.77% | 105 | 0.93 |
| edge-ring-off t=4.5 | 82.8 | 0.82% | 119 | 1.12 |
| edge-ring-off t=7 | 82.8 | 0.82% | 119 | 1.12 |
| edge-ring-off t=11 | 82.8 | 0.82% | 119 | 1.12 |
| bleed-large t=0 | 100 | 0.00% | 1 | 0.00 |
| bleed-large t=0.18 | 100 | 0.00% | 1 | 0.00 |
| bleed-large t=0.35 | 100 | 0.00% | 2 | 0.00 |
| bleed-large t=0.75 | 97.7 | 0.04% | 24 | 0.24 |
| bleed-large t=1.3 | 59.1 | 0.86% | 31 | 0.78 |
| bleed-large t=2.6 | 59.1 | 0.87% | 31 | 0.78 |
| bleed-large t=4.5 | 59.1 | 0.87% | 31 | 0.78 |
| bleed-large t=7 | 59.1 | 0.87% | 31 | 0.78 |
| bleed-large t=11 | 59.1 | 0.87% | 31 | 0.78 |
| smooth-wash t=0 | 100 | 0.00% | 1 | 0.00 |
| smooth-wash t=0.18 | 100 | 0.00% | 1 | 0.00 |
| smooth-wash t=0.35 | 100 | 0.00% | 12 | 0.00 |
| smooth-wash t=0.75 | 97.7 | 0.18% | 43 | 0.06 |
| smooth-wash t=1.3 | 71.6 | 0.76% | 49 | 0.36 |
| smooth-wash t=2.6 | 63.6 | 0.90% | 57 | 0.42 |
| smooth-wash t=4.5 | 63.7 | 0.88% | 62 | 0.45 |
| smooth-wash t=7 | 63.7 | 0.88% | 62 | 0.45 |
| smooth-wash t=11 | 63.7 | 0.88% | 62 | 0.45 |
| slow-flow t=0 | 100 | 0.00% | 1 | 0.00 |
| slow-flow t=0.18 | 100 | 0.00% | 1 | 0.00 |
| slow-flow t=0.35 | 99.6 | 0.01% | 46 | 0.04 |
| slow-flow t=0.75 | 79 | 0.66% | 174 | 1.81 |
| slow-flow t=1.3 | 0 | 1.72% | 175 | 4.52 |
| slow-flow t=2.6 | 63.3 | 0.73% | 164 | 1.42 |
| slow-flow t=4.5 | 98.6 | 0.03% | 30 | 0.13 |
| slow-flow t=7 | 100 | 0.00% | 1 | 0.00 |
| slow-flow t=11 | 100 | 0.00% | 1 | 0.00 |

| Control | Min headline | Caught |
|---|---|---|
| rose-madder | 0 | yes |
| pigment-swap | 80.3 | yes |
| edge-ring-off | 82.8 | yes |
| bleed-large | 59.1 | yes |
| smooth-wash | 63.6 | yes |
| slow-flow | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 21 distinct frames before settleAt=11s; attract playback may replay afterwards; demo: 21 distinct frames before settleAt=11s; attract playback may replay afterwards |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; demo: image: image replacement changes pixels; original asset restored |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.929, no white or black flash; demo: 21 startup screenshots; poster luminance 0.464, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 23 distinct frames before settleAt=11s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 14 knobs change pixels across their ranges (default endpoints excluded) |
