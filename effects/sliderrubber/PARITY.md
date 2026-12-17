# sliderrubber: parity

**PASS: min headline 99.7 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-10-14
- iOS: iPhone 17 Pro simulator, iOS 26.3.1
- Web: Chromium headless + SwiftShader
- Pass line: headline >= 95 (min 99.7, mean 99.8)
- Motion: max position error 0.2 pt, max size error 0.3 pt, time to rest web 0.9 s, iOS not reached

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 99.8 | 0.00% | 76 | 0.02 |
| base t=0.1 | 99.9 | 0.00% | 77 | 0.01 |
| base t=0.2 | 99.8 | 0.00% | 105 | 0.02 |
| base t=0.3 | 99.7 | 0.00% | 92 | 0.03 |
| base t=0.45 | 99.7 | 0.00% | 94 | 0.03 |
| base t=0.6 | 99.7 | 0.00% | 124 | 0.04 |
| base t=0.9 | 99.9 | 0.00% | 87 | 0.01 |
| base t=1.5 | 99.7 | 0.00% | 78 | 0.03 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| softer t=0 | 99.8 | 0.00% | 76 | 0.02 |
| softer t=0.1 | 67.9 | 0.49% | 255 | 3.40 |
| softer t=0.2 | 64.8 | 0.49% | 255 | 3.79 |
| softer t=0.3 | 95.3 | 0.10% | 255 | 0.46 |
| softer t=0.45 | 71.3 | 0.34% | 255 | 3.16 |
| softer t=0.6 | 94.5 | 0.07% | 255 | 0.60 |
| softer t=0.9 | 97.1 | 0.03% | 255 | 0.33 |
| softer t=1.5 | 99.9 | 0.00% | 96 | 0.01 |
| less-bounce t=0 | 99.8 | 0.00% | 76 | 0.02 |
| less-bounce t=0.1 | 74.9 | 0.28% | 255 | 2.79 |
| less-bounce t=0.2 | 64.8 | 0.49% | 255 | 3.79 |
| less-bounce t=0.3 | 66.4 | 0.43% | 255 | 3.66 |
| less-bounce t=0.45 | 98.2 | 0.00% | 255 | 0.22 |
| less-bounce t=0.6 | 94 | 0.07% | 255 | 0.66 |
| less-bounce t=0.9 | 99.2 | 0.00% | 255 | 0.10 |
| less-bounce t=1.5 | 99.8 | 0.00% | 76 | 0.03 |

| Control | Min headline | Caught |
|---|---|---|
| softer | 64.8 | yes |
| less-bounce | 64.8 | yes |
