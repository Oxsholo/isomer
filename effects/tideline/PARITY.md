# tideline: parity

**PASS: min headline 100 >= 95, and 5 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=5 | 100 | 0.00% | 1 | 0.00 |
| base t=9 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| cool-foam t=0 | 93.2 | 0.18% | 114 | 0.62 |
| cool-foam t=2 | 93.3 | 0.20% | 117 | 0.59 |
| cool-foam t=5 | 92.4 | 0.22% | 117 | 0.68 |
| cool-foam t=9 | 92.4 | 0.23% | 114 | 0.67 |
| short-reach t=0 | 56.2 | 0.04% | 20 | 3.17 |
| short-reach t=2 | 17.8 | 0.71% | 214 | 5.38 |
| short-reach t=5 | 15.1 | 0.86% | 213 | 5.53 |
| short-reach t=9 | 42.7 | 0.80% | 209 | 3.17 |
| fast-drying t=0 | 56.1 | 0.04% | 20 | 3.18 |
| fast-drying t=2 | 59.9 | 0.02% | 19 | 2.99 |
| fast-drying t=5 | 64.3 | 0.00% | 16 | 2.71 |
| fast-drying t=9 | 55.4 | 0.05% | 20 | 3.27 |
| even-waves-left-light t=0 | 55.3 | 0.10% | 36 | 3.21 |
| even-waves-left-light t=2 | 0 | 1.50% | 216 | 6.66 |
| even-waves-left-light t=5 | 0 | 1.87% | 216 | 5.95 |
| even-waves-left-light t=9 | 30.5 | 1.11% | 212 | 3.30 |
| ridged-no-lines t=0 | 94.5 | 0.00% | 17 | 0.19 |
| ridged-no-lines t=2 | 96.6 | 0.00% | 16 | 0.18 |
| ridged-no-lines t=5 | 94.7 | 0.00% | 15 | 0.16 |
| ridged-no-lines t=9 | 95 | 0.00% | 13 | 0.13 |

| Control | Min headline | Caught |
|---|---|---|
| cool-foam | 92.4 | yes |
| short-reach | 15.1 | yes |
| fast-drying | 55.4 | yes |
| even-waves-left-light | 0 | yes |
| ridged-no-lines | 94.5 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 13 distinct frames over at least 3s (13 samples); expected at least 3 |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.084, no white or black flash; demo: 21 startup screenshots; poster luminance 0.082, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 15 distinct frames over at least 3s (15 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
