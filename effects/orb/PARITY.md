# orb: parity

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
| base t=1.5 | 100 | 0.00% | 1 | 0.00 |
| base t=3 | 100 | 0.00% | 1 | 0.00 |
| base t=6 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| accent-replaced t=0 | 0 | 2.52% | 128 | 10.28 |
| accent-replaced t=1.5 | 0 | 2.89% | 128 | 10.52 |
| accent-replaced t=3 | 0 | 2.08% | 128 | 9.52 |
| accent-replaced t=6 | 0 | 2.13% | 128 | 9.27 |
| light-moved t=0 | 0 | 3.36% | 224 | 5.25 |
| light-moved t=1.5 | 0 | 3.43% | 222 | 5.37 |
| light-moved t=3 | 0 | 3.26% | 222 | 5.03 |
| light-moved t=6 | 0 | 3.29% | 222 | 5.00 |
| swirl-off t=0 | 2.7 | 2.24% | 37 | 3.36 |
| swirl-off t=1.5 | 0 | 2.47% | 40 | 3.57 |
| swirl-off t=3 | 25.4 | 1.49% | 33 | 2.71 |
| swirl-off t=6 | 30.2 | 1.38% | 35 | 2.51 |
| smoke-fine-fast t=0 | 60.3 | 0.75% | 37 | 0.27 |
| smoke-fine-fast t=1.5 | 56.5 | 0.94% | 39 | 0.25 |
| smoke-fine-fast t=3 | 69 | 0.41% | 32 | 0.35 |
| smoke-fine-fast t=6 | 65.6 | 0.48% | 34 | 0.45 |
| white-rim-high-light t=0 | 0 | 3.41% | 190 | 3.80 |
| white-rim-high-light t=1.5 | 0 | 3.48% | 189 | 3.72 |
| white-rim-high-light t=3 | 0 | 3.29% | 188 | 3.93 |
| white-rim-high-light t=6 | 0 | 3.33% | 186 | 3.90 |

| Control | Min headline | Caught |
|---|---|---|
| accent-replaced | 0 | yes |
| light-moved | 0 | yes |
| swirl-off | 0 | yes |
| smoke-fine-fast | 56.5 | yes |
| white-rim-high-light | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 19 distinct frames over at least 3s (19 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; demo: px: pixels change; py: pixels change |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.008, no white or black flash; demo: 21 startup screenshots; poster luminance 0.075, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 19 distinct frames over at least 3s (19 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
