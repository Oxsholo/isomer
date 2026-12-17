# mercury: parity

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
| base t=0.08 | 100 | 0.00% | 1 | 0.00 |
| base t=0.18 | 100 | 0.00% | 1 | 0.00 |
| base t=0.35 | 100 | 0.00% | 1 | 0.00 |
| base t=0.8 | 100 | 0.00% | 1 | 0.00 |
| base t=2.5 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| blue-reflection t=0 | 91.2 | 0.09% | 108 | 0.99 |
| blue-reflection t=0.08 | 85.6 | 0.16% | 108 | 1.61 |
| blue-reflection t=0.18 | 80.4 | 0.25% | 108 | 2.14 |
| blue-reflection t=0.35 | 80.2 | 0.34% | 108 | 2.05 |
| blue-reflection t=0.8 | 79.7 | 0.39% | 108 | 2.05 |
| blue-reflection t=2.5 | 79.7 | 0.39% | 108 | 2.05 |
| tall-track t=0 | 55.7 | 0.82% | 247 | 1.51 |
| tall-track t=0.08 | 0 | 1.55% | 247 | 6.40 |
| tall-track t=0.18 | 0 | 2.35% | 247 | 9.18 |
| tall-track t=0.35 | 0 | 3.08% | 247 | 11.95 |
| tall-track t=0.8 | 0 | 3.49% | 247 | 11.95 |
| tall-track t=2.5 | 0 | 3.50% | 247 | 11.95 |
| empty-track t=0 | 79.6 | 0.30% | 240 | 2.17 |
| empty-track t=0.08 | 58.9 | 0.62% | 240 | 4.37 |
| empty-track t=0.18 | 0 | 1.14% | 240 | 5.56 |
| empty-track t=0.35 | 0 | 1.67% | 240 | 9.17 |
| empty-track t=0.8 | 0 | 1.96% | 240 | 9.17 |
| empty-track t=2.5 | 0 | 1.97% | 240 | 9.17 |
| full-track t=0 | 0 | 2.67% | 242 | 9.17 |
| full-track t=0.08 | 0 | 2.40% | 242 | 9.17 |
| full-track t=0.18 | 0 | 1.87% | 243 | 9.17 |
| full-track t=0.35 | 0 | 1.31% | 242 | 7.64 |
| full-track t=0.8 | 0 | 1.02% | 242 | 4.94 |
| full-track t=2.5 | 0 | 1.01% | 242 | 4.80 |
| cool-window t=0 | 97.6 | 0.05% | 47 | 0.23 |
| cool-window t=0.08 | 94.2 | 0.11% | 47 | 0.59 |
| cool-window t=0.18 | 93.1 | 0.20% | 47 | 0.61 |
| cool-window t=0.35 | 89.4 | 0.30% | 47 | 0.95 |
| cool-window t=0.8 | 88.8 | 0.35% | 47 | 0.95 |
| cool-window t=2.5 | 88.8 | 0.35% | 47 | 0.95 |
| low-window t=0 | 98.7 | 0.08% | 167 | 0.06 |
| low-window t=0.08 | 97.6 | 0.14% | 167 | 0.12 |
| low-window t=0.18 | 96.5 | 0.24% | 167 | 0.14 |
| low-window t=0.35 | 95.3 | 0.34% | 167 | 0.16 |
| low-window t=0.8 | 94.7 | 0.39% | 167 | 0.16 |
| low-window t=2.5 | 94.7 | 0.40% | 167 | 0.16 |

| Control | Min headline | Caught |
|---|---|---|
| blue-reflection | 79.7 | yes |
| tall-track | 0 | yes |
| empty-track | 0 | yes |
| full-track | 0 | yes |
| cool-window | 88.8 | yes |
| low-window | 94.7 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 16 distinct frames before settleAt=2.5s; attract playback may replay afterwards; demo: 16 distinct frames before settleAt=2.5s; attract playback may replay afterwards |
| responds | pass | runtime: progress: pixels change at t=0; fromProgress: pixels change at t=0; demo: progress: pixels change at t=0; fromProgress: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.009, no white or black flash; demo: 21 startup screenshots; poster luminance 0.063, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 16 distinct frames before settleAt=2.5s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 9 knobs change pixels across their ranges (default endpoints excluded) |
