# taffy: parity

**PASS: min headline 100 >= 95, and 6 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 0 | 0.00 |
| base t=2 | 100 | 0.00% | 0 | 0.00 |
| base t=3.9 | 100 | 0.00% | 0 | 0.00 |
| base t=4.04 | 100 | 0.00% | 0 | 0.00 |
| base t=4.12 | 100 | 0.00% | 0 | 0.00 |
| base t=4.3 | 100 | 0.00% | 0 | 0.00 |
| base t=4.7 | 100 | 0.00% | 1 | 0.00 |
| base t=5.4 | 100 | 0.00% | 0 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| orange-to-blue t=0 | 100 | 0.00% | 0 | 0.00 |
| orange-to-blue t=2 | 100 | 0.00% | 0 | 0.00 |
| orange-to-blue t=3.9 | 100 | 0.00% | 0 | 0.00 |
| orange-to-blue t=4.04 | 100 | 0.00% | 0 | 0.00 |
| orange-to-blue t=4.12 | 100 | 0.00% | 0 | 0.00 |
| orange-to-blue t=4.3 | 98 | 0.02% | 191 | 0.23 |
| orange-to-blue t=4.7 | 81.3 | 0.50% | 93 | 1.72 |
| orange-to-blue t=5.4 | 100 | 0.00% | 0 | 0.00 |
| brittle t=0 | 100 | 0.00% | 0 | 0.00 |
| brittle t=2 | 100 | 0.00% | 0 | 0.00 |
| brittle t=3.9 | 100 | 0.00% | 0 | 0.00 |
| brittle t=4.04 | 100 | 0.00% | 0 | 0.00 |
| brittle t=4.12 | 98.3 | 0.02% | 210 | 0.18 |
| brittle t=4.3 | 86.6 | 0.50% | 210 | 1.05 |
| brittle t=4.7 | 87.4 | 0.51% | 106 | 0.94 |
| brittle t=5.4 | 100 | 0.00% | 0 | 0.00 |
| early-trigger t=0 | 100 | 0.00% | 0 | 0.00 |
| early-trigger t=2 | 100 | 0.00% | 0 | 0.00 |
| early-trigger t=3.9 | 100 | 0.00% | 0 | 0.00 |
| early-trigger t=4.04 | 100 | 0.00% | 0 | 0.00 |
| early-trigger t=4.12 | 100 | 0.00% | 0 | 0.00 |
| early-trigger t=4.3 | 98.3 | 0.02% | 210 | 0.18 |
| early-trigger t=4.7 | 87.4 | 0.67% | 106 | 0.73 |
| early-trigger t=5.4 | 100 | 0.00% | 0 | 0.00 |
| big-drop t=0 | 100 | 0.00% | 0 | 0.00 |
| big-drop t=2 | 100 | 0.00% | 0 | 0.00 |
| big-drop t=3.9 | 100 | 0.00% | 0 | 0.00 |
| big-drop t=4.04 | 99.9 | 0.00% | 6 | 0.01 |
| big-drop t=4.12 | 99.8 | 0.00% | 7 | 0.03 |
| big-drop t=4.3 | 77.8 | 0.34% | 249 | 2.35 |
| big-drop t=4.7 | 48.8 | 0.95% | 106 | 1.45 |
| big-drop t=5.4 | 100 | 0.00% | 0 | 0.00 |
| heavy-fall t=0 | 100 | 0.00% | 0 | 0.00 |
| heavy-fall t=2 | 100 | 0.00% | 0 | 0.00 |
| heavy-fall t=3.9 | 100 | 0.00% | 0 | 0.00 |
| heavy-fall t=4.04 | 100 | 0.00% | 0 | 0.00 |
| heavy-fall t=4.12 | 100 | 0.00% | 1 | 0.00 |
| heavy-fall t=4.3 | 71.9 | 0.43% | 251 | 2.98 |
| heavy-fall t=4.7 | 0 | 1.01% | 106 | 1.08 |
| heavy-fall t=5.4 | 100 | 0.00% | 0 | 0.00 |
| light-fall t=0 | 100 | 0.00% | 0 | 0.00 |
| light-fall t=2 | 100 | 0.00% | 0 | 0.00 |
| light-fall t=3.9 | 100 | 0.00% | 0 | 0.00 |
| light-fall t=4.04 | 100 | 0.00% | 0 | 0.00 |
| light-fall t=4.12 | 100 | 0.00% | 0 | 0.00 |
| light-fall t=4.3 | 98.3 | 0.02% | 208 | 0.18 |
| light-fall t=4.7 | 0 | 1.01% | 106 | 1.57 |
| light-fall t=5.4 | 100 | 0.00% | 0 | 0.00 |

| Control | Min headline | Caught |
|---|---|---|
| orange-to-blue | 81.3 | yes |
| brittle | 86.6 | yes |
| early-trigger | 87.4 | yes |
| big-drop | 48.8 | yes |
| heavy-fall | 0 | yes |
| light-fall | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: pull: pixels change at t=0; snapAt: pixels change at t=4.04; demo: pull: pixels change at t=0; snapAt: pixels change at t=4.04 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.005, no white or black flash; demo: 21 startup screenshots; poster luminance 0.063, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames over at least 3s (18 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 14 knobs change pixels across their ranges (default endpoints excluded) |
