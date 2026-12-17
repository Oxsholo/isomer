# glasscast: parity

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
| light-moved t=0 | 0 | 26.57% | 230 | 10.99 |
| light-moved t=0.5 | 0 | 26.58% | 230 | 11.00 |
| light-moved t=1 | 0 | 26.60% | 230 | 10.99 |
| light-moved t=2 | 0 | 26.65% | 231 | 10.94 |
| light-moved t=4 | 0 | 26.74% | 231 | 10.90 |
| light-replaced t=0 | 0 | 4.83% | 104 | 17.70 |
| light-replaced t=0.5 | 0 | 4.83% | 104 | 18.05 |
| light-replaced t=1 | 0 | 4.83% | 104 | 18.01 |
| light-replaced t=2 | 0 | 4.82% | 104 | 17.91 |
| light-replaced t=4 | 0 | 4.81% | 104 | 17.67 |

| Control | Min headline | Caught |
|---|---|---|
| light-moved | 0 | yes |
| light-replaced | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 14 distinct frames over at least 3s (14 samples); expected at least 3; demo: 14 distinct frames over at least 3s (14 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; cardX: pixels change at t=0; cardY: pixels change at t=0; cardW: pixels change at t=0; cardH: pixels change at t=0; cornerRadius: pixels change at t=0; demo: px: pixels change; py: pixels change; cardX: pixels change at t=0; cardY: pixels change at t=0; cardW: pixels change at t=0; cardH: pixels change at t=0; cornerRadius: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.088, no white or black flash; demo: 21 startup screenshots; poster luminance 0.165, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 6 knobs change pixels across their ranges (default endpoints excluded) |
