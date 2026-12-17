# glitter: parity

**PASS: min headline 100 >= 95, and 3 wrong-knob controls caught.**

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
| gold-on-navy t=0 | 0 | 93.19% | 77 | 14.59 |
| gold-on-navy t=2 | 0 | 93.19% | 79 | 14.59 |
| gold-on-navy t=5 | 0 | 93.19% | 76 | 14.59 |
| density-low t=0 | 0 | 40.02% | 226 | 3.54 |
| density-low t=2 | 0 | 40.02% | 226 | 3.53 |
| density-low t=5 | 0 | 40.02% | 226 | 3.51 |
| glint-off t=0 | 82.6 | 0.38% | 53 | 0.20 |
| glint-off t=2 | 82.6 | 0.38% | 51 | 0.20 |
| glint-off t=5 | 82.7 | 0.37% | 51 | 0.20 |

| Control | Min headline | Caught |
|---|---|---|
| gold-on-navy | 0 | yes |
| density-low | 0 | yes |
| glint-off | 82.6 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.209, no white or black flash; demo: 21 startup screenshots; poster luminance 0.071, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
