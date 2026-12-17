# Architecture

Isomer takes one spec file per effect and produces two native versions of it: a React component for the web and a SwiftUI view for iOS. A checker then renders both at the same frozen moments and scores how close the pixels are. This page explains how those pieces fit together.

You should know web or iOS development. You do not need to know this project.

## The pipeline

```text
                    specs/<name>.yaml
                 (knobs, inputs, springs,
                  one GLSL shader or a scene)
                           |
                           v
              isomer build  (packages/compiler)
              - validates the spec and the shader
              - translates GLSL to Metal
                           |
         +-----------------+------------------+
         |                                    |
         v                                    v
   WEB                                  iOS
   effects/<name>/web/                  apps/showcase-ios/Sources/Generated/
     <name>.js        WebGL2 or DOM       <Name>View.swift          SwiftUI view
     <name>.glsl.js   the shader          <Name>View+TestMode.swift test-mode init
     index.html       test-mode page    effects/<name>/<name>.metal  stitchable shader
         |                                    |
         |          effects/<name>/fixture.json  (times, knobs, wrong-knob controls)
         |                                    |
         v                                    v
   Chromium (Playwright,                iPhone simulator (Metal),
   WebGL2 on SwiftShader),              launched with the time and
   clock frozen at t                    knobs in env vars
         |                                    |
         +-------------> PNG pairs <----------+
                           |
                           v
              isomer check  (packages/checker)
              score each pair, then the controls
                           |
                           v
         effects/<name>/parity.json and PARITY.md
                           |
                           v
     registry/out/<name>.json -> isomer add, npx shadcn add, apps/site, skill/SKILL.md
```

Three steps, in order:

1. **Build.** `isomer build specs/<name>.yaml` reads the spec, checks it, and writes every generated file for both platforms. The GLSL shader runs as it is on the web. On iOS it is rewritten into a Metal function that SwiftUI can call. Springs are evaluated with the same closed-form equation on both sides, so neither side needs an animation library.
2. **Check.** `isomer check <name>` renders the effect in Chromium and in the iPhone simulator at the times listed in the fixture, then scores each pair of frames. With `--variant all` it also renders deliberately wrong versions (the controls) and requires them to fail. A single-effect check writes its report under `out/check/<name>/`; only a full run (`isomer check --all`, every effect from a clean commit) writes the records next to each effect, and the site shows them only while the code is still that commit.
3. **Publish.** `isomer registry` turns each checked effect into a registry item. That item feeds the install command, the website and the agent skill.

## The folders

| Folder | What lives there |
|---|---|
| `specs/` | One YAML spec per compiled effect. This is the source of truth. See [spec-format.md](spec-format.md). |
| `effects/<name>/` | Everything about one effect: the generated shader and web runtime, `knobs.json`, `fixture.json`, `registry-item.json`, and the parity results (`parity.json`, `PARITY.md`). Captures land in `effects/<name>/captures/` and are not committed. |
| `packages/compiler` | `isomer build`. Spec parser, GLSL checks, the GLSL to Metal translator, and the emitters for web, SwiftUI, fixture, registry item and skill line. See [its README](../packages/compiler/README.md). |
| `packages/checker` | `isomer check`. Web capture (Playwright), iOS capture (this Mac's simulator, or another Mac's over ssh), the scorer and the motion tracker. See [its README](../packages/checker/README.md). |
| `packages/react` | `@isomerui/react`. Every catalogue effect as a typed React component (a `<canvas>` for the shader effects, a `<div>` of DOM text for Swing), plus `IsomerFrame` for the DOM fixtures. The generator copies each effect's runtime into `src/runtimes/<name>/` and the build copies those into `dist/`, so the published package imports nothing outside itself. See [its README](../packages/react/README.md). |
| `packages/cli` | The `isomer` command. `isomer add` installs an effect into your project; `build`, `check` and `registry` forward to the repo scripts. See [its README](../packages/cli/README.md). |
| `packages/runtime-web` | The dependency-free spring solver every web effect vendors. See [its README](../packages/runtime-web/README.md). |
| `packages/clips` | Records a video and GIF of each effect, and the web against iOS side-by-side images. See [its README](../packages/clips/README.md). |
| `registry/` | `registry/build.mjs` writes one shadcn-format item per effect plus `index.json`. The JSON is output, deployed to `isomer.sh/r/`. See [its README](../registry/README.md). |
| `skill/` | `SKILL.md` teaches a coding agent to install an effect. `PORT.md` teaches it to port an effect and score it. `EFFECTS.md` is one generated line per effect. |
| `apps/site` | The isomer.sh website. Next.js, static export. It picks up effects from disk. See [its README](../apps/site/README.md). |
| `apps/showcase-ios` | One SwiftUI app with every effect as a screen. It is also the iOS half of every parity check, through its test mode. |
| `docs/` | This page, the spec reference, the contributing guide, research notes and launch material. |

## Hand-written effects

Most effects come from a spec. Five do not:

- **`counterroll`** is a 3-digit odometer drawn from shapes. It needs clipping, digit extraction and a fixed palette, which the scene format does not have yet. Its web runtime is in `effects/counterroll/web/`, its view is `apps/showcase-ios/Sources/CounterRollView.swift`, and `effects/counterroll/spec.yaml` documents the maths. It is checked like any other effect.
- **The four `native-*` effects** are iOS only. See [Native-only effects](#native-only-effects).

## The test-mode contract

Both platforms can render one frame at a fixed time and stop. This is what makes the frames comparable. No clock runs in test mode.

**iOS** (`apps/showcase-ios`). The app reads three environment variables at launch:

| Variable | Meaning |
|---|---|
| `ISOMER_EFFECT` | effect name, for example `aurora` |
| `ISOMER_T` | time in seconds |
| `ISOMER_KNOBS` | knob values as JSON, merged over the defaults |

The `Router` in `IsomerShowcaseApp.swift` switches on the effect name and shows that one screen. The checker sets the variables with `SIMCTL_CHILD_ISOMER_T=<seconds>` and friends, launches the app with `xcrun simctl launch`, and takes a screenshot with `xcrun simctl io screenshot`.

**Web** (`effects/<name>/web/index.html`). The page reads `?t=<seconds>&knobs=<json>`. After the first render it sets `document.title = 'ready'`. It also exposes `window.__isomer.render(t, knobs)` so a script can draw other frames without reloading.

**Inputs other than time.** A pointer position, a tilt angle or a press is a plain float in test mode, set like a knob. A press happens at t = 0; a pointer jump happens at t = 0. Nothing reads a sensor or an event.

**Outside test mode.** The installed SwiftUI view and React component run a clock from when they appear, except: under Reduce Motion they draw the spec's poster frame once; a one-shot stops at its `settleAt`; an effect with `redraw: inputs` draws only when a knob or the size changes. See [The installed clock](spec-format.md#the-installed-clock-poster-settleat-redraw). The web page keeps its drawing buffer only for `?t` or `?capture`, so captures can read pixels and live pages pay nothing for it.

**Capture size.** The simulator is an iPhone 17 Pro: 1206 x 2622 pixels, 402 x 874 points at 3x. The web capture uses the same size and device scale. The top 420 pixel rows (status bar) and bottom 102 rows (home indicator) are masked and never scored.

Run one capture by hand:

```sh
cd packages/checker/web && node capture.mjs <effect> 0,1,4 /tmp/out '{"speed":2}'
cd packages/checker/score && node score.mjs a.png b.png --mask-top 420 --mask-bottom 102
```

## The parity score

`packages/checker/score/score.mjs` compares two PNGs of the same frame. It works in layers, because no single image metric catches everything.

| Layer | What it measures | Why it is there |
|---|---|---|
| 1. Differing pixels | pixelmatch at threshold 0.05, with anti-aliasing detection on. Reported as the share of pixels that differ. | Catches broad differences. The anti-aliasing detection forgives edge smoothing that two rasterizers do differently. |
| 1b. Worst channel | For each pixel, the largest of the red, green and blue differences (0 to 255). Reported as the 99th percentile and the maximum. | The maximum exposes isolated errors even when they have no effect on the score. |
| 2. Region colour | The frame is cut into a 4 x 8 grid. Each region's mean colour is converted to CIE Lab and compared with CIEDE2000. Reported as max and mean. | Catches a colour shift that is spread thinly over many pixels. A distance under 0.5 is invisible. |
| 3. Motion | For spring effects: tracked shapes per frame, with position and size error in points and the time to rest. | Spring effects move, so their shapes are compared by geometry, not only pixels. Reported, not scored yet. |

The headline is one number from 0 to 100:

```text
headline = 100
         - 1000 x (share of differing pixels)       1% of pixels costs 10 points
         - 8 x (worst region CIEDE2000)
         - 2 x max(0, 99th percentile channel diff - 2)
```

It is clamped at 0 and rounded to one decimal.

### The pass line

A frame passes at **headline 95 or more**. The score uses the 99th percentile of channel differences. The maximum gap is reported separately and can exceed 2 out of 255 on a passing frame.

An effect passes only when both of these hold:

1. Every base frame scores 95 or more. The effect's headline is its weakest frame.
2. Every control fails. A control is a deliberately wrong knob value, listed in `fixture.json`. Its web frame is scored against the correct iOS frame, and it must fall below 95 on at least one frame. If a wrong knob still scores as a match, the check is blind for that effect, and the run does not count.

In calibration, the reference pairs scored 99 to 100. Wrong colours or spring stiffness scored well below 95.

### Live playback gate

Frozen scores describe matching moments. Plain `isomer check <name>` also runs a web live layer before giving a passing verdict: the effect's own page without `?t`, its `?demo` route, and an isolated installation from the existing registry item. It checks real-time motion against `redraw` and `settleAt`, changes each interactive input, looks for startup white or black flashes, and rejects browser errors or lost WebGL contexts. The installed item must also play and stay clean through its React-free mount. Results live in a new `live` object in `parity.json` and a `## Live` section in `PARITY.md`; a live failure makes `summary.pass` false while frozen frames and scores stay intact. `--live` reruns just this layer against stored frozen results, and `--frozen-only` skips it. Tilt values are tested through the render API; hosts verify the actual sensor path. See [the checker README](../packages/checker/README.md#live-layer) for thresholds and sampling limits.

## What the compiler covers, and what it does not

The compiler covers the corner where web and iOS genuinely agree:

- **Pixel shaders.** One GLSL fragment body per effect, with a strict subset that translates to Metal without drift. See the shader rules in [spec-format.md](spec-format.md#shader-rules).
- **One image per effect.** A host picture of a declared size, or one line of text the build lays out in Mona Sans and bakes into a signed distance atlas. Both sides read it texel by texel with `texelFetch` (`read()` on Metal) and blend in shader code, so no GPU's filtering decides a pixel. See [Image input and shader text](spec-format.md#image-input-and-shader-text).
- **Spring physics.** Canonical springs `{ stiffness, dampingRatio }` with mass 1, starting from rest, evaluated in closed form on both sides.
- **Parameters.** Float and colour knobs with defaults and ranges.
- **Simple scenes.** A few rectangles, circles and, in Swing, native letters, moved by springs: DOM elements on the web and SwiftUI views on iOS, with no shader. Swing is the one catalogue effect built this way; the other 77 are shaders.

It does not cover, and will refuse:

- **Layout.** No stacks, grids, navigation, lists or settings screens. Your app's layout stays native on each platform. The effect is a view you place inside it.
- **Native text, beyond one scene.** Fonts and text layout differ between platforms, so effects do not hand text to the platform. Swing is the one exception: its letters are DOM text on the web and SwiftUI `Text` on iOS, in the same Mona Sans, and the checker scores where they are, not their glyph pixels. Shader text is the other route: the build lays out one line itself and both sides shade the same baked atlas. Several lines, wrapping, other fonts and an accessible text layer over the shader are not supported yet; give the view an accessibility label. The counter still draws its digits from shapes.
- **Arbitrary components.** You cannot hand the compiler a React component and get Swift out. The `isomer-port` skill (`skill/PORT.md`) helps an agent write a spec for a component that fits the corner, and reports a score. It never claims a port is done without one.
- **Sampled textures, derivatives and float hashes** in shaders, for now. `texture()` filtering, `dFdx` and `fract(sin())` hashes each drifted between the two GPUs or are unconfirmed on device. The one image input above is read with `texelFetch` only, and its Metal execution still awaits a check on the Mac.

The checker compares the browser against the iOS **simulator**. Apple does not promise that the simulator matches a real phone pixel for pixel, so Isomer does not claim device-exact pixels either.

## Native-only effects

Four effects use iOS features a browser cannot reproduce. They have no web twin and no parity score. They are hand-written in `apps/showcase-ios/Sources/Native/`.

| Effect | What it does | Web fallback |
|---|---|---|
| `native-hapticspring` | The press card with Core Haptics taps timed to the spring | `press`, without haptics |
| `native-tiltcard` | The holo card driven by Core Motion | `holo`; its frames can be compared against holo's at the same knobs |
| `native-liquidglass` | iOS 26 system glass over the aurora | `glassglow` is a visual approximation |
| `native-island` | A spring progress ring handed off to a Live Activity and the Dynamic Island | none |

Their fixtures set `"ios_only": true`. They live in the showcase app only: they are not in the catalogue or the registry and have no parity score. They need a real phone to judge. See [native-showpieces.md](native-showpieces.md) for details.
