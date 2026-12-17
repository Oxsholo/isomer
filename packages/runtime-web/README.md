# @isomerui/runtime-web: the web spring solver, the pointer trail and the plain player

`spring.js` is the spring every Isomer web effect uses. It is under fifty lines, has no dependencies and reads no clock. It solves the damped spring equation `m x'' + c x' + k x = 0` in closed form and returns the value and velocity at any time `t`. SwiftUI's `Spring` solves the same equation, so the two sides agree to 4e-16. Why that matters: [docs/architecture.md](../../docs/architecture.md).

It is not published or installed as a package of its own: the compiler copies it byte for byte into every spring effect as `effects/<name>/web/spring.js`, and the hand-written counterroll carries a copy too.

## Run it

```sh
cd packages/runtime-web && npm test
```

## API

```js
import { springValue, dampingFromRatio } from './spring.js';

springValue({ stiffness: 220, dampingRatio: 0.55 }, 0.92, 1, 0, 0.3);
// -> { value, velocity } at t = 0.3 s, moving from 0.92 to 1, starting at rest
```

**`springValue(spring, from, to, v0, t)`**

| Input | Meaning |
|---|---|
| `spring` | `{ stiffness, dampingRatio, mass = 1 }`. Stiffness and mass must be above 0, the damping ratio 0 or more. |
| `from`, `to` | start and target value |
| `v0` | starting velocity, in value units per second. 0 for a spring that starts at rest. |
| `t` | seconds since the spring started |

**Output:** `{ value, velocity }`. Velocity uses the same convention as SwiftUI's `Spring.value(target:initialVelocity:time:)`.

- `t <= 0` returns `{ value: from, velocity: v0 }`.
- Once the slowest decay term underflows to 0, it returns `{ value: to, velocity: 0 }`. Very large `t` never returns `NaN`.
- Under-damped (ratio below 1), critically damped (ratio 1, within 1e-9) and over-damped (above 1) each have their own branch. The over-damped branch computes its slow root without subtraction, so huge damping ratios stay accurate.

**`dampingFromRatio({ stiffness, dampingRatio, mass = 1 })`** returns `2 x ratio x sqrt(stiffness x mass)`, which is what SwiftUI's `Spring(stiffness:damping:)` calls `damping`.

## The pointer trail: `trail.js`

`trail.js` is the other file every web effect with a `live.inputs.trail` vendors (copied byte for byte into `effects/<name>/web/trail.js`). It holds the recorder rules and the arrays a shader reads, with no dependencies and no clock (callers pass the time in seconds):

```js
import { trailRecord, trailArrays, trailFrozen } from './trail.js';

const buf = [];                                   // newest first: { x, y, at }
trailRecord(buf, 32, x, y, performance.now() / 1000, canvasWidthPx, canvasHeightPx);  // true when kept
const { xy, age } = trailArrays(buf, 32, performance.now() / 1000);                   // Float32Arrays for the shader
const frozen = trailFrozen([[0.2, 0.3, 0.1], [0.4, 0.5, 0.2]], 32, 0.5);              // a literal trail at t = 0.5
```

A sample is kept only when 16 ms have passed and the pointer has moved 2 pixels since the last kept one; the newest `samples` are kept. `trailArrays` returns positions (x0, y0, x1, y1, ...) and ages in seconds, newest first, with unused slots at (-1, -1) and 1e9. `trailFrozen` draws a literal `[x, y, stamp]` list at an effect time: a sample is on screen once the time has reached its stamp. The same rules are in `packages/react/src/live.ts` (embedded by the generator) and `apps/showcase-ios/Sources/Native/IsomerTrail.swift`; `packages/compiler/test/trail.test.mjs` holds them equal.

## The plain player: `play.js`

An effect's plain runtime (`effects/<name>/web/<name>.js`) gives `mount(canvas)`, which returns `render(t, knobs)`: one frame, on request. `play.js` is the host around it for a page with no framework. It is one file with no dependencies; its header comment states the same contract as this section.

```js
import { mount } from './aurora.js';
import { play } from './play.js';

const player = play(canvas, mount, { posterTime: 8 });
player.set({ paused: true });     // any option, any time
player.dispose();
```

**What it does**

- Sizes the canvas (which must be sized by CSS) to its box times the device pixel ratio, capped at 3, and follows resizes and a change of pixel ratio, within a budget of 4,096 pixels a side and 6,291,456 in all: a larger box is drawn at reduced resolution, shape kept, and CSS scales it up. `fit: false` leaves the sizing to you (a canvas you make larger than the budget gets a frame drawn within it and scaled up).
- Shows an effect's first frame through a 200 ms ease-out fade when it is drawn while the canvas is in the viewport: the effect's pixels are copied onto the canvas at rising alpha, already part way in on the first frame. Only the effect's pixels fade; the canvas element is never touched, so its background, border, opacity, transitions and stacking stay exactly as the host set them, and nothing is left on it. A first frame drawn ahead, outside the viewport, is whole when it scrolls in; with reduced motion it is whole at once.
- Leaves the canvas transparent until its first frame, and wherever the effect itself is clear: what is behind it is the host page's to choose. To give a waiting canvas a surface, one line of CSS does it, for example `canvas { background: #16161a; border-radius: 12px }`.
- Runs the clock, and holds it while the canvas is off screen (more than 64 px outside the viewport), hidden by CSS `visibility`, zero-sized, in a hidden tab, or `paused`. It carries on from the frame it stopped on: no jump.
- Reduced motion draws `posterTime` once (the effect's spec names its own under `poster.t`); `time` draws that one frame; `settleAt` stops a one-shot; `clock: false` draws once per change.
- Draws through the page's shared pool, with every other player and the React components: one hidden WebGL context renders every effect and each frame is copied onto the effect's own canvas, which gets a 2D context. A browser keeps about 16 WebGL contexts per page; the page uses one, however many effects it holds. A canvas keeps its last frame by itself, so an effect not drawn this frame (paused, off screen, waiting its turn) still shows its last frame. Effects that have never drawn get their first frame on screen first, then nearest the viewport, a few per frame, shaders compiled in the background where the browser can. Only effects on screen run; when more run than the refresh allows, they take turns, nearest the centre first. If the browser takes the shared context (a GPU reset), every canvas keeps its frame and the effects draw again once it is back or replaced.

**What it does not do**

- **No input.** It reads no pointer, tilt, press, scroll or trail. An effect that follows one needs the page to feed it: pass `knobs` as a function of the clock time and return the inputs for each frame (the Dot Grid example below). A runtime that takes a pointer trail as its third render argument is not supported.
- **No image loading.** An image effect needs `image`: an already decoded source (an `ImageBitmap`, a canvas, `ImageData`, a loaded `<img>`) of exactly the size the runtime's `IMAGE` export names. Keep it usable: it is uploaded again if the browser resets the shared context, so do not close a bitmap you passed. It does not load image URLs.
- **No WebGL on your canvas.** It is a 2D canvas: `toDataURL()` and `drawImage` read its frame at any time, `readPixels` does not apply. `preserveDrawingBuffer` is accepted and no longer needed.
- **Not installed by the registry or the CLI yet.** Copy the file next to the runtimes you use.

**One player per canvas.** Calling `play()` on a canvas that already has a player replaces it: the new effect carries on from the frame on the canvas, which stays until the new one has drawn. `dispose()` frees what the runtime made and leaves the last frame on the canvas. `dispose({ releaseContext: true })` is accepted and does nothing more: the canvas has no WebGL context of its own.

**Without `IntersectionObserver`** nothing can say when a canvas comes on screen, so nothing is paused: every effect draws all the time.

**Minimal examples.** Each canvas is `display: block; width: 100%; height: 100%` inside a parent with a size. `packages/runtime-web/play.test.mjs` runs these three as written.

```js
// Aurora and Contour: no input. posterTime is the frame reduced motion shows (the spec's poster.t).
import { mount as aurora } from './aurora.js';
import { mount as contour } from './contour.js';
play(document.querySelector('#aurora'), aurora, { posterTime: 8 });
play(document.querySelector('#contour'), contour, { posterTime: 6 });

// Dot Grid: the page feeds the pointer. px and py are 0..1 of the canvas with y up; moveT is seconds since
// the pointer last moved, or -1 before it ever has (the bright patch then wanders by itself).
import { mount as dotgrid } from './dotgrid.js';
const canvas = document.querySelector('#dotgrid');
let pointer = null, movedAt = 0;
const player = play(canvas, dotgrid, {
  posterTime: 2,
  knobs: (t) => (pointer ? { px: pointer.x, py: pointer.y, moveT: t - movedAt } : {}),
});
window.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) return;
  pointer = { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height };
  movedAt = player.t;                          // on the player's clock, so a pause does not age it
}, { passive: true });
```

The React component eases `px` and `py` toward the pointer with a spring; this example jumps to it. Add your own easing if you want the same feel.

**A background behind a long page.** Make the canvas the size of the *window* and keep it in place while the page scrolls (`position: fixed`, or `sticky` inside the section it belongs to). Never make it as tall as the page: any box over the size budget (4,096 pixels a side, 6,291,456 in all) is drawn at reduced resolution and loses fine detail. On a 1,440 by 9,000 page background at pixel ratio 2 the effect is drawn at 655 by 4,096 and scaled up more than four times: Dot Grid's dots go fuzzy, Contour's thin lines go soft and break up, Aurora's stars blur. A window-sized canvas stays inside the budget and sharp. None of these three effects reads the scroll itself; for a pattern that travels with the page (a slow parallax), make the canvas taller than the window by the distance it should travel and move it up as the page scrolls. `play.test.mjs` runs this example as written (it is also in the header of `play.js`).

```css
canvas.bg { position: fixed; top: 0; left: 0; width: 100vw; height: calc(100vh + 160px); z-index: -1; display: block }
```

```js
// <canvas id="aurora-bg" class="bg">, <canvas id="contour-bg" class="bg">, <canvas id="dotgrid-bg" class="bg">
import { mount as aurora } from './aurora.js';
import { mount as contour, loadImage as loadContourImage } from './contour.js';
import { mount as dotgrid } from './dotgrid.js';
play(document.querySelector('#aurora-bg'), aurora, { posterTime: 8 });
play(document.querySelector('#contour-bg'), contour, { posterTime: 6, image: await loadContourImage('./contour-atlas.png') });
// Dot Grid follows the pointer over the window: the canvas is the window, so the pointer is a share of it
let pointer = null, movedAt = 0;
const dots = play(document.querySelector('#dotgrid-bg'), dotgrid, {
  posterTime: 2,
  knobs: (t) => (pointer ? { px: pointer.x, py: pointer.y, moveT: t - movedAt } : {}),
});
window.addEventListener('pointermove', (e) => {
  pointer = { x: e.clientX / innerWidth, y: 1 - e.clientY / innerHeight };
  movedAt = dots.t;
}, { passive: true });
// the pattern travels 160 px from the top of the page to the bottom (leave this out for a still background)
const travel = 160;
const follow = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  for (const c of document.querySelectorAll('canvas.bg')) c.style.transform = `translateY(${-travel * (max > 0 ? scrollY / max : 0)}px)`;
};
window.addEventListener('scroll', follow, { passive: true });
follow();
```


Options: `knobs` (an object, or a function of the clock time), `paused`, `time`, `respectReducedMotion`, `posterTime`, `settleAt`, `clock`, `image`; read at the start only: `fit`, `preserveDrawingBuffer`. Returns `{ set(options), dispose(options), t }`. Types are in `play.d.ts`.

The pool (what is on screen, the shared context, who draws each frame) lives in one block of `play.js` (between the `surfaces: begin` and `surfaces: end` lines), written as JavaScript with its types in comments. The React hook carries a generated TypeScript copy of that block (`npm run gen` in `packages/react`; its `--check` fails if the two differ), and at run time the first copy to load serves the whole page.

## What the tests check

- The solver matches numerical integration (RK4) for under-, critically and over-damped springs, with and without starting velocity.
- Velocity is the derivative of value.
- The three branches agree where they meet, near ratio 1.
- The press curve is continuous across the release, where velocity is carried into the second spring.
- Every vendored `effects/*/web/spring.js` is byte-identical to this file. If you change the solver, rebuild the spring specs (press, togglespring, sliderrubber) with `npx isomer build` and copy it into the hand-written `effects/counterroll/web/`.

The check against Apple's own `Spring` lives in `packages/checker/spring/`.
