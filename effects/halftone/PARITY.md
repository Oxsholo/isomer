# halftone: parity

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
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=8 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| dark-card t=0 | 0 | 96.67% | 238 | 89.45 |
| dark-card t=0.5 | 0 | 96.66% | 238 | 89.45 |
| dark-card t=1 | 0 | 96.66% | 238 | 89.45 |
| dark-card t=2 | 0 | 96.66% | 238 | 89.45 |
| dark-card t=4 | 0 | 96.66% | 238 | 89.45 |
| dark-card t=8 | 0 | 96.64% | 238 | 89.45 |
| large-dots t=0 | 0 | 38.35% | 194 | 0.66 |
| large-dots t=0.5 | 0 | 38.23% | 194 | 0.66 |
| large-dots t=1 | 0 | 38.12% | 194 | 0.66 |
| large-dots t=2 | 0 | 37.90% | 194 | 0.66 |
| large-dots t=4 | 0 | 37.58% | 194 | 0.66 |
| large-dots t=8 | 0 | 37.25% | 194 | 0.65 |
| turn-screen t=0 | 0 | 41.64% | 194 | 0.13 |
| turn-screen t=0.5 | 0 | 41.50% | 194 | 0.13 |
| turn-screen t=1 | 0 | 41.39% | 194 | 0.13 |
| turn-screen t=2 | 0 | 41.16% | 194 | 0.12 |
| turn-screen t=4 | 0 | 40.81% | 194 | 0.12 |
| turn-screen t=8 | 0 | 40.46% | 194 | 0.11 |
| pointer-light t=0 | 0 | 56.79% | 194 | 46.77 |
| pointer-light t=0.5 | 0 | 56.78% | 194 | 46.66 |
| pointer-light t=1 | 0 | 56.76% | 194 | 46.54 |
| pointer-light t=2 | 0 | 56.74% | 194 | 46.28 |
| pointer-light t=4 | 0 | 56.74% | 194 | 45.68 |
| pointer-light t=8 | 0 | 56.90% | 194 | 44.46 |
| soft-bleed t=0 | 0 | 40.67% | 179 | 10.56 |
| soft-bleed t=0.5 | 0 | 40.70% | 179 | 10.56 |
| soft-bleed t=1 | 0 | 40.75% | 179 | 10.56 |
| soft-bleed t=2 | 0 | 40.84% | 180 | 10.57 |
| soft-bleed t=4 | 0 | 41.03% | 179 | 10.56 |
| soft-bleed t=8 | 0 | 41.39% | 179 | 10.54 |
| faded-spotlight t=0 | 0 | 68.94% | 130 | 18.41 |
| faded-spotlight t=0.5 | 0 | 68.86% | 130 | 18.36 |
| faded-spotlight t=1 | 0 | 68.79% | 130 | 18.32 |
| faded-spotlight t=2 | 0 | 68.67% | 130 | 18.23 |
| faded-spotlight t=4 | 0 | 68.50% | 130 | 18.02 |
| faded-spotlight t=8 | 0 | 68.31% | 130 | 17.59 |

| Control | Min headline | Caught |
|---|---|---|
| dark-card | 0 | yes |
| large-dots | 0 | yes |
| turn-screen | 0 | yes |
| pointer-light | 0 | yes |
| soft-bleed | 0 | yes |
| faded-spotlight | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; demo: px: pixels change; py: pixels change |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.649, no white or black flash; demo: 21 startup screenshots; poster luminance 0.731, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
