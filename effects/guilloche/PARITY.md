# guilloche: parity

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
| basket t=0 | 89.3 | 0.00% | 12 | 0.09 |
| basket t=0.5 | 89.3 | 0.00% | 12 | 0.08 |
| basket t=1 | 89.3 | 0.00% | 12 | 0.08 |
| basket t=2 | 89.4 | 0.00% | 11 | 0.08 |
| basket t=4 | 91.4 | 0.00% | 11 | 0.07 |
| tilted t=0 | 0 | 4.42% | 94 | 3.23 |
| tilted t=0.5 | 0 | 4.41% | 94 | 3.22 |
| tilted t=1 | 0 | 4.41% | 94 | 3.21 |
| tilted t=2 | 0 | 4.42% | 94 | 3.20 |
| tilted t=4 | 0 | 4.45% | 95 | 3.20 |

| Control | Min headline | Caught |
|---|---|---|
| basket | 89.3 | yes |
| tilted | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.070, no white or black flash; demo: 21 startup screenshots; poster luminance 0.045, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 6 knobs change pixels across their ranges (default endpoints excluded) |
