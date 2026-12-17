# filament: parity

**PASS: min headline 100 >= 95, and 5 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 2 | 0.00 |
| base t=0.1 | 100 | 0.00% | 2 | 0.00 |
| base t=0.25 | 100 | 0.00% | 2 | 0.00 |
| base t=0.5 | 100 | 0.00% | 2 | 0.00 |
| base t=1.2 | 100 | 0.00% | 2 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| slow-warmup t=0 | 100 | 0.00% | 2 | 0.00 |
| slow-warmup t=0.1 | 99.9 | 0.00% | 4 | 0.01 |
| slow-warmup t=0.25 | 98.2 | 0.02% | 64 | 0.20 |
| slow-warmup t=0.5 | 92.8 | 0.30% | 231 | 0.53 |
| slow-warmup t=1.2 | 100 | 0.00% | 2 | 0.00 |
| cold-glow t=0 | 100 | 0.00% | 2 | 0.00 |
| cold-glow t=0.1 | 100 | 0.00% | 2 | 0.01 |
| cold-glow t=0.25 | 98.8 | 0.01% | 33 | 0.14 |
| cold-glow t=0.5 | 94.8 | 0.04% | 111 | 0.60 |
| cold-glow t=1.2 | 94.8 | 0.04% | 111 | 0.60 |
| off t=0 | 91.2 | 0.38% | 246 | 0.62 |
| off t=0.1 | 94.3 | 0.25% | 221 | 0.40 |
| off t=0.25 | 97 | 0.13% | 107 | 0.23 |
| off t=0.5 | 91.2 | 0.38% | 246 | 0.62 |
| off t=1.2 | 91.2 | 0.38% | 246 | 0.62 |
| grey-track t=0 | 89.2 | 0.56% | 144 | 0.65 |
| grey-track t=0.1 | 90.1 | 0.56% | 142 | 0.54 |
| grey-track t=0.25 | 89.2 | 0.56% | 140 | 0.65 |
| grey-track t=0.5 | 89.3 | 0.55% | 135 | 0.65 |
| grey-track t=1.2 | 89.3 | 0.55% | 129 | 0.65 |
| bouncy-white t=0 | 100 | 0.00% | 2 | 0.00 |
| bouncy-white t=0.1 | 99.5 | 0.03% | 107 | 0.03 |
| bouncy-white t=0.25 | 99.3 | 0.01% | 58 | 0.07 |
| bouncy-white t=0.5 | 93.4 | 0.07% | 214 | 0.73 |
| bouncy-white t=1.2 | 93.7 | 0.05% | 128 | 0.73 |

| Control | Min headline | Caught |
|---|---|---|
| slow-warmup | 92.8 | yes |
| cold-glow | 94.8 | yes |
| off | 91.2 | yes |
| grey-track | 89.2 | yes |
| bouncy-white | 93.4 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 11 distinct frames before settleAt=3s; attract playback may replay afterwards; demo: 12 distinct frames before settleAt=3s; attract playback may replay afterwards |
| responds | pass | runtime: on: pixels change; demo: on: pixels change |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.001, no white or black flash; demo: 21 startup screenshots; poster luminance 0.051, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 12 distinct frames before settleAt=3s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 9 knobs change pixels across their ranges (default endpoints excluded) |
