# newton: parity

**PASS: min headline 100 >= 95, and 2 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=0.1 | 100 | 0.00% | 1 | 0.00 |
| base t=0.3 | 100 | 0.00% | 1 | 0.00 |
| base t=0.8 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| contact-moved t=0 | 100 | 0.00% | 1 | 0.00 |
| contact-moved t=0.1 | 74.2 | 0.00% | 14 | 0.98 |
| contact-moved t=0.3 | 0 | 4.52% | 38 | 3.50 |
| contact-moved t=0.8 | 0 | 5.25% | 38 | 3.76 |
| contact-moved t=2 | 0 | 5.95% | 37 | 3.87 |
| tighter-rings t=0 | 100 | 0.00% | 1 | 0.00 |
| tighter-rings t=0.1 | 92.9 | 0.00% | 10 | 0.39 |
| tighter-rings t=0.3 | 45.2 | 1.21% | 38 | 1.10 |
| tighter-rings t=0.8 | 40 | 1.51% | 39 | 1.11 |
| tighter-rings t=2 | 33.3 | 1.88% | 39 | 1.24 |

| Control | Min headline | Caught |
|---|---|---|
| contact-moved | 0 | yes |
| tighter-rings | 33.3 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 26 distinct frames before settleAt=11s; attract playback may replay afterwards; demo: 26 distinct frames before settleAt=11s; attract playback may replay afterwards |
| responds | pass | runtime: px: pixels change; py: pixels change; pressure: pointerdown and pointerup change pixels; demo: px: pixels change; py: pixels change; pressure: pointerdown and pointerup change pixels |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.060, no white or black flash; demo: 21 startup screenshots; poster luminance 0.067, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 49 distinct frames before settleAt=11s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 6 knobs change pixels across their ranges (default endpoints excluded) |
