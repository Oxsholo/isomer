// play.js in a real browser, rendering through the page's shared pool: it draws exactly the frame the bare runtime
// draws, holds and resumes its clock, honours reduced motion, stops on dispose; the page has one WebGL context
// however many effects it runs, every effect keeps its GL state, its last frame and its own program; the browser
// taking the shared context away costs no picture; one player per canvas; it follows a change of pixel ratio and a
// resize in the same frame; it stops for CSS visibility and a zero-sized box; without IntersectionObserver it never
// pauses; more effects than a frame allows take turns; two copies of the player share one pool; and the examples in
// its header comment run as written. Off-screen and hidden-tab measurements are in packages/react/test/offscreen.mjs,
// the scrolling and jumping matrix in surfaces.mjs. Software rendering (SwiftShader) throughout; the real-GPU
// versions are the by-hand scripts in packages/react/test/hardware/.
//   ISOMER_PLAY=<file> node --test play.test.mjs     the same tests against another play.js (an older one)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const REPO = resolve(fileURLToPath(new URL('../../', import.meta.url)));
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'];
const PAGE = `<!doctype html><html lang="en"><head><style>html,body{margin:0;background:#000}</style></head><body>
<div id="spacer"></div>
<div id="box" style="width:320px;height:200px"><canvas id="a" style="display:block;width:100%;height:100%"></canvas></div>
<canvas id="b" width="320" height="200" style="display:block;width:320px;height:200px"></canvas>
<script type="module">
import { play } from '/packages/runtime-web/play.js';
const query = new URLSearchParams(location.search);
// ?top=<px> puts the canvas that far down the page; ?box=<css> adds to its box's style
document.getElementById('spacer').style.height = (query.get('top') ?? 0) + 'px';
if (query.get('box')) document.getElementById('box').style.cssText += query.get('box');
const name = query.get('c');
const { mount } = await import('/effects/' + name + '/web/' + name + '.js');
// Every time the runtime draws, through the player or not.
window.ts = [];
window.playRaw = play;
window.mountRaw = mount;
const logged = (canvas, options) => { const render = mount(canvas, options); const r = (t, k) => { window.ts.push(t); render(t, k); }; r.dispose = render.dispose; return r; };
window.play = (options) => (window.player = play(document.getElementById('a'), logged, options));
window.bare = (t) => { const c = document.getElementById('b'); mount(c, { preserveDrawingBuffer: true })(t, {}); return c.toDataURL(); };
window.shown = () => document.getElementById('a').toDataURL();
window.ready = true;
</script></body></html>`;

// Speed: run only by `npm run test:speed` (ISOMER_SPEED=1), on the graphics card with the screen unlocked.
const SPEED = process.env.ISOMER_SPEED === '1';
const speedOnly = SPEED ? {} : { skip: 'a speed check: npm run test:speed' };
let server, browser, base;
before(async () => {
  server = createServer((req, res) => {
    const path = decodeURIComponent(req.url.split('?')[0]);
    if (path === '/page.html' || path === '/example.html' || path === '/background.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(path === '/page.html' ? PAGE : path === '/example.html' ? EXAMPLE_PAGE : BG_PAGE); return; }
    let body;
    const file = path === '/packages/runtime-web/play.js' && process.env.ISOMER_PLAY ? process.env.ISOMER_PLAY : join(REPO, path === '/contour-atlas.png' ? '/effects/contour/contour-atlas.png' : path);
    try { body = readFileSync(file); } catch { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': extname(path) === '.js' ? 'text/javascript' : 'application/octet-stream' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  if (SPEED) (await import('../checker/lib/speed-guard.mjs')).refuseUnlessMeasurable('play.js speed tests');
  browser = await chromium.launch(SPEED ? { headless: false } : { args: ARGS });
  if (SPEED) console.log(`play.js speed tests: renderer ${await (await import('../checker/lib/speed-guard.mjs')).refuseSoftwareBrowser('play.js speed tests', browser)}`);
  console.log(`play.js tests: Chromium ${browser.version()}, ${SPEED ? 'visible window, graphics card' : 'software renderer'}`);
});
after(async () => { await browser?.close(); server?.close(); });

async function open(name, contextOptions = {}, { init, query = '', path = 'page.html' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 500 }, deviceScaleFactor: 1, ...contextOptions });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${base}/${path}?c=${name}${query}`);
  await page.waitForFunction(() => window.ready);
  return { page, errors, close: () => ctx.close() };
}
const frames = (page, n = 5) => page.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

for (const name of ['dotgrid', 'contour', 'aurora']) {
  test(`${name}: the player at a fixed time draws the bare runtime's frame, byte for byte`, async () => {
    const { page, errors, close } = await open(name);
    try {
      for (const t of [1, 4]) {
        await page.evaluate((t) => { window.player?.dispose(); window.ts.length = 0; window.play({ time: t, preserveDrawingBuffer: true }); }, t);
        await page.waitForFunction(() => window.ts.length > 0);
        // the first frame is copied in at rising alpha (FADE_MS): compare the frame once it is whole
        await page.waitForFunction(() => !globalThis.__isomerPool.stats().surfaces.some((s) => s.fading));
        await frames(page, 2);
        const [played, bare] = await page.evaluate((t) => [window.shown(), window.bare(t)], t);
        assert.ok(played.length > 2000, 'the frame has content');
        assert.equal(played, bare, `t = ${t}`);
      }
      assert.deepEqual(errors, []);
    } finally { await close(); }
  });
}

test('paused holds the clock and the frame; resuming carries on from it; knobs still redraw while held', async () => {
  const { page, errors, close } = await open('aurora');
  try {
    await page.evaluate(() => window.play({}));
    await page.waitForFunction(() => window.ts.length > 5);
    await page.evaluate(() => window.player.set({ paused: true }));
    await frames(page, 3);
    const held = await page.evaluate(() => ({ n: window.ts.length, last: window.ts.at(-1), t: window.player.t }));
    await wait(700);
    const later = await page.evaluate(() => ({ n: window.ts.length, t: window.player.t }));
    assert.equal(later.n, held.n, 'nothing is drawn while paused');
    assert.equal(later.t, held.t, 'the clock stands still');
    await page.evaluate(() => window.player.set({ knobs: { accent: '#ff0000' } }));
    assert.deepEqual(await page.evaluate(() => window.ts.slice(-1)), [held.last], 'a knob change redraws the held frame once');
    await page.evaluate(() => window.player.set({ paused: false }));
    await page.waitForFunction((n) => window.ts.length > n + 3, later.n);
    const first = await page.evaluate((n) => window.ts[n + 1], later.n);
    assert.ok(first - held.last < 0.25, `the clock carried on from ${held.last}, not from the 0.7 s it was paused (first frame at ${first})`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('reduced motion draws the poster time once and runs no clock', async () => {
  const { page, errors, close } = await open('aurora', { reducedMotion: 'reduce' });
  try {
    await page.evaluate(() => window.play({ posterTime: 8 }));
    await frames(page, 10);
    assert.deepEqual(await page.evaluate(() => window.ts), [8]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('settleAt stops the clock on that exact frame; dispose stops everything', async () => {
  const { page, errors, close } = await open('dotgrid');
  try {
    await page.evaluate(() => window.play({ settleAt: 0.3 }));
    await page.waitForFunction(() => window.ts.includes(0.3));
    await frames(page, 5);
    const ts = await page.evaluate(() => window.ts);
    assert.equal(ts.at(-1), 0.3);
    assert.ok(ts.slice(0, -1).every((t) => t < 0.3) && ts.length > 2, 'the clock ran up to it');
    await page.evaluate(() => { window.player.dispose(); window.ts.length = 0; window.play({}); });
    await page.waitForFunction(() => window.ts.length > 3);
    const n = await page.evaluate(() => { window.player.dispose(); return window.ts.length; });
    await frames(page, 5);
    assert.equal(await page.evaluate(() => window.ts.length), n, 'no frames after dispose');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// The pool's own context, as the browser would take it.
const LOSE = (restore) => {
  const gl = globalThis.__isomerPool.canvases()[0].getContext('webgl2'), ext = gl.getExtension('WEBGL_lose_context');
  ext.loseContext();
  if (restore !== null) setTimeout(() => ext.restoreContext(), restore);
};

test('the browser takes the shared context: the canvas keeps its frame, and the effect draws again on the same clock once it is back or replaced', async () => {
  const { page, errors, close } = await open('contour');
  try {
    await page.evaluate(() => window.play({}));
    await page.waitForFunction(() => window.ts.length > 5);
    for (const restore of [300, null]) { // given back after 0.3 s; never given back (the pool makes a new one after 2 s)
      // the last frame drawn before the loss, read in the same task as the loss
      const before = await page.evaluate(([lose, restore]) => { const t = window.ts.at(-1); new Function('return ' + lose)()(restore); window.ts.length = 0; return { frame: window.shown(), t }; }, [LOSE.toString(), restore]);
      await wait(150);
      assert.equal(await page.evaluate(() => window.ts.length), 0, 'nothing draws while it is gone');
      assert.ok((await page.evaluate(() => window.shown())).length > 2000, 'the canvas still shows a frame');
      await page.waitForFunction(() => window.ts.length > 3, null, { timeout: 15000 });
      const first = await page.evaluate(() => window.ts[0]);
      // the clock used to jump by the time the context was gone (about 2 s)
      assert.ok(first >= before.t && first - before.t <= 1 / 60, `drawing carried on from ${before.t}, within one frame (first frame after: ${first})`);
      assert.notEqual(before.frame, '', 'it had a frame');
    }
    assert.equal(await page.evaluate(() => globalThis.__isomerPool.canvases().length), 1, 'one pool context, replaced in place');
    assert.deepEqual(errors.filter((e) => !/CONTEXT_LOST|context lost/i.test(e)), []);
  } finally { await close(); }
});

// ---------------------------------------------------------------- pausing, resizing and replacing

const drawsIn = async (page, ms) => { const a = await page.evaluate(() => window.ts.length); await wait(ms); return (await page.evaluate(() => window.ts.length)) - a; };

test('an effect that cannot start does not hold up the others, and is not retried until something changes', async () => {
  const { page, errors, close } = await open('dotgrid');
  try {
    await page.evaluate(() => {
      document.body.innerHTML = '<div id="grid" style="display:flex;flex-wrap:wrap;gap:4px"></div>';
      window.draws = []; window.starts = 0;
      for (let i = 0; i < 11; i++) {
        const box = document.createElement('div');
        box.style.cssText = 'width:90px;height:60px';
        const c = document.createElement('canvas');
        c.id = 'c' + i;
        c.style.cssText = 'display:block;width:100%;height:100%';
        box.appendChild(c);
        document.getElementById('grid').appendChild(box);
        window.draws[i] = 0;
        const counted = (canvas, options) => { const r = window.mountRaw(canvas, options); const f = (t, k) => { window.draws[i]++; r(t, k); }; f.dispose = r.dispose; return f; };
        window.playRaw(c, i === 8 ? () => { window.starts++; throw new Error('this one cannot start'); } : counted);
      }
    });
    await wait(800);
    const a = await page.evaluate(() => [...window.draws]);
    await wait(800);
    const b = await page.evaluate(() => [...window.draws]);
    const running = b.map((n, i) => (n - a[i] > 3 ? i : -1)).filter((i) => i >= 0);
    assert.deepEqual(running, [0, 1, 2, 3, 4, 5, 6, 7, 9, 10], 'all but the broken one run');
    assert.equal(await page.evaluate(() => window.starts), 1, 'the broken one was tried once');
    assert.deepEqual(errors.filter((e) => !/this one cannot start|could not start effect/.test(e)), []);
  } finally { await close(); }
});

test('without IntersectionObserver nothing is paused, so an effect below the fold draws all along', async () => {
  const { page, errors, close } = await open('aurora', {}, { init: () => { delete window.IntersectionObserver; }, query: '&top=3000' });
  try {
    await page.evaluate(() => window.play({}));
    await wait(500);
    assert.ok(await drawsIn(page, 1000) > 5, 'it draws while still below the fold: nothing could tell it when to start');
    await page.evaluate(() => window.scrollTo(0, 3000));
    assert.ok(await drawsIn(page, 1000) > 5, 'and it is running when the page gets to it');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('visibility: hidden and a zero-sized box stop the drawing, and undoing them starts it again', async () => {
  const { page, errors, close } = await open('aurora', {}, { query: `&box=${encodeURIComponent('visibility:hidden;')}` });
  try {
    const box = (css) => page.evaluate((css) => { document.getElementById('box').style.cssText = 'width:320px;' + css; }, css);
    await page.evaluate(() => window.play({}));
    await wait(300);
    assert.equal(await drawsIn(page, 1000), 0, 'hidden from the start: nothing is drawn (an older player drew 15 times in 250 ms)');
    await box('height:200px;');
    await wait(600); // CSS visibility has no event; it is read every 250 ms
    assert.ok(await drawsIn(page, 800) > 5, 'shown: it runs');
    await box('height:200px;visibility:hidden;');
    await wait(600);
    assert.equal(await drawsIn(page, 800), 0, 'hidden again: it stops');
    await box('height:200px;');
    await wait(600);
    assert.ok(await drawsIn(page, 800) > 5, 'shown again: it runs');
    await box('height:0;');
    await wait(400);
    assert.equal(await drawsIn(page, 800), 0, 'a zero-height box: it stops');
    await box('height:200px;');
    await wait(400);
    assert.ok(await drawsIn(page, 800) > 5, 'sized again: it runs');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a second play() on a canvas replaces the first and keeps its frame until the new one draws; dispose keeps the last frame', async () => {
  const { page, errors, close } = await open('dotgrid');
  try {
    const perFrame = () => page.evaluate(() => new Promise((done) => {
      const n = window.ts.length; let frames = 0;
      const f = () => (++frames >= 30 ? done((window.ts.length - n) / 30) : requestAnimationFrame(f));
      requestAnimationFrame(f);
    }));
    await page.evaluate(() => { window.first = window.play({}); });
    await page.waitForFunction(() => window.ts.length > 5);
    const one = await perFrame();
    await page.evaluate(() => { window.second = window.play({}); });
    await page.waitForFunction(() => window.ts.length > 20);
    const two = await perFrame();
    assert.ok(one > 0.8 && one < 1.2, `one player draws once a frame (${one})`);
    assert.ok(two > 0.8 && two < 1.2, `after a second play() there is still one loop, not two (${two} draws a frame)`);
    assert.equal(await page.evaluate(() => globalThis.__isomerPool.stats().surfaces.length), 1, 'and one entry in the pool');
    // the replaced player is spent: disposing it again does nothing to the one that took over
    await page.evaluate(() => window.first.dispose());
    assert.ok(await drawsIn(page, 500) > 5, 'the second player still runs');
    // the frame on the canvas at the moment it is disposed, read in the same task
    const last = await page.evaluate(() => { const f = window.shown(); window.second.dispose({ releaseContext: true }); return f; });
    assert.equal(await drawsIn(page, 400), 0, 'disposing the second stops everything');
    assert.equal(await page.evaluate(() => window.shown()), last, 'and the canvas keeps its last frame');
    assert.equal(await page.evaluate(() => globalThis.__isomerPool.stats().surfaces.length), 0, 'it leaves the pool');
    assert.equal(await page.evaluate(() => globalThis.__isomerPool.canvases()[0].getContext('webgl2').isContextLost()), false, 'releaseContext no longer touches the shared context');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// A page whose devicePixelRatio can change with no resize, as remount.mjs does for the React hook.
const FAKE_DPR = () => {
  const real = window.matchMedia.bind(window);
  let dpr = 1;
  Object.defineProperty(window, 'devicePixelRatio', { get: () => dpr, configurable: true });
  window.__mqs = [];
  window.__resizes = 0;
  window.addEventListener('resize', () => window.__resizes++);
  window.matchMedia = (q) => {
    const m = /^\(resolution: ([\d.]+)dppx\)$/.exec(q);
    if (!m) return real(q);
    const at = Number(m[1]), listeners = new Set();
    const mq = { media: q, at, listeners, get matches() { return dpr === at; }, addEventListener(t, f) { if (t === 'change') listeners.add(f); }, removeEventListener(t, f) { listeners.delete(f); } };
    window.__mqs.push(mq);
    return mq;
  };
  window.__setDpr = (n) => {
    const old = dpr; dpr = n;
    for (const mq of [...window.__mqs]) if ((old === mq.at) !== (dpr === mq.at)) for (const f of [...mq.listeners]) f({ matches: dpr === mq.at });
  };
};

test('a change of device pixel ratio alone resizes the backing store, and the listener goes on dispose', async () => {
  const { page, errors, close } = await open('aurora', {}, { init: FAKE_DPR });
  try {
    const size = () => page.evaluate(() => { const c = document.getElementById('a'); return [c.width, c.height]; });
    const listeners = () => page.evaluate(() => window.__mqs.reduce((n, mq) => n + mq.listeners.size, 0));
    await page.evaluate(() => window.play({}));
    await page.waitForFunction(() => window.ts.length > 5);
    assert.deepEqual(await size(), [320, 200]);
    await page.evaluate(() => window.__setDpr(2));
    await frames(page, 3);
    assert.deepEqual(await size(), [640, 400], 'the backing store follows 1 to 2 (an older player left it at the old size)');
    await page.evaluate(() => window.__setDpr(3));
    await frames(page, 3);
    assert.deepEqual(await size(), [960, 600], 'and 2 to 3: the watcher re-armed itself');
    assert.equal(await page.evaluate(() => window.__resizes), 0, 'no resize event was involved');
    assert.equal(await listeners(), 1, 'exactly one live listener');
    // still drawing at the new ratio: over four further stretches of 750 ms each, frames keep arriving and the canvas
    // keeps the new backing size (a loop that stopped after a few frames fails here, however slow the renderer is)
    for (let k = 0; k < 4; k++) {
      const n = await page.evaluate(() => window.ts.length);
      await wait(750);
      assert.ok(await page.evaluate(() => window.ts.length) > n, `frames still arrive in stretch ${k + 1} of 4`);
      assert.deepEqual(await size(), [960, 600], `still the new backing size in stretch ${k + 1}`);
    }
    await page.evaluate(() => window.player.dispose());
    assert.equal(await listeners(), 0, 'removed on dispose');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// The examples in play.js's header comment, run exactly as written (only the import paths are pointed at the repo).
const header = readFileSync(process.env.ISOMER_PLAY ?? join(REPO, 'packages/runtime-web/play.js'), 'utf8');
const exampleLines = header.slice(header.indexOf('// MINIMAL EXAMPLES'), header.indexOf('\n\n')).split('\n').slice(1)
  .filter((l) => l.startsWith('//   ')).map((l) => l.slice(5));
const EXAMPLE = exampleLines.join('\n').replace(/from '\.\/(\w+)\.js'/g, "from '/effects/$1/web/$1.js'");
const EXAMPLE_PAGE = `<!doctype html><html lang="en"><head><style>html,body{margin:0;background:#000}div{width:320px;height:150px}canvas{display:block;width:100%;height:100%}</style>
<script>
  // every value the shaders are handed for these inputs, and how often each canvas is drawn
  // Frames reach each canvas as 2D copies from the shared context; the inputs and the atlas go into that context.
  const P = WebGL2RenderingContext.prototype, get = P.getUniformLocation, set = P.uniform1f, names = new WeakMap();
  window.inputs = {}; window.draws = {}; window.images = {}; window.pointerEvents = 0; window.allowPointer = false;
  // Until the test moves the pointer itself, no pointer event reaches the example (a browser may send one at load
  // with no movement): this listener runs first and stops it.
  addEventListener('pointermove', (e) => { window.pointerEvents++; if (!window.allowPointer) e.stopImmediatePropagation(); }, { capture: true });
  const upload = P.texImage2D, copy = CanvasRenderingContext2D.prototype.drawImage;
  P.texImage2D = function (...a) { const source = a.at(-1); if (source && source.width > 1) window.images[source.width + 'x' + source.height] = true; return upload.apply(this, a); };
  P.getUniformLocation = function (pr, n) { const l = get.call(this, pr, n); if (l) names.set(l, n); return l; };
  P.uniform1f = function (l, x) { const n = l && names.get(l); if (n === 'px' || n === 'py' || n === 'moveT') window.inputs[n] = x; return set.call(this, l, x); };
  CanvasRenderingContext2D.prototype.drawImage = function (...a) { const id = this.canvas.id; window.draws[id] = (window.draws[id] ?? 0) + 1; return copy.apply(this, a); };
</script></head><body>
<div><canvas id="aurora"></canvas></div><div><canvas id="contour"></canvas></div><div><canvas id="dotgrid"></canvas></div>
<script type="module">
import { play } from '/packages/runtime-web/play.js';
${EXAMPLE}
window.ready = true;
</script></body></html>`;

test('the Aurora, Contour and Dot Grid examples in the header comment run as written', async () => {
  assert.ok(EXAMPLE.includes("play(document.querySelector('#aurora'), aurora") && EXAMPLE.includes('dotgrid') && EXAMPLE.includes('pointermove'), 'the header comment carries the three examples');
  const { page, errors, close } = await open('x', {}, { path: 'example.html' });
  try {
    await wait(1500);
    const draws = await page.evaluate(() => window.draws);
    for (const id of ['aurora', 'contour', 'dotgrid']) assert.ok(draws[id] > 5, `${id} is drawing (${draws[id]} frames)`);
    assert.ok(await page.evaluate(() => window.images['494x64']), 'Contour receives its decoded elevation atlas (494 by 64)');
    // No pointer event has reached the example: Dot Grid wanders by itself (moveT -1), whatever the browser sent
    assert.equal(await page.evaluate(() => window.inputs.moveT), -1, 'before any pointer event reaches it, Dot Grid wanders by itself (moveT -1)');
    await page.evaluate(() => { window.allowPointer = true; });
    // a quarter in from the left, a quarter down from the top of the Dot Grid canvas: px 0.25, py 0.75 (y up)
    const r = await page.evaluate(() => { const b = document.getElementById('dotgrid').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    await page.mouse.move(r.x + r.w * 0.25, r.y + r.h * 0.25);
    await wait(600);
    const fed = await page.evaluate(() => window.inputs);
    assert.ok(Math.abs(fed.px - 0.25) < 0.01 && Math.abs(fed.py - 0.75) < 0.01, `the shader gets the pointer (px ${fed.px}, py ${fed.py})`);
    assert.ok(fed.moveT > 0.3 && fed.moveT < 1.5, `and the seconds since it moved (${fed.moveT})`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// The background examples in play.js's header comment, run exactly as written, on a page 9,000 px tall.
const bgBlock = header.slice(header.indexOf('// A BACKGROUND BEHIND A LONG PAGE'));
const BG_CSS = bgBlock.match(/The CSS: (canvas\.bg \{[^}]*\})/)?.[1];
const BG_EXAMPLE = bgBlock.slice(0, bgBlock.indexOf('\n\n')).split('\n').filter((l) => l.startsWith('//   ')).map((l) => l.slice(5)).join('\n')
  .replace(/from '\.\/(\w+)\.js'/g, "from '/effects/$1/web/$1.js'").replace("'./contour-atlas.png'", "'/contour-atlas.png'");
const BG_PAGE = `<!doctype html><html lang="en"><head><style>html,body{margin:0;background:#000}${BG_CSS}</style>
<script>
  const P = WebGL2RenderingContext.prototype, get = P.getUniformLocation, set = P.uniform1f, names = new WeakMap();
  window.inputs = {}; window.draws = {}; window.images = {};
  const upload = P.texImage2D, copy = CanvasRenderingContext2D.prototype.drawImage;
  P.texImage2D = function (...a) { const source = a.at(-1); if (source && source.width > 1) window.images[source.width + 'x' + source.height] = true; return upload.apply(this, a); };
  P.getUniformLocation = function (pr, n) { const l = get.call(this, pr, n); if (l) names.set(l, n); return l; };
  P.uniform1f = function (l, x) { const n = l && names.get(l); if (n === 'px' || n === 'py') window.inputs[n] = x; return set.call(this, l, x); };
  CanvasRenderingContext2D.prototype.drawImage = function (...a) { const id = this.canvas.id; window.draws[id] = (window.draws[id] ?? 0) + 1; return copy.apply(this, a); };
</script></head><body>
<canvas id="aurora-bg" class="bg"></canvas><canvas id="contour-bg" class="bg"></canvas><canvas id="dotgrid-bg" class="bg"></canvas>
<main style="height:9000px;color:#fff">A long page</main>
<script type="module">
import { play } from '/packages/runtime-web/play.js';
${BG_EXAMPLE}
window.ready = true;
</script></body></html>`;

test('the long-page background examples in the header comment run as written: window-sized, fixed, sharp, and travelling with the page', async () => {
  assert.ok(BG_CSS && BG_EXAMPLE.includes("play(document.querySelector('#aurora-bg')") && BG_EXAMPLE.includes('#contour-bg') && BG_EXAMPLE.includes('#dotgrid-bg') && BG_EXAMPLE.includes('scroll'), 'the header comment carries the three background examples');
  const { page, errors, close } = await open('x', {}, { path: 'background.html' });
  try {
    await page.waitForFunction(() => ['aurora-bg', 'contour-bg', 'dotgrid-bg'].every((id) => window.draws[id] > 3), null, { timeout: 15000 });
    const sizes = await page.evaluate(() => ['aurora-bg', 'contour-bg', 'dotgrid-bg'].map((id) => { const c = document.getElementById(id); return [c.width, c.height]; }));
    const want = await page.evaluate(() => [Math.round(innerWidth * devicePixelRatio), Math.round((innerHeight + 160) * devicePixelRatio)]);
    for (const s of sizes) assert.deepEqual(s, want, 'each canvas is the window (plus its travel), at full resolution, not the 9,000 px page');
    assert.ok(await page.evaluate(() => window.images['494x64']), 'Contour receives its elevation atlas');
    // the pattern travels with the page: all the way down, it has moved up by the whole 160 px
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await frames(page, 3);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('canvas.bg')].map((c) => c.style.transform)), Array(3).fill('translateY(-160px)'));
    assert.ok(await page.evaluate(() => ['aurora-bg', 'contour-bg', 'dotgrid-bg'].every((id) => document.getElementById(id).getBoundingClientRect().top === -160)), 'and stays fixed to the window');
    const before = await page.evaluate(() => ({ ...window.draws }));
    await wait(500);
    assert.ok(await page.evaluate((b) => ['aurora-bg', 'contour-bg', 'dotgrid-bg'].every((id) => window.draws[id] > b[id] + 3), before), 'still drawing at the bottom of the page');
    await page.mouse.move(100, 375);
    await wait(400);
    const fed = await page.evaluate(() => window.inputs);
    assert.ok(Math.abs(fed.px - 0.25) < 0.01 && Math.abs(fed.py - 0.25) < 0.01, `Dot Grid follows the pointer over the window (px ${fed.px}, py ${fed.py})`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('visibility polling sleeps while every watched element is far from the viewport', async () => {
  const { page, close } = await open('dotgrid', {}, { query: '&top=3000' });
  try {
    await page.evaluate(async () => {
      const intervals = new Set(), set = window.setInterval, clear = window.clearInterval;
      window.setInterval = (fn, ms, ...args) => { const id = set(fn, ms, ...args); if (ms === 250) intervals.add(id); return id; };
      window.clearInterval = (id) => { intervals.delete(id); clear(id); };
      window.pollCount = () => intervals.size;
      const { watchVisibility } = await import('/packages/runtime-web/play.js');
      window.stopWatching = watchVisibility(document.getElementById('box'), () => {});
    });
    await frames(page, 3);
    assert.equal(await page.evaluate(() => window.pollCount()), 0, 'no 250 ms timer for a far-only page');
    await page.evaluate(() => scrollTo(0, 3000));
    await frames(page, 3);
    assert.equal(await page.evaluate(() => window.pollCount()), 1, 'polling resumes near the viewport');
    await page.evaluate(() => scrollTo(0, 0));
    await frames(page, 3);
    assert.equal(await page.evaluate(() => window.pollCount()), 0, 'polling stops again when all are far');
    await page.evaluate(() => window.stopWatching());
  } finally { await close(); }
});


test('speed: a crowd yields between expensive mounts', speedOnly, async (t) => {
  const { page, close } = await open('dotgrid');
  try {
    await page.evaluate(() => {
      document.body.innerHTML = '<h1>Responsive page</h1><div id="grid" style="display:flex;flex-wrap:wrap"></div>';
      window.blocks = []; window.firstPaintDelay = null; window.jobs = 0;
      let last = performance.now(); const start = last;
      const tick = () => { const now = performance.now(); window.blocks.push(now - last); last = now; window.firstPaintDelay ??= now - start; if (window.jobs < 24) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      const expensive = (c, o) => {
        const until = performance.now() + 20; while (performance.now() < until) {}
        const r = window.mountRaw(c, o); window.jobs++; return r;
      };
      for (let i = 0; i < 24; i++) {
        const c = document.createElement('canvas'); c.style.cssText = 'width:70px;height:45px';
        document.getElementById('grid').append(c); window.playRaw(c, expensive, { time: 2 });
      }
    });
    await page.waitForFunction(() => window.jobs >= 24);
    const result = await page.evaluate(() => ({ firstPaint: window.firstPaintDelay, longest: Math.max(...window.blocks) }));
    t.diagnostic(JSON.stringify(result));
    assert.ok(result.firstPaint < 150, `first paint delayed ${result.firstPaint} ms`);
    assert.ok(result.longest < 150, `main thread blocked ${result.longest} ms`);
  } finally { await close(); }
});

// In an older player, once the browser had made one mount wait, every new canvas pushed back the next one,
// even copies of a program that had already drawn, and a grid of 48 small Dot Grids filled one box at a time
// (3.2 s; 34 blank after a second). The browser's background compiling is stood in for (this software renderer has
// none), with one 30 ms wait on the first question. Copies of a drawn program never wait.
test('48 copies of one effect all get their picture at once, even after the browser has made a mount wait', async () => {
  const { page, errors, close } = await open('dotgrid', { viewport: { width: 1280, height: 800 } }, { init: () => {
    const P = WebGL2RenderingContext.prototype, ext = P.getExtension, get = P.getProgramParameter;
    let once = false;
    P.getExtension = function (n) { return n === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: 0x91B1 } : ext.call(this, n); };
    P.getProgramParameter = function (pr, n) {
      if (n !== 0x91B1) return get.call(this, pr, n);
      if (!once) { once = true; const t = performance.now(); while (performance.now() - t < 30) {} }
      return true;
    };
  } });
  try {
    const r = await page.evaluate(() => new Promise((done) => {
      document.body.innerHTML = '';
      const start = performance.now(), cs = [];
      for (let i = 0; i < 48; i++) {
        const c = document.createElement('canvas'); c.id = 'g' + i; c.style.cssText = 'width:120px;height:70px;display:inline-block';
        document.body.append(c); cs.push(c); window.playRaw(c, window.mountRaw, { posterTime: 2 });
      }
      const look = () => {
        const left = globalThis.__isomerPool.stats().surfaces.filter((s) => s.id.startsWith('g') && !s.pictured).length;
        if (!left) done({ allMs: performance.now() - start });
        else if (performance.now() - start > 10000) done({ allMs: null, left });
        else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }));
    assert.ok(r.allMs !== null && r.allMs < 1000, `all 48 pictured within a second (${JSON.stringify(r)})`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// Spacing the first frames of new programs apart made a screen of different effects
// fill one box at a time (48 programs: 5.7 s against 1.0 s; 24 more, after everything was disposed: 2.7 s against
// 0.4 s). Same stand-in for background compiling as above, with one 100 ms wait; 48 distinct small programs, then
// all disposed and 24 new ones. Every one must show real pixels.
test('a screen of 48 different effects, and 24 more later, fill as fast as the work allows', async () => {
  const { page, errors, close } = await open('dotgrid', { viewport: { width: 1280, height: 800 } }, { init: () => {
    const P = WebGL2RenderingContext.prototype, ext = P.getExtension, get = P.getProgramParameter;
    let once = false;
    P.getExtension = function (n) { return n === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: 0x91B1 } : ext.call(this, n); };
    P.getProgramParameter = function (pr, n) {
      if (n !== 0x91B1) return get.call(this, pr, n);
      if (!once) { once = true; const t = performance.now(); while (performance.now() - t < 100) {} }
      return true;
    };
  } });
  try {
    await page.evaluate(() => {
      document.body.innerHTML = '';
      window.players = [];
      // a program of its own for each: the green differs
      window.mountOf = (i) => (canvas) => {
        const gl = canvas.getContext('webgl2');
        const shader = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error('compile'); return x; };
        const v = shader(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
        const f = shader(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;uniform vec2 r;out vec4 o;void main(){o=vec4(gl_FragCoord.x/r.x,' + ((i + 1) / 80).toFixed(4) + ',0.3,1.);}');
        const pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr); gl.useProgram(pr);
        const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        const r = gl.getUniformLocation(pr, 'r');
        const render = () => { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(r, canvas.width, canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3); };
        render.dispose = () => { gl.deleteBuffer(buf); gl.deleteProgram(pr); gl.deleteShader(v); gl.deleteShader(f); };
        return render;
      };
      // until every canvas of the batch shows its frame: pixels on the canvas (a first frame drawn in view is copied in
      // at rising alpha, already part way in; it is whole FADE_MS later, which this does not wait for)
      window.batch = (from, n) => new Promise((done) => {
        const start = performance.now(), cs = [];
        for (let i = from; i < from + n; i++) {
          const c = document.createElement('canvas'); c.style.cssText = 'width:120px;height:70px;display:inline-block';
          document.body.append(c); cs.push(c); window.players.push(window.playRaw(c, window.mountOf(i), { posterTime: 2 }));
        }
        const painted = (c) => c.width > 1 && c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] > 0;
        const look = () => {
          const left = cs.filter((c) => !painted(c)).length;
          if (!left) done({ ms: Math.round(performance.now() - start) });
          else if (performance.now() - start > 15000) done({ ms: null, left });
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      });
    });
    const first = await page.evaluate(() => window.batch(0, 48));
    await page.evaluate(() => { for (const p of window.players) p.dispose(); window.players = []; document.body.innerHTML = ''; });
    await wait(1000);
    const later = await page.evaluate(() => window.batch(48, 24));
    // the old rule: 5.7 s and 2.7 s; base: 1.0 s and 0.4 s (Mac, software renderer)
    assert.ok(first.ms !== null && first.ms < 2000, `48 different effects painted within 2 s (${JSON.stringify(first)})`);
    assert.ok(later.ms !== null && later.ms < 1000, `24 more, after all were disposed, within 1 s (${JSON.stringify(later)})`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// The first frame of an effect drawn while its canvas is in the viewport fades in: its pixels, copied onto the canvas at
// rising alpha (200 ms, ease-out), never the element. The frame is on the canvas from the first moment, part way in.
const FIRST_FRAME = () => new Promise((done) => {
  const c = document.getElementById('a');
  const out = [];
  const look = () => {
    if (window.ts.length) {
      const x = c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data;
      out.push({ at: performance.now(), alpha: x[3], anims: c.getAnimations().length, opacity: getComputedStyle(c).opacity, style: c.getAttribute('style') });
      if (out.length > 1 && performance.now() - out[0].at > 400) { done(out); return; }
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
});
test('a first frame drawn in view fades in: its pixels rise to whole in 200 ms; the element is never touched', async () => {
  const { page, errors, close } = await open('dotgrid');
  try {
    await page.evaluate(() => window.play({}));
    const f = await page.evaluate(FIRST_FRAME);
    assert.ok(f[0].alpha > 0 && f[0].alpha < 255, `on the canvas at once, part way in (${f[0].alpha})`);
    assert.ok(f.every((x, i) => i === 0 || x.alpha >= f[i - 1].alpha), 'its alpha only rises');
    const whole = f.find((x) => x.alpha === 255);
    assert.ok(whole && whole.at - f[0].at <= 300, `whole within the fade (${whole && Math.round(whole.at - f[0].at)} ms)`);
    assert.ok(f.every((x) => x.anims === 0 && x.opacity === '1' && x.style === f[0].style), 'the element: no animation, opacity 1, style as it was');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('with reduced motion a first frame is whole at once, without a fade', async () => {
  const { page, errors, close } = await open('dotgrid', { reducedMotion: 'reduce' });
  try {
    await page.evaluate(() => window.play({}));
    const f = await page.evaluate(FIRST_FRAME);
    assert.equal(f[0].alpha, 255);
    assert.ok(f.every((x) => x.anims === 0 && x.opacity === '1'));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a first frame drawn ahead, outside the viewport (even within the scheduler\'s margin), is whole when it scrolls in', async () => {
  for (const top of [520, 700]) {
    const { page, errors, close } = await open('dotgrid', {}, { query: `&top=${top}` });
    try {
      await page.evaluate(() => window.play({}));
      await page.waitForFunction(() => globalThis.__isomerPool.stats().surfaces.some((s) => s.pictured));
      const alpha = () => { const c = document.getElementById('a'); return { inView: c.getBoundingClientRect().top < innerHeight, alpha: c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3], anims: c.getAnimations().length, fading: globalThis.__isomerPool.stats().surfaces[0].fading }; };
      const before = await page.evaluate(alpha);
      assert.deepEqual(before, { inView: false, alpha: 255, anims: 0, fading: false }, `top ${top}: drawn outside the viewport, whole`);
      await page.evaluate((top) => window.scrollTo(0, top), top);
      await frames(page, 1);
      const after = await page.evaluate(alpha);
      assert.deepEqual(after, { inView: true, alpha: 255, anims: 0, fading: false }, `top ${top}: whole on its first frame in view`);
      assert.deepEqual(errors, []);
    } finally { await close(); }
  }
});

test('one WebGL context however many effects; every effect canvas is a 2D canvas', async () => {
  const { page, errors, close } = await open('dotgrid', {}, { init: () => {
    const get = HTMLCanvasElement.prototype.getContext;
    window.kinds = [];
    HTMLCanvasElement.prototype.getContext = function (...a) { const c = get.apply(this, a); if (c && !window.kinds.some(([x, k]) => x === this && k === a[0])) window.kinds.push([this, a[0]]); return c; };
  } });
  try {
    await page.evaluate(async () => {
      document.body.innerHTML = '<div id="grid" style="display:flex;flex-wrap:wrap"></div>';
      const names = ['aurora', 'contour', 'dotgrid', 'grainient', 'level', 'gilt', 'silk', 'ember'];
      const mods = await Promise.all(names.map((n) => import('/effects/' + n + '/web/' + n + '.js')));
      window.cs = [];
      for (let i = 0; i < 30; i++) {
        const c = document.createElement('canvas'); c.style.cssText = 'display:block;width:60px;height:40px';
        document.getElementById('grid').append(c); window.cs.push(c); window.playRaw(c, mods[i % names.length].mount);
      }
    });
    await page.waitForFunction(() => window.cs.every((c) => c.width === 60));
    await frames(page, 10);
    const kinds = await page.evaluate(() => ({ webgl: window.kinds.filter(([, k]) => /webgl/.test(k)).map(([c]) => c.isConnected), twoD: window.kinds.filter(([c, k]) => k === '2d' && window.cs.includes(c)).length }));
    assert.deepEqual(kinds.webgl, [false], 'one WebGL context, on a canvas that is not on the page');
    assert.equal(kinds.twoD, 30, 'thirty 2D canvases');
    const stats = await page.evaluate(() => globalThis.__isomerPool.stats());
    assert.equal(stats.surfaces.filter((x) => x.pictured).length, 30, 'all thirty drawn');
    assert.equal(stats.contexts[0].programs, 8, 'eight programs for eight effects: cards of one effect share one');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('effects sharing the context keep their own state: each of three draws the bare runtime\'s frame, byte for byte', async () => {
  const { page, errors, close } = await open('contour');
  try {
    const result = await page.evaluate(async () => {
      document.body.innerHTML = '';
      const names = ['contour', 'dotgrid', 'aurora'];
      const mods = await Promise.all(names.map((n) => import('/effects/' + n + '/web/' + n + '.js')));
      const image = await mods[0].loadImage('/contour-atlas.png');
      const cs = names.map(() => { const c = document.createElement('canvas'); c.style.cssText = 'display:block;width:200px;height:120px'; document.body.append(c); return c; });
      const ps = mods.map((m, i) => window.playRaw(cs[i], m.mount, { time: 2, image: i === 0 ? image : undefined }));
      const out = [];
      for (const t of [2, 3.5]) {
        ps.forEach((p) => p.set({ time: t }));
        for (let i = 0; i < 12; i++) await new Promise((r) => requestAnimationFrame(r));
        while (globalThis.__isomerPool.stats().surfaces.some((s) => s.fading)) await new Promise((r) => requestAnimationFrame(r));
        for (const [i, m] of mods.entries()) {
          const bare = document.createElement('canvas'); bare.width = 200; bare.height = 120;
          const r = m.mount(bare, { preserveDrawingBuffer: true, dpr: () => 1 }); if (i === 0) r.image(image); r(t, {});
          out.push([names[i], t, cs[i].toDataURL() === bare.toDataURL()]);
          r.dispose({ loseContext: true });
        }
      }
      return out;
    });
    for (const [name, t, same] of result) assert.ok(same, `${name} at t = ${t}`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('off screen an effect keeps its last frame and nothing draws it; resizing draws the new size in the same frame', async () => {
  const { page, errors, close } = await open('aurora');
  try {
    await page.evaluate(() => {
      window.play({});
      const s = document.createElement('div'); s.style.height = '3000px'; document.body.append(s);
    });
    await page.waitForFunction(() => window.ts.length > 5);
    await page.evaluate(() => scrollTo(0, 2000));
    await frames(page, 3);
    const away = await page.evaluate(() => window.shown());
    assert.equal(await drawsIn(page, 500), 0, 'nothing draws it off screen');
    assert.equal(await page.evaluate(() => window.shown()), away, 'it keeps its frame');
    await page.evaluate(() => scrollTo(0, 0));
    assert.ok(await drawsIn(page, 500) > 5, 'it runs again on screen');
    // a resize: the next frame painted is the new size, already drawn
    const after = await page.evaluate(() => new Promise((done) => {
      document.getElementById('box').style.width = '160px';
      requestAnimationFrame(() => setTimeout(() => { const c = document.getElementById('a'); done([c.width, c.height, c.toDataURL().length > 1000]); }, 0));
    }));
    assert.deepEqual(after, [160, 200, true]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('two copies of the player on one page share one pool and one WebGL context', async () => {
  const { page, errors, close } = await open('dotgrid');
  try {
    const n = await page.evaluate(async () => {
      const other = await import('/packages/runtime-web/play.js?copy=2');
      if (other.play === window.playRaw) throw new Error('not a second copy');
      const c = document.createElement('canvas'); c.style.cssText = 'display:block;width:100px;height:60px'; document.body.append(c);
      window.play({});
      other.play(c, window.mountRaw);
      for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(r));
      return { pools: globalThis.__isomerPool.stats().surfaces.length, contexts: globalThis.__isomerPool.canvases().length };
    });
    assert.deepEqual(n, { pools: 2, contexts: 1 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('more effects than a frame allows take turns: the page keeps its frame rate and each effect still draws', async (t) => {
  const { page, errors, close } = await open('dotgrid');
  try {
    // twelve effects that each cost 5 ms of main thread a frame: 60 ms of work for a frame of 16.7
    const r = await page.evaluate(async () => {
      document.body.innerHTML = '<div id="grid" style="display:flex;flex-wrap:wrap"></div>';
      const draws = Array(12).fill(0);
      const heavy = (i) => (c, o) => { const r = window.mountRaw(c, o); const f = (t, k) => { const until = performance.now() + 5; while (performance.now() < until) {} draws[i]++; r(t, k); }; f.dispose = r.dispose; return f; };
      for (let i = 0; i < 12; i++) { const c = document.createElement('canvas'); c.style.cssText = 'display:block;width:80px;height:50px'; document.getElementById('grid').append(c); window.playRaw(c, heavy(i)); }
      await new Promise((r) => setTimeout(r, 2500));
      const a = [...draws], gaps = []; let last = 0;
      await new Promise((done) => { const t0 = performance.now(); const f = (now) => { if (last) gaps.push(now - last); last = now; if (now - t0 < 2000) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
      gaps.sort((x, y) => x - y);
      return { perEffect: draws.map((n, i) => n - a[i]), medianGap: gaps[gaps.length >> 1], quota: globalThis.__isomerPool.stats().quota };
    });
    t.diagnostic(JSON.stringify(r));
    assert.ok(r.perEffect.every((n) => n >= 3), `every effect drew in those 2 s (${r.perEffect})`);
    // the frame rate itself is judged by the speed test below
    assert.ok(r.quota < 12, `fewer than twelve a frame (${r.quota})`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('speed: with more effects than a frame allows, the page keeps its frame rate', speedOnly, async (t) => {
  const { page, close } = await open('dotgrid');
  try {
    const r = await page.evaluate(async () => {
      document.body.innerHTML = '<div id="grid" style="display:flex;flex-wrap:wrap"></div>';
      const heavy = (c, o) => { const r = window.mountRaw(c, o); const f = (t, k) => { const until = performance.now() + 5; while (performance.now() < until) {} r(t, k); }; f.dispose = r.dispose; return f; };
      for (let i = 0; i < 12; i++) { const c = document.createElement('canvas'); c.style.cssText = 'display:block;width:80px;height:50px'; document.getElementById('grid').append(c); window.playRaw(c, heavy); }
      await new Promise((r) => setTimeout(r, 2500));
      const gaps = []; let last = 0;
      await new Promise((done) => { const t0 = performance.now(); const f = (now) => { if (last) gaps.push(now - last); last = now; if (now - t0 < 2000) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
      gaps.sort((x, y) => x - y);
      return { medianGap: gaps[gaps.length >> 1] };
    });
    t.diagnostic(JSON.stringify(r));
    assert.ok(r.medianGap < 40, `the page kept its frames coming (median gap ${r.medianGap} ms; drawing all twelve every frame would take 60)`);
  } finally { await close(); }
});

test('a runtime asking to lose the context cannot take the shared one', async () => {
  const { page, errors, close } = await open('dotgrid');
  try {
    await page.evaluate(() => {
      // the generated runtimes' own disposer with loseContext, which the old hook called on unmount
      const greedy = (c, o) => { const r = window.mountRaw(c, o); const f = (t, k) => r(t, k); f.dispose = () => r.dispose({ loseContext: true }); return f; };
      window.play({});
      const c = document.createElement('canvas'); c.style.cssText = 'display:block;width:100px;height:60px'; document.body.append(c);
      window.greedy = window.playRaw(c, greedy);
    });
    await page.waitForFunction(() => window.ts.length > 3 && globalThis.__isomerPool.stats().surfaces.every((s) => s.pictured));
    await page.evaluate(() => window.greedy.dispose());
    assert.equal(await page.evaluate(() => globalThis.__isomerPool.canvases()[0].getContext('webgl2').isContextLost()), false, 'the shared context is alive');
    assert.ok(await drawsIn(page, 500) > 5, 'and the other effect keeps drawing');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// ---------------------------------------------------------------- shared context

// Each case is small enough for the software renderer.

// The size budget (at most 4,096 pixels a side, 6,291,456 in all): what is drawn in each oversized box, at the
// page's pixel ratio, then a small Dot Grid after it. The small one must equal one drawn alone; the big one must show
// the effect drawn directly at its reduced backing size, unstretched, and CSS scales it up to its box.
const SIZE_CASE = async ([cssW, cssH]) => {
  document.body.innerHTML = '';
  const dpr = devicePixelRatio;
  const add = (w, h) => { const c = document.createElement('canvas'); c.style.cssText = `position:fixed;left:0;top:0;display:block;width:${w}px;height:${h}px`; document.body.append(c); return c; };
  const pixels = (c) => { const x = document.createElement('canvas'); x.width = c.width; x.height = c.height; const g = x.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
  const bare = (w, h, d) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const r = window.mountRaw(c, { preserveDrawingBuffer: true, dpr: () => d }); r(1.5, {}); const p = pixels(c); r.dispose({ loseContext: true }); c.width = c.height = 1; return p; };
  const maxDiff = (a, b) => { if (a.length !== b.length) return 999; let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
  const big = add(cssW, cssH), small = add(127, 91); small.style.zIndex = 1; small.style.left = '20px'; small.style.top = '20px';
  const p = window.playRaw(big, window.mountRaw, { time: 1.5 });
  for (let i = 0; i < 12; i++) await new Promise((r) => requestAnimationFrame(r));
  const q = window.playRaw(small, window.mountRaw, { time: 1.5 });
  for (let i = 0; i < 12; i++) await new Promise((r) => requestAnimationFrame(r));
  const box = [Math.round(cssW * dpr), Math.round(cssH * dpr)], backing = [big.width, big.height];
  const out = { box, backing, aspect: +(backing[0] / backing[1] / (box[0] / box[1])).toFixed(4), pixels: backing[0] * backing[1] };
  out.smallDiff = maxDiff(pixels(small), bare(small.width, small.height, dpr));
  out.bigDiff = out.pixels <= 6291456 ? maxDiff(pixels(big), bare(backing[0], backing[1], dpr * backing[0] / box[0])) : 'too big to compare';
  p.dispose(); q.dispose();
  return out;
};

for (const [label, size, dpr] of [['6,000 by 6,000', [6000, 6000], 1], ['16,385 by 16,385', [16385, 16385], 1], ['5,462 by 5,462 at pixel ratio 3', [5462, 5462], 3],
  ['127 by 16,385 (tall)', [127, 16385], 1], ['16,385 by 91 (wide)', [16385, 91], 1], ['a full-page background, 1,440 by 9,000 at pixel ratio 2', [1440, 9000], 2]]) {
  test(`size budget, ${label}: drawn within the budget, unstretched, and the Dot Grid after it is untouched`, async (t) => {
    const { page, errors, close } = await open('dotgrid', { deviceScaleFactor: dpr });
    try {
      const r = await page.evaluate(SIZE_CASE, size);
      t.diagnostic(JSON.stringify(r));
      assert.equal(r.smallDiff, 0, 'the small Dot Grid equals one drawn alone');
      assert.ok(r.backing[0] <= 4096 && r.backing[1] <= 4096 && r.pixels <= 6291456, `the backing store is within the budget (${r.backing})`);
      // the shape kept to the nearest whole pixel: at most half a pixel off on the short side
      assert.ok(Math.abs(r.aspect - 1) <= 0.5 / Math.min(...r.backing) + 0.001, `with the box's shape kept (${r.aspect})`);
      assert.equal(r.bigDiff, 0, 'and shows the effect drawn directly at that size');
      assert.deepEqual(errors, []);
    } finally { await close(); }
  });
}

test('a context lost during a draw keeps the canvas\'s previous picture, and the frame is drawn once the context is back', async () => {
  const { page, errors, close } = await open('aurora');
  try {
    // a frame drawn while the context goes away: the knobs callback takes it, before render
    const takeIt = () => { globalThis.__isomerPool.canvases()[0].getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); };
    await page.evaluate(() => window.play({ time: 1 }));
    await page.waitForFunction(() => window.ts.length > 0);
    await page.waitForFunction(() => !globalThis.__isomerPool.stats().surfaces.some((s) => s.fading)); // the first frame whole
    await frames(page, 3);
    const good = await page.evaluate(() => window.shown());
    let lost = 0;
    await page.exposeFunction('noteLoss', () => { lost++; });
    await page.evaluate((take) => {
      let once = true;
      window.player.set({ time: 2, knobs: () => { if (once) { once = false; new Function('return ' + take)()(); window.noteLoss(); } return {}; } });
    }, takeIt.toString());
    await wait(300);
    assert.equal(lost, 1, 'the context was taken during the draw');
    assert.equal(await page.evaluate(() => window.shown()), good, 'the previous picture stays untouched');
    // never given back: the pool replaces the context after 2 s, and the t = 2 frame, drawn only once, is drawn then
    await page.waitForFunction(() => window.ts.at(-1) === 2, null, { timeout: 10000 });
    await frames(page, 3);
    assert.equal(await page.evaluate(() => window.shown()), await page.evaluate(() => window.bare(2)), 'then the t = 2 frame is on the canvas');
    assert.deepEqual(errors.filter((e) => !/CONTEXT_LOST|context lost/i.test(e)), []);
  } finally { await close(); }
});

test('shader compiles abandoned while still compiling are freed', async () => {
  // A browser that compiles in the background, made predictable: nothing finishes until window.compiled is true.
  const { page, errors, close } = await open('dotgrid', {}, { init: () => {
    window.compiled = false;
    const P = WebGL2RenderingContext.prototype, ext = P.getExtension, prog = P.getProgramParameter, sh = P.getShaderParameter;
    P.getExtension = function (n) { return n === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: 0x91B1 } : ext.call(this, n); };
    P.getProgramParameter = function (p, n) { return n === 0x91B1 ? window.compiled : prog.call(this, p, n); };
    P.getShaderParameter = function (s, n) { return n === 0x91B1 ? window.compiled : sh.call(this, s, n); };
  } });
  try {
    const r = await page.evaluate(async () => {
      document.body.innerHTML = '<div id="grid" style="display:flex;flex-wrap:wrap"></div>';
      // 100 custom runtimes through the Mount interface, each with its own fragment shader
      const custom = (i) => (canvas) => {
        const gl = canvas.getContext('webgl2');
        const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('compile'); return s; };
        const pr = gl.createProgram();
        gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }'));
        gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; out vec4 o; void main(){ o = vec4(${(i / 100).toFixed(2)}, 0.0, 0.0, 1.0); }`));
        gl.linkProgram(pr); gl.useProgram(pr);
        const render = () => { gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); };
        render.dispose = () => gl.deleteProgram(pr);
        return render;
      };
      const ps = [];
      for (let i = 0; i < 100; i++) { const c = document.createElement('canvas'); c.style.cssText = 'display:block;width:20px;height:20px'; document.getElementById('grid').append(c); ps.push(window.playRaw(c, custom(i))); }
      for (let i = 0; i < 40; i++) await new Promise((r) => requestAnimationFrame(r));
      const pending = globalThis.__isomerPool.stats().contexts[0].programs;
      ps.forEach((p) => p.dispose());                      // all cancelled while compiling
      window.compiled = true;                              // then compilation finishes
      const c = document.createElement('canvas'); c.style.cssText = 'display:block;width:20px;height:20px'; document.body.append(c);
      const last = window.playRaw(c, custom(100));         // another mount, drawn, then disposed
      for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(r));
      last.dispose();
      for (let i = 0; i < 70; i++) await new Promise((r) => requestAnimationFrame(r));
      const s = globalThis.__isomerPool.stats().contexts[0];
      return { pending, programs: s.programs, inUse: s.programsInUse };
    });
    assert.ok(r.pending >= 50, `the mounts were waiting on their compiles (${r.pending} programs)`);
    assert.equal(r.inUse, 0);
    assert.ok(r.programs <= 32, `at most 32 unused programs are kept (${r.programs})`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('disposing an effect from inside its own knobs callback leaves its picture alone', async () => {
  const { page, errors, close } = await open('aurora');
  try {
    const r = await page.evaluate(async () => {
      const { mount: dotgrid } = await import('/effects/dotgrid/web/dotgrid.js');
      // Aurora first, then a Dot Grid of the same size, so the shared canvas last holds Dot Grid's frame
      const p = window.play({ time: 1 });
      for (let i = 0; i < 20; i++) await new Promise((r) => requestAnimationFrame(r));
      const other = document.createElement('canvas'); other.style.cssText = 'display:block;width:320px;height:200px'; document.body.append(other);
      window.playRaw(other, dotgrid, { time: 1 });
      for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(r));
      const before = window.shown();
      p.set({ time: 2, knobs: () => { p.dispose(); return {}; } });
      for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(r));
      return { same: window.shown() === before, notEmpty: before.length > 2000 };
    });
    assert.ok(r.notEmpty);
    assert.ok(r.same, 'the canvas keeps the picture it had; no other effect\'s frame lands on it');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the context taken again and again in quick succession: the canvas keeps its picture throughout and the effect comes back on the same clock', async () => {
  const { page, errors, close } = await open('dotgrid');
  try {
    await page.evaluate(() => window.play({}));
    await page.waitForFunction(() => window.ts.length > 5);
    const before = await page.evaluate(async () => {
      const ext = globalThis.__isomerPool.canvases()[0].getContext('webgl2').getExtension('WEBGL_lose_context');
      const t = window.ts.at(-1), frame = window.shown();
      window.ts.length = 0;
      const empty = [];
      for (let n = 0; n < 3; n++) {
        ext.loseContext();
        await new Promise((r) => setTimeout(r, 60));
        empty.push(window.shown().length < 2000);
        ext.restoreContext();
        await new Promise((r) => setTimeout(r, 40));
      }
      return { t, frame, empty };
    });
    assert.deepEqual(before.empty, [false, false, false], 'never an empty canvas');
    await page.waitForFunction(() => window.ts.length > 3, null, { timeout: 15000 });
    const first = await page.evaluate(() => window.ts[0]);
    assert.ok(first >= before.t && first - before.t <= 0.25, `carried on from ${before.t} (first frame after: ${first}); it ran for a few frames between the losses`);
    assert.deepEqual(errors.filter((e) => !/CONTEXT_LOST|context lost/i.test(e)), []);
  } finally { await close(); }
});

test('a disposed effect leaves nothing behind in the pool: its runtime, and the room the shared canvas grew for it', async () => {
  const { page, errors, close } = await open('aurora');
  try {
    const r = await page.evaluate(async () => {
      const big = document.createElement('canvas'); big.style.cssText = 'position:fixed;left:0;top:0;display:block;width:2000px;height:1500px'; document.body.append(big);
      const p = window.playRaw(big, window.mountRaw, { time: 1 });
      const q = window.play({ time: 1 });
      for (let i = 0; i < 20; i++) await new Promise((r) => requestAnimationFrame(r));
      const grown = globalThis.__isomerPool.stats().contexts[0];
      p.dispose();
      big.remove();
      for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(r));
      const after = globalThis.__isomerPool.stats().contexts[0];
      q.dispose();
      return { grown: [grown.width, grown.height], after: [after.width, after.height], runtimes: globalThis.__isomerPool.stats().contexts[0].runtimes };
    });
    assert.ok(r.grown[0] >= 2000 && r.grown[1] >= 1500, `the shared canvas grew for the big one (${r.grown})`);
    assert.ok(r.after[0] < 1000 && r.after[1] < 1000, `and gave that room back once it was disposed (${r.after})`);
    assert.equal(r.runtimes, 0, 'no runtime is left');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
