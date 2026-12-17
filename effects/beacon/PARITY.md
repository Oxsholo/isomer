# beacon: parity

**PASS: min headline 100 >= 95, and 3 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 31 | 0.00 |
| base t=0.18 | 100 | 0.00% | 31 | 0.00 |
| base t=0.82 | 100 | 0.00% | 34 | 0.00 |
| base t=1.6 | 100 | 0.00% | 36 | 0.00 |
| base t=3.2 | 100 | 0.00% | 31 | 0.00 |
| base t=5 | 100 | 0.00% | 36 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| paused t=0 | 86.4 | 0.20% | 175 | 0.95 |
| paused t=0.18 | 84.6 | 0.28% | 175 | 1.08 |
| paused t=0.82 | 80.3 | 0.21% | 181 | 1.20 |
| paused t=1.6 | 73.4 | 0.32% | 186 | 1.43 |
| paused t=3.2 | 86.4 | 0.20% | 175 | 0.95 |
| paused t=5 | 74.3 | 0.27% | 186 | 1.37 |
| broad-signal t=0 | 72.4 | 0.49% | 244 | 1.34 |
| broad-signal t=0.18 | 69.4 | 0.67% | 244 | 1.48 |
| broad-signal t=0.82 | 65.3 | 0.47% | 242 | 1.75 |
| broad-signal t=1.6 | 56.7 | 0.66% | 237 | 2.34 |
| broad-signal t=3.2 | 72.4 | 0.49% | 244 | 1.34 |
| broad-signal t=5 | 58.5 | 0.61% | 238 | 2.18 |
| cool-signal t=0 | 86.1 | 0.20% | 137 | 1.48 |
| cool-signal t=0.18 | 84.2 | 0.26% | 137 | 1.65 |
| cool-signal t=0.82 | 79.4 | 0.20% | 149 | 1.82 |
| cool-signal t=1.6 | 75.1 | 0.21% | 159 | 2.11 |
| cool-signal t=3.2 | 86.1 | 0.20% | 137 | 1.48 |
| cool-signal t=5 | 75.7 | 0.21% | 159 | 2.03 |

| Control | Min headline | Caught |
|---|---|---|
| paused | 73.4 | yes |
| broad-signal | 56.7 | yes |
| cool-signal | 75.1 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 19 distinct frames over at least 3s (19 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.001, no white or black flash; demo: 21 startup screenshots; poster luminance 0.070, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 19 distinct frames over at least 3s (19 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
