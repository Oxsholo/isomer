# letterpress: parity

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
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| depth-doubled t=0 | 77.2 | 0.54% | 81 | 0.68 |
| depth-doubled t=2 | 77 | 0.54% | 84 | 0.69 |
| depth-doubled t=4 | 77 | 0.55% | 84 | 0.69 |
| tilted t=0 | 37.8 | 1.13% | 115 | 1.12 |
| tilted t=2 | 35.6 | 1.14% | 116 | 1.13 |
| tilted t=4 | 35.6 | 1.14% | 116 | 1.13 |

| Control | Min headline | Caught |
|---|---|---|
| depth-doubled | 77 | yes |
| tilted | 35.6 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 16 distinct frames over at least 3s (16 samples); expected at least 3; demo: 16 distinct frames over at least 3s (16 samples); expected at least 3 |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: image: image replacement changes pixels; original asset restored; tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.919, no white or black flash; demo: 21 startup screenshots; poster luminance 0.490, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 16 distinct frames over at least 3s (16 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 6 knobs change pixels across their ranges (default endpoints excluded) |
