# SwiftUI shader pipeline and headless simulator capture (research 2026-10-13)

## SwiftUI shader modifiers (iOS 17+)

| Modifier | Required MSL signature |
|---|---|
| `.colorEffect` | `[[ stitchable ]] half4 name(float2 position, half4 color, args...)` |
| `.distortionEffect(maxSampleOffset:)` | `[[ stitchable ]] float2 name(float2 position, args...)` returns source coords |
| `.layerEffect(maxSampleOffset:)` | `[[ stitchable ]] half4 name(float2 position, SwiftUI::Layer layer, args...)` |
| `Shader` as ShapeStyle (`.fill(ShaderLibrary.foo(...))`) | `[[ stitchable ]] half4 name(float2 position, args...)` |

Sources: developer.apple.com/documentation/swiftui/view/colorEffect(_:isEnabled:), .../distortionEffect, .../layerEffect, .../shader.

- `SwiftUI::Layer` exposes only `half4 sample(float2)`: bilinear, clamped to layer bounds. Header `<SwiftUI/SwiftUI.h>`.
- Return colours must be **premultiplied** in the destination colour space. Low-alpha colours vanish if not (forums thread 722421).
- Views backed by UIKit do not render into the filtered layer (placeholder + warning).

### Argument mapping (`Shader.Argument`)

| Swift | MSL |
|---|---|
| `.float` / `.float2` / `.float3` / `.float4` | `float`, `float2`, `float3`, `float4` |
| `.color(Color)` | `half4` premultiplied |
| `.colorArray` / `.floatArray` / `.data` | `device const T *ptr, int count` (two params) |
| `.image(Image)` | `texture2d<half>`; **one image per Shader instance** |
| `.boundingRect` | `float4(x, y, w, h)` |

No documented max argument count. Loops and helper functions are plain MSL (Inferno, iShader ship raymarchers). `Shader.compile(as:)` on iOS 18 precompiles.

### Time and determinism

Normal path: `TimelineView(.animation)`, pass `context.date.timeIntervalSince(start)` as `.float`. For deterministic capture: skip TimelineView in test mode and pass an injected `t`; for springs compute the value with `Spring.value(target:initialVelocity:time:)` and set it directly. `TimelineSchedule.explicit([pastDate])` renders exactly once if needed. Size for `iResolution`: `.visualEffect { content, proxy in }` or `.boundingRect`.

### Simulator

- Metal runs on the host Mac GPU; Apple: "Simulator doesn't try to exactly simulate the GPU", capabilities ~Apple family 2, "Don't write to sRGB textures in Simulator", and pixel-matching the device is explicitly not a goal (developer.apple.com/documentation/metal/developing-metal-apps-that-run-in-simulator).
- Known SwiftUI shader bugs: dark-mode alpha (thread 742623), `.color()` mismatch vs the same view colour (814762), colorEffect glitch on rotation (771623).
- Xcode's Metal compiler defaults to fast math; cross-device differences reported; use `-fno-fast-math` or `metal::precise::`.

## GLSL to Metal

- glslang + SPIRV-Cross `--msl` works (KhronosGroup/SPIRV-Cross; schwa/ShaderConverter packages it). WebGL1-era shaders need `#version 310 es`.
- Output is a `fragment main0(...)` entry point with `[[stage_in]]`, `[[texture(n)]]`, `[[sampler(n)]]`, `[[position]]`, `[[color(0)]]`. None of those are allowed in a stitchable signature. Use SPIRV-Cross as a validated body translator, then rewrite: `gl_FragCoord.xy` to `position` (user-space points, origin top-left); output to `return half4(premultiplied)`; combined sampler to `layer.sample(p)` or the single `texture2d<half>` argument; uniforms to trailing typed parameters. No existing tool does this step.
- Existing hand-port collections for reference: twostraws/Inferno, Treata11/iShader, krispuckett/SwiftUIShaders. Cautionary tale: an LLM-assisted port silently added `+0.5` to a `floor()` (thread 730694). Diff against the original always.
- Translation rules: `mod` is `x - y*floor(x/y)` not `fmod`; `atan(y,x)` to `atan2`; `vecN` to `floatN`; drop precision qualifiers; keep `float` math, convert to `half4` on return; `iChannel0..3` multi-texture does not map.
- **Unconfirmed:** `dfdx`/`dfdy`/`fwidth` inside stitchable functions; half-precision behaviour simulator vs device; exact MSL restrictions on stitchable bodies.

## Headless capture on the Mac

- `xcrun simctl boot <udid>`, `xcrun simctl bootstatus <udid> -b`, then `xcodebuild -destination 'platform=iOS Simulator,id=<udid>'`. CI runs this without Simulator.app open. Working from a GUI-less SSH session: **unconfirmed**, Phase 0 gate.
- Do **not** set `com.apple.CoreSimulator FramebufferServerRendererPolicy none`: it disables `simctl io` screenshots and video (Xcode 11 notes).
- `xcrun simctl io <udid> screenshot --type png --mask ignored file.png`; `recordVideo --codec h264 file.mp4`, stop with SIGINT.
- Launch args and env: `xcrun simctl launch <udid> <bundle> --arg`; env vars reach the app only with the `SIMCTL_CHILD_` prefix (stripped).
- `simctl screenshot` reads the Simulator framebuffer composited by Metal on the host, so shader output should be present; no Apple statement, verify once.
- `ImageRenderer` excludes Core Animation composited content; not viable for shaders.
- swift-snapshot-testing: `perceptualPrecision` uses CIE Lab ΔE; "compare using the exact same simulator that took the reference". No shader snapshot CI found.

## Native features

| Feature | Min OS | Simulator | Phone needed |
|---|---|---|---|
| Core Haptics | iOS 13 | no hardware; gate on `capabilitiesForHardware().supportsHaptics` | yes (iPhone 8+) |
| Core Motion tilt | iOS 4 | unsupported; `isDeviceMotionAvailable` false | yes |
| `.glassEffect` Liquid Glass | iOS 26 | renders, with reported artefacts differing from device (thread 801672) | for faithful pixels |
| Live Activities / Dynamic Island | iOS 16.1 | supported for UI; APNs push not | for the clip; `simctl push` for updates unconfirmed |
