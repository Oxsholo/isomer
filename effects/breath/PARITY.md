# breath: parity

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
| base t=1.45 | 100 | 0.00% | 1 | 0.00 |
| base t=2.4 | 100 | 0.00% | 1 | 0.00 |
| base t=4.2 | 100 | 0.00% | 1 | 0.00 |
| base t=8.2 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| cold-lights t=0 | 7.3 | 1.20% | 30 | 5.34 |
| cold-lights t=1.45 | 3.2 | 1.41% | 57 | 5.34 |
| cold-lights t=2.4 | 19.5 | 1.00% | 57 | 4.06 |
| cold-lights t=4.2 | 18.7 | 1.01% | 55 | 4.15 |
| cold-lights t=8.2 | 7.3 | 1.20% | 30 | 5.34 |
| thin-fog t=0 | 0 | 92.88% | 152 | 8.99 |
| thin-fog t=1.45 | 0 | 89.74% | 153 | 8.99 |
| thin-fog t=2.4 | 0 | 82.64% | 143 | 8.99 |
| thin-fog t=4.2 | 0 | 87.37% | 175 | 8.99 |
| thin-fog t=8.2 | 0 | 92.88% | 152 | 8.99 |
| quick-regrowth t=0 | 100 | 0.00% | 1 | 0.00 |
| quick-regrowth t=1.45 | 99.8 | 0.00% | 38 | 0.02 |
| quick-regrowth t=2.4 | 0 | 4.77% | 218 | 5.01 |
| quick-regrowth t=4.2 | 0 | 5.79% | 190 | 7.78 |
| quick-regrowth t=8.2 | 100 | 0.00% | 1 | 0.00 |
| daylight t=0 | 0 | 98.03% | 143 | 54.52 |
| daylight t=1.45 | 0 | 97.96% | 157 | 54.52 |
| daylight t=2.4 | 0 | 97.68% | 172 | 54.52 |
| daylight t=4.2 | 0 | 97.80% | 166 | 54.52 |
| daylight t=8.2 | 0 | 98.03% | 143 | 54.52 |
| bright-fog t=0 | 0 | 97.98% | 61 | 13.84 |
| bright-fog t=1.45 | 0 | 94.54% | 61 | 13.84 |
| bright-fog t=2.4 | 0 | 87.37% | 61 | 13.84 |
| bright-fog t=4.2 | 0 | 92.20% | 61 | 13.84 |
| bright-fog t=8.2 | 0 | 97.98% | 61 | 13.84 |
| wide-finger t=0 | 0 | 18.89% | 94 | 16.98 |
| wide-finger t=1.45 | 0 | 21.37% | 173 | 16.98 |
| wide-finger t=2.4 | 0 | 19.13% | 170 | 6.29 |
| wide-finger t=4.2 | 0 | 16.59% | 193 | 8.51 |
| wide-finger t=8.2 | 0 | 18.89% | 94 | 16.98 |

| Control | Min headline | Caught |
|---|---|---|
| cold-lights | 3.2 | yes |
| thin-fog | 0 | yes |
| quick-regrowth | 0 | yes |
| daylight | 0 | yes |
| bright-fog | 0 | yes |
| wide-finger | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 12 distinct frames over at least 3s (12 samples); expected at least 3; demo: 12 distinct frames over at least 3s (12 samples); expected at least 3 |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.252, no white or black flash; demo: 21 startup screenshots; poster luminance 0.221, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: input: accent: pixels change at t=0; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
