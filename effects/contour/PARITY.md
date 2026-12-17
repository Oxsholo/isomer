# contour: parity

**PASS: min headline 100 >= 95, and 3 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=6 | 100 | 0.00% | 1 | 0.00 |
| base t=12 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| night-map t=0 | 0 | 77.04% | 230 | 69.02 |
| night-map t=2 | 0 | 77.08% | 230 | 68.85 |
| night-map t=6 | 0 | 77.11% | 231 | 68.72 |
| night-map t=12 | 0 | 77.07% | 231 | 68.51 |
| hill-shade-off t=0 | 43 | 1.47% | 19 | 2.29 |
| hill-shade-off t=2 | 43.5 | 1.44% | 19 | 2.27 |
| hill-shade-off t=6 | 44.3 | 1.41% | 18 | 2.21 |
| hill-shade-off t=12 | 45.7 | 1.34% | 17 | 2.11 |
| wide-interval t=0 | 0 | 24.07% | 137 | 2.80 |
| wide-interval t=2 | 0 | 24.09% | 137 | 2.81 |
| wide-interval t=6 | 0 | 24.09% | 137 | 2.86 |
| wide-interval t=12 | 0 | 24.11% | 137 | 2.92 |

| Control | Min headline | Caught |
|---|---|---|
| night-map | 0 | yes |
| hill-shade-off | 43 | yes |
| wide-interval | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime clock off: 1 distinct frames over at least 3s (16 samples); expected 1 without input; runtime clock on: 16 distinct frames over at least 3s (16 samples); expected at least 3; demo clock off: 1 distinct frames over at least 3s (16 samples); expected 1 without input; demo clock on: 16 distinct frames over at least 3s (16 samples); expected at least 3 |
| responds | pass | runtime clock off: image: image replacement changes pixels; original asset restored; runtime clock on: image: image replacement changes pixels; original asset restored; demo clock off: image: image replacement changes pixels; original asset restored; demo clock on: image: image replacement changes pixels; original asset restored |
| flash | pass | runtime clock off: 21 startup screenshots; poster luminance 0.855, no white or black flash; runtime clock on: 21 startup screenshots; poster luminance 0.855, no white or black flash; demo clock off: 21 startup screenshots; poster luminance 0.874, no white or black flash; demo clock on: 21 startup screenshots; poster luminance 0.874, no white or black flash |
| clean | pass | runtime clock off: zero page/console/request errors; no context warning or lost context; runtime clock on: zero page/console/request errors; no context warning or lost context; demo clock off: zero page/console/request errors; no context warning or lost context; demo clock on: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: idle: 1 distinct frames over at least 3s (16 samples); expected 1 without input; input: paper: pixels change at t=0; clean: zero page/console/request errors; no context warning or lost context; plays: 16 distinct frames over at least 3s (16 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
