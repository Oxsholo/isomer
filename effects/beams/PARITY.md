# beams: parity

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
| base t=0.5 | 100 | 0.00% | 1 | 0.00 |
| base t=1 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=8 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| daylight t=0 | 0 | 93.18% | 189 | 66.70 |
| daylight t=0.5 | 0 | 93.08% | 189 | 66.70 |
| daylight t=1 | 0 | 92.98% | 189 | 66.67 |
| daylight t=2 | 0 | 92.96% | 189 | 66.70 |
| daylight t=4 | 0 | 92.89% | 189 | 66.70 |
| daylight t=8 | 0 | 92.17% | 189 | 66.63 |
| two-lights t=0 | 0 | 21.18% | 216 | 21.69 |
| two-lights t=0.5 | 0 | 21.07% | 216 | 21.78 |
| two-lights t=1 | 0 | 21.02% | 217 | 21.89 |
| two-lights t=2 | 0 | 21.09% | 225 | 22.11 |
| two-lights t=4 | 0 | 21.38% | 223 | 22.48 |
| two-lights t=8 | 0 | 20.54% | 198 | 22.50 |
| dense-haze t=0 | 17.1 | 1.62% | 48 | 3.83 |
| dense-haze t=0.5 | 18.6 | 1.49% | 48 | 3.82 |
| dense-haze t=1 | 19.7 | 1.39% | 48 | 3.79 |
| dense-haze t=2 | 20.8 | 1.29% | 47 | 3.79 |
| dense-haze t=4 | 20 | 1.31% | 46 | 3.86 |
| dense-haze t=8 | 15.9 | 1.52% | 46 | 3.86 |
| white-cones t=0 | 0 | 62.36% | 179 | 29.10 |
| white-cones t=0.5 | 0 | 61.96% | 183 | 28.74 |
| white-cones t=1 | 0 | 61.40% | 180 | 28.38 |
| white-cones t=2 | 0 | 60.12% | 189 | 27.63 |
| white-cones t=4 | 0 | 56.63% | 191 | 26.20 |
| white-cones t=8 | 0 | 55.81% | 168 | 26.05 |
| upright-lights t=0 | 0 | 48.16% | 227 | 19.37 |
| upright-lights t=0.5 | 0 | 47.72% | 225 | 19.25 |
| upright-lights t=1 | 0 | 47.31% | 224 | 19.11 |
| upright-lights t=2 | 0 | 46.62% | 222 | 18.73 |
| upright-lights t=4 | 0 | 44.07% | 222 | 18.06 |
| upright-lights t=8 | 0 | 44.12% | 235 | 17.46 |

| Control | Min headline | Caught |
|---|---|---|
| daylight | 0 | yes |
| two-lights | 0 | yes |
| dense-haze | 15.9 | yes |
| white-cones | 0 | yes |
| upright-lights | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.073, no white or black flash; demo: 21 startup screenshots; poster luminance 0.084, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 19 distinct frames over at least 3s (19 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
