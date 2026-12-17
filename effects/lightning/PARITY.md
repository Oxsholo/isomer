# lightning: parity

**PASS: min headline 100 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-10-14
- iOS: iPhone 17 Pro simulator, iOS 26.3.1
- Web: Chromium headless + SwiftShader
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0.1 | 100 | 0.00% | 1 | 0.00 |
| base t=0.4 | 100 | 0.00% | 1 | 0.00 |
| base t=1 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| color-replaced t=0.1 | 0 | 4.30% | 61 | 7.47 |
| color-replaced t=0.4 | 11.8 | 0.85% | 50 | 4.46 |
| color-replaced t=1 | 87.8 | 0.00% | 12 | 0.78 |
| color-replaced t=2 | 18.1 | 0.84% | 50 | 3.94 |
| color-replaced t=4 | 75.4 | 0.00% | 20 | 1.32 |
| jitter-high t=0.1 | 0 | 8.44% | 244 | 2.67 |
| jitter-high t=0.4 | 0 | 3.04% | 242 | 1.55 |
| jitter-high t=1 | 18.5 | 1.57% | 59 | 0.22 |
| jitter-high t=2 | 0 | 3.28% | 243 | 0.83 |
| jitter-high t=4 | 0 | 1.57% | 94 | 0.32 |

| Control | Min headline | Caught |
|---|---|---|
| color-replaced | 0 | yes |
| jitter-high | 0 | yes |
