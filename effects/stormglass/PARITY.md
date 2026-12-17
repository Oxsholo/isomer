# stormglass: parity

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
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=8 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| fair t=0 | 0 | 10.72% | 164 | 12.78 |
| fair t=4 | 0 | 10.74% | 165 | 12.83 |
| fair t=8 | 0 | 10.74% | 165 | 12.86 |
| amber t=0 | 0 | 63.09% | 90 | 28.07 |
| amber t=4 | 0 | 63.10% | 90 | 28.07 |
| amber t=8 | 0 | 63.08% | 90 | 28.10 |
| bare t=0 | 0 | 2.64% | 164 | 5.26 |
| bare t=4 | 0 | 2.65% | 164 | 5.35 |
| bare t=8 | 0 | 2.66% | 164 | 5.43 |
| silted t=0 | 0 | 21.95% | 169 | 13.67 |
| silted t=4 | 0 | 22.00% | 169 | 13.65 |
| silted t=8 | 0 | 22.00% | 169 | 13.64 |
| lamp-low t=0 | 0 | 37.60% | 84 | 20.56 |
| lamp-low t=4 | 0 | 37.61% | 84 | 20.55 |
| lamp-low t=8 | 0 | 37.56% | 84 | 20.55 |

| Control | Min headline | Caught |
|---|---|---|
| fair | 0 | yes |
| amber | 0 | yes |
| bare | 0 | yes |
| silted | 0 | yes |
| lamp-low | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 7 distinct frames over at least 3s (7 samples); expected at least 3; demo: 7 distinct frames over at least 3s (7 samples); expected at least 3 |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.177, no white or black flash; demo: 21 startup screenshots; poster luminance 0.144, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 6 distinct frames over at least 3s (6 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
