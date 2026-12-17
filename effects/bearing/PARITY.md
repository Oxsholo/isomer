# bearing: parity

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
| base t=0.08 | 100 | 0.00% | 1 | 0.00 |
| base t=0.18 | 100 | 0.00% | 1 | 0.00 |
| base t=0.3 | 100 | 0.00% | 1 | 0.00 |
| base t=0.6 | 100 | 0.00% | 1 | 0.00 |
| base t=1.5 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| blue-accent t=0 | 100 | 0.00% | 1 | 0.00 |
| blue-accent t=0.08 | 65.6 | 0.55% | 135 | 3.61 |
| blue-accent t=0.18 | 42.4 | 0.58% | 183 | 6.47 |
| blue-accent t=0.3 | 42.5 | 0.58% | 183 | 6.47 |
| blue-accent t=0.6 | 43.3 | 0.58% | 182 | 6.36 |
| blue-accent t=1.5 | 43.3 | 0.58% | 182 | 6.37 |
| off t=0 | 63.7 | 0.66% | 228 | 3.72 |
| off t=0.08 | 99.2 | 0.01% | 125 | 0.09 |
| off t=0.18 | 63.1 | 0.66% | 228 | 3.79 |
| off t=0.3 | 63.2 | 0.66% | 228 | 3.78 |
| off t=0.6 | 63.7 | 0.66% | 228 | 3.72 |
| off t=1.5 | 63.7 | 0.66% | 228 | 3.72 |
| anodised-ball t=0 | 86.6 | 0.18% | 178 | 1.45 |
| anodised-ball t=0.08 | 89.7 | 0.22% | 179 | 1.01 |
| anodised-ball t=0.18 | 80 | 0.22% | 176 | 2.23 |
| anodised-ball t=0.3 | 80 | 0.22% | 179 | 2.22 |
| anodised-ball t=0.6 | 80.5 | 0.22% | 179 | 2.15 |
| anodised-ball t=1.5 | 80.5 | 0.22% | 178 | 2.16 |
| bright-groove t=0 | 99.8 | 0.00% | 12 | 0.02 |
| bright-groove t=0.08 | 88.5 | 0.34% | 122 | 1.01 |
| bright-groove t=0.18 | 82.4 | 0.37% | 121 | 1.74 |
| bright-groove t=0.3 | 82.4 | 0.37% | 121 | 1.74 |
| bright-groove t=0.6 | 82.7 | 0.37% | 121 | 1.71 |
| bright-groove t=1.5 | 82.7 | 0.37% | 121 | 1.71 |

| Control | Min headline | Caught |
|---|---|---|
| blue-accent | 42.4 | yes |
| off | 63.1 | yes |
| anodised-ball | 80 | yes |
| bright-groove | 82.4 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 10 distinct frames before settleAt=3s; attract playback may replay afterwards; demo: 10 distinct frames before settleAt=3s; attract playback may replay afterwards |
| responds | pass | runtime: on: pixels change; demo: on: pixels change |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.001, no white or black flash; demo: 21 startup screenshots; poster luminance 0.055, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 13 distinct frames before settleAt=3s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 9 knobs change pixels across their ranges (default endpoints excluded) |
