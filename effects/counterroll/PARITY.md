# counterroll: parity

**PASS: min headline 99.5 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-10-14
- iOS: iPhone 17 Pro simulator, iOS 26.3.1
- Web: Chromium headless + SwiftShader
- Pass line: headline >= 95 (min 99.5, mean 99.6)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 99.7 | 0.00% | 94 | 0.04 |
| base t=0.08 | 99.6 | 0.01% | 99 | 0.05 |
| base t=0.16 | 99.6 | 0.01% | 144 | 0.04 |
| base t=0.25 | 99.5 | 0.01% | 148 | 0.06 |
| base t=0.35 | 99.5 | 0.01% | 130 | 0.05 |
| base t=0.5 | 99.7 | 0.00% | 94 | 0.04 |
| base t=0.8 | 99.6 | 0.00% | 112 | 0.05 |
| base t=1.5 | 99.6 | 0.00% | 94 | 0.04 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| softer t=0 | 99.7 | 0.00% | 94 | 0.04 |
| softer t=0.08 | 85.2 | 0.15% | 255 | 1.67 |
| softer t=0.16 | 57.4 | 0.43% | 255 | 4.79 |
| softer t=0.25 | 46.7 | 0.63% | 255 | 5.87 |
| softer t=0.35 | 68.7 | 0.53% | 255 | 3.26 |
| softer t=0.5 | 92.1 | 0.15% | 255 | 0.79 |
| softer t=0.8 | 97.6 | 0.03% | 249 | 0.26 |
| softer t=1.5 | 99.6 | 0.00% | 94 | 0.04 |
| late-stagger t=0 | 99.7 | 0.00% | 94 | 0.04 |
| late-stagger t=0.08 | 98.4 | 0.02% | 255 | 0.17 |
| late-stagger t=0.16 | 64.7 | 0.44% | 255 | 3.85 |
| late-stagger t=0.25 | 31.8 | 0.86% | 255 | 7.46 |
| late-stagger t=0.35 | 28.2 | 0.95% | 255 | 7.78 |
| late-stagger t=0.5 | 65.7 | 0.49% | 255 | 3.67 |
| late-stagger t=0.8 | 99.2 | 0.01% | 220 | 0.09 |
| late-stagger t=1.5 | 99.6 | 0.00% | 94 | 0.04 |

| Control | Min headline | Caught |
|---|---|---|
| softer | 46.7 | yes |
| late-stagger | 28.2 | yes |
