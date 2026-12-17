# carbon: parity

**PASS: min headline 100 >= 95, and 5 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 124 | 0.00 |
| base t=2 | 100 | 0.00% | 126 | 0.00 |
| base t=5 | 100 | 0.00% | 132 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| blue-carbon t=0 | 0 | 38.27% | 127 | 9.62 |
| blue-carbon t=2 | 0 | 38.25% | 129 | 9.69 |
| blue-carbon t=5 | 0 | 38.64% | 134 | 9.70 |
| coarse-weave t=0 | 0 | 63.26% | 197 | 0.75 |
| coarse-weave t=2 | 0 | 63.06% | 197 | 0.67 |
| coarse-weave t=5 | 0 | 63.65% | 200 | 0.69 |
| flat-print t=0 | 0 | 50.69% | 153 | 13.92 |
| flat-print t=2 | 0 | 50.19% | 148 | 13.75 |
| flat-print t=5 | 0 | 51.04% | 150 | 13.42 |
| diagonal t=0 | 0 | 60.69% | 199 | 4.04 |
| diagonal t=2 | 0 | 60.68% | 197 | 4.06 |
| diagonal t=5 | 0 | 61.48% | 196 | 4.08 |
| tilted t=0 | 0 | 72.10% | 246 | 35.82 |
| tilted t=2 | 0 | 71.69% | 247 | 35.60 |
| tilted t=5 | 0 | 72.67% | 248 | 35.70 |

| Control | Min headline | Caught |
|---|---|---|
| blue-carbon | 0 | yes |
| coarse-weave | 0 | yes |
| flat-print | 0 | yes |
| diagonal | 0 | yes |
| tilted | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.337, no white or black flash; demo: 21 startup screenshots; poster luminance 0.080, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 13 knobs change pixels across their ranges (default endpoints excluded) |
