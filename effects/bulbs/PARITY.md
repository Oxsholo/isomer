# bulbs: parity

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
| base t=0.7 | 100 | 0.00% | 1 | 0.00 |
| base t=1.5 | 100 | 0.00% | 1 | 0.00 |
| base t=3 | 100 | 0.00% | 1 | 0.00 |
| base t=5 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| green-bulbs t=0 | 0 | 3.16% | 133 | 14.40 |
| green-bulbs t=0.7 | 0 | 3.10% | 133 | 14.32 |
| green-bulbs t=1.5 | 0 | 3.18% | 133 | 14.38 |
| green-bulbs t=3 | 0 | 3.24% | 133 | 15.37 |
| green-bulbs t=5 | 0 | 3.17% | 133 | 14.44 |
| blue-board t=0 | 0 | 85.35% | 75 | 20.01 |
| blue-board t=0.7 | 0 | 85.35% | 75 | 19.89 |
| blue-board t=1.5 | 0 | 85.35% | 75 | 19.75 |
| blue-board t=3 | 0 | 85.35% | 75 | 19.78 |
| blue-board t=5 | 0 | 85.35% | 75 | 19.95 |
| chase-off t=0 | 0 | 3.55% | 115 | 3.56 |
| chase-off t=0.7 | 0 | 3.93% | 115 | 3.79 |
| chase-off t=1.5 | 0 | 3.67% | 112 | 3.89 |
| chase-off t=3 | 0 | 3.52% | 113 | 3.80 |
| chase-off t=5 | 0 | 3.66% | 113 | 3.50 |
| alternate-chase t=0 | 12.9 | 1.94% | 93 | 0.96 |
| alternate-chase t=0.7 | 19.8 | 1.86% | 93 | 1.20 |
| alternate-chase t=1.5 | 19.7 | 1.85% | 94 | 1.23 |
| alternate-chase t=3 | 11.8 | 1.93% | 92 | 1.35 |
| alternate-chase t=5 | 17 | 1.93% | 95 | 0.96 |
| large-grid t=0 | 0 | 5.87% | 240 | 2.68 |
| large-grid t=0.7 | 0 | 5.85% | 240 | 2.68 |
| large-grid t=1.5 | 0 | 5.87% | 241 | 3.11 |
| large-grid t=3 | 0 | 5.87% | 241 | 2.77 |
| large-grid t=5 | 0 | 5.87% | 240 | 2.68 |
| fine-grid t=0 | 0 | 5.29% | 241 | 6.96 |
| fine-grid t=0.7 | 0 | 5.29% | 241 | 6.88 |
| fine-grid t=1.5 | 0 | 5.33% | 241 | 7.09 |
| fine-grid t=3 | 0 | 5.34% | 242 | 7.81 |
| fine-grid t=5 | 0 | 5.30% | 241 | 6.99 |

| Control | Min headline | Caught |
|---|---|---|
| green-bulbs | 0 | yes |
| blue-board | 0 | yes |
| chase-off | 0 | yes |
| alternate-chase | 11.8 | yes |
| large-grid | 0 | yes |
| fine-grid | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 19 distinct frames over at least 3s (19 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; demo: image: image replacement changes pixels; original asset restored |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.089, no white or black flash; demo: 21 startup screenshots; poster luminance 0.085, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 13 distinct frames over at least 3s (13 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
