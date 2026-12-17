# metallic: parity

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
| tilt-flipped t=0 | 0 | 70.43% | 155 | 29.95 |
| tilt-flipped t=0.5 | 0 | 70.38% | 154 | 29.78 |
| tilt-flipped t=1 | 0 | 70.30% | 154 | 29.58 |
| tilt-flipped t=2 | 0 | 70.17% | 154 | 29.15 |
| tilt-flipped t=4 | 0 | 69.97% | 154 | 28.52 |
| brush-off t=0 | 0 | 8.10% | 56 | 0.56 |
| brush-off t=0.5 | 0 | 8.13% | 56 | 0.56 |
| brush-off t=1 | 0 | 8.15% | 56 | 0.56 |
| brush-off t=2 | 0 | 8.21% | 55 | 0.56 |
| brush-off t=4 | 0 | 8.26% | 55 | 0.56 |

| Control | Min headline | Caught |
|---|---|---|
| tilt-flipped | 0 | yes |
| brush-off | 0 | yes |
