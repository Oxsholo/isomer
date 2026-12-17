# fireflies: parity

**PASS: min headline 100 >= 95, and 4 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 4 | 0.00 |
| base t=3 | 100 | 0.00% | 9 | 0.00 |
| base t=6 | 100 | 0.00% | 1 | 0.00 |
| base t=11 | 100 | 0.00% | 3 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| firefly-replaced t=0 | 0 | 1.59% | 94 | 5.25 |
| firefly-replaced t=3 | 0 | 1.63% | 94 | 5.49 |
| firefly-replaced t=6 | 0 | 1.92% | 94 | 7.08 |
| firefly-replaced t=11 | 0 | 1.64% | 95 | 3.93 |
| fewer t=0 | 0 | 2.22% | 228 | 4.42 |
| fewer t=3 | 0 | 1.97% | 228 | 2.68 |
| fewer t=6 | 0 | 2.35% | 227 | 4.77 |
| fewer t=11 | 0 | 2.18% | 215 | 2.88 |
| taller-grass t=0 | 0 | 6.82% | 174 | 3.58 |
| taller-grass t=3 | 0 | 6.84% | 199 | 3.17 |
| taller-grass t=6 | 0 | 6.99% | 212 | 3.56 |
| taller-grass t=11 | 0 | 6.70% | 199 | 3.75 |
| tilted t=0 | 0 | 8.72% | 228 | 2.34 |
| tilted t=3 | 0 | 8.81% | 226 | 1.23 |
| tilted t=6 | 0 | 10.38% | 226 | 1.31 |
| tilted t=11 | 0 | 9.18% | 230 | 1.29 |

| Control | Min headline | Caught |
|---|---|---|
| firefly-replaced | 0 | yes |
| fewer | 0 | yes |
| taller-grass | 0 | yes |
| tilted | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 7 distinct frames over at least 3s (7 samples); expected at least 3; demo: 7 distinct frames over at least 3s (7 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.059, no white or black flash; demo: 21 startup screenshots; poster luminance 0.121, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 8 distinct frames over at least 3s (8 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
