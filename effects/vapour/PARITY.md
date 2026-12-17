# vapour: parity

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
| base t=0.6 | 100 | 0.00% | 1 | 0.00 |
| base t=1.5 | 100 | 0.00% | 1 | 0.00 |
| base t=3 | 100 | 0.00% | 1 | 0.00 |
| base t=5 | 100 | 0.00% | 1 | 0.00 |
| base t=8 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| paper-light t=0 | 0 | 78.03% | 228 | 85.90 |
| paper-light t=0.6 | 0 | 78.04% | 228 | 85.90 |
| paper-light t=1.5 | 0 | 78.07% | 228 | 85.90 |
| paper-light t=3 | 0 | 78.00% | 228 | 85.90 |
| paper-light t=5 | 0 | 77.87% | 228 | 85.90 |
| paper-light t=8 | 0 | 77.96% | 228 | 85.90 |
| no-smoke t=0 | 0 | 3.32% | 141 | 5.11 |
| no-smoke t=0.6 | 0 | 3.29% | 158 | 5.07 |
| no-smoke t=1.5 | 0 | 3.11% | 167 | 5.08 |
| no-smoke t=3 | 0 | 2.69% | 165 | 4.96 |
| no-smoke t=5 | 0 | 2.66% | 180 | 4.48 |
| no-smoke t=8 | 0 | 2.77% | 176 | 4.44 |
| tall-curl t=0 | 0 | 5.65% | 123 | 2.52 |
| tall-curl t=0.6 | 0 | 5.72% | 129 | 2.54 |
| tall-curl t=1.5 | 0 | 5.84% | 131 | 2.39 |
| tall-curl t=3 | 0 | 5.64% | 161 | 2.91 |
| tall-curl t=5 | 0 | 4.56% | 180 | 2.49 |
| tall-curl t=8 | 0 | 4.22% | 131 | 1.87 |
| broad-clumpy t=0 | 42.4 | 1.37% | 138 | 1.23 |
| broad-clumpy t=0.6 | 36.1 | 1.47% | 125 | 1.40 |
| broad-clumpy t=1.5 | 33.3 | 1.58% | 157 | 1.11 |
| broad-clumpy t=3 | 42.4 | 1.43% | 151 | 0.91 |
| broad-clumpy t=5 | 37.2 | 1.45% | 104 | 1.28 |
| broad-clumpy t=8 | 44.9 | 1.38% | 172 | 1.17 |
| fine-crisp t=0 | 0 | 3.59% | 140 | 1.05 |
| fine-crisp t=0.6 | 0 | 3.63% | 127 | 1.28 |
| fine-crisp t=1.5 | 0 | 3.77% | 141 | 1.62 |
| fine-crisp t=3 | 0 | 3.72% | 175 | 1.77 |
| fine-crisp t=5 | 0 | 3.66% | 180 | 0.59 |
| fine-crisp t=8 | 0 | 3.97% | 153 | 1.99 |

| Control | Min headline | Caught |
|---|---|---|
| paper-light | 0 | yes |
| no-smoke | 0 | yes |
| tall-curl | 0 | yes |
| broad-clumpy | 33.3 | yes |
| fine-crisp | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 8 distinct frames over at least 3s (8 samples); expected at least 3; demo: 8 distinct frames over at least 3s (8 samples); expected at least 3 |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; demo: image: image replacement changes pixels; original asset restored |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.076, no white or black flash; demo: 21 startup screenshots; poster luminance 0.074, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 6 distinct frames over at least 3s (6 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 14 knobs change pixels across their ranges (default endpoints excluded) |
