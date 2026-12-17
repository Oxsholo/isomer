# swing: parity

**PASS: min headline 95.8 >= 95, and 3 wrong-knob controls caught.**

- Date: 2026-12-17
- iOS: Isomer iPhone (iPhone 17 Pro) simulator (iOS 26.3), Xcode 26.3, on this Mac
- Web: Chromium 156.0.8078.4 visible, graphics card (ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version))
- Made in the full run 2026-12-17T09-40-25-377Z-d5ac81dd from commit 8164f96. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).
- Pass line: headline >= 95 (min 95.8, mean 96.1)
- Motion: max position error 2.0 pt, max size error 4.0 pt, time to rest web not reached, iOS 1.7 s

## Frames

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| base t=0 | 97 | 0.05% | 215 | 0.31 |
| base t=0.18 | 96.1 | 0.11% | 215 | 0.35 |
| base t=0.42 | 95.9 | 0.12% | 215 | 0.36 |
| base t=0.85 | 95.8 | 0.11% | 215 | 0.38 |
| base t=1.7 | 95.8 | 0.12% | 215 | 0.37 |
| base t=4 | 95.9 | 0.11% | 215 | 0.38 |
| base t=8 | 96 | 0.10% | 215 | 0.38 |

## Calibration controls (wrong knobs; these must fail)

| Frame | Headline | Pixels differing | Max channel | dE max |
|---|---|---|---|---|
| heavier t=0 | 97 | 0.05% | 215 | 0.31 |
| heavier t=0.18 | 94.4 | 0.27% | 215 | 0.36 |
| heavier t=0.42 | 0 | 1.48% | 215 | 0.57 |
| heavier t=0.85 | 0 | 1.00% | 215 | 0.56 |
| heavier t=1.7 | 0 | 1.21% | 215 | 0.45 |
| heavier t=4 | 78.7 | 0.41% | 215 | 0.41 |
| heavier t=8 | 96.2 | 0.10% | 215 | 0.36 |
| damped t=0 | 97 | 0.05% | 215 | 0.31 |
| damped t=0.18 | 23.1 | 0.50% | 215 | 0.50 |
| damped t=0.42 | 18.8 | 0.53% | 215 | 0.48 |
| damped t=0.85 | 0 | 1.01% | 215 | 0.60 |
| damped t=1.7 | 87.1 | 0.39% | 215 | 0.37 |
| damped t=4 | 95.8 | 0.13% | 215 | 0.36 |
| damped t=8 | 96 | 0.11% | 215 | 0.37 |
| reverse t=0 | 97 | 0.05% | 215 | 0.31 |
| reverse t=0.18 | 0 | 1.91% | 215 | 1.46 |
| reverse t=0.42 | 0 | 1.69% | 215 | 1.01 |
| reverse t=0.85 | 0 | 1.81% | 215 | 1.01 |
| reverse t=1.7 | 0 | 0.78% | 215 | 0.38 |
| reverse t=4 | 95.3 | 0.18% | 215 | 0.36 |
| reverse t=8 | 95.9 | 0.11% | 215 | 0.38 |

| Control | Min headline | Caught |
|---|---|---|
| heavier | 0 | yes |
| damped | 0 | yes |
| reverse | 0 | yes |

## Live

Date: 2026-12-17. **PASS**

| Check | Result | Reason |
|---|---|---|
| plays | pass | runtime: playback: 19 distinct frames over at least 3s (19 samples); expected at least 3; reduced motion: scene stays still under clock and inputs; demo: playback: 19 distinct frames over at least 3s (19 samples); expected at least 3; reduced motion: scene stays still under clock and inputs |
| responds | pass | runtime: kick scroll.velocity: two scroll bursts change scene pixels, with idle between bursts; kick live: live kick changes scene pixels at the same elapsed time; kick: pixels change at t=0.18; demo: kick scroll.velocity: two scroll bursts change scene pixels, with idle between bursts; kick live: live kick changes scene pixels at the same elapsed time; kick: pixels change at t=0.18 |
| flash | pass | runtime: 21 startup screenshots; poster luminance 0.098, no white or black flash; demo: 21 startup screenshots; poster luminance 0.110, no white or black flash |
| clean | pass | runtime: zero page/console/request errors; no context warning or lost context; demo: zero page/console/request errors; no context warning or lost context |
| installed | pass | plays: playback: 19 distinct frames over at least 3s (19 samples); expected at least 3; reduced motion: scene stays still under clock and inputs; inputs: kick scroll.velocity: two scroll bursts change scene pixels, with idle between bursts; kick live: live kick changes scene pixels at the same elapsed time; kick: pixels change at t=0.18; clean: zero page/console/request errors; no context warning or lost context |
| knobs | pass | 11 knobs change pixels across their ranges (default endpoints excluded) |
