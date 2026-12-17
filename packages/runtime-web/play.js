// The plain browser player: runs one effect on a canvas with no framework. One file, no dependencies.
//
//   import { mount } from './aurora.js';          // any effect's plain runtime (effects/<name>/web/<name>.js)
//   import { play } from './play.js';
//   const player = play(canvas, mount, { posterTime: 8 });
//   player.set({ paused: true });                  // any option, any time
//   player.dispose();
//
// WHAT IT DOES
//   - Sizes the canvas to its CSS box times the device pixel ratio (capped at 3) and follows resizes and a
//     change of pixel ratio. The canvas must be sized by CSS. Within a budget of 4,096 pixels a side and 6,291,456
//     in all: a larger box is drawn at reduced resolution, its shape kept, and CSS scales it up.
//   - Runs the clock, and holds it while the canvas is off screen, hidden by CSS, zero-sized, in a hidden tab or
//     `paused`. The clock carries on from the frame it stopped on: nothing jumps.
//   - Reduced motion draws `posterTime` once; `time` draws that one frame; `settleAt` stops a one-shot.
//   - A first frame drawn while the canvas is in view fades in over FADE_MS: the effect's pixels, as they are copied
//     onto the canvas, never the element (the host's background, border, opacity and transitions are untouched, and
//     nothing is left on the element). One drawn ahead, outside the viewport, is simply there. The canvas is
//     transparent until its first frame: the host page decides what is behind it.
//   - Draws through the page's shared pool. Your canvas gets a 2D context, never a WebGL one: every Isomer
//     effect on the page (players and React components alike) is rendered in one hidden WebGL context and the
//     finished frame is copied onto its canvas. A canvas keeps its last frame by itself, so an effect that is not
//     being drawn this frame (paused, off screen, or waiting its turn) still shows its last frame. However many
//     effects a page holds, it uses one WebGL context, never the browser's limit of about 16.
//   - Only effects on screen run. When more run than the screen's refresh allows, they take turns, nearest the
//     centre first, each keeping its last frame between turns. Effects that have never drawn are drawn once, on
//     screen first, then the ones nearest the viewport, a few per frame so the page never stalls.
//
// WHAT IT DOES NOT DO
//   - No input. It reads no pointer, tilt, press, scroll or trail. An effect that follows one (Dot Grid follows the
//     pointer) needs the page to feed it: pass `knobs` as a function of the clock and return the inputs each frame.
//     A runtime that takes a pointer trail as its third render argument is not supported.
//   - No image loading. An image effect needs `image`: an already decoded source (ImageBitmap, canvas, ImageData,
//     a loaded <img>) of exactly the size the runtime's IMAGE export names. Keep it usable: it is uploaded again
//     if the browser ever resets the shared context, so do not close an ImageBitmap you passed.
//   - It is not installed by the registry or the CLI yet. Copy this file next to the runtimes you use.
//   - The canvas is a 2D canvas: canvas.toDataURL() and drawImage() read the frame at any time, readPixels does
//     not apply. `preserveDrawingBuffer` and `dispose({ releaseContext })` are accepted and no longer needed.
//   - A custom runtime's stencil state and extensions are not kept apart from other effects: the shared context
//     isolates the state the shipped effects use. Such a runtime must put them back itself after each frame.
//
// ONE PLAYER PER CANVAS. A second play() replaces the runtime and carries on from the frame on the canvas, which
// stays until the new effect has drawn. dispose() frees what the runtime made and leaves the last frame on the
// canvas.
//
// MINIMAL EXAMPLES (each canvas is `display: block; width: 100%; height: 100%` inside a sized parent)
//
//   // Aurora: no input. posterTime is the frame reduced motion shows (the spec's poster.t).
//   import { mount as aurora } from './aurora.js';
//   import { mount as contour, loadImage as loadContourImage } from './contour.js';
//   play(document.querySelector('#aurora'), aurora, { posterTime: 8 });
//   // Copy contour-atlas.png beside these files; it supplies the elevation numbers.
//   const contourImage = await loadContourImage('./contour-atlas.png');
//   play(document.querySelector('#contour'), contour, { posterTime: 6, image: contourImage });
//
//   // Dot Grid: the page feeds the pointer. px and py are 0..1 of the canvas with y up; moveT is seconds since
//   // the pointer last moved, or -1 before it ever has (the bright patch then wanders by itself).
//   import { mount as dotgrid } from './dotgrid.js';
//   const canvas = document.querySelector('#dotgrid');
//   let pointer = null, movedAt = 0;
//   const player = play(canvas, dotgrid, {
//     posterTime: 2,
//     knobs: (t) => (pointer ? { px: pointer.x, py: pointer.y, moveT: t - movedAt } : {}),
//   });
//   window.addEventListener('pointermove', (e) => {
//     const r = canvas.getBoundingClientRect();
//     if (!r.width || !r.height) return;
//     pointer = { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height };
//     movedAt = player.t;                          // on the player's clock, so a pause does not age it
//   }, { passive: true });

// A BACKGROUND BEHIND A LONG PAGE
// Make the canvas the size of the WINDOW and keep it in place while the page scrolls: position: fixed (or sticky
// inside the section it belongs to), never a canvas as tall as the page. Any box over the size budget (4,096 pixels
// a side, 6,291,456 in all) is drawn at reduced resolution and loses fine detail: on a 1,440 x 9,000 page background
// Dot Grid's dots go fuzzy, Contour's thin lines break up and Aurora's stars blur. None of these three effects reads
// the scroll itself; for a pattern that travels with the page (a slow parallax), make the canvas taller than the
// window by the distance it should travel and move it up as the page scrolls, as below.
// The CSS: canvas.bg { position: fixed; top: 0; left: 0; width: 100vw; height: calc(100vh + 160px); z-index: -1; display: block }
// and three canvases: <canvas id="aurora-bg" class="bg">, <canvas id="contour-bg" class="bg">, <canvas id="dotgrid-bg" class="bg">
//
//   import { mount as aurora } from './aurora.js';
//   import { mount as contour, loadImage as loadContourImage } from './contour.js';
//   import { mount as dotgrid } from './dotgrid.js';
//   play(document.querySelector('#aurora-bg'), aurora, { posterTime: 8 });
//   play(document.querySelector('#contour-bg'), contour, { posterTime: 6, image: await loadContourImage('./contour-atlas.png') });
//   // Dot Grid follows the pointer over the window: the canvas is the window, so the pointer is a share of it
//   let pointer = null, movedAt = 0;
//   const dots = play(document.querySelector('#dotgrid-bg'), dotgrid, {
//     posterTime: 2,
//     knobs: (t) => (pointer ? { px: pointer.x, py: pointer.y, moveT: t - movedAt } : {}),
//   });
//   window.addEventListener('pointermove', (e) => {
//     pointer = { x: e.clientX / innerWidth, y: 1 - e.clientY / innerHeight };
//     movedAt = dots.t;
//   }, { passive: true });
//   // the pattern travels 160 px from the top of the page to the bottom (leave this out for a still background)
//   const travel = 160;
//   const follow = () => {
//     const max = document.documentElement.scrollHeight - innerHeight;
//     for (const c of document.querySelectorAll('canvas.bg')) c.style.transform = `translateY(${-travel * (max > 0 ? scrollY / max : 0)}px)`;
//   };
//   window.addEventListener('scroll', follow, { passive: true });
//   follow();

/** Backing pixels per CSS pixel are capped here, as in the React hook. */
const MAX_DPR = 3;

// ---- surfaces: begin ----
// The page's one pool: which canvases are on screen, the hidden WebGL context every effect is rendered in, and who
// draws on each animation frame. The first copy of this code to load installs it and every later copy (another
// play.js, the React hook) uses that one. The React hook carries a generated copy of this block
// (packages/react/scripts/gen-components.mjs turns the type comments into TypeScript), so edit it here and run
// `npm run gen` in packages/react.
//
// HOW AN EFFECT LIVES IN THE SHARED CONTEXT. A runtime's mount(canvas) is handed a stand-in canvas whose
// getContext returns the shared context, seen through a thin wrapper:
//   - the runtime's attribute setup is kept in its own vertex array object;
//   - every piece of GL state it sets (program, bound texture, clear colour, pixel store, capabilities) is noted,
//     and put back before its next call whenever another effect has used the context in between;
//   - shaders and programs come from a per-context cache keyed by their source, so two cards of one effect compile
//     once, and a runtime freed and mounted again later usually finds its program ready. Unused programs are kept
//     up to PROGRAM_CACHE per context, least recently used dropped first;
//   - compiling never blocks the page where the browser can compile in the background (KHR_parallel_shader_compile,
//     in Chromium and Safari): the first time mount links a program that is not ready, the link is started and the
//     mount is abandoned; the effect is mounted again, without waiting, once its program has finished. A runtime's
//     mount may therefore run more than once before it sticks; it must create its GL objects after linking (every
//     generated runtime does). Asking whether a compile has finished is itself a wait in places (Chromium answers
//     for a shader, Safari for a program, only once the compiles before it are done, 80 to 180 ms each when the
//     system's shader cache has never seen them): shaders are never asked until their program says it is done, and
//     a shader that compiled is never asked again; a program is never asked in the frame it was linked; effects off
//     screen compile one at a time. So a page of many effects never waits for the ones nobody can see yet;
//   - asking for WEBGL_lose_context gets an extension that does nothing: no runtime can take the shared context.
// Generated runtimes keep no state between frames on the GPU (no framebuffers; trails are uniforms), so one
// context serves all of them. A runtime must set every uniform that differs between two copies of it in render.

/** How far outside the viewport a canvas still counts as on screen, so it is already running when it scrolls in. */
const VISIBLE_MARGIN_PX = 64;
/** How far ahead a canvas is drawn ahead of time, in viewport heights (and widths, sideways). */
const LOOK_AHEAD_SCREENS = 1;
/** Where the page's one pool lives. */
const POOL_KEY = '__isomerPool';
/** CSS visibility has no event, so it is read this often for canvases near the screen. */
const VISIBILITY_POLL_MS = 250;
/** Hidden WebGL contexts the page uses. Measured on an M4 Pro: one is as fast as two or four and compiles less. */
const POOL_CONTEXTS = 1;
/** Linked programs no effect is using that a context keeps for later, least recently used dropped first. */
const PROGRAM_CACHE = 32;
/**
 * A first frame drawn while its canvas is in the viewport (the real one, not the scheduler's margin) arrives through
 * a fade this long, on an ease-out curve: each frame is copied onto the canvas whole and then scaled to the fade's
 * alpha (a fill in destination-in: the browser's plain copy path, then a solid fill), until it stays whole. A running
 * effect's new frames are scaled as they come; a still one is kept, whole, in a small canvas of its own for the fade
 * and copied again from there (it is not drawn again). Only the effect's pixels fade: the element is never touched,
 * so a host's background on the canvas stays put and a clear frame shows nothing at any alpha. The first copy is
 * already part way in (FADE_LEAD_MS along the curve), so the frame is on the canvas from its first moment. Drawn
 * ahead, outside the viewport, or with reduced motion: copied whole at once.
 */
const FADE_MS = 200;
const FADE_LEAD_MS = 17;
/** The fade's curve, cubic-bezier(0.2, 0.8, 0.2, 1): x (0 to 1) of the way through, how far in. */
function fadeCurve(x /*: number */) /*: number */ {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bx = (t /*: number */) => 3 * t * (1 - t) * (1 - t) * 0.2 + 3 * t * t * (1 - t) * 0.2 + t * t * t;
  const by = (t /*: number */) => 3 * t * (1 - t) * (1 - t) * 0.8 + 3 * t * t * (1 - t) + t * t * t;
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (bx(m) < x) lo = m; else hi = m; }
  return by((lo + hi) / 2);
}
/** A runtime more than a screen away that has not drawn for this long is freed. Its last frame stays. */
const RETIRE_MS = 10000;
/** A context the browser took is waited for this long, then replaced by a new one. */
const RESTORE_WAIT_MS = 2000;
/**
 * The size budget of one effect's backing store, the same for its own canvas and for the shared one: at most 4,096
 * pixels on either side and 6,291,456 (3,072 x 2,048) in all. A box bigger than that (CSS size times the pixel ratio)
 * is drawn at the largest size inside the budget, aspect kept, and CSS scales the canvas up to the box. Both engines
 * on an M4 Pro allocate and copy 8,192 x 8,192 and run every effect at full rate up to about 6.2 million pixels, so
 * this stays well inside what a browser gives, and a full-page background never costs a giant copy every frame.
 */
const MAX_SIDE = 4096;
const MAX_PIXELS = 6 * 1024 * 1024;

/*::
export interface PlayerOptions {
  mount: Mount;
  knobs: Record<string, unknown> | ((t: number) => Record<string, unknown> | undefined | void);
  paused: boolean;
  time: number | undefined;
  respectReducedMotion: boolean;
  posterTime: number;
  settleAt: number | undefined;
  clock: boolean;
  image: unknown;
  fit: boolean;
}
export interface Player {
  /** Change any option. A new `mount` swaps the runtime; the canvas keeps its frame until the new one draws. *\/
  set(next: Partial<PlayerOptions>): void;
  /** Stops drawing and frees what the runtime made. The canvas keeps its last frame. *\/
  dispose(): void;
  /** The clock now, in seconds. *\/
  clock(): number;
  /** The time of the frame on the canvas. *\/
  shown(): number;
}
interface Watched {
  el: Element; changed: () => void; scroller: Element | null;
  intersects: boolean; inner: boolean; sized: boolean; shown: boolean; visible: boolean; near: boolean; exact: boolean;
}
interface GlCall { fn: string; args: unknown[] }
interface VShader { isomer: 'shader'; type: number; src: string; real: WebGLShader | null }
interface VProgram { isomer: 'program'; shaders: VShader[]; attribs: [number, string][]; real: WebGLProgram | null; entry: ProgramEntry | null }
interface ProgramEntry { key: string; program: WebGLProgram; shaders: string[]; refs: number; ready: boolean; frame: number }
interface PoolContext {
  canvas: HTMLCanvasElement; gl: WebGL2RenderingContext | null; lost: boolean; gen: number; members: number; parallel: number; max: number;
  programs: Map<string, ProgramEntry>; shaders: Map<string, WebGLShader>;
  current: Instance | null; state: Map<string, GlCall>; timer: ReturnType<typeof setTimeout> | undefined; tries: number;
}
interface Instance {
  seq: number; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null; o: PlayerOptions; w: Watched;
  gone: boolean; version: number; failed: boolean; pending: ProgramEntry | null; firstDraw: boolean;
  pc: PoolContext | null; gen: number; render: Render | null; free: (() => void) | null; vao: WebGLVertexArrayObject | null;
  sticky: Map<string, GlCall>; unit: number; drew: boolean; sent: unknown;
  shim: { width: number; height: number; getContext: () => unknown };
  t: number; base: number; running: boolean;
  key: string; pictured: boolean; fadeAt: number; fadeSrc: HTMLCanvasElement | null; lastFrame: number; lastDrawAt: number; draws: number; recent: number[]; skipped: number;
  cssW: number; cssH: number; dpr: number; scale: number; rw: number; rh: number; centre: number; stop: () => void;
}
interface Pool {
  add(canvas: HTMLCanvasElement, options: PlayerOptions, carried: number | undefined): Player;
  watchVisibility(el: Element, change: (visible: boolean) => void): () => void;
  stats(): Record<string, unknown>;
  canvases(): HTMLCanvasElement[];
}
*/

function createPool() /*: Pool */ {
  // Without IntersectionObserver nothing can say when a canvas comes on screen, so every effect counts as on screen.
  const managed = typeof IntersectionObserver !== 'undefined';
  const watched /*: Map<Element, Watched> */ = new Map();
  const scrollerAhead /*: Map<Element, boolean> */ = new Map();
  const ioInner /*: Map<Element, IntersectionObserver> */ = new Map();
  let ioVisible /*: IntersectionObserver | null */ = null;
  // In the viewport itself, no margin: the fade's rule (a first frame drawn here fades in; one drawn ahead does not).
  let ioExact /*: IntersectionObserver | null */ = null;
  let ioAhead /*: IntersectionObserver | null */ = null;
  let ro /*: ResizeObserver | null */ = null;
  let poll /*: ReturnType<typeof setInterval> | undefined */;
  let rebuildFrame = 0, listening = false;

  // ---------------------------------------------------------------- on screen, near, far

  const rectWithin = (r /*: DOMRect */, mx /*: number */, my /*: number */) =>
    r.bottom >= -my && r.right >= -mx && r.top <= window.innerHeight + my && r.left <= window.innerWidth + mx;

  // How far in the fade of s is now (1: whole, the fade is over).
  function fadeAlpha(s /*: Instance */, now /*: number */) /*: number */ {
    if (Number.isNaN(s.fadeAt)) return 1;
    const x = (now - s.fadeAt) / FADE_MS;
    if (x < 1 && !reduced?.matches) return fadeCurve(x);
    s.fadeAt = NaN;
    return 1;
  }
  // The frame on the canvas, whole, scaled to alpha a (colour and alpha alike, as premultiplied pixels are): kept where
  // a solid fill of alpha a is, nothing else. The frame itself was copied whole, on the browser's plain copy path.
  function dim(ctx /*: CanvasRenderingContext2D */, w /*: number */, h /*: number */, a /*: number */) {
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = `rgba(0,0,0,${a})`;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'copy';
  }
  // One step of a fade for a canvas not drawn this frame: its kept frame copied again at the fade's alpha.
  function fadeStep(s /*: Instance */) {
    const f = s.fadeSrc, ctx = s.ctx;
    if (!f) return; // a running effect: its next frame carries the fade on
    if (!ctx || f.width !== s.canvas.width || f.height !== s.canvas.height) { s.fadeAt = NaN; s.fadeSrc = null; return; }
    const a = fadeAlpha(s, performance.now());
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(f, 0, 0);
    if (a < 1) dim(ctx, f.width, f.height, a);
    if (Number.isNaN(s.fadeAt)) s.fadeSrc = null;
  }
  // An effect that stops for good mid-fade (disposed, failed) leaves its canvas holding the frame: put it back whole.
  function finishFade(s /*: Instance */) {
    const f = s.fadeSrc, ctx = s.ctx;
    if (f && ctx && f.width === s.canvas.width && f.height === s.canvas.height) { ctx.globalCompositeOperation = 'copy'; ctx.drawImage(f, 0, 0); }
    s.fadeAt = NaN;
    s.fadeSrc = null;
  }

  // visibility: hidden and content-visibility leave the box in place, so IntersectionObserver still reports it.
  function cssShown(el /*: Element */) /*: boolean */ {
    const check = /*:: ( */ el /*:: as unknown as { checkVisibility?: (options: Record<string, boolean>) => boolean }) */.checkVisibility;
    if (typeof check === 'function') return check.call(el, { visibilityProperty: true, checkVisibilityCSS: true, contentVisibilityAuto: true });
    return getComputedStyle(el).visibility !== 'hidden';
  }

  // The nearest ancestor that scrolls on its own. A canvas inside one is clipped by it, so "one screen ahead" has to
  // be measured inside that scroller as well as against the window.
  function scrollerOf(el /*: Element */) /*: Element | null */ {
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const style = getComputedStyle(p);
      if (/auto|scroll|overlay/.test(`${style.overflowY} ${style.overflowX}`)) return p;
    }
    return null;
  }

  function refresh(w /*: Watched */) {
    const visible = w.intersects && w.sized && w.shown;
    const ahead = w.inner && (w.scroller === null || scrollerAhead.get(w.scroller) !== false);
    const near = visible || (ahead && w.sized && w.shown);
    updatePoll();
    if (visible === w.visible && near === w.near) return;
    w.visible = visible;
    w.near = near;
    w.changed();
  }

  // The look-ahead is a distance in pixels, one screen each way, so the observers are made again when the window
  // changes size. (A percentage margin would take the width for the vertical sides too.)
  const lookAhead = () => `${Math.round(window.innerHeight * LOOK_AHEAD_SCREENS)}px ${Math.round(window.innerWidth * LOOK_AHEAD_SCREENS)}px`;

  function observe(w /*: Watched */) {
    if (!ioVisible || !ioAhead) return;
    ioVisible.observe(w.el);
    ioExact?.observe(w.el);
    ro?.observe(w.el);
    const scroller = w.scroller;
    if (scroller === null) { ioAhead.observe(w.el); return; }
    if (!scrollerAhead.has(scroller)) scrollerAhead.set(scroller, true);
    ioAhead.observe(scroller);
    let io = ioInner.get(scroller);
    if (!io) {
      io = new IntersectionObserver((entries) => {
        for (const e of entries) { const x = watched.get(e.target); if (x) { x.inner = e.isIntersecting; refresh(x); } }
      }, { root: scroller, rootMargin: lookAhead() });
      ioInner.set(scroller, io);
    }
    io.observe(w.el);
  }

  function build() {
    ioVisible?.disconnect();
    ioExact?.disconnect();
    ioAhead?.disconnect();
    for (const io of ioInner.values()) io.disconnect();
    ioInner.clear();
    ioExact = new IntersectionObserver((entries) => {
      for (const e of entries) { const w = watched.get(e.target); if (w) w.exact = e.isIntersecting; }
    });
    ioVisible = new IntersectionObserver((entries) => {
      for (const e of entries) { const w = watched.get(e.target); if (w) { w.intersects = e.isIntersecting; refresh(w); } }
    }, { rootMargin: `${VISIBLE_MARGIN_PX}px` });
    ioAhead = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const w = watched.get(e.target);
        if (w && w.scroller === null) { w.inner = e.isIntersecting; refresh(w); }
        if (scrollerAhead.has(e.target)) {
          scrollerAhead.set(e.target, e.isIntersecting);
          for (const x of watched.values()) if (x.scroller === e.target) refresh(x);
        }
      }
    }, { rootMargin: lookAhead() });
    for (const w of watched.values()) observe(w);
  }

  const onResize = () => {
    if (rebuildFrame) return;
    rebuildFrame = requestAnimationFrame(() => { rebuildFrame = 0; if (watched.size) build(); });
  };

  function updatePoll() {
    const needed = [...watched.values()].some((w) => w.intersects || (w.inner && (w.scroller === null || scrollerAhead.get(w.scroller) !== false)));
    if (needed && poll === undefined) poll = setInterval(checkShown, VISIBILITY_POLL_MS);
    else if (!needed && poll !== undefined) { clearInterval(poll); poll = undefined; }
  }

  function checkShown() {
    for (const w of watched.values()) {
      if (!w.intersects && !w.inner) continue;
      const shown = cssShown(w.el);
      let sized = w.sized;
      if (!ro) { const r = w.el.getBoundingClientRect(); sized = r.width > 0 && r.height > 0; }
      if (shown !== w.shown || sized !== w.sized) { w.shown = shown; w.sized = sized; refresh(w); }
    }
  }

  function listen() {
    if (listening) return;
    listening = true;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver((entries) => {
        for (const e of entries) {
          const w = watched.get(e.target);
          if (!w) continue;
          const sized = e.contentRect.width > 0 && e.contentRect.height > 0;
          if (sized !== w.sized) { w.sized = sized; refresh(w); }
        }
      });
    }
    build();
    window.addEventListener('resize', onResize);
    updatePoll();
  }

  function unlisten() {
    if (!listening || watched.size) return;
    listening = false;
    ioVisible?.disconnect();
    ioAhead?.disconnect();
    for (const io of ioInner.values()) io.disconnect();
    ioInner.clear();
    scrollerAhead.clear();
    ro?.disconnect();
    ioExact?.disconnect();
    ioVisible = ioExact = ioAhead = ro = null;
    window.removeEventListener('resize', onResize);
    clearInterval(poll); poll = undefined;
    if (rebuildFrame) { cancelAnimationFrame(rebuildFrame); rebuildFrame = 0; }
  }

  // Starts watching an element. The flags are a first guess from its box until the observers report.
  function watchElement(el /*: Element */, changed /*: () => void */) /*: Watched */ {
    const w /*: Watched */ = { el, changed, scroller: null, intersects: true, inner: true, sized: true, shown: true, visible: true, near: true, exact: true };
    const r = el.getBoundingClientRect();
    w.sized = r.width > 0 && r.height > 0;
    w.visible = w.near = w.sized;
    if (!managed) return w;
    w.scroller = scrollerOf(el);
    w.shown = cssShown(el);
    w.intersects = rectWithin(r, VISIBLE_MARGIN_PX, VISIBLE_MARGIN_PX);
    w.exact = rectWithin(r, 0, 0);
    w.inner = rectWithin(r, window.innerWidth * LOOK_AHEAD_SCREENS, window.innerHeight * LOOK_AHEAD_SCREENS);
    w.visible = w.intersects && w.sized && w.shown;
    w.near = w.visible || (w.inner && w.sized && w.shown);
    watched.set(el, w);
    listen();
    observe(w);
    updatePoll();
    return w;
  }

  function unwatchElement(w /*: Watched */) {
    if (!managed || !watched.delete(w.el)) return;
    ioVisible?.unobserve(w.el);
    ioExact?.unobserve(w.el);
    ioAhead?.unobserve(w.el);
    ro?.unobserve(w.el);
    const scroller = w.scroller;
    if (scroller !== null) {
      ioInner.get(scroller)?.unobserve(w.el);
      if (![...watched.values()].some((x) => x.scroller === scroller)) {
        ioInner.get(scroller)?.disconnect();
        ioInner.delete(scroller);
        ioAhead?.unobserve(scroller);
        scrollerAhead.delete(scroller);
      }
    }
    updatePoll();
    unlisten();
  }

  function watchVisibility(el /*: Element */, change /*: (visible: boolean) => void */) /*: () => void */ {
    const w = watchElement(el, () => change(w.visible));
    change(w.visible);
    return () => unwatchElement(w);
  }

  // ---------------------------------------------------------------- the shared contexts

  const instances /*: Set<Instance> */ = new Set();
  const contexts /*: PoolContext[] */ = [];
  let seq = 0;
  const isV = (x /*: unknown */) /*: boolean */ => typeof x === 'object' && x !== null && 'isomer' in /*:: ( */ x /*:: as object) */;
  const realOf = (x /*: unknown */) /*: unknown */ => (isV(x) ? /*:: ( */ x /*:: as VShader | VProgram) */.real : x);

  function makeContext(pc /*: PoolContext */) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
    pc.canvas = canvas;
    pc.gl = gl && !gl.isContextLost() ? gl : null;
    pc.lost = pc.gl === null;
    // COMPLETION_STATUS_KHR, or 0 where the browser cannot compile in the background
    pc.parallel = pc.gl?.getExtension('KHR_parallel_shader_compile') ? 0x91B1 : 0;
    // the widest and tallest drawing the graphics card allows
    pc.max = gl ? Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_TEXTURE_SIZE), ...gl.getParameter(gl.MAX_VIEWPORT_DIMS)) : 4096;
    pc.gen++;
    pc.programs = new Map();
    pc.shaders = new Map();
    pc.state = new Map();
    pc.current = null;
    canvas.addEventListener('webglcontextlost', (e) => {
      if (pc.canvas !== canvas) return;
      e.preventDefault(); // without this the browser never gives it back
      lose(pc);
      clearTimeout(pc.timer);
      pc.timer = setTimeout(() => replace(pc), RESTORE_WAIT_MS);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      if (pc.canvas !== canvas) return;
      clearTimeout(pc.timer);
      pc.lost = false;
      pc.gen++;
      pc.tries = 0;
      // extensions have to be asked for again on a restored context
      pc.parallel = pc.gl?.getExtension('KHR_parallel_shader_compile') ? 0x91B1 : 0;
      wake();
    });
  }

  // The browser took a context (a GPU reset, or too many contexts on the page). Every runtime in it is gone; the
  // canvases keep their last frames, and each effect is mounted again when it next draws.
  function lose(pc /*: PoolContext */) {
    pc.lost = true;
    pc.gen++;
    pc.programs.clear();
    pc.shaders.clear();
    pc.state.clear();
    pc.current = null;
    pc.members = 0;
    // A running clock carries on from the frame on the canvas once the context is back, not from the time it was lost.
    for (const s of instances) if (s.pc === pc) { s.render = null; s.free = null; s.vao = null; s.pending = null; s.base = 0; }
  }

  // Not given back: a new canvas and context. Tried again, spaced out, for as long as it takes.
  function replace(pc /*: PoolContext */) {
    if (!pc.lost) return;
    makeContext(pc);
    if (pc.lost) { pc.tries++; pc.timer = setTimeout(() => replace(pc), Math.min(8000, 250 * 2 ** pc.tries)); return; }
    pc.tries = 0;
    wake();
  }

  function contextFor() /*: PoolContext */ {
    if (contexts.length < POOL_CONTEXTS) {
      const pc /*: PoolContext */ = { canvas: /*:: ( */ null /*:: as unknown as HTMLCanvasElement) */, gl: null, lost: true, gen: 0, members: 0, parallel: 0, max: 4096,
        programs: new Map(), shaders: new Map(), current: null, state: new Map(), timer: undefined, tries: 0 };
      makeContext(pc);
      contexts.push(pc);
      if (pc.lost) pc.timer = setTimeout(() => replace(pc), 250);
      return pc;
    }
    return contexts.reduce((a, b) => (b.members < a.members ? b : a));
  }

  // ---- GL state each runtime set, put back when it is its turn again

  function defaultOf(gl /*: WebGL2RenderingContext */, key /*: string */) /*: GlCall | null */ {
    const [kind, a, b] = key.split(':');
    switch (kind) {
      case 'program': return { fn: 'useProgram', args: [null] };
      case 'unit': return { fn: 'activeTexture', args: [gl.TEXTURE0] };
      case 'tex': return { fn: 'tex', args: [Number(a), Number(b), null] };
      case 'cap': return { fn: Number(a) === gl.DITHER ? 'enable' : 'disable', args: [Number(a)] };
      case 'buf': return { fn: 'bindBuffer', args: [Number(a), null] };
      case 'px': {
        const p = Number(a);
        const v = p === gl.UNPACK_COLORSPACE_CONVERSION_WEBGL ? gl.BROWSER_DEFAULT_WEBGL : p === gl.UNPACK_ALIGNMENT || p === gl.PACK_ALIGNMENT ? 4 : 0;
        return { fn: 'pixelStorei', args: [p, v] };
      }
      case 'clearColor': return { fn: 'clearColor', args: [0, 0, 0, 0] };
      case 'blendColor': return { fn: 'blendColor', args: [0, 0, 0, 0] };
      case 'blendFunc': return { fn: 'blendFuncSeparate', args: [gl.ONE, gl.ZERO, gl.ONE, gl.ZERO] };
      case 'blendEquation': return { fn: 'blendEquationSeparate', args: [gl.FUNC_ADD, gl.FUNC_ADD] };
      case 'colorMask': return { fn: 'colorMask', args: [true, true, true, true] };
      case 'depthMask': return { fn: 'depthMask', args: [true] };
      case 'depthFunc': return { fn: 'depthFunc', args: [gl.LESS] };
      case 'cullFace': return { fn: 'cullFace', args: [gl.BACK] };
      case 'frontFace': return { fn: 'frontFace', args: [gl.CCW] };
      case 'fb': return { fn: 'bindFramebuffer', args: [Number(a), null] };
      case 'rb': return { fn: 'bindRenderbuffer', args: [gl.RENDERBUFFER, null] };
      case 'lineWidth': return { fn: 'lineWidth', args: [1] };
      case 'viewport': case 'scissor': return { fn: kind, args: [0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight] };
      default: return null;
    }
  }

  // The state key a call sets, or null when it sets none that has to be put back.
  function keyOf(gl /*: WebGL2RenderingContext */, s /*: Instance */, fn /*: string */, a /*: unknown[] */) /*: string | null */ {
    switch (fn) {
      case 'useProgram': return 'program';
      case 'activeTexture': return 'unit';
      case 'bindTexture': return `tex:${s.unit}:${a[0]}`;
      case 'enable': case 'disable': return `cap:${a[0]}`;
      case 'bindBuffer': return a[0] === gl.ELEMENT_ARRAY_BUFFER ? null : `buf:${a[0]}`; // the index buffer is the VAO's
      case 'pixelStorei': return `px:${a[0]}`;
      case 'blendFunc': case 'blendFuncSeparate': return 'blendFunc';
      case 'blendEquation': case 'blendEquationSeparate': return 'blendEquation';
      case 'bindFramebuffer': return `fb:${a[0]}`;
      case 'bindRenderbuffer': return 'rb';
      case 'clearColor': case 'blendColor': case 'colorMask': case 'depthMask': case 'depthFunc': case 'cullFace':
      case 'frontFace': case 'viewport': case 'scissor': case 'lineWidth': return fn;
      default: return null;
    }
  }

  function apply(gl /*: WebGL2RenderingContext */, c /*: GlCall */) {
    if (c.fn === 'tex') { gl.activeTexture(/*:: ( */ c.args[0] /*:: as number) */); gl.bindTexture(/*:: ( */ c.args[1] /*:: as number) */, /*:: ( */ c.args[2] /*:: as WebGLTexture | null) */); return; }
    const f = /*:: ( */ gl /*:: as unknown as Record<string, (...args: unknown[]) => void>) */[c.fn];
    f.apply(gl, c.args.map(realOf));
  }

  // Puts the context in the state this runtime left it in.
  function activate(s /*: Instance */) {
    const pc = s.pc, gl = pc?.gl;
    if (!pc || !gl) return;
    gl.bindVertexArray(s.vao);
    let units = false;
    for (const [key, call] of [...pc.state]) {
      if (s.sticky.has(key)) continue;
      const d = defaultOf(gl, key);
      if (d) { apply(gl, d); if (d.fn === 'tex') units = true; }
      pc.state.delete(key);
    }
    for (const [key, call] of s.sticky) {
      if (pc.state.get(key) === call) continue;
      apply(gl, call);
      if (call.fn === 'tex') units = true;
      pc.state.set(key, call);
    }
    if (units) { // binding a texture moved the active unit: put it back
      const unit = s.sticky.get('unit');
      gl.activeTexture(unit ? /*:: ( */ unit.args[0] /*:: as number) */ : gl.TEXTURE0);
      if (unit) pc.state.set('unit', unit); else pc.state.delete('unit');
    }
    pc.current = s;
  }

  function shaderOf(pc /*: PoolContext */, type /*: number */, src /*: string */) /*: WebGLShader | null */ {
    const gl = pc.gl;
    if (!gl) return null;
    const key = `${type}:${src}`;
    let sh = pc.shaders.get(key) ?? null;
    if (!sh) {
      sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      pc.shaders.set(key, sh);
    }
    return sh;
  }

  // Shaders known to have finished compiling: their program said so. Only these are asked how their compile went,
  // and only once: a shader that compiled stays compiled, and asking again (most effects share one vertex shader)
  // would wait for whatever the browser's GPU side is doing, such as building another effect's first frame.
  const compiled /*: WeakSet<WebGLShader> */ = new WeakSet();
  const compiledOk /*: WeakSet<WebGLShader> */ = new WeakSet();

  function programOf(pc /*: PoolContext */, pr /*: VProgram */) /*: ProgramEntry | null */ {
    const gl = pc.gl;
    if (!gl) return null;
    const shaders = pr.shaders.map((x) => `${x.type}:${x.src}`);
    const key = shaders.join('\n\u0000\n') + JSON.stringify(pr.attribs);
    let e = pc.programs.get(key);
    if (e) { pc.programs.delete(key); pc.programs.set(key, e); return e; } // most recently used last
    const program = gl.createProgram();
    if (!program) return null;
    for (const x of pr.shaders) { const sh = x.real ?? shaderOf(pc, x.type, x.src); if (sh) gl.attachShader(program, sh); }
    for (const [i, n] of pr.attribs) gl.bindAttribLocation(program, i, n);
    gl.linkProgram(program);
    e = { key, program, shaders, refs: 0, ready: !pc.parallel, frame };
    pc.programs.set(key, e);
    return e;
  }

  // Has a program finished compiling and linking? Never asked in the frame it was linked.
  function ready(pc /*: PoolContext */, e /*: ProgramEntry */) /*: boolean */ {
    if (e.ready || !pc.gl || e.frame === frame) return e.ready;
    // Only a plain "not yet" waits: an answer the browser cannot give (null) counts as ready, so nothing waits for ever.
    if (!pc.parallel || pc.gl.getProgramParameter(e.program, pc.parallel) !== false) {
      e.ready = true;
      for (const k of e.shaders) { const sh = pc.shaders.get(k); if (sh) compiled.add(sh); }
    }
    return e.ready;
  }
  const NOT_READY = { notReady: true };
  let mountCalls = 0;

  function release(pc /*: PoolContext */, pr /*: VProgram */) {
    if (pr.entry) { pr.entry.refs = Math.max(0, pr.entry.refs - 1); pr.entry = null; }
    trim(pc);
  }

  // At most PROGRAM_CACHE unused programs stay; shaders go with the last program that used them.
  function trim(pc /*: PoolContext */) {
    const gl = pc.gl;
    if (!gl) return;
    // Unused: no runtime holds it and no mount is waiting for it. One whose mount was given up while it compiled is
    // unused too, finished or not.
    const waited = new Set([...instances].filter((s) => !s.gone && s.pc === pc).map((s) => s.pending));
    const idle = [...pc.programs.values()].filter((e) => e.refs === 0 && !waited.has(e));
    if (idle.length <= PROGRAM_CACHE) return;
    for (const e of idle.slice(0, idle.length - PROGRAM_CACHE)) { pc.programs.delete(e.key); gl.deleteProgram(e.program); }
    const used = new Set([...pc.programs.values()].flatMap((e) => e.shaders));
    for (const [key, sh] of [...pc.shaders]) if (!used.has(key)) { gl.deleteShader(sh); pc.shaders.delete(key); }
  }

  // The shared context as one runtime sees it.
  function wrap(s /*: Instance */, pc /*: PoolContext */) /*: WebGL2RenderingContext */ {
    const gl = /*:: ( */ pc.gl /*:: as WebGL2RenderingContext) */;
    const enter = () => { if (pc.current !== s) activate(s); };
    const own /*: Record<string, (...a: any[]) => unknown> */ = {
      getExtension: (name /*: string */) => (/lose_context/i.test(name) ? { loseContext() {}, restoreContext() {} } : gl.getExtension(name)),
      createShader: (type /*: number */) /*: VShader */ => ({ isomer: 'shader', type, src: '', real: null }),
      shaderSource: (sh /*: VShader */, src /*: string */) => { sh.src = src; sh.real = null; },
      compileShader: (sh /*: VShader */) => {
        sh.real = shaderOf(pc, sh.type, sh.src);
      },
      getShaderParameter: (sh /*: VShader */, p /*: number */) => {
        const real = sh.real ?? shaderOf(pc, sh.type, sh.src);
        // Maybe still compiling in the background: say yes for now, without asking (asking can wait for every
        // compile before it). The link below waits for it without blocking, and the mount after its program is done
        // asks again and gets the real answer.
        if (p === gl.COMPILE_STATUS && real && (compiledOk.has(real) || (pc.parallel && !compiled.has(real)))) return true;
        const v = real ? gl.getShaderParameter(real, p) : null;
        if (p === gl.COMPILE_STATUS && real) { if (v) compiledOk.add(real); else pc.shaders.delete(`${sh.type}:${sh.src}`); }
        return v;
      },
      getShaderInfoLog: (sh /*: VShader */) => (sh.real ? gl.getShaderInfoLog(sh.real) : ''),
      getShaderSource: (sh /*: VShader */) => sh.src,
      deleteShader: () => {},
      createProgram: () /*: VProgram */ => ({ isomer: 'program', shaders: [], attribs: [], real: null, entry: null }),
      attachShader: (pr /*: VProgram */, sh /*: VShader */) => { pr.shaders.push(sh); },
      detachShader: (pr /*: VProgram */, sh /*: VShader */) => { pr.shaders = pr.shaders.filter((x) => x !== sh); },
      bindAttribLocation: (pr /*: VProgram */, i /*: number */, n /*: string */) => { pr.attribs.push([i, n]); },
      linkProgram: (pr /*: VProgram */) => {
        const old = pr.entry;
        const e = programOf(pc, pr);
        if (e && !ready(pc, e)) { s.pending = e; throw NOT_READY; } // linking in the background: mount again later
        pr.entry = e;
        pr.real = e ? e.program : null;
        if (e) e.refs++;
        if (old) { old.refs = Math.max(0, old.refs - 1); trim(pc); }
      },
      deleteProgram: (pr /*: VProgram | null */) => { if (pr && isV(pr)) release(pc, pr); },
      drawArrays: (...a /*: [number, number, number] */) => { enter(); s.drew = true; gl.drawArrays(...a); },
      drawElements: (...a /*: [number, number, number, number] */) => { enter(); s.drew = true; gl.drawElements(...a); },
      clear: (m /*: number */) => { enter(); s.drew = true; gl.clear(m); },
      bindVertexArray: () => {}, // the runtime's attribute setup already lives in its own vertex array
    };
    const bound /*: Map<PropertyKey, unknown> */ = new Map();
    return new Proxy(gl, {
      get(target, prop) {
        if (typeof prop === 'string' && Object.prototype.hasOwnProperty.call(own, prop)) return own[prop];
        const value = Reflect.get(target, prop, target);
        if (typeof value !== 'function') return value;
        let f = bound.get(prop);
        if (!f) {
          const name = String(prop);
          f = (...a /*: unknown[] */) => {
            enter();
            const key = keyOf(gl, s, name, a);
            if (key) {
              if (name === 'activeTexture') s.unit = /*:: ( */ a[0] /*:: as number) */;
              const call = name === 'bindTexture' ? { fn: 'tex', args: [s.unit, a[0], a[1]] } : { fn: name, args: a };
              s.sticky.set(key, call);
              pc.state.set(key, call);
            }
            return /*:: ( */ value /*:: as (...args: unknown[]) => unknown) */.apply(target, a.map(realOf));
          };
          bound.set(prop, f);
        }
        return f;
      },
    });
  }

  const splitRuntime = (m /*: Render | Mounted */) /*: { render: Render; free: (() => void) | null } */ => {
    if (typeof m === 'function') return { render: m, free: typeof m.dispose === 'function' ? () => m.dispose?.() : null };
    const d = typeof m.dispose === 'function' ? m.dispose : m.render.dispose;
    return { render: m.render, free: typeof d === 'function' ? () => d() : null };
  };

  function unmount(s /*: Instance */) {
    const pc = s.pc;
    if (s.render && pc && pc.gl && s.gen === pc.gen && !pc.lost) {
      try { s.free?.(); } catch (e) { console.error('[isomer] dispose failed:', e); }
      if (pc.current === s) { pc.gl.bindVertexArray(null); pc.current = null; }
      if (s.vao) pc.gl.deleteVertexArray(s.vao);
    }
    if (pc && s.render) pc.members = Math.max(0, pc.members - 1);
    s.render = s.free = s.vao = null;
    s.sticky = new Map();
    s.sent = undefined;
  }

  function upload(s /*: Instance */) {
    s.sent = s.o.image;
    if (s.o.image == null || !s.render?.image) return;
    try { s.render.image(/*:: ( */ s.o.image /*:: as ImageSource) */); } catch (e) { console.error('[isomer] could not upload the image:', e); }
  }

  function mountIn(s /*: Instance */) /*: boolean */ {
    mountCalls++;
    unmount(s);
    const pc = s.pc ?? contextFor(); // an effect stays in the context it was first mounted in
    if (!pc.gl || pc.lost) return false;
    const gl = pc.gl;
    s.pc = pc;
    s.gen = pc.gen;
    s.vao = gl.createVertexArray();
    s.sticky = new Map();
    s.unit = gl.TEXTURE0;
    activate(s);
    const proxy = wrap(s, pc);
    s.shim.getContext = () => proxy;
    let m;
    s.pending = null;
    try {
      m = s.o.mount(/*:: ( */ s.shim /*:: as unknown as HTMLCanvasElement) */, { preserveDrawingBuffer: false, dpr: () => s.dpr * s.scale, clock: () => clockOf(s) });
    } catch (e) {
      if (e !== NOT_READY) { console.error('[isomer] could not start effect:', e); s.failed = true; s.pending = null; finishFade(s); }
      if (pc.current === s) { gl.bindVertexArray(null); pc.current = null; }
      if (s.vao) gl.deleteVertexArray(s.vao);
      s.vao = null;
      s.sticky = new Map();
      return false;
    }
    const { render, free } = splitRuntime(m);
    s.render = render;
    s.free = free;
    s.firstDraw = true; // the first frame of a new program can cost as much as compiling it
    pc.members++;
    upload(s);
    return true;
  }

  // ---------------------------------------------------------------- clocks

  const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const still = (s /*: Instance */) => (reduced?.matches && s.o.respectReducedMotion) || !s.o.clock;

  // The moment the canvas should show, and whether the clock runs. A running clock's moment is read when it draws.
  function frameAt(s /*: Instance */) /*: [number, boolean] */ {
    if (typeof s.o.time === 'number') return [s.o.time, false];
    if (still(s)) return [s.o.posterTime, false];
    if (s.o.paused || document.hidden || !s.w.visible) return [s.t, false];
    if (s.o.settleAt !== undefined && s.t >= s.o.settleAt) return [s.o.settleAt, false];
    return [s.t, true];
  }
  // The clock starts again on the first frame it draws, not when it is told to run: however long that frame takes
  // to come, it shows exactly the moment the clock stopped on.
  function updateRun(s /*: Instance */) {
    const run = frameAt(s)[1];
    if (run !== s.running) { s.running = run; s.base = 0; }
  }
  function clockOf(s /*: Instance */) /*: number */ {
    if (!s.running || !s.base) return s.t;
    const at = (performance.now() - s.base) / 1000;
    return s.o.settleAt === undefined ? at : Math.min(at, s.o.settleAt);
  }
  const knobsAt = (s /*: Instance */, t /*: number */) => (typeof s.o.knobs === 'function' ? s.o.knobs(t) ?? {} : s.o.knobs);

  // ---------------------------------------------------------------- sizes

  function measure(s /*: Instance */) {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const r = s.canvas.getBoundingClientRect();
    if (r.width === s.cssW && r.height === s.cssH && dpr === s.dpr) return;
    s.cssW = r.width; s.cssH = r.height; s.dpr = dpr;
    // An on-screen picture is drawn at its new size straight away (before this frame is painted), so it never
    // shows stretched or empty. Elsewhere the size changes when it is next drawn.
    if (s.pictured && s.w.visible && !s.gone) { updateRun(s); paint(s); }
    wake();
  }
  // The largest size within the budget, aspect kept.
  function budget(w /*: number */, h /*: number */) /*: [number, number] */ {
    if (w < 1 || h < 1) return [0, 0];
    const k = Math.min(1, MAX_SIDE / w, MAX_SIDE / h, Math.sqrt(MAX_PIXELS / (w * h)));
    if (k === 1) return [w, h];
    // nearest whole pixels keep the shape best; rounding down only if rounding to nearest would leave the budget
    let bw = Math.min(MAX_SIDE, Math.max(1, Math.round(w * k))), bh = Math.min(MAX_SIDE, Math.max(1, Math.round(h * k)));
    if (bw * bh > MAX_PIXELS) { bw = Math.max(1, Math.floor(w * k)); bh = Math.max(1, Math.floor(h * k)); }
    return [bw, bh];
  }
  // The canvas's backing size: its box times the pixel ratio, within the budget. With `fit: false` the page's own.
  function sizeOf(s /*: Instance */) /*: [number, number] */ {
    if (!s.o.fit) return [s.canvas.width, s.canvas.height];
    return budget(Math.round(s.cssW * s.dpr), Math.round(s.cssH * s.dpr));
  }

  // ---------------------------------------------------------------- drawing

  // Renders one frame of s in its pool context and copies it onto the canvas. False if it could not.
  // Makes room in the shared canvas for a frame of w x h and says how big a frame it can hold, as the graphics card
  // really allocated it: the canvas is never left bigger than its drawing buffer, so every rectangle below is right.
  // The shared canvas within the same budget: room for both a wide frame and a tall one where that fits, else just
  // this one. Returns the size it really has, as its drawing buffer was read back: [0, 0] if that never matches the
  // canvas (then nothing is copied, since the rectangles would be wrong).
  function room(pc /*: PoolContext */, w /*: number */, h /*: number */) /*: [number, number] */ {
    const gl = pc.gl, c = pc.canvas;
    if (!gl) return [0, 0];
    if (c.width < w || c.height < h) {
      const up = (n /*: number */) => Math.min(pc.max, MAX_SIDE, Math.ceil(n / 64) * 64);
      let nw = Math.max(c.width, up(w)), nh = Math.max(c.height, up(h));
      if (nw * nh > MAX_PIXELS) { nw = up(w); nh = up(h); }
      if (nw * nh > MAX_PIXELS) { nw = w; nh = h; }
      c.width = nw; c.height = nh;
    }
    for (let tries = 0; gl.drawingBufferWidth !== c.width || gl.drawingBufferHeight !== c.height; tries++) {
      if (tries === 3) return [0, 0];
      c.width = gl.drawingBufferWidth; c.height = gl.drawingBufferHeight;
    }
    return [c.width, c.height];
  }

  // Gives back the room a disposed or retired effect needed: the shared canvas shrinks to what the others draw.
  function shrink(pc /*: PoolContext */) {
    const c = pc.canvas, live = [...instances].filter((s) => !s.gone && s.pc === pc && s.rw > 0);
    const w = Math.max(1, ...live.map((s) => s.rw)), h = Math.max(1, ...live.map((s) => s.rh));
    const nw = Math.ceil(w / 64) * 64, nh = Math.ceil(h / 64) * 64;
    if (pc.gl && !pc.lost && (c.width > nw || c.height > nh) && c.width * c.height > 2 * nw * nh) { c.width = Math.min(nw, MAX_SIDE); c.height = Math.min(nh, MAX_SIDE); }
  }

  // Renders one frame of s in its pool context and copies it onto the canvas. False if it could not: the canvas then
  // keeps the picture it had, and the frame is drawn again later.
  function paint(s /*: Instance */) /*: boolean */ {
    if (s.gone || s.failed || !s.ctx) return false;
    const [w, h] = sizeOf(s);
    if (w < 1 || h < 1) return false;
    if (!s.render || !s.pc || s.gen !== s.pc.gen || s.pc.lost) {
      const p = s.pending, pc = s.pc;
      if (p && pc && s.gen === pc.gen && !pc.lost && pc.programs.get(p.key) === p && !ready(pc, p)) return false; // still compiling
      if (!mountIn(s)) return false;
    }
    const pc = s.pc, gl = pc?.gl, render = s.render;
    if (!pc || !gl || pc.lost || gl.isContextLost() || !render) return false;
    const gen = pc.gen;
    let [at, run] = frameAt(s);
    const startedClock = run && !s.base;
    if (run) {
      if (!s.base) s.base = performance.now() - s.t * 1000;
      at = (performance.now() - s.base) / 1000;
      if (s.o.settleAt !== undefined && at >= s.o.settleAt) at = s.o.settleAt;
    }
    // Not drawn after all: nothing on the canvas changes, and a clock this frame started starts again next time.
    const giveUp = () => { if (startedClock) s.base = 0; return false; };
    const dead = () => s.gone || s.render !== render || pc.lost || pc.gen !== gen || gl.isContextLost();
    // The knobs first: the page's callback may dispose this effect, give it another runtime, or lose the context.
    const knobs = knobsAt(s, at);
    if (dead()) return giveUp();
    // The frame's size in the shared canvas: the canvas's own backing size (already within the budget, unless the
    // page sized it itself), and never more than the card or the shared canvas, as read back, can hold.
    let [rw, rh] = budget(w, h);
    const cap = Math.min(1, pc.max / rw, pc.max / rh);
    if (cap < 1) { rw = Math.max(1, Math.floor(rw * cap)); rh = Math.max(1, Math.floor(rh * cap)); }
    const [cw, ch] = room(pc, rw, rh);
    if (cw < 1 || ch < 1) return giveUp();
    if (cw < rw || ch < rh) { const f = Math.min(cw / rw, ch / rh); rw = Math.max(1, Math.floor(rw * f)); rh = Math.max(1, Math.floor(rh * f)); }
    if (s.sent !== s.o.image) upload(s);
    if (dead()) return giveUp();
    activate(s);
    s.shim.width = rw; s.shim.height = rh;
    // lengths in points: the runtime divides by the backing pixels per CSS pixel it really draws at
    // (exactly 1 when nothing was reduced, so a frame equals the bare runtime's)
    const box = s.o.fit ? Math.round(s.cssW * s.dpr) : w;
    s.scale = box > 0 ? rw / box : 1;
    s.drew = false;
    try {
      render(at, knobs);
    } catch (e) {
      console.error('[isomer] the effect failed to draw:', e);
      s.failed = true;
      finishFade(s);
      return giveUp();
    }
    if (!s.drew) { // a runtime that drew nothing shows nothing, not another effect's pixels
      gl.viewport(0, 0, rw, rh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      pc.state.set('clearColor', { fn: 'clearColor', args: [0, 0, 0, 0] });
      pc.state.delete('viewport');
      pc.current = null;
    }
    // A context lost while it drew holds no frame: copy nothing.
    if (dead()) return giveUp();
    // Resizing clears the canvas, so it happens here, in the same task as the frame that replaces it.
    if (s.canvas.width !== w) s.canvas.width = w;
    if (s.canvas.height !== h) s.canvas.height = h;
    const ctx = s.ctx;
    // A first frame drawn in view starts the fade; while it lasts the frame is copied at rising alpha.
    const now = performance.now();
    if (!s.pictured && !reduced?.matches && s.w.exact && s.w.sized && s.w.shown) s.fadeAt = now - FADE_LEAD_MS;
    const alpha = fadeAlpha(s, now);
    const copy = (to /*: CanvasRenderingContext2D */) => {
      if (rw === w && rh === h) to.drawImage(pc.canvas, 0, pc.canvas.height - h, w, h, 0, 0, w, h);
      else { to.imageSmoothingEnabled = true; to.imageSmoothingQuality = 'high'; to.drawImage(pc.canvas, 0, pc.canvas.height - rh, rw, rh, 0, 0, w, h); }
    };
    ctx.globalCompositeOperation = 'copy';
    copy(ctx);
    // While the fade lasts, the whole frame is kept before it is dimmed: for a still effect, the fade's next copies;
    // for any, the frame to put back whole if the effect stops for good mid-fade (finishFade).
    if (alpha < 1) {
      const f = s.fadeSrc ?? (s.fadeSrc = document.createElement('canvas'));
      if (f.width !== w) f.width = w;
      if (f.height !== h) f.height = h;
      const fx = f.getContext('2d');
      if (fx) { fx.globalCompositeOperation = 'copy'; fx.drawImage(s.canvas, 0, 0); } else s.fadeSrc = null;
      dim(ctx, w, h, alpha);
    } else s.fadeSrc = null;
    if (run && s.o.settleAt !== undefined && at >= s.o.settleAt) { s.running = false; s.base = 0; }
    s.t = at;
    s.rw = rw; s.rh = rh;
    // Lost between the check and the copy: what was copied may be empty, so the frame is drawn again once it is back.
    s.key = gl.isContextLost() ? '' : `${at}|${w}x${h}|${s.version}`;
    s.pictured = true;
    s.firstDraw = false;
    s.lastFrame = frame;
    s.lastDrawAt = performance.now();
    s.draws++;
    s.recent.push(s.lastDrawAt);
    if (s.recent.length > 240) s.recent.splice(0, s.recent.length - 240);
    return true;
  }

  // What s needs this frame: 0 nothing, else its rank (lower first).
  //   1 on screen with nothing on it yet   2 on screen, its picture is out of date   3 on screen and running
  //   4 within a screen: never drawn, or out of date   5 further away and never drawn
  function want(s /*: Instance */) /*: number */ {
    if (s.gone || s.failed || !s.ctx || !s.w.sized || !s.w.shown) return 0;
    const [w, h] = sizeOf(s);
    if (w < 1 || h < 1) return 0;
    const [at, run] = frameAt(s);
    if (s.w.visible && !s.pictured) return 1;
    // part way through a fade with no kept frame (it was running, and is not now): drawn again to carry it on
    if (!Number.isNaN(s.fadeAt) && !s.fadeSrc && !run && s.w.visible) return 2;
    if (run) return 3;
    if (s.key === `${at}|${w}x${h}|${s.version}`) return 0;
    if (s.w.visible) return 2;
    if (s.w.near || !s.pictured) return s.w.near ? 4 : 5;
    return 0;
  }

  let raf = 0, frame = 0, lastTick = 0, quota = Infinity, calm = 0, lastRuns = 0, lastMounts = 0, tooMany = Infinity, tooManyAt = -Infinity, raisedAt = -Infinity;
  const gaps /*: number[] */ = [];
  const late /*: boolean[] */ = [];
  let display = Infinity, stuck = 0;
  // When and why fewer effects were allowed to run per frame, for the by-hand measurements.
  const cuts /*: { frame: number; gaps: number[]; ran: number; interval: number }[] */ = [];
  // The slowest recent draws (over 4 ms of main-thread time), for the by-hand measurements.
  const slow /*: { id: string; ms: number; mount: boolean; frame: number }[] */ = [];
  let retireTimer /*: ReturnType<typeof setTimeout> | undefined */;
  function wake() { if (!raf && instances.size) raf = requestAnimationFrame(tick); }

  function centreDistance(s /*: Instance */) /*: number */ {
    const r = s.canvas.getBoundingClientRect();
    return Math.hypot(r.left + r.width / 2 - window.innerWidth / 2, r.top + r.height / 2 - window.innerHeight / 2);
  }

  function tick(now /*: number */) {
    raf = 0;
    frame++;
    const gap = lastTick ? now - lastTick : 0;
    lastTick = now;
    if (gap > 0 && gap < 1000) { gaps.push(gap); if (gaps.length > 120) gaps.shift(); }
    // The display's frame interval: the median gap of the pool's first frames, before anything is drawn, and after
    // that the lowest median of twenty gaps. (Animation frames come a little early and a little late in turn around
    // the real interval, so one gap says little and a median does not move for it.)
    if (gaps.length >= 5 && (display === Infinity || frame % 10 === 0)) {
      const sorted = gaps.slice(-20).sort((a, b) => a - b);
      display = Math.max(4, Math.min(display, sorted[sorted.length >> 1]));
    }
    // Until it is known, nothing is drawn: six frames, 50 ms at 120 Hz. Shaders on screen start compiling meanwhile,
    // in the background where the browser can, within this frame's share of time.
    if (display === Infinity) {
      const started = performance.now();
      for (const s of instances) {
        if (performance.now() - started > 4) break;
        if (!s.gone && !s.render && !s.failed && s.w.visible && s.ctx && !s.pending) mountIn(s);
      }
      raf = requestAnimationFrame(tick);
      return;
    }
    const interval = display;
    // Running effects share the frame. When frames keep coming late (three of the last six) while several ran,
    // fewer run per frame, each keeping its last frame between turns; one late frame alone (a pause for garbage
    // collection, say) changes nothing. Each quarter second of frames on time lets one more run. A number that made
    // frames late as soon as it was allowed is tried again only after five seconds on time (for thirty seconds).
    // late: beyond the interval and the few milliseconds either way animation frames always wander by
    // (A frame that mounted effects was slow for that, not for drawing: it does not count.)
    late.push(gap > interval + Math.max(3.5, interval * 0.2) && gap < 1000 && lastMounts === 0);
    if (late.length > 6) late.shift();
    // Still late with one effect a frame for a second: the display itself is slower than measured (the window moved
    // to another screen). Learn its interval again.
    stuck = lastRuns <= 1 && late.filter(Boolean).length >= 3 ? stuck + 1 : 0;
    if (stuck * interval > 1000) { const sorted = gaps.slice(-20).sort((a, b) => a - b); display = sorted[sorted.length >> 1]; stuck = 0; late.length = 0; }
    if (lastRuns > 1 && late.filter(Boolean).length >= 3) {
      calm = 0;
      late.length = 0;
      cuts.push({ frame, gaps: gaps.slice(-6).map((g) => +g.toFixed(1)), ran: lastRuns, interval: +interval.toFixed(2) });
      if (cuts.length > 20) cuts.shift();
      if (now - raisedAt < 1000) { tooMany = Math.min(tooMany, lastRuns); tooManyAt = now; }
      quota = Math.max(1, Math.floor(Math.min(quota, lastRuns) * 0.8));
    } else if (gap > 0 && gap <= interval * 1.25) {
      const wait = quota + 1 >= tooMany ? 5000 : 250;
      if (++calm * interval >= wait && quota !== Infinity) { calm = 0; quota++; raisedAt = now; }
    }
    if (now - tooManyAt > 30000) tooMany = Infinity;
    const list /*: [number, Instance][] */ = [];
    for (const s of instances) { updateRun(s); const r = want(s); if (r) list.push([r, s]); }
    const running = list.filter(([r]) => r === 3).length;
    if (quota !== Infinity && quota >= running) quota = Infinity;
    const contended = running > quota;
    if (contended) for (const [r, s] of list) if (r === 3) s.centre = centreDistance(s);
    list.sort((a, b) => a[0] - b[0] || (a[0] === 3 && contended ? a[1].lastFrame - b[1].lastFrame || a[1].centre - b[1].centre : 0) || a[1].seq - b[1].seq);
    const started = performance.now();
    const budget = Math.max(4, interval * 0.5); // main-thread time for this frame's mounts and first frames
    let runs = 0, mounts = 0;
    // A compile under way: effects off screen start theirs only once none is, one at a time.
    let compiling = false;
    for (const s of instances) if (!s.gone && s.pending && !s.pending.ready) compiling = true;
    for (const [rank, s] of list) {
      const spent = performance.now() - started;
      const fresh = !s.render || !s.pc || s.gen !== s.pc.gen || s.firstDraw;
      if (rank === 3 && runs >= quota) { s.skipped++; continue; }
      // First frames: on screen ones while this frame's time lasts, the rest a couple per frame, so a page of many
      // effects never stalls. With background compiling a mount that has to wait costs next to nothing.
      if (rank >= 4 && (spent > budget / 2 || (fresh && mounts > 1) || (compiling && !s.render && !s.pending))) continue;
      if (fresh && mounts > 0 && spent > budget) continue;
      const t0 = performance.now(), calls = mountCalls;
      if (paint(s) && rank === 3) runs++;
      if (s.pending && !s.pending.ready) compiling = true;
      const took = performance.now() - t0;
      if (took > 4) { slow.push({ id: s.canvas.id || s.canvas.parentElement?.id || String(s.seq), ms: +took.toFixed(1), mount: mountCalls > calls, frame }); if (slow.length > 50) slow.shift(); }
      if (mountCalls > calls || (fresh && took > 1)) mounts++; // a mount, or a first frame that cost something
    }
    // Fades of canvases not drawn this frame take their next step. Taken off screen part way, a fade waits; back on
    // screen its next copy is whole (it keeps time by the clock).
    let fading = false;
    for (const s of instances) {
      if (Number.isNaN(s.fadeAt) || s.gone) continue;
      if (s.w.visible && s.lastFrame !== frame) fadeStep(s);
      if (!Number.isNaN(s.fadeAt) && s.w.visible) fading = true;
    }
    lastRuns = runs;
    lastMounts = mounts;
    if (list.length || fading) raf = requestAnimationFrame(tick);
    if (frame % 60 === 0) retire();
    else if (!list.length) { clearTimeout(retireTimer); retireTimer = setTimeout(retire, RETIRE_MS); }
  }

  // Runtimes far from the viewport that have not drawn for a while are freed; their canvases keep their frames.
  function retire() {
    const now = performance.now();
    for (const s of instances) if (s.render && !s.w.near && now - s.lastDrawAt > RETIRE_MS) unmount(s);
    for (const pc of contexts) { trim(pc); shrink(pc); }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => { for (const s of instances) updateRun(s); wake(); });
    reduced?.addEventListener('change', () => { for (const s of instances) { s.version++; updateRun(s); } wake(); });
  }

  function add(canvas /*: HTMLCanvasElement */, options /*: PlayerOptions */, carried /*: number | undefined */) /*: Player */ {
    let ctx /*: CanvasRenderingContext2D | null */ = null;
    try { ctx = canvas.getContext('2d'); } catch {}
    if (!ctx) console.error('[isomer] this canvas cannot have a 2D context (it already has another kind), so the effect cannot draw on it');
    const s /*: Instance */ = {
      seq: ++seq, canvas, ctx, o: { ...options }, w: /*:: ( */ null /*:: as unknown as Watched) */, gone: false, version: 0, failed: false, pending: null, firstDraw: true,
      pc: null, gen: -1, render: null, free: null, vao: null, sticky: new Map(), unit: 0, drew: false, sent: undefined,
      shim: { width: 1, height: 1, getContext: () => null },
      t: carried ?? 0, base: 0, running: false,
      key: '', pictured: carried !== undefined, fadeAt: NaN, fadeSrc: null, lastFrame: 0, lastDrawAt: 0, draws: 0, recent: [], skipped: 0,
      cssW: 0, cssH: 0, dpr: 1, scale: 1, rw: 0, rh: 0, centre: 0, stop: () => {},
    };
    s.w = watchElement(canvas, () => { updateRun(s); wake(); });
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure(s)) : null;
    resize?.observe(canvas);
    let mq /*: MediaQueryList | null */ = null;
    const onDpr = () => { mq?.removeEventListener('change', onDpr); mq = window.matchMedia?.(`(resolution: ${window.devicePixelRatio}dppx)`) ?? null; mq?.addEventListener('change', onDpr); measure(s); };
    onDpr();
    const onWindow = () => measure(s);
    window.addEventListener('resize', onWindow);
    s.stop = () => { resize?.disconnect(); mq?.removeEventListener('change', onDpr); window.removeEventListener('resize', onWindow); unwatchElement(s.w); };
    instances.add(s);
    updateRun(s);
    wake();
    return {
      set(next) {
        if (s.gone) return;
        const remount = next.mount !== undefined && next.mount !== s.o.mount;
        Object.assign(s.o, next);
        s.version++;
        s.failed = false;
        if (remount) { unmount(s); s.pending = null; }
        updateRun(s);
        wake();
      },
      dispose() {
        if (s.gone) return;
        s.gone = true;
        finishFade(s);
        s.stop();
        unmount(s);
        s.pending = null;
        instances.delete(s);
        if (s.pc) { trim(s.pc); shrink(s.pc); }
      },
      clock: () => clockOf(s),
      shown: () => s.t,
    };
  }

  const stats = () => {
    const now = performance.now();
    return {
      managed,
      contexts: contexts.map((pc) => ({ lost: pc.lost, width: pc.canvas.width, height: pc.canvas.height, programs: pc.programs.size, programsInUse: [...pc.programs.values()].filter((e) => e.refs > 0).length, runtimes: pc.members })),
      quota,
      frame,
      slow: [...slow],
      cuts: [...cuts],
      surfaces: [...instances].map((s) => ({
        seq: s.seq, id: s.canvas.id || s.canvas.parentElement?.id || '', visible: s.w.visible, near: s.w.near, running: s.running,
        mounted: s.render !== null, pictured: s.pictured, fading: !Number.isNaN(s.fadeAt), draws: s.draws, skipped: s.skipped, width: s.canvas.width, height: s.canvas.height,
        fps: s.recent.filter((x) => now - x <= 1000).length,
      })),
    };
  };

  return { add, watchVisibility, stats, canvases: () => contexts.map((pc) => pc.canvas) };
}

function poolOf() /*: Pool */ {
  const page = /*:: ( */ globalThis /*:: as unknown as Record<string, Pool | undefined>) */;
  return (page[POOL_KEY] ??= createPool());
}

/** Starts an effect on a canvas through the page's pool. `carried`: the time a replaced player had on screen. */
export function startPlayer(canvas /*: HTMLCanvasElement */, options /*: PlayerOptions */, carried /*: number | undefined */ = undefined) /*: Player */ {
  return poolOf().add(canvas, options, carried);
}

/**
 * Tells `change` whether an element is on screen (within 64 px of the viewport, with a size, not hidden by CSS),
 * at once and whenever that changes. Returns the function that stops it.
 */
export function watchVisibility(el /*: Element */, change /*: (visible: boolean) => void */) /*: () => void */ {
  return poolOf().watchVisibility(el, change);
}
// ---- surfaces: end ----

/** One player per canvas: a second play() on the same canvas replaces the first. */
const players = new WeakMap();

/**
 * Runs an effect on a canvas. `mount` is the effect runtime's export. Options, all optional, all changeable later
 * with player.set():
 *   knobs                 the effect's settings (its DEFAULTS fill the rest), or a function of the clock time that
 *                         returns them, called for every frame drawn: the way to feed a pointer or any other input
 *   paused                stop the clock; the last frame stays
 *   time                  draw this one frame (seconds) and run no clock
 *   respectReducedMotion  draw posterTime once when the user prefers reduced motion (default true)
 *   posterTime            that frame, in seconds (default 0; the effect's spec names its own under poster.t)
 *   settleAt              a one-shot: the clock stops at this time and the frame stays
 *   clock                 false: the effect does not change with time, so draw posterTime once per change
 *   image                 image effects: the decoded image the shader reads, kept usable by the caller
 * Read at the start only:
 *   fit                   size the canvas backing store to its CSS box (default true). The canvas must be sized by CSS.
 *   preserveDrawingBuffer accepted for compatibility; the canvas is a 2D canvas and its frame is always readable
 *
 * Returns { set(options), dispose(options), t } where t is the clock now in seconds.
 */
export function play(canvas, mount, options = {}) {
  const previous = players.get(canvas);
  const carried = previous?.shown();
  previous?.player.dispose();
  const { preserveDrawingBuffer: _unused, ...rest } = options;
  const core = startPlayer(canvas, { knobs: {}, paused: false, time: undefined, respectReducedMotion: true, posterTime: 0,
    settleAt: undefined, clock: true, image: undefined, fit: true, ...rest, mount }, carried);
  let gone = false;
  const player = {
    /** Change any option. Knobs replace the earlier knobs. */
    set(next = {}) {
      if (gone) return;
      const { mount: _m, fit: _f, preserveDrawingBuffer: _p, ...changes } = next;
      core.set(changes);
    },
    /** Stops everything and frees what the runtime made. The canvas keeps its last frame. */
    dispose() {
      if (gone) return;
      gone = true;
      core.dispose();
      if (players.get(canvas)?.player === player) players.delete(canvas);
    },
    /** The clock now, in seconds. */
    get t() { return core.clock(); },
  };
  players.set(canvas, { player, shown: () => core.shown() });
  return player;
}
