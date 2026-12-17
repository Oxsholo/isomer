# foil: parity

**PASS: min headline 100 >= 95, and 4 wrong-knob controls caught.**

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
| base t=5 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| pale-gold t=0 | 0 | 99.35% | 123 | 24.03 |
| pale-gold t=2 | 0 | 99.35% | 123 | 24.03 |
| pale-gold t=5 | 0 | 99.35% | 123 | 24.03 |
| raking-light t=0 | 0 | 52.01% | 127 | 12.59 |
| raking-light t=2 | 0 | 52.01% | 127 | 12.59 |
| raking-light t=5 | 0 | 52.01% | 127 | 12.59 |
| fine-rays t=0 | 0 | 41.65% | 75 | 1.48 |
| fine-rays t=2 | 0 | 41.65% | 75 | 1.48 |
| fine-rays t=5 | 0 | 41.65% | 75 | 1.48 |
| wide-band t=0 | 0 | 8.23% | 45 | 3.94 |
| wide-band t=2 | 0 | 8.23% | 45 | 3.94 |
| wide-band t=5 | 0 | 8.23% | 45 | 3.94 |

| Control | Min headline | Caught |
|---|---|---|
| pale-gold | 0 | yes |
| raking-light | 0 | yes |
| fine-rays | 0 | yes |
| wide-band | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 19 distinct frames over at least 3s (19 samples); expected at least 3; demo: 19 distinct frames over at least 3s (19 samples); expected at least 3 |
| responds | pass | runtime: tiltX: pixels change at t=0; tiltY: pixels change at t=0; demo: tiltX: pixels change at t=0; tiltY: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.511, no white or black flash; demo: 21 startup screenshots; poster luminance 0.164, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: input: tiltX: pixels change at t=0; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
