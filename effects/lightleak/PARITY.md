# lightleak: parity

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
| base t=1.5 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=6 | 100 | 0.00% | 1 | 0.00 |
| base t=10 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| green-leak t=0 | 0 | 42.28% | 130 | 50.42 |
| green-leak t=1.5 | 0 | 38.68% | 132 | 47.24 |
| green-leak t=4 | 0 | 39.89% | 126 | 47.30 |
| green-leak t=6 | 0 | 42.95% | 130 | 48.31 |
| green-leak t=10 | 0 | 45.85% | 146 | 48.01 |
| from-the-right t=0 | 0 | 70.90% | 240 | 59.16 |
| from-the-right t=1.5 | 0 | 68.94% | 238 | 50.35 |
| from-the-right t=4 | 0 | 66.84% | 238 | 56.27 |
| from-the-right t=6 | 0 | 72.07% | 235 | 53.27 |
| from-the-right t=10 | 0 | 81.36% | 234 | 78.02 |
| strong-leak t=0 | 0 | 27.89% | 39 | 9.65 |
| strong-leak t=1.5 | 0 | 25.35% | 39 | 9.41 |
| strong-leak t=4 | 0 | 26.55% | 39 | 10.07 |
| strong-leak t=6 | 0 | 28.20% | 39 | 9.42 |
| strong-leak t=10 | 0 | 30.84% | 39 | 10.23 |
| grain-off t=0 | 82.6 | 0.00% | 14 | 0.17 |
| grain-off t=1.5 | 84.5 | 0.00% | 14 | 0.18 |
| grain-off t=4 | 84.6 | 0.00% | 14 | 0.17 |
| grain-off t=6 | 84.6 | 0.00% | 14 | 0.18 |
| grain-off t=10 | 82.8 | 0.00% | 14 | 0.15 |
| one-bloom t=0 | 0 | 13.80% | 199 | 27.28 |
| one-bloom t=1.5 | 0 | 18.80% | 218 | 40.62 |
| one-bloom t=4 | 0 | 24.30% | 235 | 49.29 |
| one-bloom t=6 | 0 | 20.75% | 234 | 44.57 |
| one-bloom t=10 | 0 | 13.47% | 228 | 28.51 |
| no-frame t=0 | 0 | 4.13% | 41 | 1.92 |
| no-frame t=1.5 | 0 | 4.10% | 40 | 1.86 |
| no-frame t=4 | 0 | 4.56% | 41 | 2.05 |
| no-frame t=6 | 0 | 4.95% | 40 | 1.86 |
| no-frame t=10 | 0 | 4.21% | 41 | 1.89 |

| Control | Min headline | Caught |
|---|---|---|
| green-leak | 0 | yes |
| from-the-right | 0 | yes |
| strong-leak | 0 | yes |
| grain-off | 82.6 | yes |
| one-bloom | 0 | yes |
| no-frame | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.114, no white or black flash; demo: 21 startup screenshots; poster luminance 0.111, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 13 knobs change pixels across their ranges (default endpoints excluded) |
