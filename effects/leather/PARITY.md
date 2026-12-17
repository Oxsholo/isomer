# leather: parity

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
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=5 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| tan t=0 | 0 | 99.66% | 125 | 31.41 |
| tan t=2 | 0 | 99.68% | 125 | 32.13 |
| tan t=5 | 0 | 99.72% | 125 | 32.19 |
| coarse-grain t=0 | 0 | 26.78% | 78 | 0.20 |
| coarse-grain t=2 | 0 | 27.01% | 79 | 0.20 |
| coarse-grain t=5 | 0 | 27.37% | 80 | 0.20 |
| flat-panel t=0 | 37.6 | 1.96% | 78 | 2.10 |
| flat-panel t=2 | 37 | 2.00% | 78 | 2.12 |
| flat-panel t=5 | 35.8 | 2.10% | 79 | 2.14 |
| tilted t=0 | 0 | 73.54% | 108 | 24.95 |
| tilted t=2 | 0 | 72.30% | 108 | 25.09 |
| tilted t=5 | 0 | 72.84% | 108 | 25.21 |
| low-lamp-deep-pebble t=0 | 0 | 35.97% | 114 | 15.12 |
| low-lamp-deep-pebble t=2 | 0 | 36.85% | 108 | 14.96 |
| low-lamp-deep-pebble t=5 | 0 | 37.77% | 112 | 15.01 |
| mottled-burnished-bright t=0 | 0 | 59.82% | 52 | 12.82 |
| mottled-burnished-bright t=2 | 0 | 60.88% | 52 | 12.85 |
| mottled-burnished-bright t=5 | 0 | 62.35% | 52 | 12.86 |

| Control | Min headline | Caught |
|---|---|---|
| tan | 0 | yes |
| coarse-grain | 0 | yes |
| flat-panel | 35.8 | yes |
| tilted | 0 | yes |
| low-lamp-deep-pebble | 0 | yes |
| mottled-burnished-bright | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 19 distinct frames over at least 3s (19 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.231, no white or black flash; demo: 21 startup screenshots; poster luminance 0.079, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
