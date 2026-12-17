# dotgrid: parity

**PASS: min headline 100 >= 95, and 17 wrong-knob controls caught.**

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
| base t=8 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| cool-metal t=0 | 0 | 0.78% | 98 | 7.77 |
| cool-metal t=0.5 | 0 | 0.78% | 98 | 8.19 |
| cool-metal t=1 | 0 | 0.78% | 98 | 7.94 |
| cool-metal t=2 | 2.4 | 0.76% | 98 | 5.75 |
| cool-metal t=4 | 15.9 | 0.65% | 98 | 7.21 |
| cool-metal t=8 | 14.1 | 0.68% | 98 | 7.14 |
| wide-pitch t=0 | 0 | 2.17% | 221 | 5.51 |
| wide-pitch t=0.5 | 0 | 2.16% | 221 | 5.88 |
| wide-pitch t=1 | 0 | 2.16% | 221 | 5.67 |
| wide-pitch t=2 | 0 | 2.13% | 221 | 3.97 |
| wide-pitch t=4 | 0 | 1.96% | 221 | 4.47 |
| wide-pitch t=8 | 0 | 2.03% | 221 | 4.44 |
| broad-field t=0 | 0 | 3.86% | 203 | 4.70 |
| broad-field t=0.5 | 0 | 3.68% | 203 | 4.66 |
| broad-field t=1 | 0 | 3.48% | 203 | 4.79 |
| broad-field t=2 | 0 | 2.92% | 203 | 4.64 |
| broad-field t=4 | 0 | 2.22% | 203 | 4.97 |
| broad-field t=8 | 0 | 2.33% | 203 | 4.66 |
| no-lift t=0 | 0 | 1.62% | 168 | 5.85 |
| no-lift t=0.5 | 0 | 1.63% | 168 | 6.23 |
| no-lift t=1 | 0 | 1.62% | 168 | 6.01 |
| no-lift t=2 | 0 | 1.59% | 168 | 4.20 |
| no-lift t=4 | 0 | 1.40% | 168 | 5.35 |
| no-lift t=8 | 0 | 1.47% | 168 | 5.29 |
| pointer-moved t=0 | 0 | 3.65% | 221 | 6.25 |
| pointer-moved t=0.5 | 0 | 3.65% | 221 | 6.64 |
| pointer-moved t=1 | 0 | 3.65% | 221 | 6.41 |
| pointer-moved t=2 | 0 | 3.61% | 221 | 4.52 |
| pointer-moved t=4 | 0 | 3.38% | 221 | 5.72 |
| pointer-moved t=8 | 0 | 3.46% | 221 | 5.66 |
| pointer-rested t=0 | 0 | 1.84% | 221 | 6.25 |
| pointer-rested t=0.5 | 0 | 1.84% | 221 | 6.64 |
| pointer-rested t=1 | 0 | 1.84% | 221 | 6.41 |
| pointer-rested t=2 | 0 | 1.79% | 221 | 4.52 |
| pointer-rested t=4 | 0 | 1.57% | 221 | 5.72 |
| pointer-rested t=8 | 0 | 1.65% | 221 | 5.66 |
| small-dots t=0 | 0 | 1.28% | 196 | 4.11 |
| small-dots t=0.5 | 0 | 1.27% | 196 | 4.37 |
| small-dots t=1 | 0 | 1.27% | 196 | 4.22 |
| small-dots t=2 | 0 | 1.24% | 197 | 2.92 |
| small-dots t=4 | 0 | 1.13% | 196 | 3.77 |
| small-dots t=8 | 0 | 1.17% | 197 | 3.72 |
| large-dots t=0 | 0 | 2.81% | 201 | 7.33 |
| large-dots t=0.5 | 0 | 2.82% | 200 | 7.59 |
| large-dots t=1 | 0 | 2.81% | 199 | 7.46 |
| large-dots t=2 | 0 | 2.77% | 201 | 6.30 |
| large-dots t=4 | 0 | 2.58% | 200 | 7.07 |
| large-dots t=8 | 0 | 2.64% | 201 | 7.03 |
| round-dots t=0 | 50 | 0.59% | 201 | 3.01 |
| round-dots t=0.5 | 48.3 | 0.60% | 201 | 3.22 |
| round-dots t=1 | 49.2 | 0.59% | 201 | 3.11 |
| round-dots t=2 | 57.4 | 0.59% | 201 | 2.08 |
| round-dots t=4 | 54.9 | 0.52% | 200 | 2.74 |
| round-dots t=8 | 54.9 | 0.54% | 200 | 2.71 |
| long-filings t=0 | 60.4 | 0.49% | 195 | 2.60 |
| long-filings t=0.5 | 59.8 | 0.50% | 196 | 2.66 |
| long-filings t=1 | 60.1 | 0.49% | 196 | 2.63 |
| long-filings t=2 | 63.4 | 0.48% | 195 | 2.22 |
| long-filings t=4 | 63.9 | 0.41% | 195 | 2.50 |
| long-filings t=8 | 63.7 | 0.44% | 196 | 2.49 |
| no-glow t=0 | 53.1 | 0.80% | 27 | 1.60 |
| no-glow t=0.5 | 52.7 | 0.80% | 27 | 1.66 |
| no-glow t=1 | 52.8 | 0.81% | 27 | 1.64 |
| no-glow t=2 | 56.4 | 0.80% | 27 | 1.20 |
| no-glow t=4 | 56.4 | 0.74% | 27 | 1.53 |
| no-glow t=8 | 54.1 | 0.78% | 27 | 1.51 |
| soft-glow t=0 | 41.8 | 1.18% | 33 | 1.81 |
| soft-glow t=0.5 | 41.6 | 1.18% | 33 | 1.83 |
| soft-glow t=1 | 41.6 | 1.18% | 33 | 1.82 |
| soft-glow t=2 | 43.1 | 1.19% | 33 | 1.63 |
| soft-glow t=4 | 45.1 | 1.05% | 33 | 1.80 |
| soft-glow t=8 | 42.5 | 1.12% | 33 | 1.79 |
| slow-wander t=0 | 100 | 0.00% | 1 | 0.00 |
| slow-wander t=0.5 | 59.1 | 0.68% | 205 | 1.26 |
| slow-wander t=1 | 14.2 | 1.11% | 213 | 2.09 |
| slow-wander t=2 | 0 | 1.75% | 215 | 2.68 |
| slow-wander t=4 | 0 | 2.24% | 220 | 5.23 |
| slow-wander t=8 | 0 | 1.63% | 215 | 4.20 |
| fast-wander t=0 | 100 | 0.00% | 1 | 0.00 |
| fast-wander t=0.5 | 6.4 | 1.18% | 213 | 1.73 |
| fast-wander t=1 | 0 | 1.73% | 216 | 3.88 |
| fast-wander t=2 | 0 | 1.46% | 215 | 3.66 |
| fast-wander t=4 | 0 | 2.88% | 221 | 5.67 |
| fast-wander t=8 | 0 | 3.48% | 221 | 5.66 |
| quick-relax t=0 | 0 | 1.84% | 221 | 6.25 |
| quick-relax t=0.5 | 0 | 1.84% | 221 | 6.64 |
| quick-relax t=1 | 0 | 1.84% | 221 | 6.41 |
| quick-relax t=2 | 0 | 1.79% | 221 | 4.52 |
| quick-relax t=4 | 0 | 1.57% | 221 | 5.72 |
| quick-relax t=8 | 0 | 1.65% | 221 | 5.66 |
| slow-relax t=0 | 20.4 | 1.00% | 214 | 2.70 |
| slow-relax t=0.5 | 0 | 1.46% | 216 | 3.10 |
| slow-relax t=1 | 0 | 1.91% | 216 | 3.94 |
| slow-relax t=2 | 0 | 2.43% | 220 | 4.88 |
| slow-relax t=4 | 0 | 2.74% | 221 | 5.70 |
| slow-relax t=8 | 0 | 2.74% | 221 | 5.63 |
| pale-paper t=0 | 0 | 99.62% | 232 | 88.39 |
| pale-paper t=0.5 | 0 | 99.61% | 232 | 88.41 |
| pale-paper t=1 | 0 | 99.63% | 232 | 88.41 |
| pale-paper t=2 | 0 | 99.63% | 232 | 88.42 |
| pale-paper t=4 | 0 | 99.64% | 232 | 88.42 |
| pale-paper t=8 | 0 | 99.64% | 232 | 88.42 |

| Control | Min headline | Caught |
|---|---|---|
| cool-metal | 0 | yes |
| wide-pitch | 0 | yes |
| broad-field | 0 | yes |
| no-lift | 0 | yes |
| pointer-moved | 0 | yes |
| pointer-rested | 0 | yes |
| small-dots | 0 | yes |
| large-dots | 0 | yes |
| round-dots | 48.3 | yes |
| long-filings | 59.8 | yes |
| no-glow | 52.7 | yes |
| soft-glow | 41.6 | yes |
| slow-wander | 0 | yes |
| fast-wander | 0 | yes |
| quick-relax | 0 | yes |
| slow-relax | 0 | yes |
| pale-paper | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 14 distinct frames over at least 3s (14 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; moveT: pixels change at t=0; demo: px: pixels change; py: pixels change; moveT: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.031, no white or black flash; demo: 21 startup screenshots; poster luminance 0.055, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
