# inkdrop: parity

**PASS: min headline 100 >= 95, and 5 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 0 | 0.00 |
| base t=0.45 | 100 | 0.00% | 1 | 0.00 |
| base t=0.9 | 100 | 0.00% | 2 | 0.00 |
| base t=1.4 | 100 | 0.00% | 2 | 0.00 |
| base t=2.5 | 100 | 0.00% | 2 | 0.00 |
| base t=4.2 | 100 | 0.00% | 2 | 0.00 |
| base t=5.55 | 100 | 0.00% | 0 | 0.00 |
| base t=5.6 | 100 | 0.00% | 0 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| amber-ink t=0 | 100 | 0.00% | 0 | 0.00 |
| amber-ink t=0.45 | 96.2 | 0.07% | 130 | 0.39 |
| amber-ink t=0.9 | 96.6 | 0.11% | 115 | 0.29 |
| amber-ink t=1.4 | 70.8 | 0.62% | 103 | 2.87 |
| amber-ink t=2.5 | 0 | 1.92% | 103 | 11.67 |
| amber-ink t=4.2 | 0 | 2.63% | 89 | 6.49 |
| amber-ink t=5.55 | 100 | 0.00% | 0 | 0.00 |
| amber-ink t=5.6 | 100 | 0.00% | 0 | 0.00 |
| wide-bloom t=0 | 100 | 0.00% | 0 | 0.00 |
| wide-bloom t=0.45 | 100 | 0.00% | 1 | 0.00 |
| wide-bloom t=0.9 | 99.1 | 0.03% | 31 | 0.07 |
| wide-bloom t=1.4 | 34.7 | 0.92% | 49 | 1.50 |
| wide-bloom t=2.5 | 0 | 2.80% | 49 | 6.46 |
| wide-bloom t=4.2 | 40.9 | 0.71% | 37 | 2.00 |
| wide-bloom t=5.55 | 100 | 0.00% | 0 | 0.00 |
| wide-bloom t=5.6 | 100 | 0.00% | 0 | 0.00 |
| slow-drop t=0 | 100 | 0.00% | 0 | 0.00 |
| slow-drop t=0.45 | 98 | 0.11% | 63 | 0.12 |
| slow-drop t=0.9 | 97.6 | 0.14% | 63 | 0.13 |
| slow-drop t=1.4 | 87.5 | 0.57% | 50 | 0.84 |
| slow-drop t=2.5 | 24.8 | 1.16% | 49 | 1.45 |
| slow-drop t=4.2 | 33.8 | 1.16% | 50 | 1.07 |
| slow-drop t=5.55 | 0 | 1.88% | 49 | 2.90 |
| slow-drop t=5.6 | 0 | 1.85% | 49 | 2.86 |
| river-current t=0 | 100 | 0.00% | 0 | 0.00 |
| river-current t=0.45 | 100 | 0.00% | 1 | 0.00 |
| river-current t=0.9 | 100 | 0.00% | 3 | 0.00 |
| river-current t=1.4 | 95 | 0.24% | 46 | 0.34 |
| river-current t=2.5 | 21 | 1.18% | 49 | 2.15 |
| river-current t=4.2 | 36.5 | 1.07% | 43 | 1.60 |
| river-current t=5.55 | 100 | 0.00% | 0 | 0.00 |
| river-current t=5.6 | 100 | 0.00% | 0 | 0.00 |
| narrow-plume t=0 | 100 | 0.00% | 0 | 0.00 |
| narrow-plume t=0.45 | 100 | 0.00% | 1 | 0.00 |
| narrow-plume t=0.9 | 100 | 0.00% | 11 | 0.00 |
| narrow-plume t=1.4 | 96.1 | 0.19% | 46 | 0.24 |
| narrow-plume t=2.5 | 58.3 | 0.72% | 47 | 0.82 |
| narrow-plume t=4.2 | 68.4 | 0.32% | 36 | 0.31 |
| narrow-plume t=5.55 | 100 | 0.00% | 0 | 0.00 |
| narrow-plume t=5.6 | 100 | 0.00% | 0 | 0.00 |

| Control | Min headline | Caught |
|---|---|---|
| amber-ink | 0 | yes |
| wide-bloom | 0 | yes |
| slow-drop | 0 | yes |
| river-current | 21 | yes |
| narrow-plume | 58.3 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.001, no white or black flash; demo: 21 startup screenshots; poster luminance 0.564, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 19 distinct frames over at least 3s (19 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
