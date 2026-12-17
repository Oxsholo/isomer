# tick: parity

**PASS: min headline 100 >= 95, and 3 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 1 | 0.00 |
| base t=0.08 | 100 | 0.00% | 1 | 0.00 |
| base t=0.18 | 100 | 0.00% | 1 | 0.00 |
| base t=0.24 | 100 | 0.00% | 1 | 0.00 |
| base t=0.32 | 100 | 0.00% | 1 | 0.00 |
| base t=0.4 | 100 | 0.00% | 1 | 0.00 |
| base t=0.8 | 100 | 0.00% | 1 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=5 | 100 | 0.00% | 1 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| blue-ink t=0 | 97.4 | 0.12% | 49 | 0.17 |
| blue-ink t=0.08 | 0 | 1.29% | 70 | 6.03 |
| blue-ink t=0.18 | 0 | 1.25% | 96 | 13.01 |
| blue-ink t=0.24 | 0 | 1.36% | 96 | 13.87 |
| blue-ink t=0.32 | 0 | 1.37% | 96 | 13.91 |
| blue-ink t=0.4 | 0 | 1.41% | 96 | 13.72 |
| blue-ink t=0.8 | 0 | 1.34% | 96 | 13.50 |
| blue-ink t=2 | 0 | 1.36% | 96 | 13.52 |
| blue-ink t=5 | 0 | 1.36% | 96 | 13.52 |
| off t=0 | 100 | 0.00% | 1 | 0.00 |
| off t=0.08 | 0 | 1.29% | 241 | 4.64 |
| off t=0.18 | 0 | 1.31% | 241 | 10.40 |
| off t=0.24 | 0 | 1.44% | 241 | 11.49 |
| off t=0.32 | 0 | 1.45% | 242 | 11.71 |
| off t=0.4 | 0 | 1.46% | 244 | 11.67 |
| off t=0.8 | 0 | 1.42% | 244 | 11.45 |
| off t=2 | 0 | 1.43% | 244 | 11.48 |
| off t=5 | 0 | 1.43% | 244 | 11.48 |
| dark-tick t=0 | 100 | 0.00% | 1 | 0.00 |
| dark-tick t=0.08 | 95.9 | 0.02% | 197 | 0.48 |
| dark-tick t=0.18 | 91.9 | 0.05% | 197 | 0.95 |
| dark-tick t=0.24 | 90.8 | 0.07% | 197 | 1.06 |
| dark-tick t=0.32 | 90.5 | 0.08% | 198 | 1.08 |
| dark-tick t=0.4 | 90.3 | 0.10% | 199 | 1.08 |
| dark-tick t=0.8 | 89.7 | 0.10% | 199 | 1.15 |
| dark-tick t=2 | 89.7 | 0.10% | 199 | 1.16 |
| dark-tick t=5 | 89.7 | 0.10% | 199 | 1.16 |

| Control | Min headline | Caught |
|---|---|---|
| blue-ink | 0 | yes |
| off | 0 | yes |
| dark-tick | 89.7 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 17 distinct frames before settleAt=5s; attract playback may replay afterwards; demo: 17 distinct frames before settleAt=5s; attract playback may replay afterwards |
| responds | pass | runtime: on: pixels change; onFrom: pixels change at t=0; demo: on: pixels change; onFrom: pixels change at t=0 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.007, no white or black flash; demo: 21 startup screenshots; poster luminance 0.071, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 14 distinct frames before settleAt=5s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 10 knobs change pixels across their ranges (default endpoints excluded) |
