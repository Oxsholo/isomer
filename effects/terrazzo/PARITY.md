# terrazzo: parity

**PASS: min headline 100 >= 95, and 6 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 3 | 0.00 |
| base t=0.5 | 100 | 0.00% | 3 | 0.00 |
| base t=1 | 100 | 0.00% | 4 | 0.00 |
| base t=2 | 100 | 0.00% | 4 | 0.00 |
| base t=4 | 100 | 0.00% | 3 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| jade-stone t=0 | 0 | 20.53% | 61 | 8.28 |
| jade-stone t=0.5 | 0 | 20.53% | 61 | 8.28 |
| jade-stone t=1 | 0 | 20.54% | 61 | 8.28 |
| jade-stone t=2 | 0 | 20.56% | 61 | 8.29 |
| jade-stone t=4 | 0 | 20.55% | 61 | 8.29 |
| large-chips t=0 | 0 | 45.89% | 174 | 3.38 |
| large-chips t=0.5 | 0 | 45.90% | 174 | 3.38 |
| large-chips t=1 | 0 | 45.87% | 174 | 3.39 |
| large-chips t=2 | 0 | 45.88% | 173 | 3.39 |
| large-chips t=4 | 0 | 45.87% | 172 | 3.40 |
| tilted t=0 | 0 | 27.45% | 123 | 13.10 |
| tilted t=0.5 | 0 | 27.23% | 122 | 12.85 |
| tilted t=1 | 0 | 26.94% | 125 | 12.56 |
| tilted t=2 | 0 | 26.28% | 123 | 11.97 |
| tilted t=4 | 0 | 25.38% | 122 | 11.27 |
| pale-binder t=0 | 0 | 89.99% | 170 | 39.92 |
| pale-binder t=0.5 | 0 | 90.00% | 170 | 39.89 |
| pale-binder t=1 | 0 | 89.96% | 170 | 39.80 |
| pale-binder t=2 | 0 | 90.00% | 170 | 39.48 |
| pale-binder t=4 | 0 | 89.97% | 170 | 38.92 |
| grey-cement t=0 | 0 | 79.32% | 52 | 9.44 |
| grey-cement t=0.5 | 0 | 79.34% | 52 | 9.41 |
| grey-cement t=1 | 0 | 79.30% | 52 | 9.37 |
| grey-cement t=2 | 0 | 79.29% | 52 | 9.28 |
| grey-cement t=4 | 0 | 79.29% | 52 | 9.17 |
| big-aggregate t=0 | 0 | 27.56% | 210 | 5.99 |
| big-aggregate t=0.5 | 0 | 27.55% | 209 | 5.98 |
| big-aggregate t=1 | 0 | 27.54% | 208 | 5.97 |
| big-aggregate t=2 | 0 | 27.56% | 207 | 5.97 |
| big-aggregate t=4 | 0 | 27.56% | 205 | 5.96 |

| Control | Min headline | Caught |
|---|---|---|
| jade-stone | 0 | yes |
| large-chips | 0 | yes |
| tilted | 0 | yes |
| pale-binder | 0 | yes |
| grey-cement | 0 | yes |
| big-aggregate | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.154, no white or black flash; demo: 21 startup screenshots; poster luminance 0.125, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 13 distinct frames over at least 3s (13 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
