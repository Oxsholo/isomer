# Spec format

Every compiled effect is one YAML file in `specs/<name>.yaml`. `isomer build` reads it and writes both platforms. This page lists every field the compiler accepts. The source of truth is `packages/compiler/src/spec.mjs` (shader kinds) and `packages/compiler/src/scene.mjs` (the scene kind). An unknown field is an error, not a warning.

There are two families of spec:

- **Shader specs** (`kind: background` or `kind: surface`). One GLSL function draws every pixel. 15 of the 19 specs, for example `specs/aurora.yaml`.
- **Scene specs** (`kind: micro`). A few shapes on a black screen, moved by springs. 4 of the 19, for example `specs/press.yaml`.

How the pieces fit: [architecture.md](architecture.md).

## A minimal shader spec

```yaml
name: glow
kind: background
knobs:
  color: { type: color, default: "#7C4DFF" }
  speed: { type: float, default: 1.0, min: 0, max: 3 }
inputs: [time, size]
shader:
  lang: glsl
  source: |
    vec4 glow(vec2 uv, float t, vec3 color, float speed) {
        float d = length(uv - vec2(0.5));
        float a = clamp(0.4 - d + 0.05 * sin(t * speed), 0.0, 1.0);
        return vec4(color * a, a);
    }
platforms:
  ios: { effect: colorEffect }
  web: { mount: canvas }
```

## Top-level fields

| Field | Type | Required | Default | Notes |
|---|---|---|---|---|
| `name` | string | yes | | lowerCamelCase (`^[a-z][A-Za-z0-9]*$`). Must equal the file name without `.yaml`. |
| `kind` | `background` \| `surface` \| `micro` | yes | | `background` fills a screen, `surface` skins a card or panel, `micro` is a small interaction. The first two are shader kinds, `micro` is the scene kind. |
| `description` | string | no | | Free text. Most specs use a YAML comment instead. |
| `knobs` | mapping | no | none | See [Knobs](#knobs). |
| `inputs` | list | yes | | See [Inputs](#inputs). |
| `live` | mapping | no | none | Where extra inputs come from outside test mode (tilt, pointer, press, scroll), the pointer trail, and the press that restarts `t`. See [Live inputs](#live-inputs). |
| `fixture` | mapping | no | see [Fixtures](#fixtures-and-variants) | Times and controls for the checker. |
| `platforms` | mapping | yes | | See [Platforms](#platforms). |
| `shader` | mapping | shader kinds only | | See [Shader](#shader). |
| `surface` | mapping | no, `surface` kind only | `{ transparent: false }` | Set `transparent: true` to composite the shader over host content. See [Transparent surfaces](#transparent-surfaces). |
| `image` | mapping | with the `image` input, unless `text` is given | none | `{ width, height }` of the one host image. See [Image input and shader text](#image-input-and-shader-text). |
| `text` | mapping | no, needs the `image` input | none | `{ string, font, sizePts, weight }`: one line of text the build lays out and bakes into the image. See [Image input and shader text](#image-input-and-shader-text). |
| `poster` | mapping | no | `{ t: settleAt }`, else `{ t: 0 }` | The one frame drawn under reduced motion. See [The installed clock](#the-installed-clock-poster-settleat-redraw). |
| `settleAt` | number | no, shader kinds only | none | A one-shot: the installed view stops its clock at this many seconds and holds the frame. |
| `redraw` | `clock` \| `inputs` \| `{ clockWhile: <float> }` | no, shader kinds only | `clock` | `inputs`: the effect does not change with time, so it draws once per knob, input or size change. |
| `motion`, `animations`, `scene`, `rules` | | scene kind only | | See [Scenes](#scenes-spring-effects). A shader spec that has one of these is an error, and so is a scene spec with `shader`. |

## Knobs

A knob is a value the user can change. It becomes a React prop, a SwiftUI init argument, a shader argument and a slider on the site.

```yaml
knobs:
  c0:        { type: color, default: "#2BD9FF" }
  amplitude: { type: float, default: 0.25 }
  radius:    { type: float, default: 28, min: 0, max: 80 }
```

| Key | Type | Required | Notes |
|---|---|---|---|
| `type` | `float` \| `color` | yes | No other types in v1. |
| `default` | number for `float`, `"#RRGGBB"` string for `color` | yes | Colours must be quoted, or YAML reads `#` as a comment. |
| `group` | `Colour` \| `Light` \| `Shape` \| `Motion` \| `Texture` \| `Interaction` | no | Panel section. Unknown groups are errors. |
| `core` | boolean | no | `true` keeps the knob open above the folded groups. |
| `min`, `max` | number | no, `float` only | `min` must not be above `max`. They set slider ranges and are listed in the registry. Values outside them are allowed but unchecked. |

Catalog effects should have 8 to 14 knobs, about four marked `core: true`. Presets stay first, then core controls, then folded groups with counts. Without explicit core flags the first four knobs are core. Missing groups are inferred in this order: colour type to Colour; speed, drift, rate, weight or damping in the name to Motion; grain, noise or wear to Texture; follow, tilt, depth or reach to Interaction; light, sheen, glow, gloss, intensity or exposure to Light; everything else to Shape. Names are matched without case sensitivity. Explicit core flags select the core set; unmarked knobs then remain folded.

Both fields travel in the compiler registry item's knob facts. `knobs.json` stays exactly the flat test-mode defaults map, including extra inputs. The separate generated `effects/<name>/knob-groups.json` maps every knob name to `{ group, core }`, with inferred values when the spec omits them. Extra inputs are excluded. Site and app catalog readers merge this metadata into their knob definitions; old effects without a sidecar use panel inference. Presentation metadata never changes runtime defaults or shader arguments.

The compiler reads only these keys. The site also reads an optional `step` for its sliders.

Knob names are lowerCamelCase and must not be a reserved word. The reserved list is in `RESERVED` in `spec.mjs`. It holds names the generated code uses for itself (`t`, `uv`, `size`, `position`, `value`, `spring` and others), Swift keywords (`default`, `in`, `self` and others) and GLSL or Metal words (`half`, `float`, `mod`, `constant` and others).

On each platform:

| Knob type | GLSL | Metal | React prop | SwiftUI |
|---|---|---|---|---|
| `float` | `float` | `float` | number | `Float` |
| `color` | `vec3` (0..1 sRGB) | `float3` | `"#RRGGBB"` | `SIMD3<Float>` in 0...1 |

## Inputs

`inputs` says what drives the effect besides its knobs.

**Shader kinds.** The list must include `time` and `size`. Any other entry is an extra float argument to the shader, written as a name or as `{ name, default }`:

```yaml
inputs: [time, size, { name: tiltX, default: 0.2 }, { name: tiltY, default: -0.1 }]
```

- An extra input defaults to 0 when no default is given.
- In test mode it is read like a knob. In an app you pass it like a knob, for example a tilt angle from your own motion code.
- Its name follows the knob naming rules and must not repeat a knob or another input.
- `image` is not a float: it is the one image input, a texture. See [Image input and shader text](#image-input-and-shader-text).
- The names `pointer`, `tilt`, `scroll`, `haptic` and `press` are refused for shader kinds. Declare plain floats instead, such as `px`, `py` (pointer, used by ripples, dotgrid, glassglow), `tiltX`, `tiltY` (holo, metallic) or `pull` (scroll). To have the installed component feed them from the device, see [Live inputs](#live-inputs).

**Scene kind.** The list must include `time`. It may also list `pointer`, `tilt`, `scroll`, `haptic` and `press` as documentation of what the effect stands for. In test mode those events are fixed by knobs (a press at t = 0, a pointer jump at t = 0). A scene with `live.inputs` may also list its mapped float knob, such as `kick`.

## Live inputs

`live` wires extra inputs to the device in the installed component, so a host does not feed sensors by hand. Test mode never reads it: a frozen `t` (the TestMode shim, the React `time` prop, the web page's `?t`) renders the knob values exactly as before, and a spec without `live` builds byte for byte as before.

```yaml
inputs: [time, size, { name: tiltX, default: 0.2 }, { name: tiltY, default: -0.1 },
         { name: px, default: 0.5 }, { name: py, default: 0.5 }, { name: pressure, default: 1.0 },
         { name: on, default: 1.0 }, { name: onFrom, default: 0.0 }]
live:
  inputs: { tiltX: tilt.x, tiltY: tilt.y, px: pointer.x, py: pointer.y, pressure: press }
  follow: { stiffness: 1200, dampingRatio: 1 }     # optional; this is the default
  event:                                           # optional: t becomes the time since the last press
    trigger: press
    state: on                                      # optional: flipped between 0 and 1 by each press
    from: onFrom                                   # optional: where the shader's spring starts
    spring: { stiffness: 320 / weight, dampingRatio: dampingRatio }   # needed with from
```

`packages/compiler/test/fixtures/liveCard.yaml` is the full example.

### live.inputs

Each key is an extra input of the spec; each value is a source. A source is used at most once.

| Source | Value | iOS | Web |
|---|---|---|---|
| `tilt.x`, `tilt.y` | the input's own value plus -1..1 | Core Motion attitude through the shared `IsomerMotion` | `deviceorientation`; iOS Safari waits for `requestTilt()` from a tap; until the device sends tilt, the pointer stands in |
| `pointer.x`, `pointer.y` | 0..1 of the view, **y up**, the same as `uv` | a touch on the view, or a hover (iPad pointer) | the pointer anywhere over the canvas, including under content on top of it |
| `press` | 0, or 1 while the view is pressed | a touch on the view | a primary-button pointer down on the canvas itself |
| `scroll.y` | the input's own value plus the scroll offset in points, y down: 0 at the top, positive as the content scrolls up | the host feeds `scroll: Float` (see below) | the nearest scrolling ancestor's `scrollTop`, else the page's; or the `scroll` prop |
| `scroll.overscroll` | the input's own value plus how far the top is pulled past rest, 0 or more | `max(0, -scroll)` | `max(0, -scrollTop)` of the same scroller, or of the `scroll` prop |

`live.inputs` takes one more entry that is not a float: [`trail`](#liveinputstrail-the-pointers-last-positions).

- **Tilt** is measured from the pose when the sensor starts: 30 degrees fills -1..1, clamped. x is the right edge tipping away from the viewer, y the top edge tipping away, the same sense as a pointer right of or above the centre. The pointer fallback is the pointer's offset from the canvas centre over half the window, in -1..1; it returns to 0 when the pointer leaves the window or a touch lifts. Tilt adds to the input's value, so `rainpane`'s `tiltY` rest of -1 (gravity down) stays the base and tilt turns it. On iOS the axes are portrait; the interface orientation is not applied. On the web, `screen.orientation.angle` swaps them.
- **Pointer** follows the convention of `glasscast`, `newton`, `ripples`, `dotgrid` and `glassglow`: 0..1 of the view with y up, so the shader can compare it with `uv` directly. Before the first pointer the input sits at its value; after, it holds the last position when the pointer leaves, so a contact point stays put. `komorebi`'s `px`, `py` are a -1..1 sun offset, not a position; give it `tilt` or nothing.
- **Press** is the target 1 while pressed and 0 otherwise; the follow spring makes it rise and fall.
- **Scroll** is a pull-to-refresh or a scroll-linked effect. Both sources add to the input's own value and pass through the follow spring. Be clear about where the number comes from, because the two platforms differ:
  - *iOS, v1.* The generated view does not read a `ScrollView`. It takes `scroll: Float = 0` in its initialiser: the scroll view's content offset in points, y down, 0 at its resting top, negative while the top is pulled past rest (the rubber band). The host passes it every time it changes, from wherever it has the offset (for example `onScrollGeometryChange` on iOS 18, or a `GeometryReader` offset reader). `scroll.y` adds it, `scroll.overscroll` adds `max(0, -scroll)`. With `liveInputs: false` the input itself (`pull`, `scrolled`) is the hand-fed float, as for the other sources.
  - *Web.* Browsers expose no native overscroll. The component reads the nearest ancestor that scrolls on its own (`overflow-y` of `auto`, `scroll` or `overlay`), else the page: `scroll.y` is its `scrollTop` in CSS pixels, `scroll.overscroll` is `max(0, -scrollTop)`. `scrollTop` goes below 0 only while WebKit (Safari on iOS and macOS) rubber-bands that scroller; Chrome and Firefox never report an overscroll, so there `scroll.overscroll` is 0. A custom scroll container that makes its own pull (a JavaScript pull-to-refresh) passes its pull as the component's `scroll` prop in CSS pixels, negative while pulled past the top; the prop replaces the automatic reading. The generated page and the registry runtime have no scroll reading: test mode feeds the inputs as knobs.
  - Test mode, reduced motion, a fixed `time` and `live={false}` do not read the scroll.

The input's own value (the React prop, the SwiftUI init argument, the spec default) is the rest. React's `live={false}` and SwiftUI's `liveInputs: false` turn every source off, so a host can still feed the floats by hand. A one-shot (`settleAt`) with its live inputs off stops its clock at `settleAt` like any other one-shot; with them on the clock keeps running for the springs and the next press while `t` is held.

### Scene scroll kicks

Scenes accept `live: { inputs: { kick: scroll.velocity } }`. The key is an existing float knob and the source is points per second, positive when scrolling down. Scenes currently accept this one source, with no `follow` or `event`. Use the knob in a spring segment's `initialVelocity` expression:

```yaml
knobs:
  kick: { type: float, default: 220, min: -640, max: 640 }
inputs: [time, kick, scroll]
live: { inputs: { kick: scroll.velocity } }
poster: { t: 0.24 }
motion:
  pendulum: { stiffness: 30, dampingRatio: 0.2 }
animations:
  angle: [{ spring: pendulum, from: 0, to: 0, initialVelocity: "kick * 0.35" }]
```

The generated DOM `mount(root)` returns the frozen `render(t, knobs)`. Await `render.ready` before capture when the scene has text. For live playback, call `render.play({ knobs })`. The player reads the nearest ancestor with vertical `overflow: auto`, `scroll` or `overlay`, otherwise the page. It measures offset changes in CSS pixels per second, caps readings at ±2000, and uses a sample interval of 1/60 to 0.1 seconds. Each scroll burst fires once; 120 ms without a scroll event starts the next burst, so momentum events do not keep adding energy. A kick restarts the scene's spring segments from their current positions and adds the authored initial velocities to their carried velocities. `player.kick(pointsPerSecond)` feeds a custom flick; `player.replay()` restarts the authored first frame. Call `player.dispose()` and `render.dispose()` when removing the scene. No sensor is attached by `render` alone.

On iOS the host passes the mapped knob as a `Double`, for example `SwingView(t: nil, kick: velocity)`. A changed value restarts the springs with the same carried position and velocity. Feed one velocity impulse per scroll burst from the host that owns the `ScrollView`; the scene does not observe it itself. Return the value to zero between identical impulses so SwiftUI sees the next change. A fixed `t` ignores live changes and evaluates only the supplied knobs. Reduce Motion draws `poster.t` and ignores impulses on both platforms. A scene's `poster` is optional; its default is 0. Existing scene loops keep their old behaviour.

Scene pages accept `platforms.web.demo: demo.js`, like shader pages. The demo receives `{ mount, knobs, t }` and uses the generated renderer. `?t=` captures the raw scene, `?demo&t=` captures the frozen demo, and `?raw` opens raw live playback.

### live.follow

`{ stiffness, dampingRatio }`, numbers only, mass 1. Every live float value passes through this one spring, so a jittery sensor arrives smooth (the pointer trail is a list of positions, not smoothed). The default, stiffness 1200 critically damped, gets within 2% of a jump in 0.168 s and never overshoots. Each frame the value moves by the exact closed-form solution of `packages/runtime-web/spring.js` over the time since the last frame, with its velocity carried from frame to frame: on the web `followStep` in `live.ts` is that file's `springValue`, copied in by the generator; in Swift `IsomerSpring.value` is a line-for-line port. Tests hold both to spring.js exactly.

### live.event (replayable press)

For one-shot effects whose `t` is "seconds since the event". `trigger: press` is the only trigger: the same press as the `press` source. The view appearing counts as the first event, so until the first press `t` runs from the mount, as it always did. Each press then:

1. restarts `t` at 0 (the component keeps the time of the last event, `t0`, and renders `now - t0`);
2. flips `state`, if given, between 0 and 1 (above 0.5 becomes 0, otherwise 1). A host that passes a new value of that input fires the event with that value, so a toggle can be driven from outside;
3. with `from`, sets `from` to where the shader's spring was at that moment, so an interrupted toggle does not jump.

The `from` contract: the shader must compute its value as `mix(from, state, isomer_spring(t, stiffness, dampingRatio))` with the same `stiffness` and `dampingRatio` as `live.event.spring` (expressions of float knobs and numbers, as in scenes). The component evaluates that same closed form at the moment of the press. **Only position carries.** The new run starts at rest, because `isomer_spring` starts from rest; a toggle interrupted at speed shows a kink in velocity, not a jump in position. Carrying velocity needs an initial-velocity argument in the shader helper, which v1 does not have. Without `from`, an interrupted run starts again from the far end, which is what `bearing`'s shader does today (it has no `from` input).

### What is generated for shader live inputs

- **SwiftUI** (`<Name>View.swift`): an `IsomerLive` `@StateObject` holds the follow springs, the pointer, the press and the last event. The existing `TimelineView(.animation)` reads it every frame; there are no timers. Tilt starts on appear and stops on disappear through the shared `IsomerMotion`. A `DragGesture(minimumDistance: 0)` (simultaneous, so a scroll view still scrolls) gives touch position and press; `onContinuousHover` gives the pointer. The init gains `liveInputs: Bool = true`. The view needs `apps/showcase-ios/Sources/Native/IsomerMotion.swift`, which the registry item ships next to it. A fixed `t` renders the init values: no sensor starts and the gesture is masked off. The TestMode shim is unchanged.
- **React** (`packages/react/src/<Name>.tsx`): `useLive` wraps the runtime's `mount` so each frame draws the live values, and `usePointer` adds the pointer and press listeners. The prop `live` (default true) turns them off. `useTilt()` and `requestTilt()` from `live.ts` give a host its "Tilt with your phone" button for iOS Safari.
- **Web runtime and page** (`effects/<name>/web/`): unchanged. Hand-written `demo.js` modules keep their own wiring.
- **Reduced motion** draws the spec's poster frame (`poster.t`, default 0) once on both sides with the init values or props. It turns the live inputs off as a fixed `t` does: no sensor, no pointer or press listener, no gesture, no event, so a press or a knob redraw under reduced motion still shows the poster with the plain values.
- **Event timing.** A press restarts `t` on the host's own clock: React's `useIsomerCanvas` hands the runtime `clock()`, which stands still while the component is paused or the tab is hidden, so a press then never makes the next run's `t` negative. A run interrupted after `settleAt` starts from the position the held frame showed, not from the spring evaluated past it.

### live.inputs.trail: the pointer's last positions

```yaml
inputs: [time, size]
live:
  inputs:
    trail: { samples: 32 }            # 2 to 64
fixture:
  times: [0, 0.4, 1, 2.5]
  trail: [[0.15, 0.27, 0.1], [0.20, 0.33, 0.16], [0.26, 0.38, 0.22]]   # [x, y, t], oldest first
```

`packages/compiler/test/fixtures/fogGlass.yaml` is the full example, a fogged window wiped by a finger. The pointer's history is a fixed-length list, so a frame is a pure function of `t` and the strokes: nothing in the shader reads a clock or a sensor.

**What the shader reads.** Two global arrays, never declared in the source (like `isomer_image_size`), so the names are reserved:

| Name | Type | Meaning |
|---|---|---|
| `isomer_trail[N]` | `vec2` | the last pointer positions, 0..1 of the view with **y up** (the convention of `uv`), newest first |
| `isomer_trailT[N]` | `float` | seconds since each was recorded, the same order |
| `isomer_trail_count` | `const int` | `N`, for loops |

Unused slots hold `(-1, -1)` and `1e9` seconds. Two helpers read them:

| Helper | What |
|---|---|
| `float isomer_trailFieldScaled(vec2 p, vec2 scale, float radius, float decay)` | 0..1: how much a stroke through the samples has wiped `p`. The stroke is `2 * radius` wide (full inside `radius / 2`, soft out to `radius`), consecutive samples are joined into one continuous line unless 0.1 s or more separate them (a lift and a new touch), and every spot fades out over `decay` seconds. `radius` and `decay` must be above 0. Differences are measured after multiplying by `scale`: pass `size` of a `sizePts` entry to get a radius in points and a round brush on a tall view |
| `float isomer_trailField(vec2 p, float radius, float decay)` | the same with `scale = vec2(1.0)`: `p` and `radius` in uv units, so the brush is an ellipse on a view that is not square |

You may also read the arrays yourself (`isomer_trail[i]`, `isomer_trailT[i]`, in any function). A shader that reads them behaves the same on both sides; the compiler hands them to every helper that needs them.

**What gets recorded.** On the web, `pointermove` over the canvas; on iOS, a touch drag and a hover (iPad pointer) over the view. A sample is kept only when **16 ms** have passed and the pointer has moved **2 pixels** (points on iOS) since the last kept one; the first is always kept; moves outside the view record nothing. Only the newest `samples` are kept, so a stroke longer than that loses its oldest end at once rather than fading: choose `decay` so a wipe is mostly gone by then, or raise `samples`. At 60 frames a second and the 16 ms floor, 32 samples cover at least half a second of fast movement and several seconds of slow movement. The trail is not smoothed by `live.follow`, and a view that is not live (reduced motion, a fixed `t`, `liveInputs: false`) has no recorder.

**Test mode.** `fixture.trail` stands in for the pointer: `t` is the effect-clock second a sample was recorded at, so a frame at time `T` shows the samples with `t <= T`, each `T - t` seconds old, the newest `samples` of them. The web test page passes them to the runtime (frozen at `T`); the iOS TestMode shim passes the same numbers as `trail:` to the view, which freezes them with `IsomerTrail.frozen`. A spec with no `fixture.trail` shows no stroke in test mode.

**What is generated.**
- *Web runtime* (`effects/<name>/web/<name>.js`): declares `uniform vec2 isomer_trail[N]; uniform float isomer_trailT[N];`, `render(t, knobs, trail)` takes `{ xy, age }` (Float32Arrays from `trailArrays`) as its third argument and draws no stroke when it is left out, and the module exports `TRAIL` (`samples` and the fixture trail), `trailRecord`, `trailArrays` and `trailFrozen`. `effects/<name>/web/trail.js` is the byte-identical copy of `packages/runtime-web/trail.js` it imports. The page records the pointer on the canvas (`touch-action: none`) when it runs without `?t`.
- *React*: `live.ts` records the pointer into the component's own list and hands the runtime `{ xy, age }` every frame. The canvas gets `touch-action: none` so a finger wipes instead of scrolling the page; pass `style` to change that. With `time` or `live={false}` the runtime gets no trail.
- *SwiftUI*: the Metal entry takes two extra arguments after `t` (after `displayScale` and the image, when there are any), `device const float *` and `int` count for the positions (x0, y0, x1, y1, ...) and again for the ages, which SwiftUI's `.floatArray` supplies; the entry copies them into local arrays and passes them down to every function that reads them. The view owns an `IsomerTrailRecorder` (`apps/showcase-ios/Sources/Native/IsomerTrail.swift`, shipped in the registry item next to `IsomerMotion.swift`), records in the touch and hover handlers it already has, and passes `IsomerTrail` arrays to the shader. The init gains `trail: [SIMD3<Float>] = []`, the strokes `(x, y, stamp)` it draws while not live.
- Metal execution is unconfirmed until the Mac check: the `.floatArray` argument layout, and the arrays through `thread const` reference parameters.

## The installed clock: poster, settleAt, redraw

Three optional fields decide how the installed SwiftUI view and React component spend frames when no `t` is given. Test mode never reads them: a frozen `t` (the TestMode shim, the React `time` prop, the page's `?t`) renders exactly as before.

```yaml
poster: { t: 3 }               # the frame shown under reduced motion
settleAt: 3                    # a one-shot: stop the clock here and hold the frame
redraw: inputs                 # or { clockWhile: drift }; default clock
```

| Field | Values | What the hosts do |
|---|---|---|
| `poster.t` | seconds, 0 or more; at most `settleAt` | With Reduce Motion (SwiftUI `accessibilityReduceMotion`) or `prefers-reduced-motion: reduce` (React), draw this frame once. Default `settleAt` when given, else 0. The registry item carries it as `isomer.poster` so the site can use the same frame. |
| `settleAt` | seconds above 0 | The clock runs from 0 to this time and stops; the last frame drawn is exactly `settleAt`. SwiftUI swaps its `TimelineView(.animation)` for a plain draw once a task sleeping until then fires; React stops requesting animation frames and a knob change redraws the settled frame. With `live:` the clock keeps running for the follow springs and the next press, but `t` is held at `settleAt`. Registry: `isomer.settleAt`. |
| `redraw` | `clock` (default), `inputs`, `{ clockWhile: <float knob or input> }` | `inputs`: the effect does not depend on `t`. SwiftUI's body is a plain `render(t ?? poster)`, which SwiftUI redraws when a property changes; React draws the poster once per knob or size change and runs no clock. `clockWhile`: the same while that value is 0, a running clock otherwise (Local Sky's `drift`). Not allowed with `live:`, which follows sensors every frame, and `inputs` cannot have `settleAt`. Registry: `isomer.redraw`. |

Every installed shader view honours reduced motion whether or not these fields are set; without them the poster is t = 0, as before.

## Platforms

**Shader kinds:**

```yaml
platforms:
  ios: { effect: colorEffect }               # required, the only value in v1
  web: { mount: canvas, background: "#000000" } # background is optional
```

`ios.view` is optional. It is the SwiftUI type name, used when the capitals differ from `<Name>View`. Example: `specs/glassglow.yaml` sets `view: GlassGlowView`. It must end in `View` and spell the effect name; only the capitals may differ.

`web.background` is optional: a hex colour `"#RRGGBB"`, validated like a colour knob, default `"#000000"`. The generated page paints its html, body and canvas that colour from its first paint, including the host for `web.demo`. Once mounted, transparent canvases restore alpha over the same page backing so a demo can place them over host content. Choose the effect's resting paper or sky colour for light effects. Frozen transparent captures still composite on black. This changes only the web page, not shader pixels, React styles or SwiftUI.

`web.demo` is optional: the file name of a hand-written module next to the generated `index.html` (`specs/shallows.yaml` sets `demo: demo.js`). With it, the page opened without `?t`, or with `?t=<s>&demo`, imports that module. Shader pages call its default export with `{ canvas, render, knobs, t }`; scene pages pass `{ mount, knobs, t }` (`t` is null for a live clock); the module puts real content over the effect and drives the extra inputs (pointer to `tiltX`, `tiltY`). `?t` without `demo` is the unchanged test mode the checker captures. The module is a page concern only: it is not in the registry item or the React component, and `isomer build` does not write it.

### Transparent surfaces

```yaml
kind: surface
surface: { transparent: true }
```

`surface.transparent` is an optional boolean, default `false`. The `surface` block is only allowed on `kind: surface` and accepts no other fields. Without the opt-in, generated files retain the existing black rendering byte for byte.

With the opt-in, the standalone SwiftUI view stays within its host's safe area and uses a `Canvas(opaque: false, colorMode: .nonLinear)` with a `Color.clear` background. The Canvas paints a white rectangle across its bounds to give `.colorEffect` pixels to process; the generated shader ignores that seed colour and replaces it with its premultiplied RGBA return. This uses the existing stitchable signature. [Apple documents colorEffect as returning the modified pixel colour](https://developer.apple.com/documentation/swiftui/view/coloreffect(_:isenabled:)), but does not promise that a clear-only Rectangle rasterizes. The Canvas avoids depending on that optimization. Swift compilation and host compositing must still be checked on the Mac.

The web runtime requests `alpha: true, premultipliedAlpha: true`, sets the clear colour to `(0, 0, 0, 0)`, and clears before drawing each frame. The live demo canvas is transparent over the page's `web.background` until its demo supplies host content. The React canvas forwards `className` and `style`, including caller overrides of its default dimensions, and sets no background colour.

Test mode wins: the SwiftUI `init(t: Float)` showcase shim sets `captureOnBlack = true`, selects the original black Rectangle shader input and black background, and fills the safe area. The installable initializer takes `Float?` and remains transparent even for a frozen frame. The web demo page composites on black whenever `?t` is present, including `?t=...&demo`. A component's `time` prop freezes its shader without changing the host background.

**Scene kind:**

```yaml
platforms:
  ios: { view: PressView }                   # {} or { view: <Name>View }
  web: { mount: dom }                        # required
```

## Shader

```yaml
shader:
  lang: glsl            # required, the only value
  geometry: sizePts     # optional: size | sizePts | pixel
  helpers: [spring]     # optional: compiler-provided shader helpers; default []
  source: |             # required: helpers, const globals and one entry function
    ...
```

### The entry function

`source` holds helper functions, `const` globals and exactly one entry function named after the effect:

```glsl
vec4 <name>(vec2 uv, float t, <one parameter per knob and extra input>)
```

- `uv` is 0..1 with **y up** on both platforms.
- `t` is time in seconds.
- Colour knobs are `vec3`, float knobs and extra inputs are `float`.
- Knobs appear in the order they are declared in the spec. Extra inputs may sit anywhere among them.
- It returns **premultiplied** colour: `vec4(col * a, a)`.

The build fails with the expected signature if the entry does not match the spec.

### Shader spring helper

Opt in with `shader.helpers: [spring]`, then call:

```glsl
float progress = isomer_spring(t, stiffness, dampingRatio);
```

`float isomer_spring(float t, float stiffness, float dampingRatio)` returns the position of a unit step from 0 to 1, mass 1, starting from rest. Pass stiffness greater than 0 and damping ratio at least 0, both finite. It returns 0 at `t <= 0`, preserves overshoot, and returns 1 at positive infinity or once the slow exponential underflows. Use `mix(from, to, progress)` for other endpoints. There is no retargeting or carried velocity.

The formulas and operation order match `packages/runtime-web/spring.js`: `w0 = sqrt(stiffness / 1)`, critical when `abs(z - 1) < 1e-9`, the under-damped exponential times sine/cosine, and the over-damped sum of two exponentials. The slow root is `-w0 / (z + sqrt(z*z - 1))`, avoiding cancellation at large damping ratios.

The compiler injects the helper once into the GLSL body before validation and translation. Its GLSL floats are `highp`; the Metal rewriter emits a `static float <effect>_isomer_spring(...)` with float math throughout. Do not define `isomer_spring` yourself when opting in. Unknown helper names and duplicates are errors. Leaving helpers absent or empty adds no text to the generated output. Tests sample the emitted GLSL and rewritten Metal formulas at 200 times per damping regime and require agreement with `spring.js` within `1e-6`. Actual WebGL output is reported separately: Chromium/SwiftShader measured maximum error `0.000182267` on the same samples, so GPU agreement within `1e-6` is not claimed. Metal execution still requires the Mac.

### Image input and shader text

One image per effect. Add `image` to `inputs`, then either give its size, for a picture the host supplies, or a line of text, which the build turns into the image itself.

```yaml
inputs: [time, size, image]
image: { width: 256, height: 256 }   # a host image of exactly this many pixels
fixture:
  times: [0]
  image: images/sample.png           # the PNG test mode draws with, relative to the spec
```

```yaml
inputs: [time, size, image]
text: { string: Isomer, font: Mona Sans, sizePts: 96, weight: 700 }
```

The entry takes the image right after `t`:

```glsl
vec4 <name>(vec2 uv, [vec2 geometry,] float t, sampler2D image, <knobs and inputs>)
```

The compiler adds these helpers when the spec has an image:

| Helper | What |
|---|---|
| `isomer_image_size` | `ivec2(width, height)` |
| `vec4 isomer_texel(sampler2D image, ivec2 p)` | the texel at `p`, clamped to the image and snapped to its 8-bit value |
| `vec4 isomer_image(sampler2D image, vec2 p)` | bilinear between the four texels round `p`, in image pixels with texel centres at + 0.5 |

Pixel (0, 0) is the top-left of the PNG on both platforms, so image y runs down while `uv.y` runs up: `isomer_image(image, vec2(uv.x, 1.0 - uv.y) * vec2(isomer_image_size))` stretches the picture over the view. Texels are premultiplied RGBA from 0 to 1.

The blend is written in shader code and every read is `texelFetch` (`read()` on Metal), so neither GPU's filtering hardware decides a pixel. You may call `texelFetch(image, p, 0)` yourself: keep `p` inside the image, because Metal leaves an out of range read undefined, and the level 0, because there are no mipmaps. On Metal every `texelFetch` is snapped back to the 8-bit value (`floor(x * 255 + 0.5) / 255` in float), because the `half` texture SwiftUI binds cannot hold `c / 255` exactly (128 reads 0.501953125, not 0.50196081), so a direct read gives the number WebGL gives. Every other `texture*` function stays refused.

How the image reaches each side:

- **Web.** The runtime exports `IMAGE` (`{ width, height, file }`) and `loadImage(url)`, which decodes without colour conversion. The function `mount` returns gains `render.image(source)`: it uploads an `ImageBitmap`, image, canvas or `ImageData` of exactly that size (an `<img>` by its decoded `naturalWidth` and `naturalHeight`, not the size it is displayed at) into an RGBA8 texture with nearest filtering and no mipmaps. Until then the image is transparent black. The test page loads `../<file>` before its first frame. `effects/<name>/web/<name>.image.js` is the same PNG as a data URL module (the baked atlas, or a host image spec's fixture as a sample), so it travels as text through npm, the registry and any bundler.
- **React.** The component takes an `image` prop: a URL (decoded with the runtime's `loadImage`) or an `ImageBitmap`, image, canvas or `ImageData` of exactly the declared size. A bitmap the hook decoded from a URL is closed once uploaded, or once a newer image or an unmount makes it stale; a bitmap you pass stays yours. A text effect defaults it to its atlas module, so `<Letterpress />` draws its word with no setup; a host image effect draws transparent until the prop arrives.
- **iOS.** The view takes `image: CGImage?` right after `t` and passes `.image(Image(decorative: image, scale: displayScale))` to the shader. [Apple documents](https://developer.apple.com/documentation/swiftui/shader/argument/image(_:)) that this arrives as a `texture2d<half>`, one per shader, and `colorEffect` takes any argument the shader binds. The image's scale is the display's, so its size in pixels is the PNG's whether SwiftUI rasterises at points times scale or at the image's own pixels. The test-mode shim loads the fixture PNG from the app bundle. A text view's default loads its atlas with `bundleImage("<name>-atlas.png")`; when the PNG is not in the bundle (or a host passes nil) the view draws a one-line note naming the file in place of the effect instead of crashing. `isomer add <name> --swift <dir>` writes that PNG next to the view, decoded from the registry item.
- **Files.** The build writes the PNG to `effects/<name>/<name>-image.png` (a host image) or `effects/<name>/<name>-atlas.png` (text), and a copy into `apps/showcase-ios/Sources/Generated/`, which the showcase bundles as a resource. `isomer build --check` compares them byte for byte. The registry item carries it twice: `<name>.image.js` among the web `files`, and `isomer.image` with `file` (the bundle name the view loads), `module`, and `png: { encoding: "base64", content }` for the app bundle, since shadcn and `isomer add` write file contents as text.

Metal execution is unconfirmed until the Mac check: `read()` inside a stitchable function, and that SwiftUI keeps the PNG's values (an opaque grey atlas survives a change between sRGB and Display P3 unchanged; a linear working space would not).

**Text.** `text` lays out one line at build time:

| Key | Notes |
|---|---|
| `string` | One line, at most 64 characters. A character the font lacks is an error that names it. |
| `font` | `Mona Sans` only: the bundled font in `effects/_shared/fonts`. |
| `sizePts` | Font size in points, above 0 and at most 1024. |
| `weight` | 200 to 900, default 400. Mona Sans is a variable font. |

The layout uses the font's own advances, ligatures and kerning at that weight (fontkit, a compiler dev dependency, never a runtime one). Each distinct glyph is baked into a single-channel signed distance atlas at 64 pixels per em, storing plus or minus 8 atlas pixels, and that atlas is the image. The same spec bakes the same bytes on every machine. The installable view loads the atlas from the app bundle by default.

Text helpers, in points with the origin at the start of the baseline and y up:

| Helper | What |
|---|---|
| `float isomer_text(sampler2D image, vec2 p)` | signed distance from `p` to the nearest glyph edge, negative inside the letters, clamped at plus or minus `isomer_text_spread` |
| `isomer_text_bounds` | `vec4` ink box: left, bottom, right, top |
| `isomer_text_metrics` | `vec3` advance, ascent, descent |
| `isomer_text_spread`, `isomer_text_scale` | the clamp distance in points; atlas pixels per point |
| `isomer_text_count`, `isomer_text_box[]`, `isomer_text_rect[]` | per glyph: its atlas cell placed in points, and the cell in the atlas in pixels |

Centring the word and filling it, with one screen pixel of anti-aliasing at 3x (`packages/compiler/test/fixtures/isomerText.yaml`):

```glsl
vec2 centre = 0.5 * (isomer_text_bounds.xy + isomer_text_bounds.zw);
vec2 p = (uv - 0.5) * size + centre;   // size has geometry sizePts
float a = clamp(0.5 - isomer_text(image, p) * 3.0, 0.0, 1.0);
```

Not here yet: several lines and wrapping, other fonts, and the transparent native text layer that would give shader text accessibility, selection and find-in-page. Until that layer exists, give the view an accessibility label yourself.

### Geometry: uv, size and pixel

Most effects only need `uv`. When the shader needs to know the drawing's shape, the entry may take one `vec2` between `uv` and `t`:

```glsl
vec4 grainient(vec2 uv, vec2 pixel, float t, ...)
```

Its kind is `shader.geometry`, or the parameter's name when that name is `size`, `sizePts` or `pixel`.

| Kind | What the value is | Web passes | Metal passes | Use it for |
|---|---|---|---|---|
| `size` | the drawing size, in pixels on the web and points on iOS | `r` (canvas size in pixels) | the stitchable `size` (points) | aspect ratios only, since the units differ |
| `sizePts` | the drawing size in points on both sides | `r / dpr`, with a `dpr` uniform from mount's `dpr` option (default `devicePixelRatio`) | `size` | lengths in points, such as a corner radius |
| `pixel` | the physical pixel coordinate, y up | `gl_FragCoord.xy` | `uv * size * displayScale`; the Metal signature gains `float displayScale` after `t`, and the view passes `@Environment(\.displayScale)` | noise that must land on the same physical pixels on both sides |

A parameter called `size` with kind `sizePts` is the stitchable `size` itself (glassglow, halftone and metallic do this). A parameter of kind `pixel` cannot be called `size`. `specs/grainient.yaml` is the `pixel` example.

The web runtime is `mount(canvas, { preserveDrawingBuffer = false, dpr })`. `dpr` exists for `sizePts` only: a function read every frame that returns the backing pixels per CSS pixel the host sized the canvas with, default `window.devicePixelRatio`. The React component passes the ratio it sized the canvas with, capped at 3, so a 4x screen draws exactly the 3x frame. `preserveDrawingBuffer` keeps each frame readable after it is shown; the test page asks for it with `?t` or `?capture`, live hosts leave it off.

### Shader rules

Every rule here exists because breaking it made the two platforms disagree, or because it is not yet confirmed on device. Most are enforced by the compiler, which reports the spec line.

1. **`highp` float everywhere.** `mediump` and `lowp` are refused. On Metal, math stays in `float` and becomes `half4` only on return.
2. **Integer hashes only.** Use pcg2d, as in `specs/aurora.yaml`. `fract(sin(...))` hashes, sin-hash constants such as `43758.5453`, and `fract()` of `sin`, `cos` or a constant of 100 or more are refused. Float hashes drift between Metal and SwiftShader because the two fuse multiply-add differently, and a hash magnifies the last bit. The first aurora scored 81 because of this; the integer hash scores 100.
3. **No derivatives, no textures.** `dFdx`, `dFdy`, `fwidth`, every `texture*` function and every sampler type are refused. The one exception is the [image input](#image-input-and-shader-text): one `sampler2D`, read with `texelFetch` at level 0.
4. **Careful `mod`.** `mod(x, y)` becomes `x - y * floor(x / y)` on Metal, which matches GLSL for negative values. Metal's `fmod` does not. Do not put side effects inside `mod()` arguments; they are evaluated twice after translation.
5. **`uv` is 0..1 with y up.** The web computes `gl_FragCoord.xy / r`. Metal computes `position / size` and then `uv.y = 1.0 - uv.y`. The compiler writes both.
6. **Premultiplied output**, `vec4(col * a, a)`. The web canvas uses `premultipliedAlpha: true`. Black is the default backing on both platforms; `surface.transparent: true` preserves alpha over the host, with black captures as described above.
7. **Time is an argument.** `t` is passed in. The shader never reads a clock. Any other input is a float argument.
8. **Signed integer maths must fit in 32 bits.** GLSL wraps on overflow and Metal leaves it undefined. Do it in `uint`, or keep the operands bounded (literals, consts, loop counters).
9. **Not in the subset:** `round()` (ties break differently; use `floor(x + 0.5)`), `discard` (return `vec4(0.0)`), structs, `out` and `inout` parameters, `uniform`, preprocessor lines, `^^`, `gl_` built-ins, Shadertoy globals (`iTime`, `iResolution`, `iMouse` and the rest), non-`const` globals, Metal reserved words as names (`half`, `constant`, `kernel` and others), and any function the translator does not know.

The Metal side is generated as:

```metal
[[ stitchable ]] half4 <name>(float2 position, half4 color, float2 size, float t, <knobs in spec order>)
```

Helpers become `static <name>_<helper>` and `const` globals become `constant <name>_<NAME>`, so two effects can share one Metal library. If the shader uses the name `color`, the stitchable colour argument is called `sourceColor`. The full rewrite table is in the [compiler README](../packages/compiler/README.md#the-shader-source).

If `glslangValidator` is on your PATH, the build compiles the exact web fragment shader and fails on errors. Without it the build warns and continues.

## Scenes (spring effects)

A `micro` spec has `motion`, `animations` and `scene` instead of `shader`. The shapes are emitted as plain DOM on the web and plain SwiftUI shapes on iOS. `specs/press.yaml` is the reference:

```yaml
name: press
kind: micro
knobs:
  color:         { type: color, default: "#7C4DFF" }
  radius:        { type: float, default: 28, min: 0, max: 80 }
  pressDuration: { type: float, default: 0.25, min: 0, max: 2 }
  pressedScale:  { type: float, default: 0.92, min: 0.5, max: 1 }
  downStiffness: { type: float, default: 600, min: 1, max: 2000 }
  downDamping:   { type: float, default: 0.9, min: 0, max: 2 }
  upStiffness:   { type: float, default: 220, min: 1, max: 2000 }
  upDamping:     { type: float, default: 0.55, min: 0, max: 2 }
inputs: [time, press]
motion:
  down: { stiffness: downStiffness, dampingRatio: downDamping }
  up:   { stiffness: upStiffness, dampingRatio: upDamping }
animations:
  scale:
    - { spring: down, from: 1, to: pressedScale }
    - { spring: up, at: pressDuration, to: 1, carryVelocity: true }
scene:
  - rect: { id: card, w: 280, h: 160, radius: radius, fill: color, scale: scale }
platforms:
  ios: { view: PressView }
  web: { mount: dom }
```

### motion

Named springs in canonical form: `{ stiffness, dampingRatio }`, mass 1, starting at rest.

| Key | Type | Notes |
|---|---|---|
| `stiffness` | expression | Numbers and float knobs only. |
| `dampingRatio` | expression | A ratio: 1 is critical, below 1 bounces, above 1 is over-damped. Not SwiftUI's raw `damping`. |
| `mass` | must be `1` if given | |
| `initialVelocity` | must be `0` if given | Carried velocity is a segment's `carryVelocity`, not a spring property. |

On iOS the spring becomes `Spring(mass: 1, stiffness:, damping: 2 * ratio * sqrt(stiffness), allowOverDamping: true)`. On the web it is `packages/runtime-web/spring.js`. Both evaluate the closed-form solution of `m x'' + c x' + k x = 0` at the frozen `t` and agree to 4e-16. iOS velocity is the closed-form derivative ported from `spring.js` (exactly `v0` at t <= 0) (step 1e-4 s), never Apple's `Spring.velocity`, which is off by a constant when over-damped.

### animations

Named values. Each is a list of spring segments.

| Key | Type | Required | Notes |
|---|---|---|---|
| `spring` | a name in `motion` | yes | |
| `to` | expression | yes | |
| `from` | expression | first segment only | A later segment starts from the previous segment's value at its `at`, unless it gives `from`. |
| `at` | expression | later segments | Start time in seconds. Defaults to 0 for the first segment. The active segment is the last one whose `at` has passed. |
| `initialVelocity` | expression | no, default `0` | Initial units per second, for example degrees per second for rotation. Numbers and float knobs only. Cannot combine with `carryVelocity: true`. |
| `carryVelocity` | boolean | no, default `false` | Start with the previous segment's velocity instead of at rest. Not allowed on the first segment. Use it when a release retargets a moving spring, or the curve gets a kink. |

`from`, `to` and `at` may use numbers and float knobs, not other animations. An animation name must be lowerCamelCase and must not be a reserved word, a knob, a motion name or `seg<N>`.

### scene

A list of shapes, painted in order. Positions are in points from the centre of the screen, with **y down**.

| Shape | Required | Optional |
|---|---|---|
| `rect` | `w`, `h`, `fill` | `radius` |
| `circle` | `d` (diameter), `fill` | |
| `text` | `string`, `font: Mona Sans`, `sizePts`, `w`, `h`, `fill` | `weight` (200 to 900, default 400) |

A scene `text` is native text in an explicit box: one line of 1 to 64 characters, centred horizontally and vertically in `w` by `h` points. `sizePts` is above 0 and at most 1024; it and `weight` may be numeric expressions. Keep dimensions and font values within these ranges for every knob setting. The same fill, offset, rotation and anchor rules apply. Sweeping fills colour the glyphs rather than their box.

The web uses Mona Sans from `effects/_shared/fonts/MonaSans-latin.woff2`. Builds embed that shared face and its licence in `scene-font.js`, so registry installs have no missing site-relative font URL. SwiftUI uses `Text` and a registered Mona Sans variable face if one is available. The app currently bundles only WOFF2, so iOS falls back to the system font until the host bundles and registers a TTF/OTF Mona Sans face. The generated Swift source documents that fallback.

Native glyph rasterisation differs between Core Text and browsers, even with the same font. Every fixture containing native text is emitted with `parity: geometry` and a note: compare geometry and colour, with no frame-identical claim. The checker masks no text in scenes. The generated fixture also puts the geometry note in its `web` rig label, which the existing checker prints in its report. This marker does not alter scoring or add a mask. Shader atlas text keeps its existing parity contract.

Every shape may also have:

| Key | Notes |
|---|---|
| `id` | lowerCamelCase, unique, not a reserved word, knob or animation. Default `<shape><index>`, for example `rect0`. |
| `x`, `y` | Layout centre. Default 0. |
| `offsetX`, `offsetY` | Moved after layout: a CSS transform on the web, `.offset` on iOS. Animate these rather than `x`, `y`, because the web snaps layout to whole pixels. |
| `scale`, or `scaleX` and `scaleY` | About the anchor (the shape's centre unless `anchor` is given). Use one style or the other, not both. |
| `rotate` | Degrees, clockwise on screen (y down), about the anchor. An expression like `offsetX`, so a spring drives it: `rotate: swing`. |
| `anchor` | `center` (the default) or `[x, y]`: the pivot of `rotate` and `scale`, in points from the shape's own top-left corner, y down. Each of the two is an expression. Needs `rotate`, `scale`, `scaleX` or `scaleY`. |

**Transform order.** CSS and SwiftUI apply these three steps in order: **translate** by `x`, `y` and the offset, **then rotate** about the anchor, **then scale** about the same anchor. As a point mapping, `p' = translate(rotate(scale(p)))`: the shape is scaled about its anchor first, turned about the anchor, and the result moved. On the web that is `transform: translate(...) rotate(...) scale(...)` with `transform-origin` set to the anchor in px; in SwiftUI it is `.scaleEffect(_, anchor:)`, then `.rotationEffect(_, anchor:)`, then `.offset(...)` (modifiers run innermost first), with the anchor as `UnitPoint(x: anchorX / width, y: anchorY / height)`. The layout position (`x`, `y`) places the box before any of this, and the box itself does not rotate in layout.

There are no groups yet (G3), so a card made of several shapes turns about one pivot by giving each shape the same `rotate` and its own `anchor`: the pivot's position inside that shape's box, which is the pivot minus the box's top-left corner. `packages/compiler/test/fixtures/pendulumCard.yaml` does this for a lettered card on a pin.

Corners are circular on both sides. SwiftUI uses `RoundedRectangle(style: .circular)` because CSS `border-radius` is a circular arc and SwiftUI's default `.continuous` corner is not. A spec cannot ask for Apple's continuous corner in v1.

### Fills

| Form | Example | Notes |
|---|---|---|
| a colour knob | `fill: color` | |
| a hex colour | `fill: "#2A2A33"` | |
| a mix | `fill: "mix(offColor, onColor, clamp(progress, 0, 1))"` | Per-channel lerp of the sRGB values. The fraction is an expression. |
| a sweeping gradient | see below | |

```yaml
fill:
  gradient:
    stops: [[baseColor, 0], ["#4A4A58", 0.25], [highlightColor, 0.5], ["#4A4A58", 0.75], [baseColor, 1]]
    sweep: { period: period, length: 120, angle: angle }
```

`stops` needs at least two `[colour, location]` pairs with locations 0..1 that never decrease. `sweep` is required: a band `length` points long crosses the shape once every `period` seconds, along an axis `angle` degrees below horizontal. Its three values may use numbers and knobs only. This is the only gradient placement in v1 (`specs/shimmerloader.yaml`).

### Expressions

Any number in a scene, spring or segment can be an expression:

- numbers, float knobs, animation names (their current value) and `<animation>.velocity`
- `+ - * /` and parentheses, with the usual precedence
- `min(a, b, ...)`, `max(a, b, ...)`, `abs(x)`, `clamp(x, lo, hi)`

Quote any expression that contains a comma, or YAML splits it:

```yaml
- rect: { id: fill, w: "max(0, 300 * current)", h: 8, x: "-150 + max(0, 300 * current) / 2", fill: fillColor }
```

Each expression is emitted with the same operations in the same order on both sides, and a right operand keeps its parentheses, so JavaScript and Swift compute the same doubles.

Springs, segment times and endpoints may use only knobs and numbers. Shape properties may also use animations.

### rules

An optional list of strings. They are copied into the registry item as `rules`, for whoever installs the effect. Use them for things the build cannot enforce, such as "No clipping, no shadow, no text."

### Not in the scene kind yet

Groups and clipping, opacity, gradients with free start and end points, and integer maths (`round`, `floor`, `mod`). This is why `counterroll` is still hand-written.

## Fixtures and variants

The fixture tells the checker which frames to render and which controls must fail. The build writes it to `effects/<name>/fixture.json`.

```yaml
fixture:
  times: [0, 0.08, 0.16, 0.25, 0.3, 0.4, 0.6, 1.0]
  variants:
    - { name: stiffer-up, knobs: { upStiffness: 440 } }
    - { name: quick-tap, knobs: { pressDuration: 0.08 } }
```

| Key | Type | Notes |
|---|---|---|
| `times` | list of seconds | Required if `fixture` is given. Non-empty, every value 0 or more. Springs need dense early frames. |
| `knobs` | mapping | Optional. The base frame's knobs, rendered on both sides, when the defaults never reach a state the checker must see (Local Sky sets `drift` so one time lands at night). Same value rules as a variant. |
| `variants` | list of `{ name, knobs }` | Optional. Names unique. Each knob value is a number or `"#RRGGBB"`, and each key must be a knob (or an extra input, for shader kinds). |
| `image` | path | Required for a host `image`, refused otherwise. An 8-bit RGB or RGBA PNG of exactly the declared size, relative to the spec. Test mode draws with it on both sides. |
| `parity` | `geometry` | Native scene text uses geometry and colour parity. Emitted automatically for text scenes; glyph rasterisation is not claimed frame-identical. |
| `trail` | list of `[x, y, t]` | Only with `live.inputs.trail`. The strokes test mode draws, oldest first: `x`, `y` are 0..1 of the view with y up, `t` the effect-clock second the sample was recorded at. See [the pointer trail](#liveinputstrail-the-pointers-last-positions). |

Without a `fixture` block the build uses times `0, 0.5, 1, 2, 4, 8` and one variant, `<first colour knob>-hue30`, which turns the first colour knob 30 degrees round the hue wheel. A spec with no colour knob then gets no control, so give it a `fixture`.

**A variant is a control.** Its knobs are merged over the base knobs, its web frame is scored against the correct iOS frame, and it must score below 95 on at least one frame. Pick a wrong value that a careless port could plausibly produce: a wrong colour, a doubled stiffness, a flipped tilt. If no frame catches it, the checker is blind for this effect and the effect does not pass.

The checker's `fixture.json` also accepts keys the spec does not write. Hand-written effects use them:

| Key | Notes |
|---|---|
| `knobs` | Base knob values for every frame. The build always writes `{}`. |
| `mask` | `{ top, bottom }` rows to ignore, default `{ top: 420, bottom: 102 }`. |
| `motion`, `scale` | Turn the motion layer on or off (it is on for `micro`), and the pixel scale (default 3). |
| `ios_only`, `web_twin`, `web_fallback` | For the `native-*` effects. |

## Every spec in the repo

| Spec | Kind | Inputs beyond time and size | Geometry | Scene features |
|---|---|---|---|---|
| `aurora` | background | | | |
| `beams` | background | | | |
| `dotgrid` | background | `px`, `py` | | |
| `glassglow` | surface | `px`, `py` | `sizePts` | |
| `grainient` | background | | `pixel` | |
| `halftone` | background | | `sizePts` | |
| `holo` | surface | `tiltX`, `tiltY` | | |
| `lightning` | background | | | |
| `metallic` | surface | `tiltX`, `tiltY` | `sizePts` | |
| `orb` | background | | | |
| `plasma` | background | | | |
| `prism` | background | | | |
| `ripples` | background | `px`, `py` | | |
| `silk` | background | | | |
| `voronoi` | background | | | |
| `press` | micro | `press` | | two springs, carried velocity, `scale` |
| `togglespring` | micro | `press` | | `mix()` fill, `offsetX`, circle |
| `sliderrubber` | micro | `pointer` | | `.velocity`, `scaleX`, quoted expressions |
| `shimmerloader` | micro | | | sweeping gradient, no spring, YAML anchors |

All 19 specs have a `fixture` block. Only `aurora` relies on the default fixture.
