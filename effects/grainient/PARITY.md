# grainient: parity

**PASS: min headline 100 >= 95, and 8 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=0.5 | 100 | 0.00% | 1 | 0.00 |
| base t=1 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=4 | 100 | 0.00% | 1 | 0.00 |
| base t=8 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| blue-hour t=0 | 0 | 45.92% | 39 | 21.61 |
| blue-hour t=0.5 | 0 | 43.41% | 39 | 21.35 |
| blue-hour t=1 | 0 | 40.87% | 38 | 21.07 |
| blue-hour t=2 | 0 | 35.84% | 37 | 20.46 |
| blue-hour t=4 | 0 | 27.21% | 34 | 19.18 |
| blue-hour t=8 | 0 | 21.53% | 32 | 18.20 |
| clean-film t=0 | 0 | 23.24% | 27 | 0.32 |
| clean-film t=0.5 | 0 | 8.55% | 26 | 0.23 |
| clean-film t=1 | 0 | 8.14% | 26 | 0.23 |
| clean-film t=2 | 0 | 7.53% | 26 | 0.23 |
| clean-film t=4 | 0.7 | 6.53% | 26 | 0.25 |
| clean-film t=8 | 8.6 | 5.74% | 25 | 0.26 |
| paper t=0 | 0 | 100.00% | 207 | 66.88 |
| paper t=0.5 | 0 | 100.00% | 204 | 66.83 |
| paper t=1 | 0 | 100.00% | 203 | 66.87 |
| paper t=2 | 0 | 99.99% | 203 | 66.68 |
| paper t=4 | 0 | 100.00% | 202 | 66.84 |
| paper t=8 | 0 | 99.99% | 200 | 66.74 |
| open-frame t=0 | 0 | 3.12% | 37 | 3.83 |
| open-frame t=0.5 | 0 | 2.92% | 37 | 3.78 |
| open-frame t=1 | 0.9 | 2.73% | 36 | 3.73 |
| open-frame t=2 | 7.7 | 2.33% | 36 | 3.62 |
| open-frame t=4 | 20 | 1.69% | 34 | 3.39 |
| open-frame t=8 | 27.5 | 1.28% | 32 | 3.21 |
| fast-drift t=0 | 100 | 0.00% | 1 | 0.00 |
| fast-drift t=0.5 | 81.5 | 0.00% | 5 | 1.56 |
| fast-drift t=1 | 62.9 | 0.00% | 9 | 2.88 |
| fast-drift t=2 | 44.6 | 0.00% | 14 | 4.18 |
| fast-drift t=4 | 82.5 | 0.00% | 5 | 1.44 |
| fast-drift t=8 | 0 | 79.74% | 46 | 12.91 |
| cold-stock t=0 | 0.6 | 0.06% | 23 | 7.85 |
| cold-stock t=0.5 | 3.6 | 0.00% | 22 | 7.79 |
| cold-stock t=1 | 4.1 | 0.00% | 22 | 7.73 |
| cold-stock t=2 | 7.3 | 0.00% | 21 | 7.59 |
| cold-stock t=4 | 11.6 | 0.00% | 20 | 7.29 |
| cold-stock t=8 | 17.5 | 0.00% | 19 | 7.06 |
| bright-stock t=0 | 0 | 98.95% | 60 | 14.48 |
| bright-stock t=0.5 | 0 | 99.40% | 60 | 14.34 |
| bright-stock t=1 | 0 | 99.36% | 59 | 14.19 |
| bright-stock t=2 | 0 | 99.29% | 58 | 13.88 |
| bright-stock t=4 | 0 | 99.20% | 56 | 13.29 |
| bright-stock t=8 | 0 | 99.18% | 54 | 12.89 |
| steep-split t=0 | 0 | 45.28% | 78 | 7.88 |
| steep-split t=0.5 | 0 | 34.80% | 71 | 7.39 |
| steep-split t=1 | 0 | 34.14% | 72 | 6.82 |
| steep-split t=2 | 0 | 33.29% | 67 | 7.77 |
| steep-split t=4 | 0 | 32.44% | 65 | 9.28 |
| steep-split t=8 | 0 | 31.56% | 66 | 10.15 |

| Control | Min headline | Caught |
|---|---|---|
| blue-hour | 0 | yes |
| clean-film | 0 | yes |
| paper | 0 | yes |
| open-frame | 0 | yes |
| fast-drift | 0 | yes |
| cold-stock | 0.6 | yes |
| bright-stock | 0 | yes |
| steep-split | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.097, no white or black flash; demo: 21 startup screenshots; poster luminance 0.130, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 19 distinct frames over at least 3s (19 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
