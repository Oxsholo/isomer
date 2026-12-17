# crackle: parity

**PASS: min headline 99.9 >= 95, and 6 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 99.9, mean 99.9)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 99.9 | 0.00% | 47 | 0.01 |
| base t=2 | 99.9 | 0.00% | 40 | 0.01 |
| base t=5 | 99.9 | 0.00% | 33 | 0.01 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| cream-glaze t=0 | 0 | 95.58% | 166 | 40.19 |
| cream-glaze t=2 | 0 | 95.62% | 166 | 40.01 |
| cream-glaze t=5 | 0 | 95.70% | 166 | 40.18 |
| dense-crazing t=0 | 0 | 9.59% | 224 | 0.98 |
| dense-crazing t=2 | 0 | 9.62% | 222 | 0.99 |
| dense-crazing t=5 | 0 | 9.85% | 219 | 1.07 |
| satin t=0 | 0 | 10.28% | 125 | 21.19 |
| satin t=2 | 0 | 10.21% | 125 | 22.52 |
| satin t=5 | 0 | 10.28% | 125 | 24.25 |
| tilted t=0 | 0 | 73.38% | 244 | 50.66 |
| tilted t=2 | 0 | 70.89% | 243 | 53.64 |
| tilted t=5 | 0 | 73.07% | 243 | 57.53 |
| deep-stained-cracks t=0 | 45 | 1.53% | 48 | 0.97 |
| deep-stained-cracks t=2 | 45.1 | 1.53% | 41 | 0.95 |
| deep-stained-cracks t=5 | 44.6 | 1.57% | 37 | 0.96 |
| high-lamp-lit-room t=0 | 0 | 73.93% | 195 | 28.13 |
| high-lamp-lit-room t=2 | 0 | 74.88% | 197 | 29.17 |
| high-lamp-lit-room t=5 | 0 | 74.33% | 196 | 29.38 |

| Control | Min headline | Caught |
|---|---|---|
| cream-glaze | 0 | yes |
| dense-crazing | 0 | yes |
| satin | 0 | yes |
| tilted | 0 | yes |
| deep-stained-cracks | 44.6 | yes |
| high-lamp-lit-room | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.347, no white or black flash; demo: 21 startup screenshots; poster luminance 0.151, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 13 distinct frames over at least 3s (13 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
