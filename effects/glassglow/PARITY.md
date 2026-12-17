# glassglow: parity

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
| pointer-moved t=0 | 0 | 11.73% | 158 | 15.38 |
| pointer-moved t=0.5 | 0 | 12.90% | 170 | 17.15 |
| pointer-moved t=1 | 0 | 13.80% | 180 | 18.59 |
| pointer-moved t=2 | 0 | 14.19% | 184 | 19.17 |
| pointer-moved t=4 | 0 | 10.24% | 141 | 13.17 |
| corners-rounder t=0 | 47.2 | 1.31% | 95 | 0.47 |
| corners-rounder t=0.5 | 47.2 | 1.31% | 97 | 0.47 |
| corners-rounder t=1 | 47.1 | 1.30% | 98 | 0.48 |
| corners-rounder t=2 | 47.1 | 1.30% | 99 | 0.48 |
| corners-rounder t=4 | 47.2 | 1.31% | 94 | 0.46 |

| Control | Min headline | Caught |
|---|---|---|
| pointer-moved | 0 | yes |
| corners-rounder | 47.1 | yes |
