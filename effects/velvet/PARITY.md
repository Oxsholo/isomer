# velvet: parity

**PASS: min headline 100 >= 95, and 5 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 9 | 0.00 |
| base t=2 | 100 | 0.00% | 9 | 0.00 |
| base t=6 | 100 | 0.00% | 9 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| nap-relaxed t=0 | 0 | 5.37% | 51 | 6.24 |
| nap-relaxed t=2 | 0 | 5.37% | 51 | 6.24 |
| nap-relaxed t=6 | 0 | 5.37% | 51 | 6.24 |
| nap-rested t=0 | 0 | 7.75% | 77 | 9.59 |
| nap-rested t=2 | 0 | 7.75% | 77 | 9.59 |
| nap-rested t=6 | 0 | 7.75% | 77 | 9.59 |
| midnight t=0 | 0 | 49.50% | 132 | 34.33 |
| midnight t=2 | 0 | 49.50% | 132 | 34.33 |
| midnight t=6 | 0 | 49.50% | 132 | 34.33 |
| matte t=0 | 0 | 33.13% | 94 | 15.43 |
| matte t=2 | 0 | 33.13% | 94 | 15.43 |
| matte t=6 | 0 | 33.13% | 94 | 15.43 |
| coarse-pile t=0 | 72.2 | 0.07% | 35 | 0.13 |
| coarse-pile t=2 | 72.2 | 0.07% | 35 | 0.13 |
| coarse-pile t=6 | 72.2 | 0.07% | 35 | 0.13 |

| Control | Min headline | Caught |
|---|---|---|
| nap-relaxed | 0 | yes |
| nap-rested | 0 | yes |
| midnight | 0 | yes |
| matte | 0 | yes |
| coarse-pile | 72.2 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 19 distinct frames over at least 3s (19 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; moveT: pixels change at t=0; cardX: pixels change at t=0; cardY: pixels change at t=0; cardW: pixels change at t=0; cardH: pixels change at t=0; cornerRadius: pixels change at t=0; demo: px: pixels change; py: pixels change; moveT: pixels change at t=0; cardX: pixels change at t=0; cardY: pixels change at t=0; cardW: pixels change at t=0; cardH: pixels change at t=0; cornerRadius: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.070, no white or black flash; demo: 21 startup screenshots; poster luminance 0.101, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: input: px: pixels change at t=0; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 5 knobs change pixels across their ranges (default endpoints excluded) |
