# smoke: parity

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
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=6 | 100 | 0.00% | 1 | 0.00 |
| base t=11 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| accent-replaced t=0 | 0 | 1.89% | 108 | 2.64 |
| accent-replaced t=2 | 0 | 1.47% | 108 | 3.52 |
| accent-replaced t=6 | 0 | 3.04% | 107 | 8.63 |
| accent-replaced t=11 | 0 | 2.01% | 95 | 6.45 |
| drift-straight t=0 | 0 | 5.73% | 254 | 3.73 |
| drift-straight t=2 | 0 | 3.92% | 212 | 1.88 |
| drift-straight t=6 | 0 | 5.67% | 254 | 7.03 |
| drift-straight t=11 | 0 | 3.88% | 205 | 2.48 |
| thickness-doubled t=0 | 0 | 7.25% | 205 | 6.19 |
| thickness-doubled t=2 | 0 | 5.79% | 198 | 7.09 |
| thickness-doubled t=6 | 0 | 8.90% | 201 | 12.12 |
| thickness-doubled t=11 | 0 | 6.52% | 155 | 8.08 |
| breath-from-left t=0 | 0 | 6.55% | 253 | 8.53 |
| breath-from-left t=2 | 0 | 4.75% | 254 | 0.42 |
| breath-from-left t=6 | 0 | 8.02% | 254 | 11.13 |
| breath-from-left t=11 | 0 | 6.08% | 222 | 7.04 |
| wide-small-curls t=0 | 0 | 7.05% | 254 | 3.05 |
| wide-small-curls t=2 | 0 | 6.67% | 239 | 3.17 |
| wide-small-curls t=6 | 0 | 7.45% | 255 | 8.13 |
| wide-small-curls t=11 | 0 | 7.64% | 191 | 3.92 |
| flat-bright-veil t=0 | 0 | 2.37% | 204 | 3.11 |
| flat-bright-veil t=2 | 0 | 1.94% | 199 | 1.87 |
| flat-bright-veil t=6 | 0 | 3.34% | 189 | 9.79 |
| flat-bright-veil t=11 | 0 | 2.84% | 206 | 3.34 |

| Control | Min headline | Caught |
|---|---|---|
| accent-replaced | 0 | yes |
| drift-straight | 0 | yes |
| thickness-doubled | 0 | yes |
| breath-from-left | 0 | yes |
| wide-small-curls | 0 | yes |
| flat-bright-veil | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: px: pixels change; demo: px: pixels change |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.025, no white or black flash; demo: 21 startup screenshots; poster luminance 0.050, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
