# origami: parity

**PASS: min headline 99.8 >= 95, and 5 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 99.8, mean 99.8)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 99.8 | 0.00% | 1 | 0.02 |
| base t=2 | 99.8 | 0.00% | 1 | 0.02 |
| base t=5 | 99.8 | 0.00% | 1 | 0.02 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| sage-paper t=0 | 0 | 73.00% | 39 | 11.25 |
| sage-paper t=2 | 0 | 72.58% | 39 | 11.25 |
| sage-paper t=5 | 0 | 72.61% | 39 | 11.25 |
| more-creases t=0 | 0 | 41.76% | 138 | 15.31 |
| more-creases t=2 | 0 | 42.44% | 138 | 14.64 |
| more-creases t=5 | 0 | 42.31% | 138 | 14.74 |
| flat-sheet t=0 | 0 | 71.98% | 127 | 14.33 |
| flat-sheet t=2 | 0 | 71.60% | 127 | 14.86 |
| flat-sheet t=5 | 0 | 71.66% | 127 | 14.77 |
| other-pattern t=0 | 0 | 70.09% | 141 | 30.88 |
| other-pattern t=2 | 0 | 74.16% | 142 | 30.58 |
| other-pattern t=5 | 0 | 73.44% | 142 | 30.63 |
| tilted t=0 | 0 | 80.58% | 128 | 27.38 |
| tilted t=2 | 0 | 81.10% | 129 | 27.68 |
| tilted t=5 | 0 | 81.47% | 130 | 28.01 |

| Control | Min headline | Caught |
|---|---|---|
| sage-paper | 0 | yes |
| more-creases | 0 | yes |
| flat-sheet | 0 | yes |
| other-pattern | 0 | yes |
| tilted | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 19 distinct frames over at least 3s (19 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.747, no white or black flash; demo: 21 startup screenshots; poster luminance 0.216, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
