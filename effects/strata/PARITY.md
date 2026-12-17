# strata: parity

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
| base t=0.5 | 100 | 0.00% | 1 | 0.00 |
| base t=1 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| ink-replaced t=0 | 0 | 37.36% | 95 | 28.50 |
| ink-replaced t=0.5 | 0 | 37.40% | 95 | 28.50 |
| ink-replaced t=1 | 0 | 37.43% | 95 | 28.51 |
| ink-replaced t=2 | 0 | 37.51% | 95 | 28.52 |
| ink-replaced t=4 | 0 | 37.61% | 95 | 28.54 |
| tilted t=0 | 3.9 | 2.75% | 101 | 0.82 |
| tilted t=0.5 | 3.9 | 2.75% | 102 | 0.82 |
| tilted t=1 | 4.1 | 2.73% | 103 | 0.82 |
| tilted t=2 | 4.1 | 2.73% | 103 | 0.83 |
| tilted t=4 | 4.4 | 2.69% | 102 | 0.83 |
| pale-tall-ridges t=0 | 0 | 50.26% | 97 | 10.50 |
| pale-tall-ridges t=0.5 | 0 | 50.31% | 96 | 10.51 |
| pale-tall-ridges t=1 | 0 | 50.32% | 96 | 10.51 |
| pale-tall-ridges t=2 | 0 | 50.39% | 96 | 10.52 |
| pale-tall-ridges t=4 | 0 | 50.49% | 96 | 10.54 |
| left-shadow-dark-sky t=0 | 0 | 20.65% | 97 | 25.69 |
| left-shadow-dark-sky t=0.5 | 0 | 20.65% | 97 | 25.73 |
| left-shadow-dark-sky t=1 | 0 | 20.65% | 97 | 25.76 |
| left-shadow-dark-sky t=2 | 0 | 20.65% | 97 | 25.83 |
| left-shadow-dark-sky t=4 | 0 | 20.67% | 97 | 25.96 |

| Control | Min headline | Caught |
|---|---|---|
| ink-replaced | 0 | yes |
| tilted | 3.9 | yes |
| pale-tall-ridges | 0 | yes |
| left-shadow-dark-sky | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.136, no white or black flash; demo: 21 startup screenshots; poster luminance 0.193, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
