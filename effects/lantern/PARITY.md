# lantern: parity

**PASS: min headline 100 >= 95, and 6 wrong-knob controls caught.**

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
| base t=3.4 | 100 | 0.00% | 1 | 0.00 |
| base t=7 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| blue-flame t=0 | 0 | 29.30% | 56 | 18.42 |
| blue-flame t=0.5 | 0 | 29.06% | 55 | 18.39 |
| blue-flame t=1 | 0 | 28.70% | 54 | 18.32 |
| blue-flame t=3.4 | 0 | 27.10% | 52 | 17.92 |
| blue-flame t=7 | 0 | 29.24% | 56 | 18.32 |
| dark-paper t=0 | 0 | 43.13% | 161 | 30.70 |
| dark-paper t=0.5 | 0 | 43.13% | 161 | 30.57 |
| dark-paper t=1 | 0 | 43.06% | 161 | 30.49 |
| dark-paper t=3.4 | 0 | 42.90% | 161 | 30.07 |
| dark-paper t=7 | 0 | 43.12% | 161 | 32.34 |
| wide-folds t=0 | 0 | 7.91% | 156 | 1.90 |
| wide-folds t=0.5 | 0 | 7.80% | 156 | 1.89 |
| wide-folds t=1 | 0 | 7.64% | 156 | 1.88 |
| wide-folds t=3.4 | 0 | 7.02% | 153 | 1.83 |
| wide-folds t=7 | 0 | 8.07% | 155 | 1.86 |
| still-candle t=0 | 96.4 | 0.00% | 2 | 0.45 |
| still-candle t=0.5 | 91.3 | 0.00% | 4 | 0.83 |
| still-candle t=1 | 74.1 | 0.00% | 9 | 1.98 |
| still-candle t=3.4 | 0 | 4.72% | 29 | 6.34 |
| still-candle t=7 | 44.9 | 0.36% | 17 | 3.69 |
| high-flame t=0 | 0 | 32.53% | 185 | 29.85 |
| high-flame t=0.5 | 0 | 32.39% | 184 | 29.61 |
| high-flame t=1 | 0 | 32.22% | 182 | 29.42 |
| high-flame t=3.4 | 0 | 31.60% | 172 | 28.65 |
| high-flame t=7 | 0 | 32.25% | 183 | 30.78 |
| deep-folds t=0 | 0 | 42.65% | 72 | 12.71 |
| deep-folds t=0.5 | 0 | 42.70% | 72 | 12.78 |
| deep-folds t=1 | 0 | 42.78% | 73 | 12.84 |
| deep-folds t=3.4 | 0 | 43.07% | 73 | 13.00 |
| deep-folds t=7 | 0 | 42.53% | 72 | 13.04 |

| Control | Min headline | Caught |
|---|---|---|
| blue-flame | 0 | yes |
| dark-paper | 0 | yes |
| wide-folds | 0 | yes |
| still-candle | 0 | yes |
| high-flame | 0 | yes |
| deep-folds | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime clock off: 1 distinct frames over at least 3s (19 samples); expected 1 without input; runtime clock on: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo clock off: 1 distinct frames over at least 3s (19 samples); expected 1 without input; demo clock on: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime clock off: no declared interactive inputs; runtime clock on: no declared interactive inputs; demo clock off: no declared interactive inputs; demo clock on: no declared interactive inputs |
| flash | pass | runtime clock off: 21 startup screenshots; poster luminance 0.097, no white or black flash; runtime clock on: 21 startup screenshots; poster luminance 0.097, no white or black flash; demo clock off: 21 startup screenshots; poster luminance 0.123, no white or black flash; demo clock on: 21 startup screenshots; poster luminance 0.123, no white or black flash |
| clean | pass | runtime clock off: zero page/console/request errors; no context warning or lost context; runtime clock on: zero page/console/request errors; no context warning or lost context; demo clock off: zero page/console/request errors; no context warning or lost context; demo clock on: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: idle: 1 distinct frames over at least 3s (18 samples); expected 1 without input; input: accent: pixels change at t=0; clean: zero page/console/request errors; no context warning or lost context; plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
