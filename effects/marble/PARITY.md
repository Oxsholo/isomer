# marble: parity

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
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=5 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| vein-replaced t=0 | 0 | 4.45% | 135 | 7.68 |
| vein-replaced t=2 | 0 | 4.44% | 135 | 7.63 |
| vein-replaced t=5 | 0 | 4.49% | 135 | 7.75 |
| carrara t=0 | 0 | 88.43% | 213 | 79.99 |
| carrara t=2 | 0 | 88.36% | 213 | 79.21 |
| carrara t=5 | 0 | 88.08% | 213 | 79.22 |
| larger-veins t=0 | 0 | 9.05% | 194 | 6.81 |
| larger-veins t=2 | 0 | 9.05% | 194 | 6.78 |
| larger-veins t=5 | 0 | 9.22% | 194 | 6.86 |
| tilted t=0 | 0 | 73.87% | 124 | 18.59 |
| tilted t=2 | 0 | 75.61% | 126 | 18.26 |
| tilted t=5 | 0 | 74.38% | 127 | 21.93 |

| Control | Min headline | Caught |
|---|---|---|
| vein-replaced | 0 | yes |
| carrara | 0 | yes |
| larger-veins | 0 | yes |
| tilted | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.229, no white or black flash; demo: 21 startup screenshots; poster luminance 0.097, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 13 knobs change pixels across their ranges (default endpoints excluded) |
