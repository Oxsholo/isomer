# shimmer: parity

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
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=4.5 | 100 | 0.00% | 1 | 0.00 |
| base t=8 | 100 | 0.00% | 1 | 0.00 |
| base t=10.6 | 100 | 0.00% | 1 | 0.00 |
| base t=15.1 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| light-grey t=0 | 0 | 11.96% | 180 | 24.57 |
| light-grey t=2 | 0 | 12.06% | 180 | 24.57 |
| light-grey t=4.5 | 0 | 12.49% | 180 | 23.63 |
| light-grey t=8 | 0 | 11.96% | 180 | 24.57 |
| light-grey t=10.6 | 0 | 11.96% | 180 | 24.57 |
| light-grey t=15.1 | 0 | 12.49% | 180 | 23.63 |
| single-row t=0 | 0 | 7.99% | 54 | 4.13 |
| single-row t=2 | 0 | 8.10% | 87 | 4.13 |
| single-row t=4.5 | 0 | 8.29% | 123 | 9.11 |
| single-row t=8 | 0 | 7.99% | 54 | 4.13 |
| single-row t=10.6 | 0 | 7.99% | 54 | 4.13 |
| single-row t=15.1 | 0 | 8.29% | 123 | 9.11 |
| round-avatars t=0 | 0 | 1.28% | 54 | 0.35 |
| round-avatars t=2 | 0 | 1.30% | 87 | 0.36 |
| round-avatars t=4.5 | 0 | 1.30% | 123 | 0.35 |
| round-avatars t=8 | 0 | 1.28% | 54 | 0.35 |
| round-avatars t=10.6 | 0 | 1.28% | 54 | 0.35 |
| round-avatars t=15.1 | 0 | 1.30% | 123 | 0.35 |
| warm-satin t=0 | 52.9 | 0.00% | 12 | 3.64 |
| warm-satin t=2 | 50.9 | 0.00% | 17 | 3.64 |
| warm-satin t=4.5 | 0 | 3.23% | 25 | 6.85 |
| warm-satin t=8 | 52.9 | 0.00% | 12 | 3.64 |
| warm-satin t=10.6 | 52.9 | 0.00% | 12 | 3.64 |
| warm-satin t=15.1 | 0 | 3.23% | 25 | 6.85 |
| pointer t=0 | 100 | 0.00% | 1 | 0.00 |
| pointer t=2 | 87.9 | 0.22% | 20 | 0.74 |
| pointer t=4.5 | 0 | 5.58% | 31 | 1.70 |
| pointer t=8 | 100 | 0.00% | 1 | 0.00 |
| pointer t=10.6 | 100 | 0.00% | 1 | 0.00 |
| pointer t=15.1 | 0 | 5.58% | 31 | 1.70 |

| Control | Min headline | Caught |
|---|---|---|
| light-grey | 0 | yes |
| single-row | 0 | yes |
| round-avatars | 0 | yes |
| warm-satin | 0 | yes |
| pointer | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 19 distinct frames over at least 3s (19 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; py: pixels change; demo: px: pixels change; py: pixels change |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.025, no white or black flash; demo: 21 startup screenshots; poster luminance 0.067, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 13 distinct frames over at least 3s (19 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 13 knobs change pixels across their ranges (default endpoints excluded) |
