# snowfall: parity

**PASS: min headline 100 >= 95, and 4 wrong-knob controls caught.**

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
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=9 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| lamp-replaced t=0 | 0 | 20.06% | 88 | 20.70 |
| lamp-replaced t=2 | 0 | 20.25% | 88 | 20.66 |
| lamp-replaced t=4 | 0 | 20.35% | 88 | 20.78 |
| lamp-replaced t=9 | 0 | 20.16% | 88 | 20.64 |
| narrow-cone t=0 | 0 | 11.25% | 188 | 7.63 |
| narrow-cone t=2 | 0 | 11.36% | 188 | 7.60 |
| narrow-cone t=4 | 0 | 11.39% | 185 | 7.60 |
| narrow-cone t=9 | 0 | 11.30% | 186 | 7.61 |
| heavy-fall t=0 | 32.4 | 1.11% | 155 | 0.81 |
| heavy-fall t=2 | 38.7 | 1.08% | 160 | 0.81 |
| heavy-fall t=4 | 22.2 | 1.23% | 154 | 1.18 |
| heavy-fall t=9 | 18.3 | 1.25% | 167 | 0.89 |
| pointer-left t=0 | 0 | 1.68% | 164 | 0.31 |
| pointer-left t=2 | 0 | 2.47% | 158 | 1.52 |
| pointer-left t=4 | 0 | 3.08% | 161 | 1.30 |
| pointer-left t=9 | 0 | 2.48% | 167 | 1.09 |

| Control | Min headline | Caught |
|---|---|---|
| lamp-replaced | 0 | yes |
| narrow-cone | 0 | yes |
| heavy-fall | 18.3 | yes |
| pointer-left | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 13 distinct frames over at least 3s (13 samples); expected at least 3; demo: 13 distinct frames over at least 3s (13 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; demo: px: pixels change |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.100, no white or black flash; demo: 21 startup screenshots; poster luminance 0.120, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 13 distinct frames over at least 3s (13 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
