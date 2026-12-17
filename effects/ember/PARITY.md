# ember: parity

**PASS: min headline 100 >= 95, and 4 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=1 | 100 | 0.00% | 1 | 0.00 |
| base t=3.4 | 100 | 0.00% | 1 | 0.00 |
| base t=7 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| accent-replaced t=0 | 0 | 27.15% | 166 | 34.73 |
| accent-replaced t=1 | 0 | 27.47% | 166 | 34.91 |
| accent-replaced t=3.4 | 0 | 28.16% | 168 | 35.97 |
| accent-replaced t=7 | 0 | 28.46% | 169 | 37.47 |
| horizon-raised t=0 | 0 | 52.85% | 255 | 41.67 |
| horizon-raised t=1 | 0 | 53.47% | 255 | 42.60 |
| horizon-raised t=3.4 | 0 | 54.38% | 255 | 44.17 |
| horizon-raised t=7 | 0 | 54.77% | 255 | 45.50 |
| flat-world t=0 | 0 | 48.89% | 254 | 18.05 |
| flat-world t=1 | 0 | 49.12% | 254 | 18.43 |
| flat-world t=3.4 | 0 | 49.78% | 254 | 18.50 |
| flat-world t=7 | 0 | 50.81% | 255 | 19.16 |
| pure-flame t=0 | 0 | 8.70% | 126 | 4.77 |
| pure-flame t=1 | 0 | 9.36% | 126 | 4.98 |
| pure-flame t=3.4 | 0 | 10.98% | 127 | 5.22 |
| pure-flame t=7 | 0 | 12.67% | 128 | 4.54 |

| Control | Min headline | Caught |
|---|---|---|
| accent-replaced | 0 | yes |
| horizon-raised | 0 | yes |
| flat-world | 0 | yes |
| pure-flame | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 14 distinct frames over at least 3s (14 samples); expected at least 3; demo: 14 distinct frames over at least 3s (14 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; demo: px: pixels change; py: pixels change |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.067, no white or black flash; demo: 21 startup screenshots; poster luminance 0.093, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 15 distinct frames over at least 3s (15 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
