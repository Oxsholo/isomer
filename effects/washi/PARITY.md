# washi: parity

**PASS: min headline 99.8 >= 95, and 7 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 99.8, mean 99.9)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 99.9 | 0.00% | 1 | 0.02 |
| base t=1 | 99.8 | 0.00% | 1 | 0.02 |
| base t=3 | 99.9 | 0.00% | 1 | 0.02 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| indigo-paper t=0 | 0 | 96.14% | 111 | 31.67 |
| indigo-paper t=1 | 0 | 96.14% | 111 | 31.66 |
| indigo-paper t=3 | 0 | 96.14% | 111 | 31.69 |
| cool-lamp t=0 | 0 | 96.10% | 51 | 19.95 |
| cool-lamp t=1 | 0 | 96.09% | 51 | 20.01 |
| cool-lamp t=3 | 0 | 96.09% | 51 | 19.85 |
| tissue-thin t=0 | 0 | 86.52% | 61 | 11.70 |
| tissue-thin t=1 | 0 | 84.92% | 61 | 11.70 |
| tissue-thin t=3 | 0 | 88.78% | 61 | 11.68 |
| no-fibres t=0 | 52.9 | 1.62% | 207 | 0.11 |
| no-fibres t=1 | 53 | 1.61% | 208 | 0.11 |
| no-fibres t=3 | 52.8 | 1.63% | 206 | 0.12 |
| long-kozo t=0 | 31 | 3.15% | 208 | 0.19 |
| long-kozo t=1 | 31.2 | 3.12% | 209 | 0.19 |
| long-kozo t=3 | 30.8 | 3.17% | 207 | 0.19 |
| cut-edge t=0 | 0 | 4.77% | 255 | 3.00 |
| cut-edge t=1 | 0 | 4.76% | 255 | 3.01 |
| cut-edge t=3 | 0 | 4.77% | 255 | 2.98 |
| pointer-low-left t=0 | 0 | 79.32% | 54 | 11.24 |
| pointer-low-left t=1 | 0 | 79.11% | 54 | 11.20 |
| pointer-low-left t=3 | 0 | 79.55% | 54 | 11.29 |

| Control | Min headline | Caught |
|---|---|---|
| indigo-paper | 0 | yes |
| cool-lamp | 0 | yes |
| tissue-thin | 0 | yes |
| no-fibres | 52.8 | yes |
| long-kozo | 30.8 | yes |
| cut-edge | 0 | yes |
| pointer-low-left | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 14 distinct frames over at least 3s (14 samples); expected at least 3; demo: 13 distinct frames over at least 3s (13 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; demo: px: pixels change; py: pixels change |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.727, no white or black flash; demo: 21 startup screenshots; poster luminance 0.345, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 8 distinct frames over at least 3s (8 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
