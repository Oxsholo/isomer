# Parity checker: web capture, scoring, springs, specs (research 2026-10-13)

## 1. Deterministic web capture (Playwright)

- `page.clock.install()` fakes `Date`, timers, `requestAnimationFrame`, `requestIdleCallback`, `performance`, `Event.timeStamp` for the context. `install` must be the first clock call, before navigation. `pauseAt(t)` stops time; `runFor(ms)` advances and fires rAF and timers. (playwright.dev/docs/clock)
- Recipe: `install({time})`, navigate, `pauseAt(t0)`, loop `runFor(16.667)` then `screenshot`. Shader `uTime` from `performance.now()` and Motion springs (closed form) both become functions of frame index.
- Not faked: CSS animations and WAAPI. Use `animations: "disabled"` and `reducedMotion: 'reduce'` for those.
- **Motion caveat:** with `duration`/WAAPI-eligible props, Motion pre-samples the spring into a `linear()` easing and hands it to WAAPI, driven by the compositor. In test mode animate a MotionValue on the JS path and apply it yourself.
- Three.js `Clock` and R3F `useFrame` under the faked rAF: unconfirmed. We use raw WebGL2, so not on the path.
- Context: `viewport` in simulator points, `deviceScaleFactor` 2 or 3 to match; `screenshot({scale:'device'})`.
- Chromium flags for stable text: `--font-render-hinting=none`, `--disable-lcd-text`.
- WebGL: `preserveDrawingBuffer` or read back inside the frame; `page.screenshot` captures the composited canvas. Black canvas is usually a first-paint race.
- No GPU on the Linux build machine: `--use-gl=angle --use-angle=swiftshader-webgl --enable-unsafe-swiftshader`, or Mesa llvmpipe under Xvfb with `LIBGL_ALWAYS_SOFTWARE=1` and `--use-angle=gl` (2 to 4x faster). Never `--disable-gpu`. Without an X display WebGL silently falls back to a flat render. WebGPU capture is black on Linux headless (not on our path).
- SwiftShader differences: `mediump` is a real 10-bit mantissa (desktop GPUs promote to 32-bit); MSAA resolve off by one; ~4 bits subpixel. Chromium's own GPU pixel tests use per-channel tolerance 2. Decision: `highp` everywhere, AA-aware scorer.

## 2. Scoring

What existing tools do:

| Tool | Metric | Default | AA |
|---|---|---|---|
| pixelmatch v7 | per-pixel OKLab/HyAB distance | threshold 0.1 | detects and ignores AA |
| Playwright toHaveScreenshot | pixelmatch; experimental `ssim-cie94` | threshold 0.2 | via pixelmatch |
| Chromatic | YIQ per pixel | .063 | ignores AA |
| swift-snapshot-testing | `precision` + `perceptualPrecision` (CIE Lab ΔE) | 1.0 / 1.0; community 0.98 | via ΔE slack |

Why not one metric: SSIM is luma-only in common implementations (chroma changes invisible); LPIPS flags 1-pixel shifts; DISTS forgives texture differences we want to catch. Design2Code / UIBenchKit (same UI, different renderer) found block-match, position and colour (CIEDE2000) correlate with humans; text did not. Flutter goldens pin to one OS and hide text with a box font (Ahem, Alchemist `obscureText`). Skip.tools does no pixel diffing at all; it uses ID-based flows because rendering differences are expected.

Decision, the layered score:
1. per-pixel perceptual ΔE with AA detection, text masked, reported as differing-pixel ratio;
2. region mean colour in Lab, CIEDE2000, per bounding region;
3. motion: tracked element position/scale/opacity per frame, max abs error and time-to-rest, never pixels;
4. one headline number, raw three kept and shown.

## 3. Springs: SwiftUI vs Motion

Same equation: `m x'' + c x' + k x = 0`, closed-form solved on both sides. Let `ω0 = sqrt(k/m)`, `ζ = c / (2 sqrt(k m))`.

Apple's published numbers pin the conversions: `Spring(duration: 0.5, bounce: 0.3)` = (m 1, k 157.9, c 17.6) and `Spring(mass:1, stiffness:100, damping:10)` = (duration 0.63, bounce 0.5). So `k = (2π/D)²`, `ζ = 1 − bounce`, `c = 2 ζ sqrt(k)`. Flutter's `SpringDescription.withDurationAndBounce` documents the same formulas as SwiftUI-equivalent.

| SwiftUI | Motion `{stiffness, damping, mass}` |
|---|---|
| `.interpolatingSpring(mass, stiffness, damping)` | identical |
| `.spring(response: R, dampingFraction: ζ)` | `{(2π/R)², 4πζ/R, 1}` |
| `.spring(duration: D, bounce: b)` | `{(2π/D)², 4π(1−b)/D, 1}` (b<0: ζ = 1/(1+b), Flutter mirror) |
| reverse | `duration = 2π sqrt(m/k)`, `bounce = 1 − ζ`; or `Spring(mass:stiffness:damping:allowOverDamping:true)` lossless |

Do not treat Motion's `duration`/`bounce`/`visualDuration` as Apple's. Motion `duration+bounce` Newton-solves for a settling duration; `visualDuration` uses `root = 2π/(visualDuration·1.2)` and clamps ζ to [0.05, 1]. Apple `duration D` ≈ Motion `visualDuration D/1.2`. Feed Motion raw `{stiffness, damping, mass}` only.

Differences to design around:
- Rest test: Motion done when `|v| ≤ restSpeed` and `|Δ| ≤ restDelta` (2 / 0.5, granular 0.01 / 0.005 for small deltas; source, not docs), snaps to target, 20 s cap. SwiftUI `settlingDuration(epsilon: 0.001)`, no velocity term documented.
- Overdamping: SwiftUI `allowOverDamping` defaults false (ζ>1 treated as critical); Motion runs the true branch. Keep ζ ≤ 1 or pass true.
- Initial velocity: Motion carries current velocity in value units/s; SwiftUI `.spring` preserves velocity between animations; `.interpolatingSpring` takes `initialVelocity` in [0,1] unit space. v1: always start from rest, no retargeting.
- Frame stepping: Motion is exactly reproducible under the faked clock. SwiftUI has no clock freeze; compute `Spring.value(target:initialVelocity:time:)` for a fixed `t` and set it directly.

Canonical spec spring: `{stiffness, dampingRatio, mass: 1, initialVelocity: 0}`.

## 4. Existing specs

| Spec | Springs | Shaders | Web | SwiftUI | Verdict |
|---|---|---|---|---|---|
| Lottie | no (AE expressions outside spec) | no | yes | yes | keyframes only |
| Rive | not in feature matrix | GPU Canvas content, not custom | yes | yes | closest runtime, authored asset, not a parameter spec for your components |
| Theatre.js | no | no | yes | no | web-only |
| Motion Canvas | yes | no | yes (video) | no | authoring tool |
| DTCG 2025.10 | none (`duration`, `cubicBezier`, `transition` only) | none | tokens | tokens | no spring type |
| Material 3 MotionScheme | yes (spatial/effects × fast/default/slow, `spring(dampingRatio, stiffness)`) | no | unconfirmed | no | right shape for spring tokens |
| Apple | `Spring` struct is the contract | MSL | no | yes | no file format |

Nothing describes springs + shaders + parameters for both web and SwiftUI. Package our spring as a DTCG-style `$type` extension so token tooling can carry it.
