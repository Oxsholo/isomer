# togglespring: parity

**PASS: min headline 99.4 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-10-14
- iOS: iPhone 17 Pro simulator, iOS 26.3.1
- Web: Chromium headless + SwiftShader
- Pass line: headline >= 95 (min 99.4, mean 99.7)
- Motion: max position error 0.3 pt, max size error 0.7 pt, time to rest web 0.3 s, iOS 0.3 s

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 99.8 | 0.00% | 52 | 0.03 |
| base t=0.06 | 99.4 | 0.00% | 102 | 0.07 |
| base t=0.12 | 99.8 | 0.00% | 70 | 0.03 |
| base t=0.2 | 99.8 | 0.00% | 68 | 0.03 |
| base t=0.3 | 99.8 | 0.00% | 57 | 0.03 |
| base t=0.45 | 99.8 | 0.00% | 59 | 0.03 |
| base t=0.8 | 99.8 | 0.00% | 53 | 0.03 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| soft t=0 | 99.8 | 0.00% | 52 | 0.03 |
| soft t=0.06 | 0 | 1.67% | 199 | 5.68 |
| soft t=0.12 | 0 | 1.76% | 202 | 6.35 |
| soft t=0.2 | 95.7 | 0.18% | 255 | 0.31 |
| soft t=0.3 | 97.8 | 0.10% | 254 | 0.16 |
| soft t=0.45 | 98.7 | 0.02% | 203 | 0.13 |
| soft t=0.8 | 99.8 | 0.00% | 57 | 0.03 |
| no-overshoot t=0 | 99.8 | 0.00% | 52 | 0.03 |
| no-overshoot t=0.06 | 59.7 | 0.15% | 199 | 2.60 |
| no-overshoot t=0.12 | 0 | 1.71% | 202 | 4.96 |
| no-overshoot t=0.2 | 55.9 | 0.37% | 255 | 2.06 |
| no-overshoot t=0.3 | 93.6 | 0.07% | 203 | 0.46 |
| no-overshoot t=0.45 | 98.9 | 0.00% | 154 | 0.13 |
| no-overshoot t=0.8 | 99.8 | 0.00% | 53 | 0.03 |

| Control | Min headline | Caught |
|---|---|---|
| soft | 0 | yes |
| no-overshoot | 0 | yes |
