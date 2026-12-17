# gilt: parity

**PASS: min headline 100 >= 95, and 4 wrong-knob controls caught.**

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
| leaf-doubled t=0 | 31.3 | 1.34% | 149 | 0.67 |
| leaf-doubled t=2 | 30.8 | 1.34% | 148 | 0.72 |
| leaf-doubled t=4 | 30.3 | 1.35% | 150 | 0.77 |
| tilted t=0 | 0 | 2.76% | 190 | 9.73 |
| tilted t=2 | 0 | 2.73% | 191 | 9.75 |
| tilted t=4 | 0 | 2.72% | 193 | 9.71 |
| even-leaf t=0 | 50.4 | 1.04% | 123 | 0.64 |
| even-leaf t=2 | 50.7 | 1.01% | 120 | 0.65 |
| even-leaf t=4 | 52.6 | 1.00% | 118 | 0.68 |
| wide-window t=0 | 0 | 3.05% | 142 | 13.13 |
| wide-window t=2 | 0 | 3.04% | 142 | 13.10 |
| wide-window t=4 | 0 | 3.02% | 142 | 13.06 |

| Control | Min headline | Caught |
|---|---|---|
| leaf-doubled | 30.3 | yes |
| tilted | 0 | yes |
| even-leaf | 50.4 | yes |
| wide-window | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 19 distinct frames over at least 3s (19 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: image: image replacement changes pixels; original asset restored; tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.017, no white or black flash; demo: 21 startup screenshots; poster luminance 0.055, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
