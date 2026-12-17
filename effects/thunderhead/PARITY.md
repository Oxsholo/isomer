# thunderhead: parity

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
| base t=1.64 | 100 | 0.00% | 1 | 0.00 |
| base t=1.88 | 100 | 0.00% | 1 | 0.00 |
| base t=2.3 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=7.7 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| warm-flash t=0 | 100 | 0.00% | 1 | 0.00 |
| warm-flash t=1.64 | 0 | 22.88% | 75 | 22.58 |
| warm-flash t=1.88 | 0 | 16.77% | 64 | 19.33 |
| warm-flash t=2.3 | 82 | 0.00% | 5 | 1.75 |
| warm-flash t=4 | 100 | 0.00% | 1 | 0.00 |
| warm-flash t=7.7 | 0 | 0.88% | 35 | 12.62 |
| daylight t=0 | 0 | 99.44% | 200 | 56.13 |
| daylight t=1.64 | 0 | 99.39% | 200 | 57.73 |
| daylight t=1.88 | 0 | 99.69% | 200 | 56.28 |
| daylight t=2.3 | 0 | 99.48% | 199 | 55.92 |
| daylight t=4 | 0 | 99.43% | 199 | 55.90 |
| daylight t=7.7 | 0 | 99.64% | 199 | 57.23 |
| deep-billows t=0 | 34.8 | 1.76% | 26 | 1.70 |
| deep-billows t=1.64 | 0 | 26.97% | 197 | 11.96 |
| deep-billows t=1.88 | 0 | 23.55% | 161 | 11.68 |
| deep-billows t=2.3 | 45.6 | 1.21% | 23 | 1.52 |
| deep-billows t=4 | 32.8 | 1.92% | 26 | 1.75 |
| deep-billows t=7.7 | 0 | 14.65% | 82 | 6.03 |
| no-bolt t=0 | 100 | 0.00% | 1 | 0.00 |
| no-bolt t=1.64 | 66.4 | 0.43% | 244 | 2.17 |
| no-bolt t=1.88 | 100 | 0.00% | 1 | 0.00 |
| no-bolt t=2.3 | 100 | 0.00% | 1 | 0.00 |
| no-bolt t=4 | 100 | 0.00% | 1 | 0.00 |
| no-bolt t=7.7 | 100 | 0.00% | 1 | 0.00 |
| pointer t=0 | 84.2 | 0.00% | 12 | 0.48 |
| pointer t=1.64 | 0 | 23.16% | 242 | 4.32 |
| pointer t=1.88 | 0 | 17.60% | 119 | 3.25 |
| pointer t=2.3 | 85.5 | 0.00% | 14 | 0.56 |
| pointer t=4 | 85.8 | 0.00% | 13 | 0.53 |
| pointer t=7.7 | 0 | 8.10% | 64 | 2.38 |

| Control | Min headline | Caught |
|---|---|---|
| warm-flash | 0 | yes |
| daylight | 0 | yes |
| deep-billows | 0 | yes |
| no-bolt | 66.4 | yes |
| pointer | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 13 distinct frames over at least 3s (13 samples); expected at least 3; demo: 13 distinct frames over at least 3s (13 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; demo: px: pixels change; py: pixels change |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.259, no white or black flash; demo: 21 startup screenshots; poster luminance 0.231, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 13 distinct frames over at least 3s (13 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
