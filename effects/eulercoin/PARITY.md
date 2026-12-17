# eulercoin: parity

**PASS: min headline 100 >= 95, and 4 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 100, mean 100)

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 100 | 0.00% | 2 | 0.00 |
| base t=0.15 | 100 | 0.00% | 1 | 0.00 |
| base t=0.6 | 100 | 0.00% | 1 | 0.00 |
| base t=1.2 | 100 | 0.00% | 2 | 0.00 |
| base t=2 | 100 | 0.00% | 1 | 0.00 |
| base t=3 | 100 | 0.00% | 4 | 0.00 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| silver t=0 | 0 | 3.63% | 122 | 14.41 |
| silver t=0.15 | 0 | 3.64% | 122 | 12.41 |
| silver t=0.6 | 0 | 4.11% | 123 | 14.38 |
| silver t=1.2 | 0 | 3.90% | 123 | 12.66 |
| silver t=2 | 0 | 3.64% | 123 | 14.79 |
| silver t=3 | 0 | 3.75% | 123 | 15.08 |
| steeper-landing t=0 | 0 | 2.74% | 212 | 4.96 |
| steeper-landing t=0.15 | 0 | 3.29% | 220 | 8.65 |
| steeper-landing t=0.6 | 0 | 3.85% | 227 | 8.57 |
| steeper-landing t=1.2 | 0 | 4.19% | 239 | 12.35 |
| steeper-landing t=2 | 0 | 2.83% | 187 | 3.15 |
| steeper-landing t=3 | 100 | 0.00% | 4 | 0.00 |
| thick-wide-border t=0 | 12.9 | 1.67% | 168 | 0.56 |
| thick-wide-border t=0.15 | 0 | 1.83% | 189 | 1.67 |
| thick-wide-border t=0.6 | 0 | 1.85% | 234 | 2.18 |
| thick-wide-border t=1.2 | 0 | 1.80% | 162 | 2.30 |
| thick-wide-border t=2 | 0 | 2.22% | 204 | 2.62 |
| thick-wide-border t=3 | 0 | 2.16% | 185 | 2.93 |
| key-from-right t=0 | 0 | 1.34% | 167 | 0.69 |
| key-from-right t=0.15 | 11.9 | 1.35% | 173 | 2.33 |
| key-from-right t=0.6 | 0 | 3.74% | 157 | 7.02 |
| key-from-right t=1.2 | 0 | 1.94% | 158 | 2.38 |
| key-from-right t=2 | 0 | 3.28% | 161 | 9.76 |
| key-from-right t=3 | 0 | 3.18% | 155 | 8.51 |

| Control | Min headline | Caught |
|---|---|---|
| silver | 0 | yes |
| steeper-landing | 0 | yes |
| thick-wide-border | 0 | yes |
| key-from-right | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: 18 distinct frames before settleAt=5.7s; attract playback may replay afterwards; demo: 18 distinct frames before settleAt=5.7s; attract playback may replay afterwards |
| responds | pass | runtime: no declared interactive inputs; demo: no declared interactive inputs |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.010, no white or black flash; demo: 21 startup screenshots; poster luminance 0.062, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: 18 distinct frames before settleAt=5.7s; 1 after (12 samples); clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 12 knobs change pixels across their ranges (default endpoints excluded) |
