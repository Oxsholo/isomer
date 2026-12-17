# aurora: parity

**PASS: min headline 100 >= 95, and 5 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=8 | 100 | 0.00% | 1 | 0.00 |
| base t=14 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| accent-replaced t=0 | 0 | 24.84% | 79 | 32.08 |
| accent-replaced t=4 | 0 | 26.74% | 78 | 32.48 |
| accent-replaced t=8 | 0 | 28.69% | 91 | 31.96 |
| accent-replaced t=14 | 0 | 28.68% | 99 | 33.28 |
| curtains-wrong t=0 | 0 | 4.95% | 169 | 11.37 |
| curtains-wrong t=4 | 0 | 4.66% | 162 | 10.03 |
| curtains-wrong t=8 | 0 | 4.35% | 127 | 9.67 |
| curtains-wrong t=14 | 0 | 4.32% | 128 | 7.26 |
| height-wrong t=0 | 0 | 41.90% | 78 | 17.03 |
| height-wrong t=4 | 0 | 44.33% | 79 | 17.32 |
| height-wrong t=8 | 0 | 45.26% | 82 | 16.38 |
| height-wrong t=14 | 0 | 42.65% | 110 | 22.06 |
| low-flat-hems t=0 | 0 | 52.62% | 217 | 29.85 |
| low-flat-hems t=4 | 0 | 54.14% | 221 | 26.65 |
| low-flat-hems t=8 | 0 | 54.57% | 237 | 25.01 |
| low-flat-hems t=14 | 0 | 52.07% | 255 | 36.15 |
| bright-veil t=0 | 0 | 64.99% | 146 | 38.03 |
| bright-veil t=4 | 0 | 63.59% | 149 | 40.16 |
| bright-veil t=8 | 0 | 61.84% | 153 | 39.20 |
| bright-veil t=14 | 0 | 60.80% | 160 | 41.16 |

| Control | Min headline | Caught |
|---|---|---|
| accent-replaced | 0 | yes |
| curtains-wrong | 0 | yes |
| height-wrong | 0 | yes |
| low-flat-hems | 0 | yes |
| bright-veil | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.112, no white or black flash; demo: 21 startup screenshots; poster luminance 0.156, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 17 distinct frames over at least 3s (17 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
