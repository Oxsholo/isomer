# shallows: parity

**PASS: min headline 100 >= 95, and 2 wrong-knob controls caught.**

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

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| accent-replaced t=0 | 0 | 21.47% | 85 | 24.36 |
| accent-replaced t=0.5 | 0 | 21.65% | 85 | 25.17 |
| accent-replaced t=1 | 0 | 21.47% | 85 | 26.01 |
| accent-replaced t=2 | 0 | 21.75% | 85 | 26.25 |
| accent-replaced t=4 | 0 | 22.48% | 85 | 24.24 |
| tilted t=0 | 0 | 37.50% | 206 | 6.38 |
| tilted t=0.5 | 0 | 38.38% | 214 | 7.80 |
| tilted t=1 | 0 | 39.25% | 207 | 10.82 |
| tilted t=2 | 0 | 41.50% | 226 | 14.09 |
| tilted t=4 | 0 | 42.72% | 225 | 16.17 |

| Control | Min headline | Caught |
|---|---|---|
| accent-replaced | 0 | yes |
| tilted | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.107, no white or black flash; demo: 21 startup screenshots; poster luminance 0.135, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 6 knobs change pixels across their ranges (default endpoints excluded) |
