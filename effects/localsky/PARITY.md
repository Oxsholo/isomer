# localsky: parity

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
| base t=1 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=768 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| noon-not-dusk t=0 | 0 | 88.51% | 110 | 32.39 |
| noon-not-dusk t=1 | 0 | 88.55% | 112 | 32.44 |
| noon-not-dusk t=4 | 0 | 88.58% | 116 | 32.54 |
| noon-not-dusk t=768 | 0 | 87.53% | 239 | 81.23 |
| exposure-up t=0 | 0 | 74.81% | 41 | 7.50 |
| exposure-up t=1 | 0 | 74.97% | 42 | 7.51 |
| exposure-up t=4 | 0 | 75.41% | 43 | 7.52 |
| exposure-up t=768 | 62.7 | 0.00% | 12 | 2.41 |
| stars-turned t=0 | 0 | 88.65% | 244 | 49.03 |
| stars-turned t=1 | 0 | 87.96% | 243 | 48.79 |
| stars-turned t=4 | 0 | 87.92% | 243 | 48.01 |
| stars-turned t=768 | 20.2 | 1.26% | 239 | 3.90 |
| sun-left t=0 | 0 | 27.82% | 88 | 13.62 |
| sun-left t=1 | 0 | 27.68% | 89 | 13.64 |
| sun-left t=4 | 0 | 27.26% | 94 | 13.65 |
| sun-left t=768 | 100 | 0.00% | 1 | 0.00 |
| veiled-sun t=0 | 89.3 | 0.29% | 85 | 0.98 |
| veiled-sun t=1 | 88.7 | 0.29% | 86 | 1.05 |
| veiled-sun t=4 | 87.2 | 0.28% | 90 | 1.24 |
| veiled-sun t=768 | 100 | 0.00% | 1 | 0.00 |

| Control | Min headline | Caught |
|---|---|---|
| noon-not-dusk | 0 | yes |
| exposure-up | 0 | yes |
| stars-turned | 0 | yes |
| sun-left | 0 | yes |
| veiled-sun | 87.2 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime clock off: 1 distinct frames over at least 3s (17 samples); expected 1 without input; runtime clock on: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo clock off: 1 distinct frames over at least 3s (17 samples); expected 1 without input; demo clock on: 17 distinct frames over at least 3s (17 samples); expected at least 3 |
| responds | pass | runtime clock off: no declared interactive inputs; runtime clock on: no declared interactive inputs; demo clock off: no declared interactive inputs; demo clock on: no declared interactive inputs |
| flash | pass | runtime clock off: 21 startup screenshots; poster luminance 0.576, no white or black flash; runtime clock on: 21 startup screenshots; poster luminance 0.576, no white or black flash; demo clock off: 21 startup screenshots; poster luminance 0.472, no white or black flash; demo clock on: 21 startup screenshots; poster luminance 0.472, no white or black flash |
| clean | pass | runtime clock off: zero page/console/request errors; no context warning or lost context; runtime clock on: zero page/console/request errors; no context warning or lost context; demo clock off: zero page/console/request errors; no context warning or lost context; demo clock on: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: idle: 1 distinct frames over at least 3s (18 samples); expected 1 without input; input: hour: pixels change at t=0; clean: zero page/console/request errors; no context warning or lost context; plays: 13 distinct frames over at least 3s (13 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
