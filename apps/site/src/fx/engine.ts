// One WebGL2 context renders every effect view on the page into an offscreen canvas, then copies the
// pixels into each view's own 2D canvas. Browsers drop the oldest context once about 16 are live (fewer on
// phones), so a catalog with one context per card breaks. Each effect's own generated runtime
// (public/fx/<name>/<name>.js, copied by scripts/sync-effects.mjs) runs here: mount() is handed a stand-in
// canvas whose getContext returns the shared context, wrapped so the `dpr` uniform (sizePts geometry) gets the
// view's real backing scale. Each runtime keeps its state in its own vertex array object.
//
// Views live in this document (a canvas) or in a demo host iframe (public/fx/<name>/frame.html), which runs
// the effect's hand-written demo.js over a 2D canvas and calls window.IsomerFx.attachFrame. A scene that draws its
// own DOM (Swing) runs its demo on its own runtime in that frame; nothing goes through the shared context.
//
// A view that cannot go live (its runtime does not load, its demo throws, or it sits on screen STALL_MS without a
// first frame) is reported, never left silently on its poster: data-fx-failed on its box with the reason, an
// `isomer: <name> cannot go live: <why>` console error, and failures(). apps/site/scripts/live-check.mjs reads them.
//
// Clocks. Every view keeps its own clock, and it only runs while the view is on screen: a plain view's clock is
// a number the loop advances, a demo's clock is its frame's (the frame hands it over: performance.now and
// animation frames pause and resume, and the engine can move it forward). A view that still exists and goes off
// screen is paused, clock included, and carries on from that moment when it comes back. A view that is removed (a
// catalogue card let go after the visitor leaves it, past the grid's grace) is gone with its clock: played again, it
// is a new view and starts from its poster moment, like the first time.
//
// Compute policy. A view is live (runs while on screen) or still. A still view that has never run stands on its
// poster moment: the effect at posterT, the demo's content as it first laid out, drawn once, its clock paused.
// Going live starts it from that moment (a demo's clock is moved forward to posterT first), so it never jumps.
// A view that ran and goes still stops where it is. The page's own design effects are live; catalog cards
// decide (src/fx/policy.ts). The effect page's Still frame reloads its demos standing on the poster moment, and
// lets them go from there.
//
// Bringing effects up (bringUp below). Only views that exist are brought up: a catalogue card has no view at all until
// a visitor plays it (EffectView onDemand), so a grid of cards is a grid of still pictures, and what compiles is what
// is on the page to be seen (the hero, the bands, an effect page's frames) or a card being played. In Chromium the GPU
// process's main thread also puts every frame on screen, and part of every WebGL compile runs there (13 ms median,
// 46 ms p90, up to 125 ms per effect on a first visit, even with KHR_parallel_shader_compile), while any status read
// before a compile is done makes it wait out the rest. A view already rests on its poster, so nothing here is ever
// needed at once:
//   - nothing compiles before the first screen is drawn (the document interactive, then two frames), and never
//     later than START_MS after the engine starts: the page's load event is not waited for, so one slow image, font
//     or script cannot hold every effect back;
//   - programs are issued one at a time, GAP_MS apart, at most two compiling during a scroll (MAX_IN_FLIGHT while
//     the page is still); the first screen, before any scroll, is issued together and goes live together;
//   - during a scroll views go live one at a time, GAP_MS apart, so the screen gets frames in between;
//   - views in view first, then views within a screen, then the rest once the page has been still for 400 ms;
//     while the page moves faster than FAST_PX_S nothing new compiles and no view goes live, and while it moves at
//     all an effect whose every view is still (on its poster) does not compile;
//   - THE RULE, where the browser has the parallel-compile extension (KHR_parallel_shader_compile): nothing that can
//     wait on the GPU is ever asked of a program before the extension has said it is done (COMPLETION_STATUS_KHR,
//     which never waits). No link or compile status, no info log, no
//     uniform or attribute lookup, no useProgram, no draw with it. A program that is not done is simply not used: its
//     view stays on its poster for as long as that takes (Vapour's shader takes 35 to 45 s to compile on Direct3D,
//     and one forced status read after 3 s froze the whole browser on Windows), and other views are not held up behind
//     it: a program compiling longer than STUCK_MS no longer holds a compiling slot. Once done, the effect's runtime
//     mounts, handed the finished program in place of the one it would compile. Without the extension there is no
//     answer that never waits, and no deadline stands in for one, so THE RULE cannot hold there and does not claim to:
//     programs are compiled one at a time, only while the page is still, only for a view that is to be seen, and the
//     first status read of each waits, synchronously, for that program's own compile. That is the one wait the engine
//     accepts, never more than one program's, and engine-check measures it. An effect whose shader sources cannot be read
//     (its runtime throws before them, or makes none) is never mounted to compile on its own: it fails, and its view
//     stays on its poster. (scripts/engine-check.mjs enforces this from the WebGL calls.)
//   - a program whose effect no view shows any more (the views were removed) is dropped.
//
// What those times are not. START_MS, STUCK_MS and "two frames" say when the engine asks, not when anything
// is on screen. Two frames are two animation-frame callbacks, not two painted frames of a finished layout: a font or
// image that arrives later can still move a card. No deadline ever forces a call that can wait: a deadline only stops
// a slow program from holding others up. On a slow or busy machine a card can stay on its poster longer than any of
// these numbers; they bound the engine's own waiting, not the browser's or the GPU's.
//
// The phone frame mirrors the browser frame: it shows the browser frame's moment and live inputs, and its demo's
// page copies the browser frame's page (text, attributes, the parts a demo changes), so a readout or a ring says
// the same on both. Its own demo lays out at the phone's width, draws its first frame and then never runs. A DOM scene
// (Swing) is copied the same way, its scene's elements only, so the phone keeps its own layout while Still frame,
// Replay, the time and a kick show in both frames at once.

export type Knobs = Record<string, string | number>;
type Snapshot = Map<string, { attrs: Record<string, string>; style: Record<string, string> }>;
export type PointerSpec = { x: string; y: string; range: 'unit' | 'signed' };

export type ViewOpts = {
  effect: string;
  knobs?: Knobs;
  inputs?: { name: string; default: number }[];
  posterT?: number;
  offset?: number;
  fixed?: number | null;
  maxDpr?: number;
  pointer?: PointerSpec | null;
  pointerHost?: HTMLElement | null;
  onClick?: () => void;
  // The demo host reports the height its content needs, in its own CSS pixels.
  onMeasure?: (h: number) => void;
  // Called once, after the first frame is on the view's canvas (the poster then crossfades away).
  onReady?: () => void;
  live?: boolean;
  // A scene that draws its own DOM (platforms.web.mount: dom): its demo runs on the real runtime in the frame,
  // nothing is drawn through the shared context, and the view is live once the scene has drawn.
  dom?: boolean;
  // A catalogue card's: when it stops it shows its poster again (it is played from its poster, and left to it).
  restOnPoster?: boolean;
};

// The frame's clock, handed over by frame.html: pause, resume, and move it forward by some milliseconds.
export type Gate = { pause: () => void; resume: () => void; seek?: (ms: number) => void };

export type View = {
  id: string;
  effect: string;
  knobs: Knobs;
  // The knobs its poster was captured with (the view's first): with any others, the poster is another picture.
  posterKnobs: string;
  restOnPoster: boolean;
  // A mirror whose demo clock is ahead of its source's: it waits (keepStep).
  ahead: boolean;
  inputNames: string[];
  rest: Knobs;
  input: Knobs;
  posterT: number;
  offset: number;
  fixed: number | null;
  maxDpr: number;
  pointer: PointerSpec | null;
  follow: boolean;
  target: [number, number];
  pos: [number, number];
  vel: [number, number];
  box: HTMLElement | null;
  canvas: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
  inFrame: boolean;
  // The demo frame's window and document, and the knobs its demo.js was handed (or last told about).
  win: Window | null;
  given: Knobs;
  // The time demo.js last rendered at, and the extra canvases it mounted (a settings list with a switch per row).
  demoT: number | null;
  clockOrigin: number;
  parent: View | null;
  children: View[];
  // Another view whose time and live inputs this one shows (the phone frame follows the browser frame).
  mirror: View | null;
  mirrorKeys: string[];
  // While mirroring: stops copying the source frame's page into this one.
  unlinkPage: (() => void) | null;
  visible: boolean;
  // Within a screen of the view: compiled next, so at a reading pace it is ready before it arrives.
  near: boolean;
  seen: boolean;
  live: boolean;
  // Has run its own clock (a still view that never has stands on its poster moment).
  started: boolean;
  // Move the demo's clock to posterT at its first frame (it went live before its demo had drawn).
  seekPending: boolean;
  // The next demo document plays from its own start (the visitor pressed Replay), not from the poster moment.
  fromStart: boolean;
  // A DOM scene's own root in its frame: a mirror copies the scene's state (its elements), not the frame's page.
  sceneRoot: Element | null;
  // A plain view's clock, in seconds.
  local: number;
  // Pixels per layout pixel its effect is drawn at, set by its view to its poster's (null: dprOf's own rule, and
  // supersample()): the effect is drawn on its poster's pixel grid and shrunk onto its canvas, on the screen's grid,
  // through a box filter, as the browser shrinks the poster image (gridOf(), draw()).
  density: number | null;
  // Its canvas's layout size, in CSS pixels of its own document (size()).
  cssW: number;
  cssH: number;
  ready: boolean;
  // Its live layer is what shows (data-live): from the first frame it drew after it started, pinned to the moment
  // it started at, so that frame is its poster (the poster is a capture of it: scripts/capture-posters.mjs). A view
  // that has not started never shows its live layer: its poster is its still frame.
  shown: boolean;
  // Allowed to start playing (the loop's pacing said so and its effect can draw); its clock runs only from then.
  cleared: boolean;
  // Called once, synchronously, at that first shown frame (the poster capture holds the clock there).
  onPinned?: () => void;
  // Its frame's fonts are in and its layout settled (link.settled): a mirror's demo runs until then, so what it reads
  // from its own layout (Glasscast's card rectangle) is its laid-out page's, not the page before its font arrived.
  settled: boolean;
  gate: Gate | null;
  gateOpen: boolean;
  scale: number;
  drawnKey: string;
  // Frames drawn into this view, for tests.
  draws: number;
  onClick?: () => void;
  onMeasure?: (h: number) => void;
  onReady?: () => void;
  cleanup: (() => void)[];
  dom: boolean;
  // Copies of this view's canvas its demo made before the effect could draw (render, then drawImage at once, as the
  // library allows): each with the moment and inputs it was rendered at, made once the effect can draw it.
  deferred: { t: number; inputs: Knobs; args: unknown[]; copy: () => void }[];
  // Anything a demo passes its render after the time and knobs (Breath's pointer trail), passed on to the effect.
  args: unknown[];
  // Its page at its first render, before it ran (snapshotOf): what a mirror keeps as its own (linkPage).
  initial: Snapshot | null;
  // A mirror's copy of the pixels its source's demo draws on its own canvases (linkPage), run each frame the source runs.
  copyPixels: (() => void) | null;
  // Why this view cannot go live (it keeps its poster), once known; see fail().
  failure: string | null;
  // Since when it has been on screen without going live (the stall watchdog).
  waitingSince: number | null;
};

// A view on screen this long without its first frame is reported as one that cannot go live.
export const STALL_MS = 10000;

type Runtime = {
  render: (t: number, k: Knobs, ...more: unknown[]) => void;
  vao: WebGLVertexArrayObject;
  program: WebGLProgram;
  shim: { width: number; height: number };
};

type Ticker = (t: number, dt: number) => void;

// An effect's runtime module.
type Mod = { mount: (c: unknown) => Runtime['render'] & { image?: (src: ImageBitmap) => void }; IMAGE?: { file: string }; loadImage?: (url: string) => Promise<ImageBitmap> };
// An effect whose program the engine has issued and is waiting on.
type Prep = { name: string; mod: Mod; program: WebGLProgram; shaders: Map<number, WebGLShader>; sources: Map<number, string>; at: number };

// Compiling at once: every card in view while the page is still (up to 8), otherwise 2.
const MAX_IN_FLIGHT = 8;
const GAP_MS = 34;
// Supersampling (supersample()): the density a view drawn smaller than its layout draws its effect at, at most SS_MAX
// times its own.
const SS_DENSITY = 2, SS_MAX = 4, SS_CANVAS = 2048;
// A view under a poster whose effect is drawn this many times its canvas's size or more is shrunk through a box filter
// (draw()): a card, a phone-sized window's frames; a frame shown near or above its poster's density is drawn as it is.
const BOX_FROM = 1.25;
// The first screen: a card whose runtime is ready waits up to this long for the rest of the screen's compiles, so
// they finish before the browser starts drawing the cards' pages (which slows them) and the screen goes live together.
const TOGETHER_MS = 300;
const FAST_PX_S = 1200;
// A program still compiling after this long stops holding a compiling slot (it is never forced: see THE RULE).
const STUCK_MS = 3000;
export const START_MS = 1500;
const STOP = Symbol('captured');

const isBrowser = typeof window !== 'undefined';
const errText = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e));
const query = isBrowser ? new URLSearchParams(location.search) : new URLSearchParams();
const REDUCED = isBrowser && matchMedia('(prefers-reduced-motion: reduce)').matches;
const QUERY_T = query.has('t') && Number.isFinite(parseFloat(query.get('t')!)) ? Math.max(0, parseFloat(query.get('t')!)) : null;
// Inputs that place content inside a demo's own layout; a mirror keeps its own.
const LAYOUT_INPUTS = new Set(['cardX', 'cardY', 'cardW', 'cardH', 'cornerRadius', 'image']);
// Elements a mirrored page never copies: the canvases are each frame's own, and so is the host's script.

class Engine {
  readonly frozenT = QUERY_T;
  readonly reduced = REDUCED;
  // The page clock, and a hold on every view at one moment.
  // Hold each view on its first shown frame (scripts/capture-posters.mjs, poster-check): it stops there.
  holdOnShow = false;
  clock = { start: isBrowser ? performance.now() : 0, scrub: null as number | null };
  views: View[] = [];
  failed = false;
  // With reduced motion the page clock stands on the main effect's poster moment.
  pagePoster: number | null = null;
  // For tests and the idle measurement: frames drawn, time spent drawing, when the last one was.
  stats = { draws: 0, drawMs: 0, lastDraw: 0, contextsLost: 0 };
  private gl: WebGL2RenderingContext | null = null;
  private glCanvas: HTMLCanvasElement | null = null;
  // The context is lost (a GPU reset): nothing draws, no context is made, until the same one is restored.
  private lost = false;
  // Bumped on every loss, so a runtime still loading from before it is dropped.
  private generation = 0;
  // queued: wanted, nothing done yet; loading: its module is being fetched or its program is compiling.
  private runtimes = new Map<string, Runtime | 'queued' | 'loading' | 'failed'>();
  private mods = new Map<string, Mod | 'loading' | 'failed'>();
  private inFlight: Prep[] = [];
  private interactive = false;
  // Nothing that costs the GPU process (an issue, a card going live) before this moment.
  private quietUntil = 0;
  private lastScroll = -1e9;
  private firstReadyAt: number | null = null;
  private scrolls: [number, number][] = [];
  private scrollSpeed = 0;
  private parallel: number | null = null;
  // For tests: what the engine issued and when (page clock), and when each effect went live.
  log = { issued: [] as [string, number, string][], mounted: [] as [string, number][], live: [] as [string, number][] };
  private tickers = new Set<Ticker>();
  private seq = 0;
  private running = false;
  private last = 0;
  private scaleNow = 1;
  private io: IntersectionObserver | null = null;
  private nearIo: IntersectionObserver | null = null;
  private ro: ResizeObserver | null = null;

  get frozen(): boolean {
    return this.frozenT !== null || this.reduced;
  }

  now(): number {
    if (this.frozenT !== null) return this.frozenT;
    if (this.clock.scrub !== null) return this.clock.scrub;
    if (this.reduced) return this.pagePoster ?? 0;
    return (performance.now() - this.clock.start) / 1000;
  }

  // The view whose moment and live inputs this one shows: its mirror, or for an extra canvas of a mirrored view,
  // the source's canvas at the same place. Not for a mirrored demo page: the phone frame's demo is its own instance,
  // on the browser frame's clock (gateWants) and with the visitor's input replayed into it (linkEvents), drawn with
  // its own moment and inputs, so it is its own phone layout at every frame. Only a DOM scene (Swing) shows its
  // source's moment, its scene copied (linkPage).
  sourceOf(v: View): View | null {
    const r = v.parent ?? v;
    if (r.mirror && r.inFrame && !r.dom) return null;
    if (v.mirror) return v.mirror;
    const m = v.parent?.mirror;
    return m ? m.children[v.parent!.children.indexOf(v)] ?? null : null;
  }

  // The moment a view shows right now. A demo view shows the time its demo.js last rendered (the demo keeps
  // its own clock: a spring started by a click, a press it scripts); a plain view shows its own clock; a view
  // that has never run shows its poster moment; a mirror shows whatever the view it follows shows.
  timeOf(v: View): number {
    const src = this.sourceOf(v);
    if (src) return this.timeOf(src);
    if (v.fixed !== null) return v.fixed;
    if (this.frozenT !== null) return v.demoT ?? this.frozenT + v.offset;
    if (this.clock.scrub !== null) return this.clock.scrub;
    if (this.reduced) return v.demoT ?? v.posterT;
    const r = v.parent ?? v;
    if (!r.started || (r.seekPending && r.inFrame)) return v.posterT;
    if (v.inFrame) return v.demoT ?? v.posterT;
    return v.local;
  }

  // Whether a view's clock runs: on screen (its own or a mirror's), live, and started. A mirror never runs its
  // own clock; it shows its source's.
  isRunning(v: View): boolean {
    const r = v.parent ?? v;
    const src = this.sourceOf(r);
    if (src) return this.isRunning(src) && r.visible;
    return !this.frozen && this.clock.scrub === null && r.live && r.started && (r.shown || r.cleared) && this.onScreen(r);
  }

  // The first screen is interactive: compiling may start.
  ready() {
    this.interactive = true;
    this.ensureLoop();
  }

  // How fast the page is scrolling: the distance over its last 250 ms of scroll events (one late frame does not
  // make a reading pace look like a fling, nor the reverse).
  scrolled() {
    const now = performance.now();
    this.scrolls.push([now, scrollY]);
    while (this.scrolls.length > 2 && now - this.scrolls[0][0] > 250) this.scrolls.shift();
    const [t0, y0] = this.scrolls[0];
    if (now - t0 >= 50) this.scrollSpeed = (Math.abs(scrollY - y0) * 1000) / (now - t0);
    else if (now - this.lastScroll > 250) this.scrollSpeed = 0;
    this.lastScroll = now;
  }

  hold(t: number) {
    this.clock.scrub = t;
    this.invalidate();
  }

  release() {
    const t = this.clock.scrub;
    this.clock.scrub = null;
    if (t !== null) this.clock.start = performance.now() - t * 1000;
    this.invalidate();
  }

  onTick(fn: Ticker): () => void {
    this.tickers.add(fn);
    this.ensureLoop();
    return () => this.tickers.delete(fn);
  }

  invalidate() {
    for (const v of this.views) v.drawnKey = '';
  }

  // ------------------------------------------------------------ views
  addView(opts: ViewOpts): View {
    const inputs = opts.inputs ?? [];
    const rest: Knobs = Object.fromEntries(inputs.map((i) => [i.name, i.default]));
    const live = opts.live ?? true;
    const v: View = {
      id: `v${++this.seq}`,
      effect: opts.effect,
      knobs: { ...(opts.knobs ?? {}) },
      posterKnobs: JSON.stringify(opts.knobs ?? {}),
      restOnPoster: !!opts.restOnPoster,
      ahead: false,
      inputNames: inputs.map((i) => i.name),
      rest,
      input: { ...rest },
      posterT: opts.posterT ?? 2,
      offset: opts.offset ?? 0,
      fixed: opts.fixed ?? null,
      maxDpr: opts.maxDpr ?? 1.5,
      pointer: opts.pointer ?? null,
      follow: true,
      target: [0, 0],
      pos: [0, 0],
      vel: [0, 0],
      box: null,
      canvas: null,
      ctx: null,
      inFrame: false,
      win: null,
      given: {},
      demoT: null,
      clockOrigin: 0,
      parent: null,
      children: [],
      mirror: null,
      mirrorKeys: [],
      unlinkPage: null,
      visible: false,
      near: false,
      seen: false,
      live,
      started: live,
      seekPending: false,
      fromStart: false,
      sceneRoot: null,
      local: opts.offset ?? 0,
      ready: false,
      shown: false,
      cleared: false,
      settled: false,
      gate: null,
      gateOpen: true,
      scale: 1,
      drawnKey: '',
      density: null,
      cssW: 0,
      cssH: 0,
      draws: 0,
      onClick: opts.onClick,
      onMeasure: opts.onMeasure,
      onReady: opts.onReady,
      cleanup: [],
      dom: !!opts.dom,
      deferred: [],
      args: [],
      initial: null,
      copyPixels: null,
      failure: null,
      waitingSince: null,
    };
    if (v.pointer) {
      const [x, y] = [Number(rest[v.pointer.x] ?? 0), Number(rest[v.pointer.y] ?? 0)];
      v.target = [x, y];
      v.pos = [x, y];
    }
    if (opts.pointerHost && v.pointer) this.bindPointer(v, opts.pointerHost);
    this.views.push(v);
    if (!v.dom) {
      this.want(v.effect);
      if (this.runtimes.get(v.effect) === 'failed') this.fail(v, 'its runtime did not load');
    }
    this.ensureLoop();
    return v;
  }

  // A view that cannot go live says so, once: on its box (data-fx-failed, which the site's checks read), in the
  // console, and in failures(). It stays on its poster.
  fail(v: View, why: string) {
    const r = v.parent ?? v;
    if (r.failure) return;
    r.failure = why;
    this.markFailed(r);
    console.error(`isomer: ${r.effect} cannot go live: ${why}`);
  }

  private failAll(name: string, why: string) {
    for (const v of this.views) if (v.effect === name) this.fail(v, why);
  }

  // What a view that has not drawn yet is waiting on. gpu: its program, which the GPU has not finished compiling (the
  // engine never asks before it has: THE RULE), so the wait has no bound and is no fault of the engine's; anything else
  // that lasts is.
  waitingOn(v: View): { on: string; gpu: boolean } {
    const rt = this.runtimes.get(v.effect), m = this.mods.get(v.effect);
    const p = this.inFlight.find((x) => x.name === v.effect);
    if (v.dom) return { on: 'its scene to draw', gpu: false };
    if (m === 'loading') return { on: 'its runtime module (still loading)', gpu: false };
    if (p) return { on: `its shader program (compiling for ${((performance.now() - p.at) / 1000).toFixed(1)} s; the GPU has not said it is done)`, gpu: true };
    if (rt === 'queued') return { on: `its turn to compile (queued; ${this.inFlight.length} compiling)`, gpu: false };
    if (rt === 'loading') return { on: 'its runtime starting', gpu: false };
    if (rt === undefined) return { on: 'its effect being wanted (no runtime entry)', gpu: false };
    if (v.inFrame && !v.win) return { on: 'its demo page (not attached yet)', gpu: false };
    if (v.inFrame && v.demoT === null) return { on: "its demo's first render", gpu: false };
    // (a first frame it could not draw: no canvas of real size, or the context lost)
    return { on: `its first frame (canvas ${v.canvas ? `${v.canvas.width}x${v.canvas.height}` : 'none'}, ${v.ctx ? '2d context' : 'no 2d context'}, ${this.gl && !this.lost ? 'shared context up' : 'shared context lost'}, demo at ${v.demoT}, ${v.draws} draws, cleared ${v.cleared}, settled ${v.settled})`, gpu: false };
  }

  failures(): { effect: string; view: string; why: string }[] {
    return this.views.filter((v) => v.failure).map((v) => ({ effect: v.effect, view: v.id, why: v.failure! }));
  }

  private markFailed(v: View) {
    if (v.failure) (v.box?.closest('.fxv') as HTMLElement | null)?.setAttribute('data-fx-failed', v.failure);
  }

  private markReady(v: View, ms: number) {
    if (v.ready) return;
    v.ready = true;
    if (!v.parent) { this.quietUntil = ms + GAP_MS; this.log.live.push([v.effect, ms]); }
    const box = v.box?.closest('.fxv') as HTMLElement | null | undefined;
    box?.setAttribute('data-ready', '');
    // It went live after all (its frame reloaded, its context came back): no longer reported.
    if (v.failure) { v.failure = null; box?.removeAttribute('data-fx-failed'); }
    v.onReady?.();
  }

  // The view's live layer shows from now (its poster leaves): the first frame it drew after starting is on screen.
  private markLive(v: View, ms: number) {
    if (v.shown) return;
    this.markReady(v, ms);
    v.shown = true;
    if (!v.parent) this.quietUntil = ms + GAP_MS;
    const box = v.box?.closest('.fxv') as HTMLElement | null | undefined;
    // A demo page shows two frames after its first drawn frame, not on it: the browser draws a page it has just made in
    // parts, and WebKit put the canvas on screen a frame before the page's text (a new demo page under its poster, its
    // words missing for a frame when the poster left at once). Its live layer is on screen under the poster meanwhile.
    if (v.inFrame && !v.parent) requestAnimationFrame(() => requestAnimationFrame(() => { if (v.shown && this.views.includes(v)) box?.setAttribute('data-live', ''); }));
    else box?.setAttribute('data-live', '');
    // The poster capture and the checks hold a view right here, on the frame its poster is (holdOnShow).
    // (held, it stays shown: it is not a card the visitor left)
    if (this.holdOnShow && !v.parent) this.setLive(v, false, false);
    v.onPinned?.();
  }

  private unshow(v: View) {
    v.shown = false;
    v.cleared = false;
    (v.box?.closest('.fxv') as HTMLElement | null | undefined)?.removeAttribute('data-live');
  }

  removeView(v: View) {
    for (const c of v.children) this.removeView(c);
    v.children = [];
    for (const fn of v.cleanup) fn();
    v.cleanup = [];
    v.unlinkPage?.();
    v.unlinkPage = null;
    if (v.box && !v.parent) { this.io?.unobserve(v.box); this.nearIo?.unobserve(v.box); this.ro?.unobserve(v.box); }
    for (const m of this.views) if (m.mirror === v) { m.unlinkPage?.(); m.unlinkPage = null; m.mirror = null; }
    this.views = this.views.filter((x) => x !== v);
  }

  // Live or still. A view that has never run starts from its poster moment; one that ran stops where it is.
  // (rest: false keeps a stopped view's picture on screen, for the checks' hold; otherwise a catalogue card stopped is
  // its poster again)
  setLive(v: View, live: boolean, rest = true) {
    if (v.live === live) return;
    v.live = live;
    // a card left by the visitor shows its poster again; played again, it shows once it has drawn (where it stopped)
    if (!live && rest && v.restOnPoster && v.shown) this.unshow(v);
    if (live && !v.started) this.start(v);
    v.drawnKey = '';
    this.syncGate(v);
  }

  // Start a view's clock from its poster moment: a plain view's clock is set there; a demo's frame clock is moved
  // forward from the moment it drew to posterT (forward only, so the demo's own dt never goes backwards).
  private start(v: View) {
    v.started = true;
    if (!v.inFrame) { v.local = v.posterT; return; }
    // Its clock is moved on to posterT as it is cleared to show (moveToPoster), from its latest render.
    v.seekPending = true;
  }

  // A demo's clock moved on to posterT, from the moment it last rendered (its frame: seek), just before it may show:
  // its first shown frame is then exactly the poster moment, whenever the demo itself started its timeline (Eulercoin
  // starts it once its font is in, which can be after its first frame).
  private moveToPoster(v: View) {
    if (!v.seekPending) return;
    v.seekPending = false;
    const ahead = v.posterT - (v.demoT ?? 0);
    if (ahead > 0) { v.gate?.seek?.(ahead * 1000); v.demoT = v.posterT; }
  }

  // Show another view's moment and live inputs (pointer, tilt, press), with its own layout, and copy its page.
  setMirror(v: View, source: View | null) {
    if (v.mirror === source) return;
    v.unlinkPage?.();
    v.unlinkPage = null;
    v.mirror = source;
    v.mirrorKeys = source ? source.inputNames.filter((n) => !LAYOUT_INPUTS.has(n)) : [];
    v.drawnKey = '';
    this.linkPage(v);
    this.syncGate(v);
  }

  // A canvas in this document. `box` is the element whose size and visibility the view follows.
  attachCanvas(v: View, canvas: HTMLCanvasElement, box: HTMLElement = canvas) {
    v.canvas = canvas;
    v.ctx = canvas.getContext('2d');
    v.inFrame = false;
    this.observe(v, box);
  }

  // The iframe element of a demo host, before its document loads. Its size and visibility drive the view.
  attachHostElement(v: View, iframe: HTMLIFrameElement) {
    v.inFrame = true;
    this.observe(v, iframe);
  }

  // Called by frame.html inside the iframe. Returns what demo.js needs.
  attachFrame(id: string, win: Window, canvas: HTMLCanvasElement) {
    const v = this.views.find((x) => x.id === id);
    if (!v) return null;
    for (const c of v.children) this.removeView(c);
    v.children = [];
    // A fresh demo document: a still view stands on its poster moment again; a live one runs (from that moment).
    v.demoT = null;
    v.gate = null;
    v.gateOpen = true;
    v.started = v.live;
    v.initial = null;
    v.deferred = [];
    v.settled = false;
    this.unshow(v);
    // A live view starts from the poster moment, as a still one does when it starts (start()): its poster shows that
    // moment, so the crossfade from poster to live shows the same frame. Replay plays from the start; a frozen page
    // (?t=, reduced motion) stands on its own moment.
    v.seekPending = v.live && !v.fromStart && this.frozenT === null && !this.reduced;
    v.fromStart = false;
    v.win = win;
    // The host binds its native frame source immediately after attachFrame.
    // Give both stage documents the parent's frame, in their own time origins.
    // Never run callbacks for a replaced document (Replay) or a removed stage.
    if (!v.dom && v.box?.closest('[data-stage]')) {
      const offset = performance.timeOrigin - win.performance.timeOrigin;
      win.requestAnimationFrame = (cb) => requestAnimationFrame((ts) => {
        if (v.canvas === canvas && canvas.isConnected && v.box?.isConnected) cb(ts + offset);
      });
      // (and its cancel: the ids are now the parent's, and a demo that stops its loop, as on a change to reduced
      // motion, would otherwise cancel nothing and run two loops)
      win.cancelAnimationFrame = (id) => cancelAnimationFrame(id);
    }
    v.canvas = canvas;
    v.ctx = canvas.getContext('2d');
    v.given = { ...v.knobs };
    for (const m of [v, ...this.views.filter((x) => x.mirror === v)]) { m.unlinkPage?.(); m.unlinkPage = null; }
    this.size(v);
    const resize = () => this.size(v);
    win.addEventListener('resize', resize);
    v.cleanup.push(() => win.removeEventListener('resize', resize));
    const frozen = this.frozenT !== null ? this.frozenT + v.offset : this.reduced ? v.posterT : null;
    // demo.js calls render(t, knobs). Kept: its time, and everything it passes that is not a knob (pointer, tilt,
    // a card's rectangle). Knobs always come from the knob panel, whatever value the demo still holds for them.
    // It may also call render.dispose() as it unloads; the shared context is the page's, so that frees nothing.
    // It draws at once, as the library's render does: a demo may read its canvas straight after (Washi copies the
    // sheet into the two sheets under it; seven demos copy their last frame for an attract-loop wipe). Drawing a
    // frame later left those copies blank or stale. Before the effect can draw (still compiling), a copy waits for
    // it: deferCopy below. Whether the view counts as live (its poster leaves) is still the loop's decision.
    const shim = (view: View) => Object.assign((t: number, k: Knobs = {}, ...more: unknown[]) => {
      const first = view.demoT === null;
      if (Number.isFinite(t)) view.demoT = t;
      view.args = more;
      if (view.follow) for (const [n, val] of Object.entries(k)) if (!(n in view.knobs)) view.input[n] = val;
      view.drawnKey = '';
      for (const m of this.views) if (this.sourceOf(m) === view) m.drawnKey = '';
      if (first && view === v) this.firstFrame(v);
      this.drawNow(view);
    }, { dispose: () => {} });
    const viewOf = (c: HTMLCanvasElement) => (c === v.canvas ? v : v.children.find((x) => x.canvas === c) ?? null);
    return {
      knobs: { ...v.given },
      t: v.fixed ?? frozen,
      dpr: () => this.dprOf(v),
      render: shim(v),
      // The frame hands over its clock: paused while the view is off screen or standing still.
      gate: (g: Gate) => { v.gate = g; v.gateOpen = true; this.syncGate(v); },
      // A demo that mounts more canvases (one per row) gets them drawn through this same context.
      extra: (c: HTMLCanvasElement) => {
        const child = this.addView({ effect: v.effect, knobs: v.knobs, posterT: v.posterT, maxDpr: v.maxDpr });
        child.parent = v;
        child.inFrame = true;
        child.box = v.box;
        child.canvas = c;
        child.ctx = c.getContext('2d');
        v.children.push(child);
        return shim(child);
      },
      click: () => v.onClick?.(),
      measure: (h: number) => v.onMeasure?.(h),
      fail: (e: unknown) => this.fail(v, `its demo threw: ${errText(e)}`),
      // For a DOM scene's host: the poster moment, and whether the view has started its clock (a still view that
      // has not stands on its poster moment).
      posterT: v.posterT,
      started: () => v.started,
      sceneRoot: (el: Element) => { v.sceneRoot = el; },
      snapshot: () => { v.initial = this.snapshotOf(v); },
      // Whether it shows yet: its frame lets no input reach the demo before (its first shown frame is its poster).
      shown: () => v.shown,
      settled: () => { v.settled = true; this.syncGate(v); },
      // The frame's first frame after its clock was moved or resumed (pinned to that moment) has been drawn.
      pinned: () => {
        if (v.shown || !v.cleared || !v.live || !v.started) return;
        this.markLive(v, performance.now());
      },
      // For the frame's drawImage: whether this canvas of the demo's shows what the demo last rendered, and if not
      // (the effect cannot draw yet), a copy to make once it can, of the moment it was rendered at.
      drawn: (c: HTMLCanvasElement) => { const x = viewOf(c); return !x || x.drawnKey === this.keyOf(x); },
      deferCopy: (c: HTMLCanvasElement, copy: () => void) => {
        const x = viewOf(c);
        if (!x) { copy(); return; }
        x.deferred.push({ t: this.timeOf(x), inputs: { ...this.inputsOf(x) }, args: x.args, copy });
      },
    };
  }

  // A demo's first frame: a view that went live before it drew now moves its clock to posterT; its page can now
  // be copied into its mirrors (or copied from its source), since the demo has built it.
  private firstFrame(v: View) {
    // (a DOM scene's host takes it as the scene is built, before its first pose: link.snapshot)
    v.clockOrigin = v.win!.performance.now();
    v.initial ??= this.snapshotOf(v);
    this.syncGate(v);
    this.linkPage(v);
    for (const m of this.views) if (m.mirror === v) this.linkPage(m);
  }

  setKnobs(v: View, knobs: Knobs) {
    v.knobs = { ...knobs };
    v.drawnKey = '';
    for (const c of v.children) this.setKnobs(c, knobs);
    // Tell the demo, so content it built from a knob (a ring sized to the diameter) follows it too.
    if (v.win && !v.parent && JSON.stringify(v.given) !== JSON.stringify(knobs)) {
      v.given = { ...knobs };
      try { v.win.dispatchEvent(new CustomEvent('isomer:knobs', { detail: { ...knobs } })); } catch {}
    }
  }

  setFollow(v: View, follow: boolean) {
    v.follow = follow;
    if (!follow) { v.input = { ...v.rest }; v.target = [Number(v.rest[v.pointer?.x ?? ''] ?? 0), Number(v.rest[v.pointer?.y ?? ''] ?? 0)]; }
    v.drawnKey = '';
  }

  // Recompute every view's backing size (after a scale wrapper changed, a resize).
  resizeAll() {
    for (const v of this.views) this.size(v);
  }

  // At least one pixel of the view's box on the screen itself, now.
  private onScreenNow(v: View): boolean {
    const r = v.box?.getBoundingClientRect();
    return !!r && r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  }

  private onScreen(s: View): boolean {
    return s.visible || this.views.some((m) => m.mirror === s && m.visible);
  }

  // A demo frame's clock runs while its view is on screen and either has not drawn its first frame yet, or runs.
  // A mirror's never does after its first frame: it shows its source's moment and copies its source's page.
  private gateWants(v: View): boolean {
    if (!this.onScreen(v)) return false;
    // A mirrored DOM scene never runs at all, not even before its first frame: its letters are only ever the
    // source's, copied (linkPage). Run, even for a frame or two, it would move them on its own after the copy.
    if (v.dom && v.mirror) return false;
    if (v.demoT === null) return true;
    if (this.frozen || this.clock.scrub !== null) return false;
    // Its clock runs only once it may show (cleared): the first frame after that is pinned to the moment it stood on.
    // A mirrored demo (the phone frame) runs as its source does: from its own first shown frame, while the browser
    // frame's runs (Still frame, off screen, Replay apply to both).
    const s = v.mirror;
    if (s && !v.shown) return v.live && v.started && v.cleared;
    if (s) return v.live && v.started && s.live && s.started && (s.shown || s.cleared) && this.onScreen(s) && !!s.gateOpen && !v.ahead;
    return v.live && v.started && (v.shown || v.cleared);
  }

  // A mirrored demo (not a DOM scene, which copies its source's page) runs its own copy of the demo: its timers and
  // its own moments (Embers' heart that fills and empties by itself) keep step with the browser frame's only if its
  // clock does. Each frame, once both show: behind the source's clock, it is moved on (its timers due by then fire);
  // ahead, it waits (ahead: its gate stays shut) until the source has caught up. After Replay the two documents load
  // at different times; this brings them back to one clock.
  private keepStep(m: View) {
    const s = m.mirror;
    if (!s || m.dom || !m.shown || !s.shown || !m.gate?.seek) { m.ahead = false; return; }
    let d: number;
    try { d = (s.win!.performance.now() - s.clockOrigin) - (m.win!.performance.now() - m.clockOrigin); } catch { return; }
    if (d > 30) { m.gate.seek(d); m.ahead = false; }
    else m.ahead = d < -30;
  }

  private syncGate(v: View) {
    if (v.gate) {
      const open = this.gateWants(v);
      if (open !== v.gateOpen) {
        v.gateOpen = open;
        if (open) v.gate.resume(); else v.gate.pause();
      }
    }
    for (const m of this.views) if (m.mirror === v && m !== v) this.syncGate(m);
  }

  // ------------------------------------------------------------ the mirrored page
  // The phone frame's demo page copies the browser frame's: text, attributes and any part the demo rebuilt,
  // matched by position. Canvases and scripts are each frame's own. Both demos must have drawn (built their page).
  // The phone frame's page follows the browser frame's, by one rule: everything that the browser frame's demo changes
  // is copied (text, attributes, inline styles, canvases' styles and the pixels of canvases the demo draws itself),
  // except what the phone's own demo set differently from the start because its frame is a different size: an
  // attribute or style property whose first-frame value differs between the two (snapshotOf, taken at each frame's
  // first render, before either has run). So Swing keeps its own --fit, Shimmer its own text scale, and both fade
  // the loading canvas together. Canvases the engine draws (the view's own and its extras) are drawn for the phone at
  // the browser frame's moment; script, iframe and video are never copied.
  private linkPage(m: View) {
    const s = m.mirror;
    if (!s || m.unlinkPage || !m.win || !s.win || m.demoT === null || s.demoT === null) return;
    if (!m.dom) { this.linkEvents(m); this.linkState(m); return; }
    let src: HTMLElement, dst: HTMLElement;
    try { src = (m.dom ? s.sceneRoot : s.win.document.body) as HTMLElement; dst = (m.dom ? m.sceneRoot : m.win.document.body) as HTMLElement; } catch { return; }
    if (!src || !dst) return;
    // What the phone keeps: path|attribute and path|style property that differed at the first frame.
    const mine = new Set<string>();
    const a0 = s.initial, b0 = m.initial;
    if (a0 && b0) for (const [path, x] of b0) {
      const y = a0.get(path);
      if (!y) continue;
      for (const k of new Set([...Object.keys(x.attrs), ...Object.keys(y.attrs)])) if (x.attrs[k] !== y.attrs[k]) mine.add(`${path}|@${k}`);
      for (const k of new Set([...Object.keys(x.style), ...Object.keys(y.style)])) if (x.style[k] !== y.style[k]) mine.add(`${path}|${k}`);
    }
    const engineDrawn = (c: Element) => c === m.canvas || m.children.some((x) => x.canvas === c);
    const skipTag = (t: string) => t === 'SCRIPT' || t === 'IFRAME' || t === 'VIDEO';
    const hasOwn = (n: Node) => n.nodeType === 1 && (skipTag((n as Element).tagName) || (n as Element).tagName === 'CANVAS' || !!(n as Element).querySelector('canvas,script,iframe,video'));
    const pathOf = (n: Node, root: Node): number[] | null => {
      const p: number[] = [];
      for (let x: Node | null = n; x !== root; x = x.parentNode) {
        if (!x || !x.parentNode) return null;
        p.unshift(Array.prototype.indexOf.call(x.parentNode.childNodes, x));
      }
      return p;
    };
    const at = (p: number[]): Node | null => { let x: Node | null = dst; for (const i of p) { x = x?.childNodes[i] ?? null; if (!x) return null; } return x; };
    const sync = (a: Node, b: Node, path: string) => {
      if (a.nodeType === 3 || a.nodeType === 8) { if (b.nodeType === a.nodeType && b.nodeValue !== a.nodeValue) b.nodeValue = a.nodeValue; return; }
      if (a.nodeType !== 1 || b.nodeType !== 1) return;
      const ea = a as HTMLElement, eb = b as HTMLElement;
      if (ea.tagName !== eb.tagName || skipTag(ea.tagName)) return;
      for (const at of [...eb.attributes]) if (at.name !== 'style' && !ea.hasAttribute(at.name) && !mine.has(`${path}|@${at.name}`)) eb.removeAttribute(at.name);
      for (const at of [...ea.attributes]) {
        if (at.name === 'style' || mine.has(`${path}|@${at.name}`)) continue;
        if (eb.getAttribute(at.name) !== at.value) eb.setAttribute(at.name, at.value);
      }
      const sa = ea.style, sb = eb.style;
      if (sa && sb) {
        for (let i = sb.length - 1; i >= 0; i--) { const k = sb[i]; if (!mine.has(`${path}|${k}`) && !sa.getPropertyValue(k)) sb.removeProperty(k); }
        for (let i = 0; i < sa.length; i++) {
          const k = sa[i];
          if (mine.has(`${path}|${k}`)) continue;
          const v = sa.getPropertyValue(k), pr = sa.getPropertyPriority(k);
          if (sb.getPropertyValue(k) !== v || sb.getPropertyPriority(k) !== pr) sb.setProperty(k, v, pr);
        }
      }
      if (ea.tagName === 'CANVAS') return;
      const ka = a.childNodes, kb = b.childNodes;
      if (ka.length !== kb.length) {
        // The demo rebuilt this part: take the source's copy, unless it holds this frame's own canvas.
        if (![...kb].some(hasOwn) && ![...ka].some(hasOwn)) { (eb as Element).replaceChildren(...[...ka].map((n) => b.ownerDocument!.importNode(n, true))); }
        return;
      }
      for (let i = 0; i < ka.length; i++) sync(ka[i], kb[i], `${path}/${i}`);
    };
    // The pixels of the canvases the demo draws itself (Washi's sheets, an attract loop's wipe), scaled to the phone's.
    const pixels = () => {
      const ca = [...src.querySelectorAll('canvas')], cb = [...dst.querySelectorAll('canvas')];
      if (ca.length !== cb.length) return;
      for (let i = 0; i < ca.length; i++) {
        const x = ca[i] as HTMLCanvasElement, y = cb[i] as HTMLCanvasElement;
        if (engineDrawn(y) || x === s.canvas || s.children.some((c) => c.canvas === x) || !x.width || !x.height || !y.width || !y.height) continue;
        const g = y.getContext('2d');
        if (!g) continue;
        try { g.globalCompositeOperation = 'copy'; g.drawImage(x, 0, 0, y.width, y.height); } catch {}
      }
    };
    try { sync(src, dst, ''); pixels(); } catch {}
    const MO = (s.win as Window & typeof globalThis).MutationObserver;
    const mo = new MO((records) => {
      const done = new Set<Node>();
      for (const r of records) {
        const n = r.target;
        if (done.has(n)) continue;
        done.add(n);
        const p = pathOf(n, src);
        const b = p && at(p);
        if (b) try { sync(n, b, p.length ? `/${p.join('/')}` : ''); } catch {}
      }
      m.drawnKey = '';
    });
    mo.observe(src, { subtree: true, childList: true, attributes: true, characterData: true });
    m.copyPixels = pixels;
    m.unlinkPage = () => { mo.disconnect(); m.copyPixels = null; };
  }

  // A mirrored demo that runs its own copy (not a DOM scene) keeps step in time (keepStep) and in input (linkEvents),
  // but its own timers can still fire at other moments than the browser frame's under load (Embers' heart filled in
  // one frame and empty in the other, both at the same demo time). Its state follows the browser frame's: every
  // attribute (not style: that is layout, the phone's own) and every text the browser frame's page has is the phone's
  // too, matched by position, except attributes that already differed at the first frame (the phone's own size). A
  // change the phone's own copy makes to either is put back at once.
  private linkState(m: View) {
    const s = m.mirror!;
    let src: HTMLElement, dst: HTMLElement;
    try { src = s.win!.document.body; dst = m.win!.document.body; } catch { return; }
    if (!src || !dst) return;
    const mine = new Set<string>();
    const a0 = s.initial, b0 = m.initial;
    if (a0 && b0) for (const [path, x] of b0) {
      const y = a0.get(path);
      if (!y) continue;
      for (const k of new Set([...Object.keys(x.attrs), ...Object.keys(y.attrs)])) if (x.attrs[k] !== y.attrs[k]) mine.add(`${path}|@${k}`);
    }
    const skip = (t: string) => t === 'SCRIPT' || t === 'IFRAME' || t === 'VIDEO' || t === 'CANVAS' || t === 'STYLE';
    const sync = (a: Node, b: Node, path: string) => {
      if (a.nodeType === 3) { if (b.nodeType === 3 && b.nodeValue !== a.nodeValue) b.nodeValue = a.nodeValue; return; }
      if (a.nodeType !== 1 || b.nodeType !== 1) return;
      const ea = a as Element, eb = b as Element;
      if (ea.tagName !== eb.tagName || skip(ea.tagName)) return;
      for (const at of [...ea.attributes]) {
        if (at.name === 'style' || mine.has(`${path}|@${at.name}`)) continue;
        if (eb.getAttribute(at.name) !== at.value) eb.setAttribute(at.name, at.value);
      }
      for (const at of [...eb.attributes]) if (at.name !== 'style' && !ea.hasAttribute(at.name) && !mine.has(`${path}|@${at.name}`)) eb.removeAttribute(at.name);
      const ka = a.childNodes, kb = b.childNodes;
      if (ka.length !== kb.length) return;
      for (let i = 0; i < ka.length; i++) sync(ka[i], kb[i], `${path}/${i}`);
    };
    const pathOf = (n: Node, root: Node): number[] | null => {
      const p: number[] = [];
      for (let x: Node | null = n; x !== root; x = x.parentNode) { if (!x || !x.parentNode) return null; p.unshift(Array.prototype.indexOf.call(x.parentNode.childNodes, x)); }
      return p;
    };
    const at = (root: Node, p: number[]): Node | null => { let x: Node | null = root; for (const i of p) { x = x?.childNodes[i] ?? null; if (!x) return null; } return x; };
    // (a record on either side: the node at that place in the browser frame's page synced onto the phone's)
    const from = (root: Node, other: Node, srcSide: boolean) => (records: MutationRecord[]) => {
      const done = new Set<Node>();
      for (const r of records) {
        const n = r.target.nodeType === 3 ? r.target.parentNode : r.target;
        if (!n || done.has(n)) continue;
        done.add(n);
        const p = pathOf(n, root);
        if (!p) continue;
        const o = at(other, p);
        if (!o) continue;
        try { if (srcSide) sync(n, o, p.length ? `/${p.join('/')}` : ''); else sync(o, n, p.length ? `/${p.join('/')}` : ''); } catch {}
      }
      m.drawnKey = '';
    };
    try { sync(src, dst, ''); } catch {}
    const opts = { subtree: true, attributes: true, characterData: true, childList: true };
    const MOs = (s.win as Window & typeof globalThis).MutationObserver, MOm = (m.win as Window & typeof globalThis).MutationObserver;
    const a = new MOs(from(src, dst, true)), b = new MOm(from(dst, src, false));
    a.observe(src, opts); b.observe(dst, opts);
    const prev = m.unlinkPage;
    m.unlinkPage = () => { a.disconnect(); b.disconnect(); prev?.(); };
  }

  // The visitor's input on the browser frame's demo, replayed into the phone frame's: each event on the same element
  // (by its place in the page), at the same place within it, so a press, a toggle, a drag or the pointer over a card
  // does the same in both, each in its own layout.
  private linkEvents(m: View) {
    const s = m.mirror!;
    let sd: Document, md: Document, mw: Window & typeof globalThis;
    try { sd = s.win!.document; md = m.win!.document; mw = m.win as Window & typeof globalThis; } catch { return; }
    const pathOf = (n: Element): number[] | null => { const p: number[] = []; for (let x: Element | null = n; x && x !== sd.body; x = x.parentElement) { const par: Element | null = x.parentElement; if (!par) return null; p.unshift(Array.prototype.indexOf.call(par.children, x)); } return p; };
    const at = (p: number[]): Element | null => { let x: Element | null = md.body; for (const i of p) { x = x?.children[i] ?? null; if (!x) return null; } return x; };
    const MINE = Symbol('replayed');
    const types = ['pointerdown', 'pointermove', 'pointerup', 'pointerleave', 'pointercancel', 'click', 'keydown', 'keyup', 'input', 'change', 'wheel'];
    const on = (e: Event) => {
      // Reset and Replay can detach either document before its last leave
      // event. A detached window has already lost its DOM constructors.
      if ((e as Event & { [MINE]?: boolean })[MINE] || (e.target as Node | null)?.nodeType !== Node.ELEMENT_NODE) return;
      if (!sd.defaultView?.frameElement?.isConnected || !md.defaultView?.frameElement?.isConnected ||
          s.win?.document !== sd || m.win?.document !== md) return;
      const src = e.target as Element, path = pathOf(src), dst = path && at(path);
      if (!dst) return;
      let ev: Event;
      if (e.type === 'input' || e.type === 'change') {
        const a = src as HTMLInputElement, b = dst as HTMLInputElement;
        if ('value' in a && b.value !== a.value) b.value = a.value;
        if ('checked' in a) b.checked = a.checked;
        ev = new mw.Event(e.type, { bubbles: true });
      } else if (e.type.startsWith('key')) {
        const k = e as KeyboardEvent;
        ev = new mw.KeyboardEvent(e.type, { key: k.key, code: k.code, bubbles: true, cancelable: true });
      } else {
        const p = e as PointerEvent, ra = src.getBoundingClientRect(), rb = dst.getBoundingClientRect();
        const x = rb.left + (ra.width ? ((p.clientX - ra.left) / ra.width) * rb.width : rb.width / 2);
        const y = rb.top + (ra.height ? ((p.clientY - ra.top) / ra.height) * rb.height : rb.height / 2);
        const init = { clientX: x, clientY: y, bubbles: e.bubbles, cancelable: true, composed: true, button: p.button, buttons: p.buttons, pointerId: p.pointerId ?? 1, pointerType: p.pointerType ?? 'mouse', isPrimary: true };
        ev = e.type.startsWith('pointer') ? new mw.PointerEvent(e.type, init) : e.type === 'wheel' ? new mw.WheelEvent('wheel', { ...init, deltaX: (e as WheelEvent).deltaX, deltaY: (e as WheelEvent).deltaY }) : new mw.MouseEvent(e.type, init);
      }
      (ev as Event & { [MINE]?: boolean })[MINE] = true;
      dst.dispatchEvent(ev);
    };
    for (const t of types) sd.addEventListener(t, on, true);
    m.unlinkPage = () => { for (const t of types) sd.removeEventListener(t, on, true); };
  }

  // Each element under a frame's page (or scene) root, by its path, with its attributes and inline style properties.
  private snapshotOf(v: View): Snapshot | null {
    let root: Element | null;
    try { root = (v.dom ? v.sceneRoot : v.win?.document.body) ?? null; } catch { return null; }
    if (!root) return null;
    const out: Snapshot = new Map();
    const walk = (e: Element, path: string) => {
      if (e.tagName === 'SCRIPT' || e.tagName === 'IFRAME' || e.tagName === 'VIDEO') return;
      const attrs: Record<string, string> = {}, style: Record<string, string> = {};
      for (const a of [...e.attributes]) if (a.name !== 'style') attrs[a.name] = a.value;
      const st = (e as HTMLElement).style;
      if (st) for (let i = 0; i < st.length; i++) style[st[i]] = st.getPropertyValue(st[i]);
      out.set(path, { attrs, style });
      if (e.tagName === 'CANVAS') return;
      const kids = e.childNodes;
      for (let i = 0; i < kids.length; i++) if (kids[i].nodeType === 1) walk(kids[i] as Element, `${path}/${i}`);
    };
    walk(root, '');
    return out;
  }

  private observe(v: View, box: HTMLElement) {
    if (v.box) { this.io?.unobserve(v.box); this.nearIo?.unobserve(v.box); this.ro?.unobserve(v.box); }
    v.box = box;
    (box as HTMLElement & { __fxView?: View }).__fxView = v;
    this.markFailed(v);
    this.io ??= new IntersectionObserver((entries) => {
      for (const e of entries) {
        const view = (e.target as HTMLElement & { __fxView?: View }).__fxView;
        if (view) { view.visible = e.isIntersecting; view.seen = true; view.drawnKey = ''; }
      }
    }, { rootMargin: '64px' });
    this.ro ??= new ResizeObserver((entries) => {
      for (const e of entries) {
        const view = (e.target as HTMLElement & { __fxView?: View }).__fxView;
        if (view) this.size(view);
      }
    });
    this.nearIo ??= new IntersectionObserver((entries) => {
      for (const e of entries) {
        const view = (e.target as HTMLElement & { __fxView?: View }).__fxView;
        if (view) view.near = e.isIntersecting;
      }
    }, { rootMargin: '100% 0px' });
    this.io.observe(box);
    this.nearIo.observe(box);
    this.ro.observe(box);
    this.size(v);
  }

  // Backing pixels per CSS pixel of the view's own canvas: the device ratio (capped), times any CSS scale
  // between the view and the screen (a demo drawn at desktop size and shrunk into a card). (A view shown under a poster
  // draws its effect at its poster's density, gridOf(), and shrinks it onto this canvas.)
  private dprOf(v: View): number {
    if (v.parent) return this.dprOf(v.parent);
    const box = v.box;
    if (!box) return 1;
    const rect = box.getBoundingClientRect();
    const shrink = box.offsetWidth ? rect.width / box.offsetWidth : 1;
    // (shown smaller than its layout, its canvas is on the screen's own pixel grid: it is drawn supersampled, below)
    const dpr = window.devicePixelRatio || 1;
    return Math.max(0.25, (shrink < 1 ? dpr : Math.min(dpr, v.maxDpr)) * shrink);
  }

  private size(v: View) {
    const c = v.canvas, box = v.box;
    if (!c || !box) return;
    if (v.parent) { v.scale = c.clientWidth ? c.width / c.clientWidth : 1; return; }
    const cssW = c.clientWidth || box.clientWidth;
    const cssH = c.clientHeight || box.clientHeight;
    if (!cssW || !cssH) return;
    const d = this.dprOf(v);
    const w = Math.max(1, Math.round(cssW * d)), h = Math.max(1, Math.round(cssH * d));
    v.scale = w / cssW;
    v.cssW = cssW; v.cssH = cssH;
    v.drawnKey = '';
    if (c.width !== w || c.height !== h) {
      c.width = w; c.height = h;
      // A canvas resized is cleared; a view that shows is drawn again at once, at its size, in this same turn (a resize
      // observer's, before the browser paints), not on the next frame: else one frame shows it empty.
      if (v.shown && v.draws > 0) { const vt = this.timeOf(v), inputs = this.inputsOf(v); if (this.draw(v, vt, inputs)) v.drawnKey = this.keyOf(v, vt, inputs); }
    }
  }

  private bindPointer(v: View, host: HTMLElement) {
    const p = v.pointer!;
    const move = (e: PointerEvent) => {
      if (!v.follow) return;
      const r = host.getBoundingClientRect();
      const ux = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const uy = Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height));
      v.target = p.range === 'unit' ? [ux, uy] : [ux * 2 - 1, uy * 2 - 1];
    };
    const leave = () => { v.target = [Number(v.rest[p.x] ?? 0), Number(v.rest[p.y] ?? 0)]; };
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);
    v.cleanup.push(() => { host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', leave); });
  }

  // ------------------------------------------------------------ the shared context
  // One canvas, one context, for the life of the page. A lost context is waited out, never replaced: a second
  // context would leave half the runtimes on the old one. When the browser restores it, every runtime is built
  // again on it and every view redraws.
  private context(): WebGL2RenderingContext | null {
    if (this.gl || this.failed || this.lost) return this.lost ? null : this.gl;
    const c = document.createElement('canvas');
    // Sized once for the largest view the screen can hold: growing it later makes the browser reallocate its drawing
    // buffer and wait on the GPU process (CheckFramebufferStatus), which on a first visit can take 200 ms.
    // (and at least SS_CANVAS square: a card is a page-size layout, drawn supersampled at up to SS_DENSITY: see
    // supersample(); a phone's screen alone is narrower than that)
    const d = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.min(4096, Math.max(SS_CANVAS, Math.ceil(Math.max(screen.width, innerWidth) * d)));
    c.height = Math.min(4096, Math.max(SS_CANVAS, Math.ceil(Math.max(screen.height, innerHeight) * d)));
    const gl = c.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, alpha: true });
    if (!gl) { this.failed = true; return null; }
    c.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.generation++;
      this.stats.contextsLost++;
      this.runtimes.clear();
      this.inFlight = [];
    });
    c.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.runtimes.clear();
      this.inFlight = [];
      // Extensions belong to the context as it was: asked for again on the restored one.
      const ext = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
      this.parallel = ext ? ext.COMPLETION_STATUS_KHR : null;
      // (A DOM scene draws itself, not through this context: it is never loaded here, on restore as on first add.)
      for (const name of new Set(this.views.filter((v) => !v.dom).map((v) => v.effect))) this.want(name);
      this.invalidate();
    });
    this.glCanvas = c;
    this.gl = gl;
    const ext = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
    this.parallel = ext ? ext.COMPLETION_STATUS_KHR : null;
    return gl;
  }

  // Wanted: its module is fetched at once (that costs the GPU nothing); it compiles in its turn.
  private want(name: string) {
    if (!isBrowser || this.runtimes.has(name)) return;
    this.runtimes.set(name, 'queued');
    this.module(name);
  }

  private module(name: string): Mod | null {
    const m = this.mods.get(name);
    if (m && m !== 'loading' && m !== 'failed') return m;
    if (!m) {
      this.mods.set(name, 'loading');
      import(/* webpackIgnore: true */ `/fx/${name}/${name}.js`)
        .then((mod: Mod) => { this.mods.set(name, mod); })
        .catch((e) => { this.mods.set(name, 'failed'); this.runtimes.set(name, 'failed'); console.warn(`isomer: could not load the ${name} runtime`, e); this.failAll(name, `its runtime did not load: ${errText(e)}`); });
    }
    return null;
  }

  // The effect's own shader sources, read by running its mount against a context that records them and stops at the
  // link: nothing is compiled, nothing is asked of the GPU process.
  // null: no vertex and fragment source read (it threw first, or made none): it is not mounted (THE RULE).
  private sources(mod: Mod, gl: WebGL2RenderingContext): Map<number, string> | null {
    const got = new Map<number, string>();
    const types = new Map<object, number>();
    const fake = new Proxy(gl, {
      get: (target, prop) => {
        if (prop === 'createShader') return (type: number) => { const o = {}; types.set(o, type); return o; };
        if (prop === 'shaderSource') return (sh: object, src: string) => { got.set(types.get(sh)!, src); };
        if (prop === 'compileShader' || prop === 'attachShader') return () => {};
        if (prop === 'getShaderParameter') return () => true;
        if (prop === 'createProgram') return () => ({});
        if (prop === 'linkProgram') return () => { throw STOP; };
        const value = Reflect.get(target, prop, target);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    try { mod.mount({ width: 1, height: 1, getContext: () => fake }); } catch (e) { if (e !== STOP) return null; }
    return got.has(gl.VERTEX_SHADER) && got.has(gl.FRAGMENT_SHADER) ? got : null;
  }

  // One step of bringing effects up, once per frame (see the comment at the top of this file).
  private bringUp(ms: number) {
    const gl = this.gl ?? (this.views.length ? this.context() : null);
    if (!gl && this.failed) for (const v of this.views) if (!v.dom) this.fail(v, 'this browser has no WebGL2');
    if (!gl || this.lost || !this.interactive) return;
    let finished = false;
    const mv = this.moving(ms);
    // A program whose effect no view shows any more is dropped, and frees its slot.
    for (const p of [...this.inFlight]) if (!this.views.some((v) => v.effect === p.name)) {
      this.inFlight = this.inFlight.filter((x) => x !== p);
      for (const sh of p.shaders.values()) gl.deleteShader(sh);
      gl.deleteProgram(p.program);
      this.runtimes.delete(p.name);
    }
    if (mv !== 'fast') for (const p of [...this.inFlight]) {
      // Only the extension's own answer (it never waits); never a deadline. Without it, the status read waits (THE RULE).
      const done = this.parallel !== null ? !!gl.getProgramParameter(p.program, this.parallel) : true;
      if (done) { this.inFlight = this.inFlight.filter((x) => x !== p); void this.finish(p, gl); finished = true; }
    }
    // The first screen, before anyone has scrolled: everything in view is issued as soon as its module is here, with no
    // gap (frames come slowly while a first visit's page is being drawn, so one per frame would hold it up).
    if (this.lastScroll < 0 && this.parallel !== null) for (const v of this.views) if (!v.parent && v.visible && this.runtimes.get(v.effect) === 'queued') this.issue(v.effect, gl, ms);
    // A runtime that just mounted goes live this frame; the next compile waits for the frame after.
    if (finished || ms < this.quietUntil) return;
    const name = this.next(ms);
    if (!name) return;
    // While the page moves, an effect whose every view is still (it shows its poster until it plays: a big grid's cards)
    // is not compiled: the visitor sees its poster, and a compile's first drawing would land in the scroll (in WebKit
    // 250 to 750 ms for a text effect, so a slow scroll stalled as the last rows came on screen). It compiles once the
    // page is still again.
    if (mv !== null && !this.views.some((v) => v.effect === name && !v.parent && (v.live || v.started))) return;
    // Without the extension: one at a time, only while the page is still (each may wait once it is used).
    if (this.parallel === null && (mv !== null || this.inFlight.length > 0)) return;
    const room = this.moving(ms) === null && this.classOf(name) === 0 ? MAX_IN_FLIGHT : 2;
    // A program compiling longer than STUCK_MS keeps compiling, but no longer holds a slot: others are not held up.
    const now = performance.now();
    if (this.inFlight.filter((p) => now - p.at < STUCK_MS).length >= room) return;
    this.issue(name, gl, ms);
  }

  // Issue one effect's program; false while its module is still on its way.
  private issue(name: string, gl: WebGL2RenderingContext, ms: number): boolean {
    const mod = this.module(name);
    if (!mod) return false;
    const sources = this.sources(mod, gl);
    // A runtime left to compile its own shaders would ask for their status at once: never mounted that way. (Only an
    // effect that draws through WebGL is issued: a DOM scene, Swing, never comes here.)
    if (!sources) { this.runtimes.set(name, 'failed'); this.failAll(name, 'its shader sources could not be read, and it is never compiled blind'); return true; }
    const shaders = new Map<number, WebGLShader>();
    const program = gl.createProgram()!;
    for (const [type, src] of sources) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(program, sh);
      shaders.set(type, sh);
    }
    gl.linkProgram(program);
    gl.flush();
    this.runtimes.set(name, 'loading');
    // Its age counts from now, after it was issued (not from the start of this frame).
    this.inFlight.push({ name, mod, program, shaders, sources, at: performance.now() });
    this.log.issued.push([name, ms, this.classOf(name) === 0 ? 'in view' : this.classOf(name) === 1 ? 'near' : 'far']);
    this.quietUntil = ms + GAP_MS;
    return true;
  }

  private moving(ms: number): 'fast' | 'slow' | null {
    if (ms - this.lastScroll > 200) return null;
    return this.scrollSpeed > FAST_PX_S ? 'fast' : 'slow';
  }

  // 0: a view of it is in view; 1: within a screen; 2: further.
  private classOf(name: string): number {
    let c = 2;
    for (const v of this.views) if (v.effect === name && !v.parent) c = Math.min(c, v.visible ? 0 : v.near ? 1 : 2);
    return c;
  }

  // The next effect to compile: in view first, then within a screen (so at a reading pace a card is ready before it
  // arrives), then the rest once the page has been still for a while. Nothing while the page moves fast.
  private next(ms: number): string | null {
    const moving = this.moving(ms);
    if (moving === 'fast') return null;
    const still = ms - this.lastScroll;
    const allowed = moving || still < 400 ? 1 : 2;
    let best: string | null = null, bestC = 3;
    for (const v of this.views) {
      if (v.parent || this.runtimes.get(v.effect) !== 'queued') continue;
      const c = v.visible ? 0 : v.near ? 1 : 2;
      if (c < bestC && c <= allowed) { best = v.effect; bestC = c; if (c === 0) break; }
    }
    // The modules of everything in view are fetched together, so each is there when its turn comes.
    if (bestC === 0) for (const v of this.views) if (v.visible && !v.parent && this.runtimes.get(v.effect) === 'queued') this.module(v.effect);
    return best;
  }

  // The program is done: the effect's runtime mounts, handed the finished program, shaders and all, in place of the
  // ones it would make (its reads now answer at once).
  private async finish(p: Prep, gl: WebGL2RenderingContext) {
    const gen = this.generation;
    const current = () => this.gl === gl && !this.lost && this.generation === gen;
    if (!current()) return;
    if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
      this.runtimes.set(p.name, 'failed');
      console.warn(`isomer: the ${p.name} program did not link`, gl.getProgramInfoLog(p.program));
      this.failAll(p.name, `its program did not link: ${gl.getProgramInfoLog(p.program) ?? ''}`);
      return;
    }
    try { await this.mountWith(p.name, p.mod, gl, p); }
    catch (e) { if (current()) { this.runtimes.set(p.name, 'failed'); console.warn(`isomer: could not start the ${p.name} runtime`, e); this.failAll(p.name, `its runtime did not start: ${errText(e)}`); } }
  }

  private async mountWith(name: string, mod: Mod, gl: WebGL2RenderingContext, prep: Prep | null) {
    const gen = this.generation;
    const current = () => this.gl === gl && !this.lost && this.generation === gen;
    const shim = { width: 1, height: 1, getContext: () => this.wrap(gl, prep) };
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const render = mod.mount(shim);
    const program = prep ? prep.program : (gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram);
    gl.bindVertexArray(null);
    // A text effect reads its baked glyph atlas, shipped as a data URL module next to the runtime.
    if (mod.IMAGE && mod.loadImage && render.image) {
      const stem = mod.IMAGE.file.replace(/-(atlas|image)\.png$/, '');
      const url = (await import(/* webpackIgnore: true */ `/fx/${name}/${stem}.image.js`)).default as string;
      const bitmap = await mod.loadImage(url);
      if (!current()) return;
      render.image(bitmap);
    }
    if (!current()) return;
    this.runtimes.set(name, { render, vao, program, shim });
    this.log.mounted.push([name, performance.now()]);
    for (const v of this.views) if (v.effect === name) v.drawnKey = '';
  }

  // The shared context as one runtime sees it: identical, except the `dpr` uniform carries the view's scale.
  private wrap(gl: WebGL2RenderingContext, prep: Prep | null = null): WebGL2RenderingContext {
    let dprLoc: WebGLUniformLocation | null = null;
    const bound = new Map<PropertyKey, unknown>();
    // While the runtime mounts, the program the engine compiled stands in for the one it would make.
    const made = new Map<WebGLShader, number>();
    const given = (sh: WebGLShader, src: string) => {
      if (prep && prep.sources.get(made.get(sh) ?? -1) !== src) console.warn(`isomer: ${prep.name} gave different shader sources at mount`);
    };
    return new Proxy(gl, {
      get: (target, prop) => {
        if (prep) {
          if (prop === 'createShader') return (type: number) => { const sh = prep.shaders.get(type)!; made.set(sh, type); return sh; };
          if (prop === 'shaderSource') return given;
          if (prop === 'compileShader' || prop === 'attachShader' || prop === 'linkProgram') return () => {};
          if (prop === 'createProgram') return () => prep.program;
          // The program linked, so both its shaders compiled; asking the GPU process again would wait on it.
          if (prop === 'getShaderParameter') return (sh: WebGLShader, pname: number) => (pname === target.COMPILE_STATUS ? true : target.getShaderParameter(sh, pname));
        }
        if (prop === 'getUniformLocation') {
          return (pr: WebGLProgram, n: string) => { const loc = target.getUniformLocation(pr, n); if (n === 'dpr') dprLoc = loc; return loc; };
        }
        if (prop === 'uniform1f') {
          return (loc: WebGLUniformLocation | null, x: number) => target.uniform1f(loc, loc !== null && loc === dprLoc ? this.scaleNow : x);
        }
        const value = Reflect.get(target, prop, target);
        if (typeof value !== 'function') return value;
        if (!bound.has(prop)) bound.set(prop, value.bind(target));
        return bound.get(prop);
      },
    });
  }

  // The inputs a view draws with: its own, or for a mirror, its source's live ones (not layout).
  private inputsOf(v: View): Knobs {
    const src = this.sourceOf(v);
    if (!src) return v.input;
    const keys = (v.parent ?? v).mirrorKeys, inputs = { ...v.input };
    for (const k of keys) if (k in src.input) inputs[k] = src.input[k];
    return inputs;
  }

  // What a view would draw now; a view whose key equals its drawnKey shows exactly that.
  private keyOf(v: View, vt = this.timeOf(v), inputs = this.inputsOf(v)): string {
    return `${vt}|${v.canvas?.width}x${v.canvas?.height}|${JSON.stringify(v.knobs)}|${JSON.stringify(inputs)}`;
  }

  // A demo's render, drawn at once (not a mirror's: it shows its source, drawn by the loop).
  private drawNow(v: View) {
    if (!v.canvas || this.sourceOf(v)) return;
    this.flushDeferred(v);
    const vt = this.timeOf(v), inputs = this.inputsOf(v), key = this.keyOf(v, vt, inputs);
    if (key !== v.drawnKey && this.draw(v, vt, inputs)) { v.drawnKey = key; v.draws++; }
  }

  // Copies the demo made before the effect could draw: each drawn at the moment it was rendered at, then made.
  private flushDeferred(v: View) {
    while (v.deferred.length) {
      const d = v.deferred[0];
      if (!this.draw(v, d.t, d.inputs, d.args)) return;
      v.deferred.shift();
      try { d.copy(); } catch {}
      v.drawnKey = '';
    }
  }

  private draw(v: View, t: number, inputs: Knobs, args = (this.sourceOf(v) ?? v).args): boolean {
    const gl = this.gl, c = v.canvas, ctx = v.ctx, glc = this.glCanvas;
    if (this.lost || !gl || gl.isContextLost()) return false;
    const rt = this.runtimes.get(v.effect);
    if (!c || !ctx || !glc || !rt || typeof rt === 'string') return false;
    const w = c.width, h = c.height;
    if (!w || !h) return false;
    const t0 = performance.now();
    // drawn at (gw, gh) times k: k > 1 supersampled, then shrunk with the browser's high-quality filter
    const [gw, gh, gd, k] = this.gridOf(v, w, h);
    const rw = gw * k, rh = gh * k;
    if (glc.width < rw || glc.height < rh) { glc.width = Math.max(glc.width, rw); glc.height = Math.max(glc.height, rh); }
    gl.bindVertexArray(rt.vao);
    gl.useProgram(rt.program);
    rt.shim.width = rw;
    rt.shim.height = rh;
    this.scaleNow = gd * k;
    rt.render(t, { ...v.knobs, ...inputs }, ...args);
    gl.bindVertexArray(null);
    ctx.globalCompositeOperation = 'copy';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // A view under a poster: first its poster's own pixels, as the capture page's canvas holds them (the supersampled
    // drawing shrunk onto the poster's grid with the same filter), then those shrunk onto its canvas as the browser
    // shrinks the poster image.
    let src: HTMLCanvasElement = glc, sy = glc.height - rh, sw = rw, sh = rh;
    if (v.density && !v.parent && k > 1 && (gw !== w || gh !== h)) {
      const pg = this.scratch(1, gw, gh);
      if (pg) {
        const px = pg.getContext('2d')!;
        px.globalCompositeOperation = 'copy';
        px.imageSmoothingEnabled = true;
        px.imageSmoothingQuality = 'high';
        px.drawImage(glc, 0, glc.height - rh, rw, rh, 0, 0, gw, gh);
        src = pg; sy = 0; sw = gw; sh = gh;
      }
    }
    const box = v.density && !v.parent && (gw >= w * BOX_FROM || gh >= h * BOX_FROM) ? this.scratch(0, w * 2, h * 2) : null;
    if (box) {
      // shrunk as the browser shrinks the poster image: stretched to twice the canvas (bilinear), then halved (each
      // pixel the mean of four). A canvas shrunk straight by drawImage keeps grain sharper than an image shrunk the
      // same way (per-pixel noise shrunk 1.9x, its fine detail: WebKit's 'high' 6.6 against the image's 2.4,
      // this, 3.5; Chromium 4.5, this 3.5, the image 3.4).
      const bx = box.getContext('2d')!;
      bx.globalCompositeOperation = 'copy';
      bx.imageSmoothingEnabled = true;
      bx.imageSmoothingQuality = 'low';
      bx.drawImage(src, 0, sy, sw, sh, 0, 0, w * 2, h * 2);
      ctx.drawImage(box, 0, 0, w * 2, h * 2, 0, 0, w, h);
    } else ctx.drawImage(src, 0, sy, sw, sh, 0, 0, w, h);
    const ms = performance.now();
    this.stats.draws++;
    this.stats.drawMs += ms - t0;
    this.stats.lastDraw = ms;
    return true;
  }

  // The grid its effect is drawn on: [width, height, pixels per layout pixel, supersampling]. A view under a poster
  // (density): its poster's grid, the capture page's canvas at that density (capture-posters.mjs), supersampled as the
  // capture page did, so per-pixel grain and flares are the poster's own, then shrunk (or stretched) onto its canvas
  // on the screen's grid as the browser shrinks the poster image (draw()). Left to the compositor to shrink, the canvas
  // was sampled without that filter and its grain showed sharper and harsher than the still's (Grainient, Lightleak);
  // supersampled by the screen's shared canvas's size, not the capture page's, its grain was another grain.
  // Otherwise its canvas's own grid, supersampled.
  private gridOf(v: View, w: number, h: number): [number, number, number, number] {
    // (its canvas's layout size now: a demo can resize its canvas's box after the engine last sized it, and the
    // poster's canvas had the size its layout settled at)
    const cw = v.canvas?.clientWidth || v.cssW, ch = v.canvas?.clientHeight || v.cssH;
    if (v.density && cw > 0 && ch > 0 && !v.parent) {
      const gw = Math.max(1, Math.round(cw * v.density)), gh = Math.max(1, Math.round(ch * v.density));
      // supersampled as the capture page drew the poster: its canvas at this density, its shared canvas SS_CANVAS
      // square (a capture's screen is narrower than that at a density under 1), so supersample()'s k there
      if (gw <= 4096 && gh <= 4096) return [gw, gh, gw / cw, this.supersampleAt(gw / cw, gw, gh, SS_CANVAS, SS_CANVAS)];
    }
    return [w, h, v.scale, this.supersample(v, w, h)];
  }

  // Scratch canvases (draw()), at least w x h: 0 the box filter's, 1 a poster's grid.
  private scratches: (HTMLCanvasElement | null)[] = [null, null];
  private scratch(i: number, w: number, h: number): HTMLCanvasElement | null {
    if (w > 4096 || h > 4096) return null;
    const c = (this.scratches[i] ??= document.createElement('canvas'));
    if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
    return c;
  }

  // A view drawn smaller than its layout (a card: a demo laid out at page size, shown at a third of it) draws its effect
  // at up to SS_DENSITY pixels per layout pixel and shrinks it onto its canvas with the browser's high-quality filter:
  // the effect drawn at the card's own few pixels per point would sample detail finer than them (Halftone's dots and
  // paper tooth, Grainient's per-pixel grain, Frost, Terrazzo, Glitter) into a coarser, different pattern, not the
  // page's picture in miniature. The poster is drawn by this same engine at the same density (capture-posters.mjs),
  // so a card's still picture and its live view come from one pipeline. A view at a pixel per point or more is drawn
  // as it is. At most SS_MAX times, and never past the shared canvas's size (it is not grown for this).
  private supersample(v: View, w: number, h: number): number {
    const glc = this.glCanvas;
    return glc ? this.supersampleAt(v.scale, w, h, glc.width, glc.height) : 1;
  }
  private supersampleAt(scale: number, w: number, h: number, maxW: number, maxH: number): number {
    if (!(scale > 0) || scale >= 1) return 1;
    let k = Math.min(SS_MAX, Math.ceil(SS_DENSITY / scale - 1e-6));
    while (k > 1 && (w * k > maxW || h * k > maxH)) k--;
    return k;
  }

  // ------------------------------------------------------------ the loop
  private ensureLoop() {
    if (this.running || !isBrowser) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private frame = (ms: number) => {
    const dt = Math.min(0.05, Math.max(0, (ms - this.last) / 1000));
    this.last = ms;
    const t = this.now();
    this.bringUp(ms);
    // Pointer follow: critically damped, settles in about 170 ms, never overshoots.
    const omega = 35, decay = Math.exp(-omega * dt);
    for (const v of this.views) {
      // (the pointer moves a view only once it shows: its first shown frame is its poster, drawn at rest)
      if (v.pointer && v.follow && !v.inFrame && v.shown) {
        for (let i = 0; i < 2; i++) {
          const off = v.pos[i] - v.target[i];
          const b = v.vel[i] + omega * off;
          v.pos[i] = v.target[i] + (off + b * dt) * decay;
          v.vel[i] = (v.vel[i] - omega * b * dt) * decay;
        }
        v.input[v.pointer.x] = v.pos[0];
        v.input[v.pointer.y] = v.pos[1];
      }
      if (v.parent) { v.visible = v.parent.visible; v.seen = v.parent.seen; if (v.canvas?.clientWidth) v.scale = v.canvas.width / v.canvas.clientWidth; }
      // A plain view's clock moves only while it runs.
      if (!v.inFrame && !v.parent && this.isRunning(v)) v.local += dt;
      if (v.mirror && v.inFrame) this.keepStep(v);
      this.syncGate(v);
      // The stall watchdog: on screen, not live, nothing reported yet. A view waiting on the GPU (its program still
      // compiling: the one wait with no bound, see THE RULE) is not stuck: it stays on its poster, holds nothing else up,
      // and says so (data-fx-waiting). Waiting on anything else for STALL_MS is a fault, reported with what it waited on.
      // On screen means on the screen itself, not within the 64 px `visible` reaches beyond it to start drawing early:
      // WebKit gives a frame with no pixel on screen no animation frames, so a demo just below the screen's edge cannot
      // draw its first frame until it arrives (Shimmer's phone frame, 21 px below a phone's screen at the top of its
      // page; a catalogue card left just under the edge), and is not stuck.
      if (!v.parent && !v.ready && !v.failure && v.visible && !document.hidden && this.onScreenNow(v)) {
        v.waitingSince ??= ms;
        if (ms - v.waitingSince > STALL_MS) {
          const w = this.waitingOn(v);
          const box = v.box?.closest('.fxv') as HTMLElement | null | undefined;
          if (w.gpu) box?.setAttribute('data-fx-waiting', w.on);
          else this.fail(v, `on screen for ${STALL_MS / 1000} s without drawing a frame, waiting on ${w.on}`);
        }
      } else if (v.waitingSince !== null) {
        v.waitingSince = null;
        (v.box?.closest('.fxv') as HTMLElement | null | undefined)?.removeAttribute('data-fx-waiting');
      }
      if (!v.canvas || !(v.parent ?? v).visible) continue;
      // A demo view waits for its demo's first render: the effect and the content around it arrive together.
      if (v.inFrame && v.demoT === null) continue;
      const src = this.sourceOf(v);
      if (src && src.inFrame && src.demoT === null) continue;
      // Pacing. New content for the browser to draw (a first frame, a view starting to show): during a scroll one at
      // a time, never while it is fast; while the page is still, as soon as it is ready (the browser draws them
      // together).
      const mv = this.moving(ms);
      let go = !(mv === 'fast' || (mv === 'slow' && ms < this.quietUntil));
      if (go && (!v.ready || !v.shown) && this.lastScroll < 0 && this.inFlight.some((p) => this.classOf(p.name) === 0)) {
        this.firstReadyAt ??= ms;
        if (ms - this.firstReadyAt < TOGETHER_MS) go = false;
      }
      // Starting: a view that is to play (live, started) and has not shown yet is cleared to, once its effect can
      // draw; its clock then runs from the moment it stood on, and the first frame after is shown (pinned, below and
      // in its frame: link.pinned). Not a mirror (it shows its source) nor a frozen page (it shows its own moment).
      const r = v.parent ?? v;
      const canDraw = v.dom || typeof this.runtimes.get(v.effect) === 'object';
      if (!v.parent && !src && !this.frozen && r.live && r.started && !v.shown && !v.cleared && go && canDraw && (!v.inFrame || ((v.ready || v.dom) && v.settled))
        && (!v.mirror || v.mirror.cleared || v.mirror.shown)) {
        // Release visible partners on one parent frame. A document that is
        // off screen, still, or failed must never hold up its partner.
        const partner = !v.dom && !v.mirror && v.inFrame && this.views.find((m) => m.mirror === v && m.live && m.visible && !m.failure);
        if (partner && (!partner.ready || !partner.settled) && this.onScreenNow(partner)) continue;
        v.cleared = true;
        this.moveToPoster(v);
        this.syncGate(v);
      }
      // A fixed clock can draw the canvas before the demo font is ready.
      // Keep its poster through layout and the normal two paint opportunities.
      if (v.inFrame && !v.parent && !v.settled && this.frozen) continue;
      // A DOM scene draws itself; it is drawn once it has, by the same pacing.
      if (v.dom) {
        if (!v.ready && go) this.markReady(v, ms);
        if (src?.shown || (this.frozen && v.ready)) this.markLive(v, ms);
        // (Still frame with other knobs than its poster's: as below, the scene itself shows; its frame was rebuilt with
        // the new knobs, standing on its poster moment)
        if (!v.parent && !v.shown && v.ready && !r.started && JSON.stringify(v.knobs) !== v.posterKnobs) this.markLive(v, ms);
        continue;
      }
      if (v.deferred.length) this.flushDeferred(v);
      if (src && v.copyPixels && src.gateOpen) v.copyPixels();
      const vt = this.timeOf(v);
      const inputs = this.inputsOf(v);
      const key = this.keyOf(v, vt, inputs);
      if (!v.ready && !go) continue;
      const drawn = key === v.drawnKey || this.draw(v, vt, inputs);
      if (!drawn) continue;
      if (key !== v.drawnKey) { v.drawnKey = key; v.draws++; }
      this.markReady(v, ms);
      // Shown: a plain view the frame it was cleared (drawn at the moment it stood on), a mirror once its source
      // shows and it has drawn the source's moment, a frozen page once drawn. A demo view: its frame says (pinned).
      if (!v.parent && !v.shown && ((!v.inFrame && v.cleared) || (src?.shown) || this.frozen)) this.markLive(v, ms);
      // Still (not started: the effect page's Still frame, reduced motion) with other knobs than its poster's: the poster
      // is another picture, so the live layer, drawn at the poster moment with these knobs, shows instead. Whatever the
      // controls say is what the still frame shows.
      if (!v.parent && !v.shown && !r.started && JSON.stringify(v.knobs) !== v.posterKnobs) this.markLive(v, ms);
    }
    for (const fn of this.tickers) fn(t, dt);
    if (isBrowser && !document.documentElement.dataset.fxReady && this.views.length && this.views.every((v) => v.seen && (!v.visible || v.ready || !!(v.parent ?? v).failure || this.failed))) {
      document.documentElement.dataset.fxReady = '1';
    }
    // Nothing to do (no view, no ticker, no program compiling: a page left with no effect on it): the loop stops, and
    // starts again with the next view or ticker (ensureLoop).
    if (!this.views.length && !this.tickers.size && !this.inFlight.length) { this.running = false; return; }
    requestAnimationFrame(this.frame);
  };
}

declare global {
  interface Window { IsomerFx?: Engine }
}

let engine: Engine | null = null;
export function getEngine(): Engine {
  if (!engine) {
    engine = new Engine();
    if (isBrowser) {
      // (a check's hold, set before the page's scripts: scripts/poster-check.mjs)
      engine.holdOnShow = !!(window as Window & { __isomerHold?: boolean }).__isomerHold;
      window.IsomerFx = engine;
      if (engine.frozen) document.documentElement.classList.add('static');
      addEventListener('resize', () => engine!.resizeAll());
      addEventListener('scroll', () => engine!.scrolled(), { passive: true });
      // The first screen drawn: the document interactive (it is, by the time a view asks), then two frames; and in any
      // case START_MS from now. Not the load event, which waits on every resource on the page.
      const go = () => requestAnimationFrame(() => requestAnimationFrame(() => engine!.ready()));
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
      setTimeout(() => engine!.ready(), START_MS);
    }
  }
  return engine;
}
export type { Engine };
