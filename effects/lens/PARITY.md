# lens: parity

**PASS: min headline 100 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 8 | 0.00 |
| base t=0.1 | 100 | 0.00% | 8 | 0.00 |
| base t=0.22 | 100 | 0.00% | 8 | 0.00 |
| base t=0.45 | 100 | 0.00% | 8 | 0.00 |
| base t=0.85 | 100 | 0.00% | 8 | 0.00 |
| base t=2 | 100 | 0.00% | 8 | 0.00 |
| base t=5 | 100 | 0.00% | 8 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| off t=0 | 100 | 0.00% | 8 | 0.00 |
| off t=0.1 | 85.2 | 0.48% | 142 | 0.49 |
| off t=0.22 | 0 | 1.76% | 202 | 5.59 |
| off t=0.45 | 0 | 1.78% | 221 | 7.66 |
| off t=0.85 | 0 | 1.78% | 221 | 7.66 |
| off t=2 | 0 | 1.78% | 217 | 7.65 |
| off t=5 | 0 | 1.78% | 217 | 7.65 |
| blue-glass t=0 | 98 | 0.00% | 16 | 0.25 |
| blue-glass t=0.1 | 90.4 | 0.00% | 21 | 0.94 |
| blue-glass t=0.22 | 0 | 1.73% | 54 | 8.21 |
| blue-glass t=0.45 | 0 | 1.73% | 68 | 10.76 |
| blue-glass t=0.85 | 0 | 1.73% | 68 | 10.76 |
| blue-glass t=2 | 0 | 1.73% | 68 | 10.76 |
| blue-glass t=5 | 0 | 1.73% | 68 | 10.76 |

| Control | Min headline | Caught |
|---|---|---|
| off | 0 | yes |
| blue-glass | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 21 distinct frames before settleAt=5s; attract playback may replay afterwards; demo: 21 distinct frames before settleAt=5s; attract playback may replay afterwards |
| responds | pass | runtime: on: pixels change; onFrom: pixels change at t=0; demo: on: pixels change; onFrom: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.006, no white or black flash; demo: 21 startup screenshots; poster luminance 0.066, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 17 distinct frames before settleAt=5s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
