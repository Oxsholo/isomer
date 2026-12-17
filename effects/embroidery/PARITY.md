# embroidery: parity

**PASS: min headline 100 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 16 | 0.00 |
| base t=0.18 | 100 | 0.00% | 16 | 0.00 |
| base t=0.55 | 100 | 0.00% | 16 | 0.00 |
| base t=1.2 | 100 | 0.00% | 16 | 0.00 |
| base t=2.1 | 100 | 0.00% | 21 | 0.00 |
| base t=3 | 100 | 0.00% | 21 | 0.00 |
| base t=4 | 100 | 0.00% | 21 | 0.00 |
| base t=7 | 100 | 0.00% | 21 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| cotton-thread t=0 | 100 | 0.00% | 16 | 0.00 |
| cotton-thread t=0.18 | 98.9 | 0.04% | 45 | 0.09 |
| cotton-thread t=0.55 | 94.9 | 0.17% | 47 | 0.43 |
| cotton-thread t=1.2 | 91.7 | 0.39% | 47 | 0.55 |
| cotton-thread t=2.1 | 80.4 | 0.72% | 47 | 0.80 |
| cotton-thread t=3 | 58.1 | 0.95% | 47 | 0.80 |
| cotton-thread t=4 | 58.1 | 0.95% | 47 | 0.80 |
| cotton-thread t=7 | 58.1 | 0.95% | 47 | 0.80 |
| coarse-stitches t=0 | 100 | 0.00% | 16 | 0.00 |
| coarse-stitches t=0.18 | 99.3 | 0.06% | 150 | 0.01 |
| coarse-stitches t=0.55 | 97.8 | 0.22% | 154 | 0.01 |
| coarse-stitches t=1.2 | 95 | 0.48% | 154 | 0.03 |
| coarse-stitches t=2.1 | 68.7 | 0.91% | 159 | 0.02 |
| coarse-stitches t=3 | 43.9 | 1.18% | 159 | 0.03 |
| coarse-stitches t=4 | 43.9 | 1.18% | 159 | 0.03 |
| coarse-stitches t=7 | 43.9 | 1.18% | 159 | 0.03 |

| Control | Min headline | Caught |
|---|---|---|
| cotton-thread | 58.1 | yes |
| coarse-stitches | 43.9 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 17 distinct frames before settleAt=7s; attract playback may replay afterwards; demo: 17 distinct frames before settleAt=7s; attract playback may replay afterwards |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; demo: image: image replacement changes pixels; original asset restored |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.822, no white or black flash; demo: 21 startup screenshots; poster luminance 0.411, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 16 distinct frames before settleAt=7s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
