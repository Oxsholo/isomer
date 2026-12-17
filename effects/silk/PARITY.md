# silk: parity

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
| base t=3 | 100 | 0.00% | 1 | 0.00 |
| base t=5 | 100 | 0.00% | 1 | 0.00 |
| base t=10 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| light-cool t=0 | 0 | 95.72% | 178 | 58.84 |
| light-cool t=3 | 0 | 95.99% | 177 | 60.47 |
| light-cool t=5 | 0 | 95.90% | 177 | 58.41 |
| light-cool t=10 | 0 | 95.75% | 177 | 60.06 |
| lamp-moved t=0 | 0 | 51.50% | 218 | 18.47 |
| lamp-moved t=3 | 0 | 49.55% | 218 | 25.37 |
| lamp-moved t=5 | 0 | 45.08% | 220 | 18.10 |
| lamp-moved t=10 | 0 | 51.04% | 219 | 27.12 |
| folds-wrong t=0 | 0 | 45.28% | 233 | 12.62 |
| folds-wrong t=3 | 0 | 45.17% | 238 | 20.10 |
| folds-wrong t=5 | 0 | 48.14% | 239 | 14.45 |
| folds-wrong t=10 | 0 | 47.58% | 227 | 11.56 |
| low-lamp-deep-folds t=0 | 0 | 32.09% | 141 | 10.17 |
| low-lamp-deep-folds t=3 | 0 | 31.76% | 150 | 11.66 |
| low-lamp-deep-folds t=5 | 0 | 28.51% | 147 | 9.63 |
| low-lamp-deep-folds t=10 | 0 | 29.12% | 146 | 14.21 |
| pressed-white-shine t=0 | 0 | 62.18% | 244 | 34.25 |
| pressed-white-shine t=3 | 0 | 61.55% | 241 | 25.85 |
| pressed-white-shine t=5 | 0 | 60.11% | 240 | 15.15 |
| pressed-white-shine t=10 | 0 | 59.84% | 244 | 23.96 |

| Control | Min headline | Caught |
|---|---|---|
| light-cool | 0 | yes |
| lamp-moved | 0 | yes |
| folds-wrong | 0 | yes |
| low-lamp-deep-folds | 0 | yes |
| pressed-white-shine | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; demo: px: pixels change; py: pixels change |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.128, no white or black flash; demo: 21 startup screenshots; poster luminance 0.126, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
