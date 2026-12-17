# press: parity

**PASS: min headline 99.1 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-10-14
- iOS: iPhone 17 Pro simulator, iOS 26.3.1
- Web: Chromium headless + SwiftShader
- Pass line: headline >= 95 (min 99.1, mean 99.4)
- Motion: max position error 0.2 pt, max size error 0.7 pt, time to rest web not reached, iOS not reached

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 99.9 | 0.00% | 66 | 0.01 |
| base t=0.08 | 99.2 | 0.00% | 233 | 0.11 |
| base t=0.16 | 99.6 | 0.00% | 73 | 0.05 |
| base t=0.25 | 99.4 | 0.00% | 104 | 0.07 |
| base t=0.3 | 99.5 | 0.00% | 86 | 0.06 |
| base t=0.4 | 99.4 | 0.00% | 124 | 0.08 |
| base t=0.6 | 99.1 | 0.00% | 232 | 0.11 |
| base t=1 | 99.2 | 0.00% | 245 | 0.10 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| stiffer-up t=0 | 99.9 | 0.00% | 66 | 0.01 |
| stiffer-up t=0.08 | 99.2 | 0.00% | 233 | 0.11 |
| stiffer-up t=0.16 | 99.6 | 0.00% | 73 | 0.05 |
| stiffer-up t=0.25 | 99.4 | 0.00% | 104 | 0.07 |
| stiffer-up t=0.3 | 86.9 | 0.27% | 255 | 1.30 |
| stiffer-up t=0.4 | 83.5 | 0.42% | 255 | 1.53 |
| stiffer-up t=0.6 | 94.2 | 0.11% | 255 | 0.58 |
| stiffer-up t=1 | 99.8 | 0.00% | 84 | 0.03 |
| quick-tap t=0 | 99.9 | 0.00% | 66 | 0.01 |
| quick-tap t=0.08 | 99.2 | 0.00% | 233 | 0.11 |
| quick-tap t=0.16 | 70.7 | 0.68% | 255 | 2.82 |
| quick-tap t=0.25 | 0 | 1.96% | 255 | 7.14 |
| quick-tap t=0.3 | 0 | 1.93% | 255 | 6.64 |
| quick-tap t=0.4 | 84.4 | 0.42% | 255 | 1.44 |
| quick-tap t=0.6 | 94.7 | 0.10% | 255 | 0.53 |
| quick-tap t=1 | 99.2 | 0.00% | 245 | 0.10 |

| Control | Min headline | Caught |
|---|---|---|
| stiffer-up | 83.5 | yes |
| quick-tap | 0 | yes |
