# parallax: parity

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
| base t=3 | 100 | 0.00% | 1 | 0.00 |
| base t=6 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| cold-light t=0 | 0 | 3.49% | 147 | 11.34 |
| cold-light t=3 | 0 | 3.47% | 147 | 12.03 |
| cold-light t=6 | 0 | 3.47% | 147 | 12.63 |
| depth-doubled t=0 | 44.8 | 1.09% | 219 | 0.53 |
| depth-doubled t=3 | 46.6 | 1.06% | 217 | 0.60 |
| depth-doubled t=6 | 50.7 | 0.99% | 210 | 0.67 |
| tilted t=0 | 0 | 1.99% | 216 | 1.60 |
| tilted t=3 | 0 | 2.00% | 216 | 2.01 |
| tilted t=6 | 0 | 1.99% | 220 | 2.49 |
| big-bokeh-bright t=0 | 0 | 2.82% | 174 | 5.40 |
| big-bokeh-bright t=3 | 0 | 2.80% | 175 | 5.49 |
| big-bokeh-bright t=6 | 0 | 2.79% | 174 | 5.56 |
| dim-no-burn t=0 | 21.2 | 1.43% | 218 | 2.56 |
| dim-no-burn t=3 | 19.5 | 1.47% | 219 | 2.73 |
| dim-no-burn t=6 | 16.2 | 1.49% | 218 | 2.86 |

| Control | Min headline | Caught |
|---|---|---|
| cold-light | 0 | yes |
| depth-doubled | 44.8 | yes |
| tilted | 0 | yes |
| big-bokeh-bright | 0 | yes |
| dim-no-burn | 16.2 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 19 distinct frames over at least 3s (19 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: image: image replacement changes pixels; original asset restored; tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: image: image replacement changes pixels; original asset restored; tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.005, no white or black flash; demo: 21 startup screenshots; poster luminance 0.084, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 17 distinct frames over at least 3s (17 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
