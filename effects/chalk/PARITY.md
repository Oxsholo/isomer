# chalk: parity

**PASS: min headline 100 >= 95, and 6 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=0.9 | 100 | 0.00% | 1 | 0.00 |
| base t=1.7 | 100 | 0.00% | 1 | 0.00 |
| base t=2.8 | 100 | 0.00% | 1 | 0.00 |
| base t=5.5 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| accent-replaced t=0 | 86.8 | 0.00% | 6 | 0.90 |
| accent-replaced t=0.9 | 50.7 | 0.50% | 91 | 4.53 |
| accent-replaced t=1.7 | 0 | 1.00% | 90 | 4.95 |
| accent-replaced t=2.8 | 0 | 1.33% | 90 | 4.54 |
| accent-replaced t=5.5 | 0 | 1.29% | 90 | 4.35 |
| broken-solid t=0 | 100 | 0.00% | 1 | 0.00 |
| broken-solid t=0.9 | 96.7 | 0.15% | 203 | 0.21 |
| broken-solid t=1.7 | 92.8 | 0.30% | 198 | 0.28 |
| broken-solid t=2.8 | 85.7 | 0.41% | 197 | 0.27 |
| broken-solid t=5.5 | 85.7 | 0.41% | 197 | 0.27 |
| dust-off t=0 | 100 | 0.00% | 1 | 0.00 |
| dust-off t=0.9 | 86.6 | 0.33% | 200 | 1.26 |
| dust-off t=1.7 | 81.7 | 0.46% | 199 | 1.72 |
| dust-off t=2.8 | 88.5 | 0.25% | 203 | 1.13 |
| dust-off t=5.5 | 100 | 0.00% | 1 | 0.00 |
| write-slowed t=0 | 100 | 0.00% | 1 | 0.00 |
| write-slowed t=0.9 | 69.7 | 0.54% | 215 | 3.11 |
| write-slowed t=1.7 | 8.2 | 1.10% | 219 | 6.10 |
| write-slowed t=2.8 | 2.7 | 1.15% | 216 | 6.73 |
| write-slowed t=5.5 | 100 | 0.00% | 1 | 0.00 |
| bold-steady-hand t=0 | 100 | 0.00% | 1 | 0.00 |
| bold-steady-hand t=0.9 | 87.3 | 0.16% | 198 | 1.39 |
| bold-steady-hand t=1.7 | 82.4 | 0.33% | 194 | 1.78 |
| bold-steady-hand t=2.8 | 80.9 | 0.48% | 195 | 1.78 |
| bold-steady-hand t=5.5 | 80.9 | 0.48% | 194 | 1.78 |
| pale-slate-ghosts t=0 | 0 | 82.23% | 62 | 11.54 |
| pale-slate-ghosts t=0.9 | 0 | 82.34% | 67 | 11.54 |
| pale-slate-ghosts t=1.7 | 0 | 82.40% | 65 | 11.54 |
| pale-slate-ghosts t=2.8 | 0 | 82.60% | 63 | 11.54 |
| pale-slate-ghosts t=5.5 | 0 | 82.55% | 63 | 11.54 |

| Control | Min headline | Caught |
|---|---|---|
| accent-replaced | 0 | yes |
| broken-solid | 85.7 | yes |
| dust-off | 81.7 | yes |
| write-slowed | 2.7 | yes |
| bold-steady-hand | 80.9 | yes |
| pale-slate-ghosts | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 22 distinct frames before settleAt=5.5s; attract playback may replay afterwards; demo: 22 distinct frames before settleAt=5.5s; attract playback may replay afterwards |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; demo: image: image replacement changes pixels; original asset restored |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.101, no white or black flash; demo: 21 startup screenshots; poster luminance 0.068, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 12 distinct frames before settleAt=5.5s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
