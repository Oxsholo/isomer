# ruler: parity

**PASS: min headline 100 >= 95, and 3 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 24 | 0.00 |
| base t=0.08 | 100 | 0.00% | 26 | 0.00 |
| base t=0.18 | 100 | 0.00% | 25 | 0.00 |
| base t=0.35 | 100 | 0.00% | 26 | 0.00 |
| base t=0.8 | 100 | 0.00% | 27 | 0.00 |
| base t=2 | 100 | 0.00% | 27 | 0.00 |
| base t=5 | 100 | 0.00% | 27 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| full-travel t=0 | 87.4 | 0.57% | 255 | 0.37 |
| full-travel t=0.08 | 91.5 | 0.52% | 255 | 0.17 |
| full-travel t=0.18 | 84.9 | 0.68% | 226 | 0.29 |
| full-travel t=0.35 | 78 | 0.67% | 250 | 0.66 |
| full-travel t=0.8 | 79.5 | 0.67% | 255 | 0.72 |
| full-travel t=2 | 79.6 | 0.66% | 255 | 0.72 |
| full-travel t=5 | 79.6 | 0.66% | 255 | 0.72 |
| fine-ticks t=0 | 93.3 | 0.27% | 226 | 0.50 |
| fine-ticks t=0.08 | 92.6 | 0.28% | 226 | 0.57 |
| fine-ticks t=0.18 | 91.9 | 0.28% | 250 | 0.66 |
| fine-ticks t=0.35 | 92.6 | 0.28% | 226 | 0.57 |
| fine-ticks t=0.8 | 92.2 | 0.29% | 226 | 0.60 |
| fine-ticks t=2 | 92.4 | 0.28% | 226 | 0.60 |
| fine-ticks t=5 | 92.4 | 0.28% | 226 | 0.60 |
| wide-lens t=0 | 55.2 | 0.83% | 252 | 0.32 |
| wide-lens t=0.08 | 60.2 | 0.80% | 255 | 0.47 |
| wide-lens t=0.18 | 63.2 | 0.80% | 255 | 0.36 |
| wide-lens t=0.35 | 63.6 | 0.77% | 255 | 0.35 |
| wide-lens t=0.8 | 60.1 | 0.82% | 255 | 0.46 |
| wide-lens t=2 | 58.4 | 0.80% | 255 | 0.45 |
| wide-lens t=5 | 58.4 | 0.80% | 255 | 0.45 |

| Control | Min headline | Caught |
|---|---|---|
| full-travel | 78 | yes |
| fine-ticks | 91.9 | yes |
| wide-lens | 55.2 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 23 distinct frames before settleAt=5s; attract playback may replay afterwards; demo: 23 distinct frames before settleAt=5s; attract playback may replay afterwards |
| responds | pass | runtime: sliderValue: pixels change at t=0.08; fromValue: pixels change at t=0; demo: sliderValue: pixels change at t=0.08; fromValue: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.001, no white or black flash; demo: 21 startup screenshots; poster luminance 0.085, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames before settleAt=5s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
