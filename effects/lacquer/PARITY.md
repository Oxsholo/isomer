# lacquer: parity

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
| base t=5 | 100 | 0.00% | 1 | 0.01 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| silver-flecks t=0 | 0 | 1.41% | 89 | 4.18 |
| silver-flecks t=2 | 0 | 1.40% | 87 | 4.23 |
| silver-flecks t=5 | 0 | 1.44% | 89 | 4.30 |
| cinnabar t=0 | 0 | 92.96% | 91 | 26.13 |
| cinnabar t=2 | 0 | 92.94% | 91 | 26.16 |
| cinnabar t=5 | 0 | 92.84% | 91 | 26.17 |
| density-doubled t=0 | 0 | 1.70% | 236 | 2.86 |
| density-doubled t=2 | 0 | 1.69% | 236 | 2.85 |
| density-doubled t=5 | 0 | 1.70% | 236 | 2.88 |
| no-reflection t=0 | 0 | 7.19% | 80 | 10.54 |
| no-reflection t=2 | 0 | 7.24% | 80 | 11.61 |
| no-reflection t=5 | 0 | 7.22% | 79 | 12.89 |
| gold-deep t=0 | 0 | 4.98% | 237 | 0.17 |
| gold-deep t=2 | 0 | 4.98% | 237 | 0.17 |
| gold-deep t=5 | 0 | 5.06% | 237 | 0.17 |
| tilted t=0 | 0 | 13.98% | 239 | 11.30 |
| tilted t=2 | 0 | 14.07% | 238 | 13.11 |
| tilted t=5 | 0 | 14.11% | 238 | 14.39 |

| Control | Min headline | Caught |
|---|---|---|
| silver-flecks | 0 | yes |
| cinnabar | 0 | yes |
| density-doubled | 0 | yes |
| no-reflection | 0 | yes |
| gold-deep | 0 | yes |
| tilted | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames over at least 3s (18 samples); expected at least 3; demo: 18 distinct frames over at least 3s (18 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.100, no white or black flash; demo: 21 startup screenshots; poster luminance 0.059, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 13 distinct frames over at least 3s (13 samples); expected at least 3; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
