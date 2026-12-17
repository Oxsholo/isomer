# plasma: parity

**PASS: min headline 99.9 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-10-14
- iOS: iPhone 17 Pro simulator, iOS 26.3.1
- Web: Chromium headless + SwiftShader
- Pass line: headline >= 95 (min 99.9, mean 99.9)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.01 |
| base t=0.5 | 99.9 | 0.00% | 1 | 0.01 |
| base t=1 | 99.9 | 0.00% | 1 | 0.01 |
| base t=2 | 100 | 0.00% | 1 | 0.01 |
| base t=4 | 99.9 | 0.00% | 1 | 0.01 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| hue-shift t=0 | 0 | 83.76% | 119 | 52.36 |
| hue-shift t=0.5 | 0 | 83.49% | 116 | 51.46 |
| hue-shift t=1 | 0 | 83.79% | 149 | 49.91 |
| hue-shift t=2 | 0 | 86.50% | 144 | 49.77 |
| hue-shift t=4 | 0 | 86.42% | 110 | 50.32 |
| scale-doubled t=0 | 0 | 72.16% | 157 | 28.59 |
| scale-doubled t=0.5 | 0 | 72.43% | 150 | 38.05 |
| scale-doubled t=1 | 0 | 73.23% | 169 | 31.77 |
| scale-doubled t=2 | 0 | 70.89% | 177 | 23.09 |
| scale-doubled t=4 | 0 | 64.93% | 132 | 34.38 |

| Control | Min headline | Caught |
|---|---|---|
| hue-shift | 0 | yes |
| scale-doubled | 0 | yes |
