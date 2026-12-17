# matchstrike: parity

**PASS: min headline 100 >= 95, and 5 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 2 | 0.00 |
| base t=0.08 | 100 | 0.00% | 2 | 0.00 |
| base t=0.15 | 100 | 0.00% | 1 | 0.00 |
| base t=0.3 | 100 | 0.00% | 1 | 0.00 |
| base t=0.6 | 100 | 0.00% | 1 | 0.00 |
| base t=1.2 | 100 | 0.00% | 1 | 0.00 |
| base t=2.5 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| gas-blue t=0 | 100 | 0.00% | 2 | 0.00 |
| gas-blue t=0.08 | 100 | 0.00% | 2 | 0.00 |
| gas-blue t=0.15 | 0 | 2.72% | 63 | 12.83 |
| gas-blue t=0.3 | 0 | 8.20% | 75 | 13.50 |
| gas-blue t=0.6 | 0 | 4.83% | 77 | 16.27 |
| gas-blue t=1.2 | 0 | 2.08% | 77 | 12.07 |
| gas-blue t=2.5 | 0 | 2.06% | 77 | 12.16 |
| straight-up t=0 | 100 | 0.00% | 2 | 0.00 |
| straight-up t=0.08 | 100 | 0.00% | 2 | 0.00 |
| straight-up t=0.15 | 96.5 | 0.34% | 117 | 0.01 |
| straight-up t=0.3 | 0 | 1.76% | 159 | 0.17 |
| straight-up t=0.6 | 0 | 2.45% | 146 | 0.43 |
| straight-up t=1.2 | 0 | 1.99% | 139 | 0.46 |
| straight-up t=2.5 | 53.5 | 1.11% | 108 | 0.17 |
| no-flare t=0 | 100 | 0.00% | 2 | 0.00 |
| no-flare t=0.08 | 100 | 0.00% | 2 | 0.00 |
| no-flare t=0.15 | 0 | 11.19% | 216 | 22.79 |
| no-flare t=0.3 | 0 | 18.40% | 233 | 45.65 |
| no-flare t=0.6 | 0 | 6.14% | 145 | 17.10 |
| no-flare t=1.2 | 100 | 0.00% | 1 | 0.00 |
| no-flare t=2.5 | 100 | 0.00% | 1 | 0.00 |
| candle t=0 | 100 | 0.00% | 2 | 0.00 |
| candle t=0.08 | 100 | 0.00% | 2 | 0.00 |
| candle t=0.15 | 62.4 | 0.52% | 99 | 3.54 |
| candle t=0.3 | 0 | 2.73% | 110 | 8.68 |
| candle t=0.6 | 0 | 8.71% | 125 | 12.54 |
| candle t=1.2 | 0 | 7.83% | 125 | 10.59 |
| candle t=2.5 | 0 | 7.57% | 125 | 10.65 |
| tall-flame t=0 | 100 | 0.00% | 2 | 0.00 |
| tall-flame t=0.08 | 100 | 0.00% | 2 | 0.00 |
| tall-flame t=0.15 | 0 | 1.15% | 152 | 9.14 |
| tall-flame t=0.3 | 0 | 5.17% | 192 | 27.12 |
| tall-flame t=0.6 | 0 | 5.52% | 169 | 19.88 |
| tall-flame t=1.2 | 0 | 3.71% | 151 | 13.05 |
| tall-flame t=2.5 | 0 | 3.61% | 143 | 13.19 |

| Control | Min headline | Caught |
|---|---|---|
| gas-blue | 0 | yes |
| straight-up | 0 | yes |
| no-flare | 0 | yes |
| candle | 0 | yes |
| tall-flame | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 8 distinct frames before settleAt=2.5s; attract playback may replay afterwards; demo: 8 distinct frames before settleAt=2.5s; attract playback may replay afterwards |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.003, no white or black flash; demo: 21 startup screenshots; poster luminance 0.046, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 14 distinct frames before settleAt=2.5s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
