# voronoi: parity

**PASS: min headline 100 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-10-14
- iOS: iPhone 17 Pro simulator, iOS 26.3.1
- Web: Chromium headless + SwiftShader
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 43 | 0.00 |
| base t=0.5 | 100 | 0.00% | 44 | 0.00 |
| base t=1 | 100 | 0.00% | 47 | 0.00 |
| base t=2 | 100 | 0.00% | 36 | 0.00 |
| base t=4 | 100 | 0.00% | 45 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| edge-color-replaced t=0 | 0 | 23.34% | 135 | 13.02 |
| edge-color-replaced t=0.5 | 0 | 23.30% | 134 | 13.17 |
| edge-color-replaced t=1 | 0 | 23.29% | 137 | 13.23 |
| edge-color-replaced t=2 | 0 | 23.19% | 131 | 12.82 |
| edge-color-replaced t=4 | 0 | 23.49% | 134 | 12.80 |
| scale-increased t=0 | 0 | 58.46% | 191 | 6.71 |
| scale-increased t=0.5 | 0 | 58.38% | 191 | 6.61 |
| scale-increased t=1 | 0 | 58.38% | 192 | 6.56 |
| scale-increased t=2 | 0 | 58.26% | 193 | 6.47 |
| scale-increased t=4 | 0 | 58.19% | 193 | 6.25 |

| Control | Min headline | Caught |
|---|---|---|
| edge-color-replaced | 0 | yes |
| scale-increased | 0 | yes |
