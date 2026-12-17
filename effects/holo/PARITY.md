# holo: parity

**PASS: min headline 100 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-10-14
- iOS: iPhone 17 Pro simulator, iOS 26.3.1
- Web: Chromium headless + SwiftShader
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=0.5 | 100 | 0.00% | 1 | 0.00 |
| base t=1 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| tilt-flipped t=0 | 0 | 86.73% | 200 | 47.86 |
| tilt-flipped t=0.5 | 0 | 86.81% | 204 | 47.78 |
| tilt-flipped t=1 | 0 | 86.93% | 205 | 46.37 |
| tilt-flipped t=2 | 0 | 86.82% | 206 | 42.72 |
| tilt-flipped t=4 | 0 | 86.92% | 208 | 50.45 |
| hue-shift t=0 | 0 | 73.60% | 143 | 73.17 |
| hue-shift t=0.5 | 0 | 73.83% | 143 | 72.51 |
| hue-shift t=1 | 0 | 74.28% | 143 | 72.57 |
| hue-shift t=2 | 0 | 74.68% | 143 | 69.81 |
| hue-shift t=4 | 0 | 74.58% | 143 | 61.40 |

| Control | Min headline | Caught |
|---|---|---|
| tilt-flipped | 0 | yes |
| hue-shift | 0 | yes |
