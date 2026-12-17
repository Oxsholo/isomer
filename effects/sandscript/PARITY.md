# sandscript: parity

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
| base t=0.8 | 100 | 0.00% | 1 | 0.00 |
| base t=1.8 | 100 | 0.00% | 1 | 0.00 |
| base t=2.8 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=5 | 100 | 0.00% | 1 | 0.00 |
| base t=8 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| grey-sand t=0 | 0 | 96.87% | 72 | 18.18 |
| grey-sand t=0.8 | 0 | 97.10% | 82 | 18.18 |
| grey-sand t=1.8 | 0 | 97.60% | 81 | 18.30 |
| grey-sand t=2.8 | 0 | 98.15% | 81 | 18.33 |
| grey-sand t=4 | 0 | 98.50% | 81 | 18.33 |
| grey-sand t=5 | 0 | 98.50% | 81 | 18.33 |
| grey-sand t=8 | 0 | 98.50% | 81 | 18.33 |
| tide-in t=0 | 100 | 0.00% | 1 | 0.00 |
| tide-in t=0.8 | 100 | 0.00% | 1 | 0.00 |
| tide-in t=1.8 | 100 | 0.00% | 1 | 0.00 |
| tide-in t=2.8 | 0 | 8.17% | 54 | 9.38 |
| tide-in t=4 | 0 | 31.59% | 55 | 15.55 |
| tide-in t=5 | 0 | 55.33% | 64 | 15.55 |
| tide-in t=8 | 0 | 97.89% | 89 | 15.56 |
| sun-from-below t=0 | 78.1 | 0.17% | 25 | 0.02 |
| sun-from-below t=0.8 | 71.3 | 0.63% | 116 | 0.05 |
| sun-from-below t=1.8 | 40.1 | 1.61% | 135 | 0.23 |
| sun-from-below t=2.8 | 0 | 2.59% | 135 | 0.33 |
| sun-from-below t=4 | 0 | 3.21% | 135 | 0.33 |
| sun-from-below t=5 | 0 | 3.21% | 135 | 0.33 |
| sun-from-below t=8 | 0 | 3.21% | 135 | 0.33 |

| Control | Min headline | Caught |
|---|---|---|
| grey-sand | 0 | yes |
| tide-in | 0 | yes |
| sun-from-below | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 21 distinct frames before settleAt=8s; attract playback may replay afterwards; demo: 19 distinct frames before settleAt=8s; attract playback may replay afterwards |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; demo: image: image replacement changes pixels; original asset restored |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.661, no white or black flash; demo: 21 startup screenshots; poster luminance 0.335, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 7 distinct frames before settleAt=8s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
