---
name: isomer-port
description: Port a React visual component (shader background, animated surface, spring micro-interaction) to SwiftUI with Isomer, or port a SwiftUI effect to React, and score the differences between the two versions. Use when asked to "port this React component to SwiftUI", "make this animation work on iOS and web", "add this effect to Isomer", or to run `npx isomer check` and report a parity score.
---

# isomer port: React to SwiftUI, scored

Work in the Isomer repo and follow the rules in `docs/AGENTS.md`. The output of a port is always **"score X, frames here"**, never "done". A port that looks right and has no score is unfinished.

## 1. Does it fit the corner?

Port it only if it is all three of: a **fragment shader** or a **spring-driven transform/colour**, a **small set of knobs**, and **no layout and no text layout** (no DOM structure, no flex/grid, no measuring text). One texture at most.

Not in scope: layout pieces, physics (matter-js), anything that needs the DOM tree or font metrics, GSAP timelines with scroll triggers, canvas2d particle systems. Say which rule it breaks, record it as "not ported: reason", and stop. Do not fake it.

## 2. Write it

- **Shader (background or surface):** write `specs/<name>.yaml` (copy `specs/aurora.yaml`): knobs with defaults, `inputs`, one GLSL entry `vec4 <name>(vec2 uv, float t, <knobs in declared order>)`. Build: `npx isomer build specs/<name>.yaml` (`npx isomer build --check <spec>` fails if the files on disk differ from a fresh build). It translates to Metal and writes the web runtime, the SwiftUI view, `knobs.json`, `fixture.json` and a `registry-item.json`. Compiler v0 does not do `tilt`, `pointer`, `press` or `scroll` inputs or springs yet; for those write a **hand pair**.
- **Hand pair:** copy `effects/aurora/` (shader) or `effects/press/` (spring): `<name>.glsl` + `<name>.metal` + `web/` runtime with `window.__isomer.render(t, knobs)`, a SwiftUI view in `apps/showcase-ios/Sources/`, a `case` in `Router` in `IsomerShowcaseApp.swift` (nothing else in that file), `knobs.json`, and `fixture.json`. A spring effect needs a `spec.yaml` with the formulas, like `effects/press/spec.yaml`.
- **Fixture** (`effects/<name>/fixture.json`): `times` that cover the motion (start, mid, rest; springs need dense early frames, e.g. 0, 0.08, 0.16, 0.25, 0.4, 1), and at least one `variants` entry: a deliberately wrong knob that the checker **must** fail. It proves the check can see.

## 3. Check it

```
npx isomer check <name> --variant all --local-ios      # on a Mac; or --ios-host <ssh host of a Mac>
      --times 0,1,4   --skip-ios   --only-ios-from <dir>   --keep
```

Exit code **0 pass, 1 fail, 2 error**. It captures web frames (Chromium, fake clock) and iOS frames (the simulator on this Mac, or on another Mac over ssh), scores each pair, and writes its report, `parity.json`, `PARITY.md` and the frames under `out/check/<name>/`. The committed records come only from a full run (`npx isomer check --all`), which a maintainer makes before a release.

Reading the table, per frame: **Headline** (0 to 100, pass line **95**), **Pixels differing**, **Max channel** (0 to 255), **dE max** (colour distance in regions; under 0.5 is invisible). Verdict lines:

- `PASS: ... and N wrong-knob control(s) caught`: base frames are at or above 95 and every variant fell below 95 on at least one frame. This is the only full pass.
- `PASS (base frames only)`: you did not run `--variant`. Rerun with it.
- `FAIL: base frames fall below the pass line`: real mismatch. Find the first frame under 95 and compare its two PNGs.
- `FAIL: calibration control(s) not caught`: the wrong knob scored as a match. Your fixture or the checker is blind; do not report a pass.

**iOS frames need a Mac.** Without one you cannot score. Write both sides carefully, run web capture only (`cd packages/checker/web && node capture.mjs <name> 0,1,4 /tmp/out`), and report "web rendered, iOS not captured, not scored". Ask for the Mac run: `npx isomer check <name> --variant all --local-ios`, or `--only-ios-from <dir>` with `ios-<name>-t<t>.png` files.

## 4. Iterate

Budget: **6 iterations** unless the task says otherwise. One iteration = one change, then a re-check. Look at the worst frame first; change one thing. Stop at PASS or when the budget is spent. If the budget is spent, report the best score, not the last.

## 5. Report

```
effect: <name>   path: spec | hand pair   iterations: n/6
score: min headline X (pass line 95), controls caught: yes/no
worst frame: t=..  headline ..  max channel ..  dE ..
frames: effects/<name>/captures/web/..  effects/<name>/captures/ios/..
not verified: <anything not run>
```

## Pitfalls that already cost a night each

- **Integer hashes only** (pcg2d on lattice coords). `fract(sin())` and `fract(p*k)` hashes drift between Metal and SwiftShader because fma contraction differs, and a hash amplifies the last bit: headline 81 at t=4 with a float hash, 100 with an integer hash. `MTL_FAST_MATH=NO` does not help.
- **`uv` is 0..1 with y up on both sides.** Web: `gl_FragCoord.xy / r`. Metal: `position / size`, then `uv.y = 1.0 - uv.y`. Forgetting the flip gives a mirrored image that still "looks right".
- **Output is premultiplied**: `vec4(col * a, a)`. Web canvas is `premultipliedAlpha: true` over black; iOS is `.colorEffect` on a black `Rectangle`.
- **`highp` everywhere**, `half4` only on return. No `dFdx`/`fwidth`, no textures in v1. `mod` is `x - y*floor(x/y)`; Metal `fmod` differs on negatives. Helpers are `static` and prefixed with the effect name so two effects share one metallib.
- **Colours are `float3`** in the Metal signature, floats are `float`, knobs in spec order.
- **Circular corners.** SwiftUI `RoundedRectangle(style: .circular)`, because `.continuous` is a squircle and CSS `border-radius` is a circular arc.
- **Springs:** canonical `{ stiffness, dampingRatio, mass: 1, initialVelocity: 0 }`; SwiftUI wants `damping = 2 * ratio * sqrt(stiffness * mass)` and `allowOverDamping: true`. Web uses `packages/runtime-web/spring.js`, iOS uses `Spring.value(target:initialVelocity:time:)`; they agree to 4e-16. `Spring.value` measures from 0 toward `target`, so pass the distance, not the end value.
- **Carried velocity** (a release that retargets a moving spring) is the one exception to "start from rest"; resetting velocity puts a kink in the curve. Spec it explicitly.
- **Apple's `Spring.velocity(...)` is wrong for over-damped springs** (constant error of 1.0; `value` is exact). Never read velocity from it there; differentiate `value` numerically.
- **Time is frozen.** Test mode renders the frame at `t` and stops; never read a clock in the shader. Other inputs (tilt, pointer, press) are knob-shaped floats in test mode.
- **Spring parity looks noisy at the edges**: a moving rounded edge is anti-aliased differently by the two rasterizers (max channel up to 245, 0 pixels differing). The headline handles it; do not "fix" it by loosening the shader.
- **ES modules do not load over `file://`**; the capture serves `effects/` on loopback. Do not open `index.html` by double click.
