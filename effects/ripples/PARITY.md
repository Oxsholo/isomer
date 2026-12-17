# ripples: parity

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
| base t=0.5 | 100 | 0.00% | 1 | 0.00 |
| base t=1 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=8 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| pale-water t=0 | 0 | 91.82% | 222 | 86.12 |
| pale-water t=0.5 | 0 | 91.86% | 222 | 86.03 |
| pale-water t=1 | 0 | 91.77% | 222 | 86.11 |
| pale-water t=2 | 0 | 91.86% | 222 | 86.00 |
| pale-water t=4 | 0 | 91.64% | 222 | 85.87 |
| pale-water t=8 | 0 | 91.56% | 222 | 85.97 |
| downpour t=0 | 2.6 | 2.87% | 168 | 1.58 |
| downpour t=0.5 | 0 | 3.20% | 174 | 1.90 |
| downpour t=1 | 16.1 | 2.70% | 102 | 1.12 |
| downpour t=2 | 27.2 | 2.14% | 125 | 0.93 |
| downpour t=4 | 12.1 | 2.21% | 151 | 1.47 |
| downpour t=8 | 27 | 2.06% | 102 | 1.05 |
| pointer-drop t=0 | 92.4 | 0.30% | 68 | 0.32 |
| pointer-drop t=0.5 | 92.5 | 0.30% | 63 | 0.32 |
| pointer-drop t=1 | 92.4 | 0.30% | 69 | 0.32 |
| pointer-drop t=2 | 89.8 | 0.33% | 75 | 0.36 |
| pointer-drop t=4 | 90.2 | 0.32% | 77 | 0.33 |
| pointer-drop t=8 | 92.6 | 0.29% | 63 | 0.32 |
| old-drop t=0 | 95.4 | 0.20% | 52 | 0.32 |
| old-drop t=0.5 | 95.5 | 0.20% | 63 | 0.32 |
| old-drop t=1 | 95.4 | 0.20% | 69 | 0.32 |
| old-drop t=2 | 94.8 | 0.23% | 69 | 0.36 |
| old-drop t=4 | 95.3 | 0.20% | 62 | 0.33 |
| old-drop t=8 | 95.5 | 0.19% | 52 | 0.32 |

| Control | Min headline | Caught |
|---|---|---|
| pale-water | 0 | yes |
| downpour | 0 | yes |
| pointer-drop | 89.8 | yes |
| old-drop | 94.8 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 8 distinct frames over at least 3s (8 samples); expected at least 3; demo: 7 distinct frames over at least 3s (7 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; moveT: pixels change at t=0; demo: px: pixels change; py: pixels change; moveT: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.042, no white or black flash; demo: 21 startup screenshots; poster luminance 0.051, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 7 distinct frames over at least 3s (7 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 5 knobs change pixels across their ranges (default endpoints excluded) |
