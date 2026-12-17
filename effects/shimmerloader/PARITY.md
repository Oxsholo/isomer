# shimmerloader: parity

**PASS: min headline 99.6 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-10-14
- iOS: iPhone 17 Pro simulator, iOS 26.3.1
- Web: Chromium headless + SwiftShader
- Pass line: headline >= 95 (min 99.6, mean 99.6)
- Motion: max position error 189.5 pt, max size error 0.7 pt, time to rest web not reached, iOS not reached

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 99.6 | 0.00% | 16 | 0.05 |
| base t=0.2 | 99.6 | 0.00% | 34 | 0.05 |
| base t=0.5 | 99.6 | 0.00% | 16 | 0.05 |
| base t=0.7 | 99.9 | 0.00% | 16 | 0.01 |
| base t=1 | 99.6 | 0.00% | 22 | 0.05 |
| base t=1.3 | 99.6 | 0.00% | 23 | 0.05 |
| base t=1.4 | 99.6 | 0.00% | 16 | 0.05 |
| base t=1.7 | 99.6 | 0.00% | 31 | 0.05 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| fast t=0 | 99.6 | 0.00% | 16 | 0.05 |
| fast t=0.2 | 16.5 | 1.28% | 52 | 2.85 |
| fast t=0.5 | 0 | 3.51% | 72 | 6.51 |
| fast t=0.7 | 0 | 2.37% | 72 | 3.48 |
| fast t=1 | 0 | 3.25% | 72 | 4.60 |
| fast t=1.3 | 0 | 1.99% | 72 | 6.53 |
| fast t=1.4 | 0 | 1.50% | 72 | 3.11 |
| fast t=1.7 | 32.9 | 1.11% | 44 | 1.74 |
| steeper t=0 | 99.6 | 0.00% | 16 | 0.05 |
| steeper t=0.2 | 98.4 | 0.00% | 35 | 0.20 |
| steeper t=0.5 | 86.2 | 0.02% | 17 | 0.45 |
| steeper t=0.7 | 87.7 | 0.00% | 16 | 0.53 |
| steeper t=1 | 90.6 | 0.00% | 21 | 0.42 |
| steeper t=1.3 | 99.5 | 0.00% | 24 | 0.06 |
| steeper t=1.4 | 99.6 | 0.00% | 16 | 0.05 |
| steeper t=1.7 | 97.2 | 0.00% | 30 | 0.10 |

| Control | Min headline | Caught |
|---|---|---|
| fast | 0 | yes |
| steeper | 86.2 | yes |
