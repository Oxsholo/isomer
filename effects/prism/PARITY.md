# prism: parity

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
| cool-glass t=0 | 0 | 9.45% | 220 | 38.77 |
| cool-glass t=0.5 | 0 | 9.45% | 219 | 38.84 |
| cool-glass t=1 | 0 | 9.45% | 219 | 38.91 |
| cool-glass t=2 | 0 | 9.45% | 220 | 39.04 |
| cool-glass t=4 | 0 | 9.45% | 220 | 39.32 |
| cool-glass t=8 | 0 | 9.45% | 218 | 39.84 |
| wide-light t=0 | 0 | 11.04% | 101 | 18.29 |
| wide-light t=0.5 | 0 | 11.04% | 100 | 18.20 |
| wide-light t=1 | 0 | 11.03% | 99 | 18.09 |
| wide-light t=2 | 0 | 11.04% | 101 | 17.85 |
| wide-light t=4 | 0 | 11.05% | 101 | 17.23 |
| wide-light t=8 | 0 | 11.05% | 100 | 15.66 |
| fanned-light t=0 | 0 | 10.69% | 98 | 17.56 |
| fanned-light t=0.5 | 0 | 10.71% | 97 | 17.46 |
| fanned-light t=1 | 0 | 10.69% | 96 | 17.35 |
| fanned-light t=2 | 0 | 10.69% | 98 | 17.09 |
| fanned-light t=4 | 0 | 10.71% | 98 | 16.45 |
| fanned-light t=8 | 0 | 10.71% | 97 | 14.85 |
| shifted-source t=0 | 0 | 16.90% | 252 | 30.25 |
| shifted-source t=0.5 | 0 | 16.87% | 252 | 30.29 |
| shifted-source t=1 | 0 | 16.82% | 252 | 30.34 |
| shifted-source t=2 | 0 | 16.76% | 252 | 30.42 |
| shifted-source t=4 | 0 | 16.60% | 252 | 30.54 |
| shifted-source t=8 | 0 | 16.27% | 252 | 30.53 |
| rainbow-slant t=0 | 0 | 13.08% | 252 | 20.57 |
| rainbow-slant t=0.5 | 0 | 13.08% | 252 | 20.71 |
| rainbow-slant t=1 | 0 | 13.08% | 252 | 20.85 |
| rainbow-slant t=2 | 0 | 13.08% | 252 | 21.13 |
| rainbow-slant t=4 | 0 | 13.08% | 252 | 21.78 |
| rainbow-slant t=8 | 0 | 13.08% | 252 | 23.24 |
| lit-plaster t=0 | 0 | 88.01% | 189 | 14.36 |
| lit-plaster t=0.5 | 0 | 88.02% | 190 | 14.39 |
| lit-plaster t=1 | 0 | 88.02% | 190 | 14.42 |
| lit-plaster t=2 | 0 | 88.03% | 191 | 14.49 |
| lit-plaster t=4 | 0 | 88.02% | 195 | 14.62 |
| lit-plaster t=8 | 0 | 88.01% | 192 | 14.86 |

| Control | Min headline | Caught |
|---|---|---|
| cool-glass | 0 | yes |
| wide-light | 0 | yes |
| fanned-light | 0 | yes |
| shifted-source | 0 | yes |
| rainbow-slant | 0 | yes |
| lit-plaster | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 14 distinct frames over at least 3s (14 samples); expected at least 3; demo: 14 distinct frames over at least 3s (14 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; demo: px: pixels change; py: pixels change |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.039, no white or black flash; demo: 21 startup screenshots; poster luminance 0.063, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 14 distinct frames over at least 3s (14 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
