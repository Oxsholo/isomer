# obsidian: parity

**PASS: min headline 99.8 >= 95, and 4 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 99.8, mean 99.8)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 99.8 | 0.00% | 1 | 0.02 |
| base t=2 | 99.9 | 0.00% | 1 | 0.02 |
| base t=5 | 99.8 | 0.00% | 1 | 0.02 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| tint-replaced t=0 | 0 | 8.84% | 32 | 10.64 |
| tint-replaced t=2 | 0 | 10.66% | 32 | 10.78 |
| tint-replaced t=5 | 0 | 10.60% | 32 | 10.97 |
| no-reflection t=0 | 0 | 36.20% | 77 | 20.34 |
| no-reflection t=2 | 0 | 32.79% | 77 | 19.64 |
| no-reflection t=5 | 0 | 34.22% | 78 | 20.52 |
| fewer-ripples t=0 | 0 | 3.95% | 216 | 2.96 |
| fewer-ripples t=2 | 0 | 2.89% | 214 | 3.04 |
| fewer-ripples t=5 | 0 | 3.55% | 217 | 3.36 |
| tilted t=0 | 0 | 40.85% | 184 | 20.14 |
| tilted t=2 | 0 | 37.49% | 184 | 19.30 |
| tilted t=5 | 0 | 39.22% | 196 | 20.10 |

| Control | Min headline | Caught |
|---|---|---|
| tint-replaced | 0 | yes |
| no-reflection | 0 | yes |
| fewer-ripples | 0 | yes |
| tilted | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.131, no white or black flash; demo: 21 startup screenshots; poster luminance 0.061, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 14 distinct frames over at least 3s (14 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
