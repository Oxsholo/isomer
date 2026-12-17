# rubber: parity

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
| base t=0.08 | 100 | 0.00% | 1 | 0.00 |
| base t=0.18 | 100 | 0.00% | 1 | 0.00 |
| base t=0.45 | 100 | 0.00% | 1 | 0.00 |
| base t=0.8 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=5 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| graphite t=0 | 0 | 7.29% | 77 | 25.08 |
| graphite t=0.08 | 0 | 7.25% | 77 | 25.04 |
| graphite t=0.18 | 0 | 7.07% | 77 | 24.81 |
| graphite t=0.45 | 0 | 6.91% | 77 | 24.63 |
| graphite t=0.8 | 0 | 6.96% | 77 | 24.68 |
| graphite t=2 | 0 | 6.95% | 77 | 24.67 |
| graphite t=5 | 0 | 6.95% | 77 | 24.67 |
| released t=0 | 12.5 | 1.44% | 173 | 1.89 |
| released t=0.08 | 56.9 | 0.78% | 173 | 1.16 |
| released t=0.18 | 79.8 | 0.31% | 171 | 0.63 |
| released t=0.45 | 0 | 1.78% | 173 | 2.33 |
| released t=0.8 | 15.6 | 1.38% | 173 | 1.83 |
| released t=2 | 12.5 | 1.44% | 173 | 1.89 |
| released t=5 | 12.5 | 1.44% | 173 | 1.89 |
| resting t=0 | 100 | 0.00% | 1 | 0.00 |
| resting t=0.08 | 95 | 0.09% | 168 | 0.27 |
| resting t=0.18 | 50.8 | 0.89% | 173 | 1.28 |
| resting t=0.45 | 1.4 | 1.60% | 173 | 2.07 |
| resting t=0.8 | 14.9 | 1.42% | 173 | 1.86 |
| resting t=2 | 12.5 | 1.44% | 173 | 1.89 |
| resting t=5 | 12.5 | 1.44% | 173 | 1.89 |
| square-shoulders t=0 | 80.1 | 0.55% | 173 | 1.56 |
| square-shoulders t=0.08 | 80 | 0.54% | 173 | 1.57 |
| square-shoulders t=0.18 | 81 | 0.53% | 174 | 1.72 |
| square-shoulders t=0.45 | 79.9 | 0.53% | 173 | 1.84 |
| square-shoulders t=0.8 | 80.2 | 0.53% | 173 | 1.81 |
| square-shoulders t=2 | 80.2 | 0.53% | 173 | 1.81 |
| square-shoulders t=5 | 80.2 | 0.53% | 173 | 1.81 |

| Control | Min headline | Caught |
|---|---|---|
| graphite | 0 | yes |
| released | 0 | yes |
| resting | 1.4 | yes |
| square-shoulders | 79.9 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 22 distinct frames before settleAt=5s; attract playback may replay afterwards; demo: 22 distinct frames before settleAt=5s; attract playback may replay afterwards |
| responds | pass | runtime: px: pixels change; py: pixels change; pressure: pointerdown and pointerup change pixels; fromPressure: pixels change at t=0; demo: px: pixels change; py: pixels change; pressure: pointerdown and pointerup change pixels; fromPressure: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.014, no white or black flash; demo: 21 startup screenshots; poster luminance 0.079, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames before settleAt=5s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
