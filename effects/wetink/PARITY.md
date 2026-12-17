# wetink: parity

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
| base t=0.4 | 100 | 0.00% | 1 | 0.00 |
| base t=0.9 | 100 | 0.00% | 1 | 0.00 |
| base t=1.5 | 100 | 0.00% | 1 | 0.00 |
| base t=3 | 100 | 0.00% | 1 | 0.00 |
| base t=6 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| feather-tripled t=0 | 100 | 0.00% | 1 | 0.00 |
| feather-tripled t=0.4 | 97.7 | 0.04% | 191 | 0.24 |
| feather-tripled t=0.9 | 93 | 0.15% | 200 | 0.69 |
| feather-tripled t=1.5 | 86.5 | 0.35% | 219 | 1.24 |
| feather-tripled t=3 | 77 | 0.60% | 231 | 1.38 |
| feather-tripled t=6 | 74.6 | 0.63% | 231 | 1.38 |
| dry-doubled t=0 | 100 | 0.00% | 1 | 0.00 |
| dry-doubled t=0.4 | 100 | 0.00% | 1 | 0.00 |
| dry-doubled t=0.9 | 99.4 | 0.00% | 5 | 0.08 |
| dry-doubled t=1.5 | 95.8 | 0.06% | 64 | 0.44 |
| dry-doubled t=3 | 62.9 | 0.79% | 112 | 0.65 |
| dry-doubled t=6 | 100 | 0.00% | 3 | 0.00 |
| pale-dried t=0 | 100 | 0.00% | 1 | 0.00 |
| pale-dried t=0.4 | 100 | 0.00% | 1 | 0.00 |
| pale-dried t=0.9 | 99.5 | 0.00% | 5 | 0.06 |
| pale-dried t=1.5 | 96.3 | 0.14% | 24 | 0.28 |
| pale-dried t=3 | 9 | 1.23% | 62 | 1.83 |
| pale-dried t=6 | 0 | 1.28% | 62 | 1.84 |
| rough-paper t=0 | 93.9 | 0.00% | 5 | 0.01 |
| rough-paper t=0.4 | 93.9 | 0.00% | 5 | 0.01 |
| rough-paper t=0.9 | 93.9 | 0.00% | 5 | 0.01 |
| rough-paper t=1.5 | 93.9 | 0.00% | 14 | 0.02 |
| rough-paper t=3 | 91.1 | 0.23% | 38 | 0.08 |
| rough-paper t=6 | 88.4 | 0.28% | 41 | 0.10 |

| Control | Min headline | Caught |
|---|---|---|
| feather-tripled | 74.6 | yes |
| dry-doubled | 62.9 | yes |
| pale-dried | 0 | yes |
| rough-paper | 88.4 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 39 distinct frames before settleAt=9s; attract playback may replay afterwards; demo: 39 distinct frames before settleAt=9s; attract playback may replay afterwards |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; demo: image: image replacement changes pixels; original asset restored |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.943, no white or black flash; demo: 21 startup screenshots; poster luminance 0.471, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 24 distinct frames before settleAt=9s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
