# rainpane: parity

**PASS: min headline 100 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 8 | 0.00 |
| base t=2 | 100 | 0.00% | 8 | 0.00 |
| base t=6 | 100 | 0.00% | 4 | 0.00 |
| base t=11 | 100 | 0.00% | 72 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| light-replaced t=0 | 0 | 28.36% | 163 | 31.72 |
| light-replaced t=2 | 0 | 28.08% | 163 | 31.63 |
| light-replaced t=6 | 0 | 27.98% | 164 | 31.54 |
| light-replaced t=11 | 0 | 27.67% | 164 | 31.67 |
| tilted t=0 | 0 | 29.46% | 248 | 11.09 |
| tilted t=2 | 0 | 29.39% | 248 | 10.82 |
| tilted t=6 | 0 | 29.08% | 247 | 10.59 |
| tilted t=11 | 0 | 28.76% | 248 | 9.39 |

| Control | Min headline | Caught |
|---|---|---|
| light-replaced | 0 | yes |
| tilted | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.156, no white or black flash; demo: 21 startup screenshots; poster luminance 0.130, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 6 knobs change pixels across their ranges (default endpoints excluded) |
