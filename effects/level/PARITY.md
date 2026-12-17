# level: parity

**PASS: min headline 99.9 >= 95, and 9 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 99.9, mean 99.9)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 99.9 | 0.00% | 2 | 0.01 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| tilt-right t=0 | 0 | 2.74% | 204 | 8.88 |
| tilt-left t=0 | 0 | 2.52% | 204 | 6.61 |
| low-fill t=0 | 0 | 3.99% | 204 | 11.92 |
| slosh-start t=0 | 0 | 2.73% | 204 | 8.88 |
| slosh-early t=0 | 0 | 2.59% | 204 | 8.76 |
| fresh-slosh t=0 | 0 | 2.75% | 204 | 8.88 |
| slosh-return t=0 | 0 | 2.73% | 204 | 8.88 |
| slosh-settled t=0 | 0 | 2.74% | 204 | 8.88 |
| heavy-slosh t=0 | 0 | 2.68% | 204 | 8.82 |

| Control | Min headline | Caught |
|---|---|---|
| tilt-right | 0 | yes |
| tilt-left | 0 | yes |
| low-fill | 0 | yes |
| slosh-start | 0 | yes |
| slosh-early | 0 | yes |
| fresh-slosh | 0 | yes |
| slosh-return | 0 | yes |
| slosh-settled | 0 | yes |
| heavy-slosh | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; tiltX: pixels change at t=0; tiltY: pixels change at t=0; moveT: pixels change (fixture slosh-start) at t=0; demo: image: image replacement changes pixels; original asset restored; tiltX: pixels change at t=0; tiltY: pixels change at t=0; moveT: pixels change (fixture slosh-start) at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.027, no white or black flash; demo: 21 startup screenshots; poster luminance 0.055, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: input: tiltX: pixels change at t=0; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 5 knobs change pixels across their ranges (default endpoints excluded) |
