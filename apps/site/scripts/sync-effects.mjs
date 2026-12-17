// The site's data layer. Runs before dev and build. The site never imports from outside its own folder;
// everything it shows about an effect is copied or summarised here.
//
// The public catalog is /catalog.json at the repo root: the hero, the categories and the effects in display
// order. An effect is listed only when catalog.json names it AND effects/<name>/web/<name>.js (the generated
// web runtime) exists. Everything else under effects/ is a compiler fixture and never reaches the site.
// If the catalog's hero is not built yet, the first listed effect that is built becomes the hero and the
// script says so.
//
// Per listed effect it reads specs/<name>.yaml (knobs, inputs, fixture, description, platforms.web.demo),
// the parity record (through shownScore), captures/{web,ios}/<name>-base-t<t>.png, web/demo.js, and an iOS clip at clips/ios/<name>.mp4.
//
// Writes, all generated and gitignored:
//   src/generated/site.json          the catalog with everything the pages need, minus source files
//   src/generated/sources.json       each effect's spec, SwiftUI view, Metal shader and React component
//   public/fx/<name>/                web runtime, demo.js, fonts, and frame.html (the demo host, see below)
//   public/captures/<name>/          base captures, {web,ios}-t<t>.png, downscaled to 1.5x when Playwright is here
//   public/clips/<name>-ios.mp4      the simulator recording, when there is one
//   public/posters/<name>.jpg        the effect alone at its poster moment, under every plain view
//   public/posters/<name>-<shape>.jpg  the demo page at its poster moment in each view shape, under every demo view
//   public/r/*.json                  the shadcn registry (registry/*.json), served at /r/
//   public/og.png                    the 1200x630 social card: the hero effect, the wordmark and the claim
//   public/skill.md                  the agent skill (skill/SKILL.md), so isomer.sh/skill.md resolves
//
// frame.html runs the effect's own demo.js (the hand-written content: a booking card, a journal entry) inside
// an iframe, with a 2D canvas in place of the WebGL one. Its render() hands the frame to the page's one shared
// WebGL2 context (src/fx/engine.ts), so a page with twenty previews still holds one context.
import { DEMO_SHAPES, DENSITIES, NATURAL_SHAPES, PHONE_SHAPE, SHAPE_BOUNDS, ENGINES, densityFile } from './poster-shapes.mjs';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { runState, shownScore, verdict } from '../../../packages/checker/lib/proof.mjs';
import { skillText } from '../../../skill/build.mjs';
import { markIncomplete, proofUnchanged, takeLock } from '../../../packages/checker/lib/outputs.mjs';
import { OUTPUT_DIRS } from './output-dirs.mjs';

const self = fileURLToPath(import.meta.url);
const site = join(dirname(self), '..');
const repo = join(site, '..', '..');
const effectsDir = join(repo, 'effects');
const swiftDir = join(repo, 'apps', 'showcase-ios', 'Sources');
// One build at a time (packages/checker/lib/outputs.mjs): this takes the repository's outputs lock, reads the proof
// state once (every score shown comes from it), puts INCOMPLETE in every folder it writes, writes in place, and at the
// end checks that the build is complete and that the proof state is still the same. Only then does it remove the
// markers. A run that fails leaves them, and scripts/verify-output.mjs (run before `next build`) refuses the site.
try { takeLock(repo, 'node apps/site/scripts/sync-effects.mjs'); } catch (e) { console.error(`sync-effects: ${e.message}`); process.exit(1); }
const proofState = runState(repo);
const out = join(site, 'src', 'generated');
const pub = join(site, 'public');
// An older version of this script published each folder as a link into .sync-builds/: make each an ordinary folder
// again, keeping what it held (posters and captures are reused), then drop the old build folders.
for (const d of OUTPUT_DIRS) {
  const p = join(site, d);
  if (!lstatSync(p, { throwIfNoEntry: false })?.isSymbolicLink()) continue;
  const tmp = `${p}.unlinking`;
  rmSync(tmp, { recursive: true, force: true });
  if (existsSync(p)) cpSync(p, tmp, { recursive: true, dereference: true, preserveTimestamps: true });
  rmSync(p);
  if (existsSync(tmp)) renameSync(tmp, p);
}
for (const f of ['public/og.png', 'public/skill.md']) if (lstatSync(join(site, f), { throwIfNoEntry: false })?.isSymbolicLink()) rmSync(join(site, f));
rmSync(join(site, '.sync-builds'), { recursive: true, force: true });
rmSync(join(site, '.registry-builds'), { recursive: true, force: true });
rmSync(out, { recursive: true, force: true });
rmSync(join(pub, 'fx'), { recursive: true, force: true });
rmSync(join(pub, 'embed'), { recursive: true, force: true }); // the old DOM-effect iframes
rmSync(join(pub, '.well-known'), { recursive: true, force: true }); // no app link file ships while the app is not distributed
const finish = markIncomplete(OUTPUT_DIRS.map((d) => join(site, d)));
const fxDir = join(pub, 'fx');
const posterDir = join(pub, 'posters');
const captureDir = join(pub, 'captures');
const clipDir = join(pub, 'clips');
const registryOut = join(pub, 'r');
const ogPath = join(pub, 'og.png');
// Which effect the social card shows, so a new hero redraws it. Kept out of public/ so it is not deployed.
const ogMarker = join(site, 'node_modules', '.cache', 'isomer-og-effect');

// The simulator frame is 402x874 points; captures are shown small, so they are stored at 1.5x, not 3x.
const CAPTURE = { width: 402, height: 874, dpr: 1.5 };
const POSTER = { width: 800, height: 500 };
// Posters for demo and plain views are captures of the site's own live views (scripts/capture-posters.mjs, run after
// the build), in the shapes of scripts/poster-shapes.mjs; read here from its manifest, public/posters/capture.json.
// Reduced motion freezes on this moment unless the spec names one (poster.t).
const DEFAULT_POSTER_T = 2;
const TAGLINE = 'Animated effects for SwiftUI and React from one spec, checked frame by frame.';
// Same flags as packages/checker/web/capture.mjs, so posters come from the renderer the checker uses.
const CHROMIUM_ARGS = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'];

for (const d of [out, fxDir, posterDir, captureDir, clipDir]) mkdirSync(d, { recursive: true });

const readText = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null);
const readJson = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
const mtime = (p) => (existsSync(p) ? statSync(p).mtimeMs : 0);
const capitalised = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const warn = (msg) => console.warn(`sync-effects: ${msg}`);
// packages/react imports a runtime from the effect's folder (../../effects/<name>/web/x.js) or from its own
// copy (./runtimes/<name>/x.js); the registry installs every runtime next to the component, as ./x.js, and the
// component is a client component.
function localImports(src) {
  const local = src
    .replace(/(['"])(?:(?:\.\.\/)+effects\/[^/'"]+\/web|\.\/runtimes\/[^/'"]+)\/([^'"]+)\1/g, '$1./$2$1')
    .replace(/^\s*\/\/ For now the runtime[^\n]*\n/m, '');
  return /^\s*['"]use client['"]/.test(local) ? local : `'use client';\n${local}`;
}

// ---------------------------------------------------------------- catalog
const catalog = readJson(join(repo, 'catalog.json'));
// Site-only notes (presets, knob lines, poster moment, demo height); see src/lib/effect-notes.json.
const notes = readJson(join(site, 'src', 'lib', 'effect-notes.json')) ?? {};
if (!catalog || !Array.isArray(catalog.effects)) {
  console.error('sync-effects: catalog.json at the repo root is missing or has no effects list');
  process.exit(1);
}

// ---------------------------------------------------------------- registry, served at /r/
// Built fresh from the repository every time (never an earlier registry folder trusted as it is), into a new folder
// outside the repository, then copied into this run's build. Scores come from shownScore().
const freshRegistry = join(mkdtempSync(join(tmpdir(), 'isomer-site-registry-')), 'r');
process.on('exit', () => rmSync(dirname(freshRegistry), { recursive: true, force: true }));
execFileSync(process.execPath, [process.env.ISOMER_SYNC_REGISTRY_BUILD ?? join(repo, 'registry', 'build.mjs'), '--out', freshRegistry], { cwd: repo, stdio: 'inherit' });
const registryFiles = readdirSync(freshRegistry).filter((f) => f.endsWith('.json'));
if (!registryFiles.includes('index.json')) { console.error('sync-effects: the registry build wrote no index.json'); process.exit(1); }
mkdirSync(registryOut, { recursive: true });
for (const f of readdirSync(registryOut)) if (f.endsWith('.json')) rmSync(join(registryOut, f));
for (const f of registryFiles) cpSync(join(freshRegistry, f), join(registryOut, f));
const registryNames = new Set(registryFiles.filter((f) => f !== 'index.json').map((f) => f.replace(/\.json$/, '')));

// ---------------------------------------------------------------- the agent skill, served at /skill.md
// its effect table rebuilt now from the finished registry above and this run's proof state, never the committed copy
const skillSrc = join(repo, 'skill', 'SKILL.md');
if (existsSync(skillSrc)) writeFileSync(join(pub, 'skill.md'), skillText(repo, join(freshRegistry, 'index.json'), proofState).text);
rmSync(dirname(freshRegistry), { recursive: true, force: true });
// Shared demo assets (the Mona Sans files every demo.js loads as ../../_shared/fonts/).
const sharedSrc = join(effectsDir, '_shared');
if (existsSync(sharedSrc)) {
  for (const f of readdirSync(join(pub, '_shared'))) if (f !== 'INCOMPLETE') rmSync(join(pub, '_shared', f), { recursive: true, force: true });
  cpSync(sharedSrc, join(pub, '_shared'), { recursive: true });
}
else warn('skill/SKILL.md is missing, so /skill.md will 404');

// ---------------------------------------------------------------- effects
// Extra inputs beyond time and size, as { name, default }.
function extraInputs(spec) {
  return (spec?.inputs ?? [])
    .map((i) => (typeof i === 'string' ? { name: i, default: 0 } : { name: i.name, default: i.default ?? 0 }))
    .filter((i) => i.name !== 'time' && i.name !== 'size');
}

// Which inputs the pointer drives when there is no demo to drive them. tiltX/tiltY and px/py are the two
// conventions; the default tells the range (0 means -1..1 resting in the middle, anything else means 0..1).
function pointerOf(inputs) {
  for (const [x, y] of [['px', 'py'], ['tiltX', 'tiltY']]) {
    const ix = inputs.find((i) => i.name === x), iy = inputs.find((i) => i.name === y);
    if (ix && iy) return { x, y, range: ix.default === 0 ? 'signed' : 'unit' };
  }
  return null;
}

function knobsOf(spec, name) {
  const groups = readJson(join(effectsDir, name, 'knob-groups.json')) ?? {};
  if (spec?.knobs) {
    return Object.entries(spec.knobs).map(([key, k]) => ({
      name: key,
      type: k.type === 'color' ? 'color' : 'float',
      default: k.default,
      ...(typeof k.min === 'number' && { min: k.min }),
      ...(typeof k.max === 'number' && { max: k.max }),
      ...(typeof k.step === 'number' && { step: k.step }),
      ...(groups[key] ?? {}),
    }));
  }
  const defaults = readJson(join(effectsDir, name, 'knobs.json')) ?? {};
  return Object.entries(defaults).map(([key, v]) => ({ name: key, type: typeof v === 'string' ? 'color' : 'float', default: v, ...(groups[key] ?? {}) }));
}

// A demo's timers run on its own clock, as its animation frames do (16 demos use them: attract loops, steps, kicks).
// On real time, a timer kept firing while the view stood still and missed the clock being moved on to the poster
// moment, so the demo's state at that moment (Matchstrike's strike) depended on how long the page took. Takes the
// clock (now) and whether it runs; returns rearm(), called whenever it pauses, resumes or jumps. Plain script text:
// used by the demo host (frameHtml), which the posters are captured through too, so both reach the same state at a moment.
const VIRTUAL_TIMERS = `(function (now, running) {
  var rst = window.setTimeout.bind(window), rct = window.clearTimeout.bind(window), timers = new Map(), next = 1e9;
  function arm(id, t) { rct(t.real); t.real = running() ? rst(function () { fire(id); }, Math.max(0, t.due - now())) : 0; }
  function fire(id) {
    var t = timers.get(id);
    if (!t) return;
    if (!running() || now() < t.due - 0.5) return arm(id, t);
    if (t.every === null) timers.delete(id); else { t.due = Math.max(t.due + t.every, now()); arm(id, t); }
    if (typeof t.fn === 'function') t.fn.apply(window, t.args);
  }
  function add(fn, ms, args, every) {
    var d = Math.max(0, Number(ms) || 0), id = ++next, t = { fn: fn, args: args, due: now() + d, every: every ? Math.max(d, 1) : null, real: 0 };
    timers.set(id, t); arm(id, t); return id;
  }
  function clear(id) { var t = timers.get(id); if (t) { rct(t.real); timers.delete(id); } else rct(id); }
  window.setTimeout = function (fn, ms) { return add(fn, ms, [].slice.call(arguments, 2), false); };
  window.setInterval = function (fn, ms) { return add(fn, ms, [].slice.call(arguments, 2), true); };
  window.clearTimeout = clear; window.clearInterval = clear;
  function rearm() { Array.from(timers).sort(function (a, b) { return a[1].due - b[1].due; }).forEach(function (e) { arm(e[0], e[1]); }); }
  // The clock was moved on to 'to': every timer it passed fires now, in order, each with the clock reading the moment
  // it was due (at(ms) sets that reading, at(null) gives the clock back), paused or not. Left to a real timeout, one
  // came after the view had already stopped on its first frame, or not at all (Ruler's 25 to 40 minutes at 3.6 s,
  // before its poster moment at 5 s, showed in one run and not the next).
  rearm.passed = function (to, at) {
    for (var guard = 0; guard < 1000; guard++) {
      var first = null;
      timers.forEach(function (t, id) { if (t.due <= to + 0.5 && (!first || t.due < first[1].due)) first = [id, t]; });
      if (!first) break;
      var id = first[0], t = first[1], when = t.due;
      rct(t.real);
      if (t.every === null) timers.delete(id); else t.due += t.every;
      at(when);
      try { if (typeof t.fn === 'function') t.fn.apply(window, t.args); } finally { at(null); }
    }
    rearm();
  };
  return rearm;
})`;

// The host page for demo.js. Static, the same for every effect apart from the name and how it mounts.
//   canvas: demo.js draws over a 2D canvas whose frames come from the parent page's shared WebGL2 context.
//   dom:    a scene that draws its own DOM; demo.js is handed the runtime's own mount(root), and the view is live
//           once the scene has drawn.
// Every library host page (effects/<name>/web/index.html) gives the demo window.__isomer, the checker's hook,
// before it runs; a demo may take it over (the text effects do, to stop their own clock). So does this one.
function frameHtml(name, hasDemo, bg, mount = 'canvas') {
  const dom = mount === 'dom';
  return `<!doctype html>
<!-- Generated by apps/site/scripts/sync-effects.mjs. The demo host: runs ./demo.js ${dom ? 'on its DOM scene runtime' : `over a 2D canvas whose
     frames come from the parent page's one shared WebGL2 context`} (window.IsomerFx, src/fx/engine.ts). -->
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${dom ? '' : `<script type="importmap">{ "imports": { "/fx/${name}/${name}.js": "/fx/${name}/shared.js" } }</script>\n`}<style>html,body{margin:0;height:100%;overflow:hidden;background:${bg}}canvas{display:block;width:100vw;height:100vh}${dom ? 'canvas#c{display:none}' : ''}</style></head>
<body><canvas id="c" aria-hidden="true"></canvas>
<script type="module">
const c = document.getElementById('c');
// The view id comes from the iframe element first: static hosts with clean URLs redirect frame.html and may drop the query.
const id = (() => { try { return frameElement?.dataset.view ?? null; } catch { return null; } })() ?? new URLSearchParams(location.search).get('view');
const host = (() => { try { return parent !== window ? parent.IsomerFx : null; } catch { return null; } })();
const link = host?.attachFrame(id, window, c);
if (link) {
  window.__isomerLink = link;
  // The page owns this frame's clock: it pauses it while the view is off screen or standing still
  // (performance.now stops, animation frames wait, and the demo carries on exactly where it stopped), and moves it
  // forward when a view that stood on its poster moment starts from there.
  // Pinned: the first frame after the clock is moved or resumed is drawn at exactly the moment it was moved or
  // resumed to (the time between does not count), so a view that starts on its poster moment draws that moment
  // first, the frame its poster is a capture of. After that frame the engine is told (link.pinned).
  const realNow = performance.now.bind(performance), realRaf = requestAnimationFrame.bind(window);
  let lost = 0, pausedAt = null, qid = 0, pin = null, pinId = 0;
  // Every frame the demo asked for and has not had: one that comes due while the clock is paused waits for the resume
  // (run at once, it would move the demo on by a frame while it stands still).
  const pending = new Map();
  let at = null;
  Object.defineProperty(performance, 'now', { configurable: true, value: () => (at ?? pin ?? (pausedAt ?? realNow()) - lost) });
  const frameOf = (ts) => { if (pin !== null) { lost = ts - pin; pin = null; } return ts - lost; };
  // When the demo last rendered, on its own clock: the frame's time inside a frame, else the clock now. The engine
  // moves the clock on from there (seek), so the demo's clock reads exactly the moment asked for, however long it
  // took the engine to ask (a coin that lands at the poster moment lands, or not, the same every time).
  let frameTs = null, renderedAt = null;
  const run = (id, ts) => { const cb = pending.get(id); if (!cb || pausedAt !== null) return; pending.delete(id); frameTs = frameOf(ts); try { cb(frameTs); } finally { frameTs = null; } };
  window.requestAnimationFrame = (cb) => { const id = ++qid; pending.set(id, cb); if (pausedAt === null) realRaf((ts) => run(id, ts)); return id; };
  // (registered after the demo's own callbacks, so it runs after them, in the same frame)
  const pinNext = () => { pin = performance.now(); const me = ++pinId; realRaf((ts) => { if (me !== pinId || pausedAt !== null) return; frameOf(ts); link.pinned?.(); }); };
  window.cancelAnimationFrame = (id) => { pending.delete(id); };
  // Its timers too (VIRTUAL_TIMERS): they wait while it is paused, and fire when it is moved past them.
  const rearm = ${VIRTUAL_TIMERS}(() => performance.now(), () => pausedAt === null);
  link.gate?.({
    pause() { if (pausedAt === null) { if (pin !== null) { lost = realNow() - pin; pin = null; } pausedAt = realNow(); pinId++; rearm(); } },
    resume() { if (pausedAt === null) return; lost += realNow() - pausedAt; pausedAt = null; for (const id of [...pending.keys()]) realRaf((ts) => run(id, ts)); pinNext(); rearm(); },
    seek(ms) {
      if (ms > 0) {
        const to = (renderedAt ?? performance.now()) + ms;
        if (pin !== null) pin = to; else lost = (pausedAt ?? realNow()) - to;
        rearm.passed(to, (ms) => { at = ms; });
      }
      if (pausedAt === null) pinNext();
    },
  });
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => link.dpr() });
  // The date and time a demo reads (Newton's lock screen) start at one fixed moment, 9:41 on Wednesday 14 October 2026
  // in the visitor's own time zone, and run on the demo's clock: its poster (captured through this same frame) and its
  // live view then show the same time, as the stills of a product do.
  {
    const RealDate = Date, at = new RealDate(2026, 9, 14, 9, 41, 0).getTime() - performance.now();
    window.Date = class extends RealDate {
      constructor(...a) { if (a.length) super(...a); else super(at + performance.now()); }
      static now() { return Math.floor(at + performance.now()); }
    };
  }
  // No input reaches the demo before its view shows: its first shown frame is its poster, drawn at rest, whatever
  // the pointer was doing over the card meanwhile.
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointerover', 'pointerenter', 'mousedown', 'mousemove', 'mouseup', 'click', 'touchstart', 'touchmove', 'wheel', 'keydown'])
    addEventListener(type, (e) => { if (link.shown && !link.shown()) e.stopImmediatePropagation(); }, true);
  // A demo may copy its canvas straight after render (the library draws at once, and so does the engine: shim). If
  // the effect cannot draw yet (still compiling), the copy is made once it can, of the moment it was rendered at,
  // instead of copying a blank canvas (Washi's sheets).
  const realCopy = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (src, ...rest) {
    if (src instanceof HTMLCanvasElement && link.drawn && !link.drawn(src)) { link.deferCopy(src, () => realCopy.call(this, src, ...rest)); return; }
    return realCopy.call(this, src, ...rest);
  };
  // A demo is an example page inside the site: its links never navigate, not even to a #fragment.
  addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('a[href]')) e.preventDefault(); }, true);
  addEventListener('click', (e) => link.click(e));
  // After the demo has laid out, report how tall its content is, so a short preview scales it down whole (and a
  // full-bleed section on a phone grows to fit it). The host's own frames, not the demo's paused ones.
  const measure = () => {
    let top = Infinity, bottom = -Infinity;
    for (const el of document.body.querySelectorAll('*')) {
      if (el === c || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
      const r = el.getBoundingClientRect();
      if (r.height && r.width) { top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom); }
    }
    if (bottom - top > innerHeight + 2) link.measure(bottom - top);
  };
  const linkRender = link.render;
  const rendered = Object.assign((...a) => { renderedAt = frameTs ?? performance.now(); return linkRender(...a); }, linkRender);
  window.__isomer = { render: (t, k = link.knobs) => { rendered(t, k); return true; }, dpr: link.dpr() };
  // Its fonts in and its layout settled (two frames after): the engine lets a mirror's demo stop from then, and shows
  // a view only from then. Asked only once the demo has started (built its page): asked before, document.fonts.ready
  // answers at once, no font being asked for yet, and in WebKit a view showed its first frame with its text not yet
  // drawn (Dunes, Ember: the effect without its words for a frame). Every face the page declares is loaded first.
  let demoStarted;
  const started = new Promise((r) => { demoStarted = r; });
  started.then(() => new Promise((r) => realRaf(r))).then(() => Promise.all([...document.fonts].map((f) => (f.status === 'unloaded' ? f.load() : f.loaded).catch(() => {})))).then(() => document.fonts.ready).then(() => realRaf(() => realRaf(() => link.settled?.())));
  ${!hasDemo ? 'demoStarted();' : dom ? `// The scene draws itself. Once its font is in and it has drawn, the view is live; a view standing still shows
  // the poster moment until it starts (its clock is held, and moved on to there when it does).
  Promise.all([import('./${name}.js'), import('./demo.js')]).then(([{ mount }, m]) => {
    // The page's scroll, felt as this frame's own: a scene kicks on its frame's scroll (Swing's sign), and a demo
    // frame never scrolls. Its scroll offset reads the page's movement, and each page scroll is a scroll here.
    try {
      const pw = parent; let last = pw.scrollY, virt = 0;
      const se = document.scrollingElement || document.documentElement;
      Object.defineProperty(se, 'scrollTop', { configurable: true, get: () => virt, set: () => {} });
      Object.defineProperty(window, 'scrollY', { configurable: true, get: () => virt });
      // (only once the view shows, like any input: before, its frame is its poster, at rest)
      pw.addEventListener('scroll', () => { const y = pw.scrollY; if (link.shown && !link.shown()) { last = y; return; } virt += y - last; last = y; dispatchEvent(new Event('scroll')); }, { passive: true });
    } catch {}
    const scene = (root) => {
      const render = mount(root);
      link.sceneRoot?.(root);
      Promise.resolve(render.ready).then(() => {
        // its page as built, before any pose (what a mirror keeps as its own differs from here: engine linkPage). At
        // once, not a frame later: this runs before the demo's own wait for the same promise, so before it starts
        // playing; a frame later, a playing browser frame had already posed (Swing's letters at a hundredth of a
        // degree, its phone at rest), and the pose was taken for the phone's own, never copied.
        link.snapshot?.();
        realRaf(() => {
          if (link.t === null && !link.started()) render(link.posterT, { ...link.knobs });
          // the scene's own clock now, so moving it on to the poster moment lands on it exactly
          const own = Number(window.__isomer?.status?.()?.time);
          rendered(link.t ?? (Number.isFinite(own) ? own : 0), {});
        });
      }, (e) => link.fail(e));
      return render;
    };
    // Not measured: a scene's page is laid out for its frame (Swing's runs to 125% of it), so it shows at its
    // design size, top first, as its poster does.
    const run = m.default({ mount: scene, knobs: { ...link.knobs }, t: link.t });
    demoStarted();
    return Promise.resolve(run).catch((e) => link.fail(e));
  }).catch((e) => link.fail(e));` : "import('./demo.js').then((m) => { const run = m.default({ canvas: c, render: rendered, knobs: { ...link.knobs }, t: link.t }); demoStarted(); document.fonts.ready.then(() => realRaf(() => realRaf(measure))); return Promise.resolve(run).catch((e) => link.fail(e)); }).catch((e) => link.fail(e));"}
} else {
  // Opened on its own: draw with the effect's own runtime so the page still shows something.
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.round(innerWidth * dpr); c.height = Math.round(innerHeight * dpr);
  import('./${name}.js').then(({ mount }) => {
    ${dom ? `${hasDemo ? "import('./demo.js').then((m) => m.default({ mount, knobs: {}, t: null }));" : ''}` : `const render = mount(c);
    window.__isomer = { render: (t, k = {}) => { render(t, k); return true; }, dpr };
    ${hasDemo ? "import('./demo.js').then((m) => m.default({ canvas: c, render, knobs: {}, t: null }));" : 'const t0 = performance.now(); (function f(now) { render((now - t0) / 1000, {}); requestAnimationFrame(f); })(t0);'}`}
  });
}
</script></body></html>
`;
}

const effects = [];
const skipped = [];
const jobs = [];
const frames = [];
// The parity page's wrong-knob captures (src/lib/proof.json): only these variants are copied.
const proofSets = readJson(join(site, 'src', 'lib', 'proof.json'))?.sets ?? [];
// Each effect's colour before its first frame: the mean of its poster, cached against the poster's mtime.
const bgCachePath = join(site, 'node_modules', '.cache', 'isomer-bg.json');
const bgCache = readJson(bgCachePath) ?? {};
for (const entry of catalog.effects) {
  const { name } = entry;
  const dir = join(effectsDir, name);
  const webDir = join(dir, 'web');
  if (!existsSync(join(webDir, `${name}.js`))) {
    skipped.push(name);
    warn(`catalog lists ${name} but effects/${name}/web/${name}.js does not exist yet; left off the site`);
    continue;
  }
  const specPath = [join(repo, 'specs', `${name}.yaml`), join(dir, 'spec.yaml')].find(existsSync) ?? null;
  const specText = specPath ? readText(specPath) : null;
  const spec = specText ? parseYaml(specText) : null;
  const inputs = extraInputs(spec);
  const demoFile = spec?.platforms?.web?.demo ?? 'demo.js';
  const hasDemo = existsSync(join(webDir, demoFile)) && demoFile === 'demo.js';
  if (spec?.platforms?.web?.demo && !hasDemo) warn(`${name}: the spec names web/${spec.platforms.web.demo} but it is not there yet; the card uses a stand-in`);

  // Shader runtimes draw through the page's shared context. A scene runtime (platforms.web.mount: dom) draws
  // its own DOM, so its generated index.html is shown as is, in an iframe.
  const mount = spec?.platforms?.web?.mount === 'dom' ? 'dom' : 'canvas';
  // Runtime, demo and fonts into public/fx/<name>/, plus the demo host.
  const dest = join(fxDir, name);
  mkdirSync(dest, { recursive: true });
  for (const f of readdirSync(webDir)) {
    const p = join(webDir, f);
    if (statSync(p).isDirectory()) { if (f === 'fonts') cpSync(p, join(dest, f), { recursive: true }); continue; }
    if (f.endsWith('.js') || f.endsWith('.woff2') || f.endsWith('.txt') || (f === 'index.html' && mount === 'dom')) cpSync(p, join(dest, f));
  }
  frames.push({ dest, name, hasDemo });
  // In the demo host an import map points demo.js's `import { mount } from './<name>.js'` here, so a demo that
  // mounts extra canvases draws them through the page's shared context too. Everything else is the runtime's.
  writeFileSync(join(dest, 'shared.js'), `// Generated by apps/site/scripts/sync-effects.mjs. See frame.html.
import * as real from './${name}.js?real';
export * from './${name}.js?real';
export function mount(canvas) { const link = window.__isomerLink; return link ? link.extra(canvas) : real.mount(canvas); }
`);

  const fixture = readJson(join(dir, 'fixture.json')) ?? (spec?.fixture ? { times: spec.fixture.times, variants: spec.fixture.variants ?? [] } : null);
  // A score or mark reaches the site only where shownScore() gives one (packages/checker/lib/proof.mjs); otherwise the
  // effect has no parity at all, so its pages show no score, no mark and no text about it.
  const parity = shownScore(repo, name, proofState)?.record ?? null;
  if (!parity) warn(`${name}: no score shown (${verdict(repo, name, proofState).why})`);
  const times = fixture?.times ?? parity?.frames?.filter((f) => f.variant === 'base').map((f) => f.t) ?? [];

  // Base captures at every fixture time. The phone frame and the seam only ever show the iOS file.
  const captures = { web: {}, ios: {}, thumbs: { web: {}, ios: {} }, variants: {} };
  for (const t of times) {
    const file = `${name}-base-t${t}.png`;
    for (const side of ['web', 'ios']) {
      const src = join(dir, 'captures', side, file);
      if (!existsSync(src)) continue;
      const rel = `${side}-t${t}.png`;
      const path = join(captureDir, name, rel);
      mkdirSync(join(captureDir, name), { recursive: true });
      const thumb = path.replace(/\.png$/, '.jpg');
      if (!existsSync(path) || !existsSync(thumb) || Math.max(mtime(src), mtime(self)) > Math.min(mtime(path), mtime(thumb))) jobs.push({ type: 'capture', src, path, thumb });
      captures[side][String(t)] = `/captures/${name}/${rel}`;
      captures.thumbs[side][String(t)] = `/captures/${name}/${rel.replace(/\.png$/, '.jpg')}`;
    }
  }
  for (const { variant } of proofSets.filter((p) => p.name === name)) {
    for (const t of times) {
      const src = join(dir, 'captures', 'web', `${name}-${variant}-t${t}.png`);
      if (!existsSync(src)) continue;
      const rel = `${variant}-t${t}.png`;
      const path = join(captureDir, name, rel);
      if (!existsSync(path) || Math.max(mtime(src), mtime(self)) > mtime(path)) jobs.push({ type: 'capture', src, path });
      (captures.variants[variant] ??= {})[String(t)] = `/captures/${name}/${rel}`;
    }
  }

  // A simulator recording: frame 0 is t = 0. Only a file under clips/ios/ counts; clips/<name>.mp4 is the web recorder's.
  let iosClip = null;
  const clipSrc = join(repo, 'clips', 'ios', `${name}.mp4`);
  if (existsSync(clipSrc)) {
    cpSync(clipSrc, join(clipDir, `${name}-ios.mp4`));
    iosClip = `/clips/${name}-ios.mp4`;
  }

  // The moment the site's views start from and their still pictures show: the site's own startT when the spec's poster
  // moment comes after the effect's action is over (a visitor would play a card and see nothing happen), else the spec's.
  const posterT = typeof notes[name]?.startT === 'number' ? notes[name].startT : typeof spec?.poster?.t === 'number' ? spec.poster.t : typeof notes[name]?.posterT === 'number' ? notes[name].posterT : DEFAULT_POSTER_T;
  const posterPath = join(posterDir, `${name}.jpg`);
  const posterInputs = [self, specPath, join(site, 'src', 'lib', 'effect-notes.json'), ...readdirSync(webDir).map((f) => join(webDir, f))].filter(Boolean);
  if (!existsSync(posterPath) || Math.max(...posterInputs.map(mtime)) > mtime(posterPath)) jobs.push({ type: 'poster', name, t: posterT, path: posterPath });

  const swiftView = spec?.platforms?.ios?.view ?? `${capitalised(name)}View`;
  const swiftPath = [join(swiftDir, 'Generated', `${swiftView}.swift`), join(swiftDir, `${swiftView}.swift`)].find(existsSync) ?? null;
  const metalPath = join(dir, `${name}.metal`);
  const webSources = [`${name}.js`, `${name}.glsl.js`].filter((f) => existsSync(join(webDir, f))).map((f) => ({ file: `components/isomer/${f}`, content: readText(join(webDir, f)) }));
  // The React component exactly as `npx shadcn add` installs it: the registry item's own .tsx, so the file the
  // code panel copies, its path and its imports agree with the files the registry puts next to it. Without a
  // registry item, packages/react/src/<Title>.tsx with every runtime import made local, as the registry does.
  const item = readJson(join(registryOut, `${name}.json`)); // the registry built above
  const target = (f) => f.target ?? `components/${f.path}`;
  const itemTsx = item?.files?.find((f) => target(f) === `components/isomer/${name}.tsx`);
  const reactPath = join(repo, 'packages', 'react', 'src', `${capitalised(name)}.tsx`);
  const react = itemTsx
    ? { file: target(itemTsx), content: itemTsx.content }
    : existsSync(reactPath)
      ? { file: `components/isomer/${name}.tsx`, content: localImports(readText(reactPath)) }
      : null;
  const hookPath = join(repo, 'packages', 'react', 'src', 'useIsomerCanvas.ts');
  const NOTES = { [`${name}.tsx`]: 'React component', 'useIsomerCanvas.ts': 'Canvas hook', 'live.ts': 'Live inputs', [`${name}.js`]: 'WebGL2 runtime', [`${name}.glsl.js`]: 'Shader', [`${name}.image.js`]: 'Text atlas' };
  const webFiles = item?.files
    ? item.files.map((f) => ({ path: target(f), note: NOTES[target(f).split('/').pop()] ?? 'Support file', bytes: Buffer.byteLength(f.content ?? '') }))
    : [react && { path: react.file, note: 'React component', bytes: Buffer.byteLength(react.content) }, existsSync(hookPath) && { path: 'components/isomer/useIsomerCanvas.ts', note: 'Canvas hook', bytes: statSync(hookPath).size }, ...webSources.map((w) => ({ path: w.file, note: w.file.endsWith('.glsl.js') ? 'Shader' : 'WebGL2 runtime', bytes: Buffer.byteLength(w.content) }))].filter(Boolean);

  effects.push({
    name,
    title: entry.title ?? capitalised(name),
    category: entry.category ?? 'Backgrounds',
    demoCaption: entry.demo ?? '',
    description: spec?.description ?? '',
    kind: spec?.kind ?? 'background',
    geometry: spec?.shader?.geometry ?? 'size',
    mount,
    knobs: knobsOf(spec, name),
    inputs,
    pointer: pointerOf(inputs),
    posterT,
    // Knobs for its catalogue card only (an effect whose default stands still, given motion to show there).
    cardKnobs: notes[name]?.cardKnobs ?? null,
    fixture: fixture ? { times: fixture.times ?? [], variants: fixture.variants ?? [] } : null,
    demo: hasDemo,
    parity,
    captures,
    iosClip,
    spec: specText,
    specFile: specPath ? relative(repo, specPath) : null,
    swiftView,
    swift: swiftPath ? { file: `Isomer/${swiftView}.swift`, content: readText(swiftPath) } : null,
    metal: existsSync(metalPath) ? { file: `Isomer/${name}.metal`, content: readText(metalPath) } : null,
    web: webSources,
    react,
    // What `npx shadcn add` and `isomer add --swift` copy in, with sizes, for the install panel.
    files: {
      web: webFiles,
      ios: [swiftPath && { path: `Isomer/${swiftView}.swift`, note: 'SwiftUI view', bytes: statSync(swiftPath).size }, existsSync(metalPath) && { path: `Isomer/${name}.metal`, note: 'Metal shader', bytes: statSync(metalPath).size }].filter(Boolean),
    },
    registry: registryNames.has(name),
  });
}

if (!effects.length) {
  console.error('sync-effects: no effect in catalog.json has a built web runtime; nothing to show');
  process.exit(1);
}
let heroName = catalog.hero;
let heroFallback = false;
if (!effects.some((e) => e.name === heroName)) {
  heroFallback = true;
  warn(`the catalog hero "${catalog.hero}" is not built yet; the landing page runs ${effects[0].name} instead`);
  heroName = effects[0].name;
}

// Drop generated files of effects that are no longer listed.
const names = new Set(effects.map((e) => e.name));
// (INCOMPLETE stays until the end checks pass)
for (const f of readdirSync(posterDir)) if (f !== 'INCOMPLETE' && !names.has(f.replace(/(-(plain-)?(r\d+|p|n\d*)(-wk)?(-d\d+)?)?\.(png|jpg)$/, '')) && !/^lettering-/.test(f) && f !== 'capture.json') rmSync(join(posterDir, f), { force: true });
for (const f of readdirSync(captureDir)) if (f !== 'INCOMPLETE' && !names.has(f)) rmSync(join(captureDir, f), { recursive: true, force: true });
for (const f of readdirSync(clipDir)) if (f !== 'INCOMPLETE' && !names.has(f.replace(/-ios\.mp4$/, ''))) rmSync(join(clipDir, f), { force: true });

const ogInputs = [self, ...readdirSync(join(effectsDir, heroName, 'web')).map((f) => join(effectsDir, heroName, 'web', f))];
if (!existsSync(ogPath) || Math.max(...ogInputs.map(mtime)) > mtime(ogPath) || readText(ogMarker) !== heroName) {
  jobs.push({ type: 'og', name: heroName, t: effects.find((e) => e.name === heroName).posterT });
}

// Poster colours: measured in the browser the posters are drawn with, cached against each poster's mtime.
for (const e of effects) {
  const posterPath = join(posterDir, `${e.name}.jpg`);
  const posterJob = jobs.some((j) => j.type === 'poster' && j.name === e.name);
  if (posterJob || !bgCache[e.name] || bgCache[e.name].mtime !== mtime(posterPath)) jobs.push({ type: 'colour', name: e.name, path: posterPath });
}

const drawn = await runJobs(jobs);
// The captured posters (scripts/capture-posters.mjs): every shape in both engines, or none at all (a view then has
// no poster until a capture exists: the build captures them and builds again).
const captured = readJson(join(posterDir, 'capture.json'))?.posters ?? {};
const placeholders = readJson(join(posterDir, 'capture.json'))?.placeholders ?? {};
function capturedPosters(name, kind) {
  const got = captured[name]?.[kind];
  if (!got) return null;
  const keys = Object.keys(got);
  const files = (x) => DENSITIES.map((d) => `${densityFile(x.base, d)}.${x.ext}`);
  if (!keys.length || !keys.every((k) => ENGINES.every((en) => got[k][en || 'c'] && files(got[k][en || 'c']).every((f) => existsSync(join(posterDir, f)))))) return null;
  // { key: [Chromium base, w, h, WebKit base, w, h, extension] }: a density's file is densityFile(base, d) + ext
  return Object.fromEntries(keys.map((k) => [k, [...ENGINES.flatMap((en) => { const x = got[k][en || 'c']; return [`/posters/${x.base}`, x.w, x.h]; }), got[k].c.ext]]));
}
for (const e of effects) {
  e.poster = existsSync(join(posterDir, `${e.name}.jpg`)) ? `/posters/${e.name}.jpg` : null;
  // Each shape's poster and the layout size it was captured at, per engine: { key: [url, w, h, wkUrl, wkW, wkH] }.
  e.demoPosters = e.demo ? capturedPosters(e.name, 'demo') : null;
  e.plainPosters = capturedPosters(e.name, 'plain');
  // (a tiny blurred copy of its card poster, under every poster of it: capture-posters.mjs)
  e.placeholder = placeholders[e.name] ?? null;
}
mkdirSync(dirname(bgCachePath), { recursive: true });
writeFileSync(bgCachePath, JSON.stringify(bgCache, null, 2) + '\n');
for (const e of effects) e.bg = bgCache[e.name]?.bg ?? '#0a0a0b';
// The demo host for each effect, opaque in the effect's own colour from its first paint.
// The shapes (SHAPE_BOUNDS) as container queries: each view shows its shape's poster, WebKit's in WebKit.
mkdirSync(join(site, 'src', 'generated'), { recursive: true });
writeFileSync(join(site, 'src', 'generated', 'poster-shapes.css'), `/* Generated by apps/site/scripts/sync-effects.mjs (DEMO_SHAPES): the poster each view shape shows. */
.fxv-poster[data-shaped] { background-image: var(--p-${PHONE_SHAPE.key}); }
html[data-engine='webkit'] .fxv-poster[data-shaped] { background-image: var(--q-${PHONE_SHAPE.key}); }
${SHAPE_BOUNDS.map((b) => `@container (aspect-ratio >= ${b.from})${b.to ? ` and (aspect-ratio < ${b.to})` : ''} {
  .fxv-poster[data-shaped] { background-image: var(--p-${b.key}); }
  html[data-engine='webkit'] .fxv-poster[data-shaped] { background-image: var(--q-${b.key}); }
}`).join('\n')}
/* A natural slot (EffectView natural) at most NATURAL_MAX wide: its page laid out at the narrowest of NATURAL_SHAPES at or
   above the slot's width, across the full width, top first; its band (Bands.tsx, container glassband) that shape from
   the first paint. */
${NATURAL_SHAPES.map((n, i, all) => `@container ${i ? `(width > ${all[i - 1].width}px) and ` : ''}(width <= ${Math.min(n.width, 500)}px) {
  .fxv-poster[data-shaped][data-natural] { background-image: var(--p-${n.key}); background-size: 100% auto; background-position: 0 0; }
  html[data-engine='webkit'] .fxv-poster[data-shaped][data-natural] { background-image: var(--q-${n.key}); }
}
@container glassband ${i ? `(width > ${all[i - 1].width}px) and ` : ''}(width <= ${Math.min(n.width, 500)}px) {
  .glass[data-natural] { height: auto; aspect-ratio: var(--nat-c-${n.key}); }
  html[data-engine='webkit'] .glass[data-natural] { aspect-ratio: var(--nat-w-${n.key}); }
}`).join('\n')}
`);
for (const f of frames) { const e = effects.find((x) => x.name === f.name); writeFileSync(join(f.dest, 'frame.html'), frameHtml(f.name, f.hasDemo, e.bg, e.mount)); }

// The home page's lettering: Gilt compiled with the section's own line, by the same compiler, into public/fx.
const LETTERING = { name: 'gilt-heading', text: 'Even the type.' };
const lettering = { name: null, text: LETTERING.text, plainPosters: null };
if (effects.some((e) => e.name === 'gilt')) {
  try {
    const { build } = await import(pathToFileURL(join(repo, 'packages', 'compiler', 'src', 'build.mjs')).href);
    const tmp = mkdtempSync(join(tmpdir(), 'isomer-lettering-'));
    try {
      const spec = readFileSync(join(repo, 'specs', 'gilt.yaml'), 'utf8').replace(/^text:\s*\{\s*string:\s*("[^"]*"|[^,]*),/m, `text: { string: ${JSON.stringify(LETTERING.text)},`);
      if (!spec.includes(JSON.stringify(LETTERING.text))) throw new Error('specs/gilt.yaml has no text line to replace');
      writeFileSync(join(tmp, 'gilt.yaml'), spec);
      const { files } = build(join(tmp, 'gilt.yaml'));
      const dest = join(fxDir, LETTERING.name);
      mkdirSync(dest, { recursive: true });
      for (const f of files) if (f.path.startsWith('effects/gilt/web/') && f.path.endsWith('.js')) writeFileSync(join(dest, f.path.slice('effects/gilt/web/'.length)), f.content);
      writeFileSync(join(dest, `${LETTERING.name}.js`), `// Generated by apps/site/scripts/sync-effects.mjs: Gilt, compiled with the home page's heading.\nexport * from './gilt.js';\n`);
      lettering.name = LETTERING.name;
      // its captures (scripts/capture-posters.mjs: the sign alone, transparent), if any
      lettering.plainPosters = capturedPosters('lettering', 'plain');
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  } catch (e) {
    warn(`the lettering heading could not be compiled (${e.message}); the home page sets it as plain text`);
  }
}
// Without Playwright the captures are copied at full size, so the pages still have them.
for (const job of jobs) if (job.type === 'capture' && !drawn && !existsSync(job.path)) cpSync(job.src, job.path);

const data = {
  hero: { name: heroName, requested: catalog.hero, fallback: heroFallback },
  categories: catalog.categories ?? [...new Set(effects.map((e) => e.category))],
  skipped,
  lettering,
  // The view shapes posters are drawn at (see DEMO_SHAPES): EffectView lays a live demo out at its view's shape.
  posterShapes: { shapes: SHAPE_BOUNDS, phone: PHONE_SHAPE.key },
  effects,
};
// The source files go in their own file: only an effect's own page (a server component) reads them, so the
// catalog every page ships to the browser stays small.
const sources = {};
for (const e of effects) {
  sources[e.name] = { spec: e.spec, swift: e.swift, metal: e.metal, web: e.web, react: e.react };
  e.reactName = e.react?.content.match(/export function (\w+)\(/)?.[1] ?? capitalised(e.name);
  delete e.spec; delete e.swift; delete e.metal; delete e.web; delete e.react;
}
writeFileSync(join(out, 'site.json'), JSON.stringify(data, null, 2) + '\n');
writeFileSync(join(out, 'sources.json'), JSON.stringify(sources) + '\n');
console.log(`sync-effects: registry ${registryFiles.length} file(s) in public/r/`);
console.log(`sync-effects: catalog ${effects.map((e) => `${e.name}${e.demo ? '' : ' (no demo.js)'}${e.parity ? '' : ' (no score shown)'}${Object.keys(e.captures.ios).length ? '' : ' (no iOS captures)'}`).join(', ')}`);
console.log(`sync-effects: hero ${heroName}${heroFallback ? ` (fallback; ${catalog.hero} not built)` : ''}`);

// ---------------------------------------------------------------- the end checks, then the markers go
// (ISOMER_SYNC_TEST_MIDRUN names a script run here, so a test can change the repository while a sync runs.)
if (process.env.ISOMER_SYNC_TEST_MIDRUN) execFileSync(process.execPath, [process.env.ISOMER_SYNC_TEST_MIDRUN], { cwd: repo, stdio: 'inherit' });
{
  const missing = [];
  for (const e of effects) {
    if (!existsSync(join(fxDir, e.name))) missing.push(`public/fx/${e.name}`);
    if (!existsSync(join(registryOut, `${e.name}.json`))) missing.push(`public/r/${e.name}.json`);
  }
  for (const f of [join(registryOut, 'index.json'), join(out, 'site.json'), join(out, 'sources.json')]) if (!existsSync(f)) missing.push(relative(site, f));
  if (missing.length) { console.error(`sync-effects: the build is incomplete (${missing.slice(0, 5).join(', ')}); its folders keep INCOMPLETE`); process.exit(1); }
  const moved = proofUnchanged(repo, proofState, 'the site was being synced');
  if (moved) { console.error(`sync-effects: ${moved}; its folders keep INCOMPLETE, so the site will not build`); process.exit(1); }
  finish();
  console.log('sync-effects: done; every output folder checked');
}

async function runJobs(jobs) {
  if (!jobs.length) return true;
  let chromium;
  try {
    ({ chromium } = createRequire(join(repo, 'packages', 'checker', 'web', 'package.json'))('playwright'));
  } catch {
    warn('Playwright not found in packages/checker/web, posters and the social card skipped (run npm install there)');
    return false;
  }
  // ES modules do not load over file://, so serve effects/ (and the site's fonts) on loopback, as the checker does.
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.woff2': 'font/woff2' };
  const server = createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const root = url.startsWith('/__site/fonts/') ? join(site, 'public') : url.startsWith('/__site/') ? pub : effectsDir;
    const f = join(root, url.replace(/^\/__site\//, '/'));
    if (!f.startsWith(root) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' });
    // A demo poster's host page: the demo's render wrapped, so the poster page knows the time the demo first drew at.
    if (/\/web\/index\.html$/.test(url) && req.url.includes('poster=1')) return res.end(readFileSync(f, 'utf8').replace('m.default({ canvas: c, render,', 'm.default({ canvas: c, render: window.__wrap(render),'));
    res.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ args: CHROMIUM_ARGS });
  let posters = null;
  try {
    posters = await browser.newContext({ viewport: { width: POSTER.width, height: POSTER.height }, deviceScaleFactor: 1 });
    const captures = await browser.newContext({ viewport: { width: CAPTURE.width, height: CAPTURE.height }, deviceScaleFactor: CAPTURE.dpr });
    for (const job of jobs) {
      if (job.type === 'og') { await drawOg(browser, base, job); continue; }
      if (job.type === 'colour') {
        if (!existsSync(job.path)) continue;
        const page = await posters.newPage();
        await page.goto(`${base}/__site/posters/${job.name}.jpg`);
        await page.waitForFunction(() => document.images[0]?.complete && document.images[0].naturalWidth > 0, null, { timeout: 15000 });
        const bg = await page.evaluate(() => {
          const im = document.images[0], c = document.createElement('canvas');
          c.width = 64; c.height = 40;
          const x = c.getContext('2d');
          x.drawImage(im, 0, 0, 64, 40);
          const d = x.getImageData(0, 0, 64, 40).data;
          let r = 0, g = 0, b = 0;
          for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
          const n = d.length / 4, hex = (v) => Math.round(v / n).toString(16).padStart(2, '0');
          return `#${hex(r)}${hex(g)}${hex(b)}`;
        });
        bgCache[job.name] = { mtime: mtime(job.path), bg };
        await page.close();
        continue;
      }
      if (job.type === 'poster') {
        const page = await posters.newPage();
        const errs = [];
        page.on('pageerror', (e) => errs.push(e.message));
        await page.goto(`${base}/${job.name}/web/index.html?t=${job.t}&knobs=%7B%7D`);
        await page.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 }).catch((e) => {
          throw new Error(`poster for ${job.name}: ${errs.join('; ') || e.message}`);
        });
        await page.screenshot({ path: job.path, type: 'jpeg', quality: 82 });
        await page.close();
      } else {
        const page = await captures.newPage();
        const url = `${base}/${relative(effectsDir, job.src).split('\\').join('/')}`;
        await page.setContent(`<body style="margin:0;background:#000"><img src="${url}" style="display:block;width:${CAPTURE.width}px;height:${CAPTURE.height}px"></body>`);
        await page.waitForFunction(() => document.images[0]?.complete && document.images[0].naturalWidth > 0, null, { timeout: 15000 });
        await page.screenshot({ path: job.path, scale: 'device' });
        // A small copy for the badge's proof sheet, which loads on hover.
        if (job.thumb) await page.screenshot({ path: job.thumb, scale: 'css', type: 'jpeg', quality: 84 });
        await page.close();
      }
    }
    const count = (type) => jobs.filter((j) => j.type === type).length;
    console.log(`sync-effects: drew ${count('poster')} poster(s), ${count('demo-poster')} demo poster(s), ${count('capture')} capture(s), ${count('colour')} poster colour(s)${count('og') ? ', og.png' : ''}`);
    return true;
  } finally {
    await browser.close();
    server.close();
  }
}

// The hero effect frozen at its poster moment under the wordmark and the claim, at exactly 1200x630.
async function drawOg(browser, base, job) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${base}/${job.name}/web/index.html?t=${job.t}&knobs=%7B%7D`);
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 });
  await page.evaluate(({ tagline, font }) => {
    const style = document.createElement('style');
    style.textContent = `@font-face { font-family: 'Mona Sans'; src: url(${font}) format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; }`;
    document.head.append(style);
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:64px 72px;color:#f3f1ec;font-family:"Mona Sans",sans-serif;-webkit-font-smoothing:antialiased;background:radial-gradient(70% 60% at 30% 30%, rgba(7,7,8,0.7), transparent 80%)';
    box.innerHTML = `<div style="display:flex;align-items:center;gap:14px;font-size:34px;font-weight:640;font-stretch:116%;letter-spacing:-0.03em"><svg width="46" height="32" viewBox="0 0 26 18" fill="none"><circle cx="9" cy="9" r="7.6" stroke="#f3f1ec" stroke-width="1.6"/><circle cx="17" cy="9" r="7.6" stroke="#f3f1ec" stroke-width="1.6"/><path d="M13 2.85A7.6 7.6 0 0 1 13 15.15A7.6 7.6 0 0 1 13 2.85Z" fill="#ff7a3d"/></svg>isomer</div>`;
    const line = document.createElement('div');
    line.textContent = tagline;
    line.style.cssText = 'max-width:900px;font-size:60px;line-height:1;font-weight:570;font-stretch:114%;letter-spacing:-0.042em;text-shadow:0 2px 30px rgba(0,0,0,.6)';
    box.append(line);
    document.body.append(box);
  }, { tagline: TAGLINE, font: `${base}/__site/fonts/MonaSans-latin.woff2` });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: ogPath });
  mkdirSync(dirname(ogMarker), { recursive: true });
  writeFileSync(ogMarker, job.name);
  await ctx.close();
}
