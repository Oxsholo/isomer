# By-hand checks on a real graphics card

These need a Mac (or any machine) with a real GPU and a visible window, so `npm test` cannot run them: it uses the
software renderer (SwiftShader) in headless Chromium, and has no WebKit. Each launches visible Chromium and
Playwright's WebKit with the pinned Playwright, closes its windows and its server when done, and writes JSON (and
prints a summary) into `OUT`. Set `PLAYWRIGHT_BROWSERS_PATH` if the browsers were installed privately; `BROWSERS=chromium`
or `BROWSERS=webkit` runs one. A locked screen still draws and captures windows, but nobody watched them. WebKit here is
Playwright's build of the engine, not the Safari app. Record the display's refresh rate with the results (a Mac
with Apple silicon and a 120 Hz display gives Chromium 120 Hz and Playwright's WebKit 60 Hz).

Every Isomer effect on a page is rendered in one shared, hidden WebGL context and copied onto its own 2D canvas
(`packages/runtime-web/play.js`, the "surfaces" block). These scripts check that, in the order of the proofs:

| Script | What it shows | Portable version in `npm test` |
|---|---|---|
| `presentation-routes.mjs` | The ways a pooled frame can reach a visible canvas (drawImage from a hidden WebGL canvas, ImageBitmap transfer, OffscreenCanvas) are byte-identical, and what each costs. `COST=k:w:h,... ROUTES=N,A SKIP_IDENTICAL=1` measures where the copy starts to cost frames. | `play.test.mjs` byte-for-byte frames |
| `pool-identical.mjs` | All 77 canvas effects drawn together through the pool, at five times each, equal their own WebGL canvas byte for byte. `WARM=1` compiles each shader once first (see below). | `play.test.mjs` (three effects sharing the context), `test/parity.mjs` (84 components) |
| `pool-identical-why.mjs` | Chromium on Metal renders the first compile of a shader on a page a level differently in a few pixels from every later compile of the same source, with or without the pool. | none |
| `node test/surfaces.mjs --gpu [--webkit]` | The 25-scenario matrix (23 scenarios plus startup twice) on the graphics card, with screenshots, an in-page check of every on-screen canvas after every animation frame, no context warnings, one context. `ISOMER_SCREENCAST=1` (Chromium) also checks every compositor frame (about 70 a second) box by box; `ISOMER_CONTROL=1` hides a canvas to prove that check sees it. `ISOMER_VIDEO=/abs/dir` records each scenario (25 frames a second). | `node test/surfaces.mjs --quick` |
| `fast-pixels.mjs`, `analyze-clips.mjs` | Scan recorded clips frame by frame for a blank (page colour) box, a one-frame flash or a cut. | none |
| `load.mjs` | Pages of 1, 3, 12, 24 and 77 effects: the longest main-thread block, first paint of the page's text, clicks and wheel scrolling answered while it loads; Chromium also at 4x and 6x CPU slowdown. `ISOMER_PLAY=/abs/old/play.js` for a before column. | `play.test.mjs` "a crowd yields between expensive mounts" |
| `compile-cost.mjs` | Each effect's first frame on the main thread, step by step, and whether the browser can compile shaders in the background. | none |
| `smooth.mjs` | Frame times (mean, 95th percentile, worst, every frame over 33 ms with when it happened) and each effect's frames a second while on screen: Dot Grid, Contour, Aurora full-window idle, scrolled over and (Dot Grid) with the mouse; 12 on screen; 24 scrolled; and a deliberate overload (12 full-window Vapours stacked) where effects take turns. | `play.test.mjs` "more effects than a frame allows take turns" |
| `memory.mjs` | The 77-card page's footprint (macOS `footprint`) in the page's process and the GPU process, against an empty page, and the canvases' backing bytes. `ISOMER_PLAY` for before. | none |
| `budget.mjs` | What each engine allocates and copies (up to 8,192 x 8,192) and how fast Dot Grid, Aurora, Contour and Vapour run at each size: how the size budget was chosen. | none |
| `sizes.mjs` | The six oversized boxes (6,000 square, 16,385 square, 5,462 square at ratio 3, 16,385 tall, 16,385 wide, a 1,440 x 9,000 page background at ratio 2), each with a small Dot Grid after it: drawn within the budget, unstretched, identical to a direct render, the Dot Grid untouched. | `play.test.mjs` "size budget" tests |
| `context-cases.mjs` | Five shared-context cases (oversized effect, context lost during a draw, clock after recovery, abandoned compiles, dispose from the knobs callback), each measured as the script describes. `ISOMER_PLAY` for before. | `play.test.mjs` "shared context" tests |
| `shader-before-after.mjs` | Two versions of effects' generated runtimes (`BEFORE=` a copy of effects/), every fixture time and variant at an even and an odd size, read back pixel for pixel on both engines (`SOFTWARE=1`: in SwiftShader). Proves a guard against undefined maths changes no defined pixel. A frame counts only when both versions were really drawn and read (no graphics error before or after the draw, the canvas cleared to a sentinel colour first so kept pixels cannot pass for a new frame, no lost context or readback error, not all zero), with retries in a fresh page; the report gives frames planned, compared and unread. `FAULT=` injects failures; `test/before-after-checks.mjs` runs that in `npm test`. | none |
| `sweep.mjs` | All 78 effects one at a time full-window (`MODE=run`: frame times; `HZ=120` fails Vapour above 9.58 ms) or at a fixed frame against the software renderer (`MODE=capture`). | `test/parity.mjs` |
| `level-parity.mjs` | Level's base and nine wrong-knob controls on both GPU browsers, scored against a supplied iPhone reference (`IOS_REFERENCE`). | the checker's parity run |
| `shader-frames.mjs` | Vapour's optimised shader against the original (`OLD_VAPOUR`) at every fixture variant. | none |

```
OUT=/abs/out node packages/react/test/hardware/pool-identical.mjs
OUT=/abs/out WARM=1 node packages/react/test/hardware/pool-identical.mjs
node packages/react/test/surfaces.mjs --gpu                          # Chromium
ISOMER_SCREENCAST=1 node packages/react/test/surfaces.mjs --gpu      # Chromium, every compositor frame checked
ISOMER_VIDEO=/abs/clips node packages/react/test/surfaces.mjs --gpu --webkit
OUT=/abs/out node packages/react/test/hardware/fast-pixels.mjs /abs/clips/webkit-fast_*.webm
OUT=/abs/out node packages/react/test/hardware/load.mjs
OUT=/abs/out node packages/react/test/hardware/smooth.mjs
OUT=/abs/out node packages/react/test/hardware/memory.mjs
OUT=/abs/out ONLY=vapour HZ=120 BROWSERS=chromium node packages/react/test/hardware/sweep.mjs
IOS_REFERENCE=/abs/ios-level-t0.png OUT=/abs/out node packages/react/test/hardware/level-parity.mjs
```

What to look for: `pool-identical` reports byte-identical for every effect once warmed (Chromium's first-compile
difference is the browser's, see `pool-identical-why`); the matrix passes every scenario with zero blank samples,
zero context warnings and one context; `load` stays under about 100 ms of blocking at normal speed; `smooth` holds
the refresh rate (8.33 ms in Chromium at 120 Hz, 16.67 ms in WebKit at 60 Hz) and, under the overload, keeps the page
at its refresh rate while the effects take turns.
