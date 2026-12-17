// Cold first visit: the 77-effect load page in a browser whose system Metal shader cache was emptied, a fresh profile
// and a fresh process, against the same with the cache kept. WebGL calls are timed in the page to find what blocks.
// first: the cache emptied, then one launch that shows a small WebGL page (a visitor's browser that has shown
// WebGL before, but never these effects), then the measured launch.
// Measured from the moment the page opens until every effect has its first picture (and one second more), at most
// LIMIT seconds (default 120): the whole time the page still compiles in the background. SCROLL=1 scrolls the page
// with the mouse wheel all that time, down and back up at about 800 pixels a second, as a visitor reading it would.
// PIXELS=1: a pixel run, for fill times. Each canvas counts as drawn only once its pixels show it (Inkdrop, Paperfall,
// Embers and Velvet, which can be clear at rest, by the player's flag); "first screen" is every effect on screen when the page opened. Reading
// pixels back costs main-thread time, so pixel runs report no block or frame numbers, and block runs no fill times.
//   OUT=/abs MODE=cold|first|warm RUNS=5 SCROLL=0|1 PIXELS=0|1 BROWSERS=chromium,webkit node packages/react/test/hardware/cold-load.mjs
import { writeFileSync, mkdirSync, readFileSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { OUT, BROWSERS, REPO, serve, launch, newPage, wait } from './lib.mjs';
import { PROBE, STOP } from './probe.mjs';

const NAMES = JSON.parse(readFileSync(join(REPO, 'catalog.json'), 'utf8')).effects.map((e) => e.name).filter((n) => n !== 'swing');
const MODE = process.env.MODE ?? 'cold', RUNS = Number(process.env.RUNS ?? 5), N = Number(process.env.N ?? 77);
const SCROLL = process.env.SCROLL === '1', LIMIT = Number(process.env.LIMIT ?? 120) * 1000, PIXELS = process.env.PIXELS === '1';
const CACHE = execFileSync('getconf', ['DARWIN_USER_CACHE_DIR'], { encoding: 'utf8' }).trim();
// the system Metal shader caches of Playwright's own browsers (never the Chrome or Safari apps)
const METAL = { chromium: join(CACHE, 'com.google.chrome.for.testing.helper', 'com.apple.metal'), webkit: join(CACHE, 'com.apple.WebKit.GPU+org.webkit.Playwright', 'com.apple.WebKit.GPU', 'com.apple.metal') };
const TIMING = () => {
  window.__gl = [];
  const P = WebGL2RenderingContext.prototype;
  for (const name of ['compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter', 'useProgram', 'drawArrays', 'getUniformLocation', 'texImage2D', 'readPixels', 'getError', 'finish', 'getSyncParameter', 'fenceSync', 'flush']) {
    const real = P[name];
    P[name] = function (...a) { const t = performance.now(); const r = real.apply(this, a); const d = performance.now() - t; if (d > 4) window.__gl.push([name, +d.toFixed(1), +t.toFixed(0), (name === 'getProgramParameter' || name === 'getShaderParameter') ? a[1] : undefined]); return r; };
  }
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...a) { const t = performance.now(); const r = gc.apply(this, a); const d = performance.now() - t; if (d > 4) window.__gl.push(['getContext ' + a[0], +d.toFixed(1), +t.toFixed(0)]); return r; };
};
// What any browser that has shown WebGL before already has: a context made, a small shader compiled and drawn.
const PRIME = `<!doctype html><canvas id=c width=64 height=64></canvas><script>
const gl = document.getElementById('c').getContext('webgl2');
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
const p = gl.createProgram();
gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\\nvoid main(){gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=8.;}'));
gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision mediump float;out vec4 o;void main(){o=vec4(1.);}'));
gl.linkProgram(p); gl.useProgram(p); gl.drawArrays(gl.POINTS, 0, 1); gl.finish();
const c2 = document.createElement('canvas').getContext('2d'); c2.drawImage(gl.canvas, 0, 0);
window.primed = gl.getProgramParameter(p, gl.LINK_STATUS);
</script>`;
const PAGE = `<!doctype html><html><head><style>html,body{margin:0;background:#101010;color:#eee;font:16px system-ui}
#grid{display:flex;flex-wrap:wrap;gap:8px;padding:8px}#grid div{width:400px;height:240px}canvas{display:block;width:100%;height:100%}
button{font:inherit;position:fixed;right:16px;top:16px;width:140px;height:44px;z-index:2}</style><script>(${TIMING})()</script></head><body>
<h1 style="margin:8px">Isomer load test</h1><p style="margin:8px">Ordinary page content: this paragraph and the button below should paint at once and stay clickable while the effects load.</p>
<button id="b">Click me</button><div id="grid"></div>
<script type="module">
document.getElementById('b').addEventListener('click', (e) => window.__m.clicks.push(performance.now() - e.timeStamp));
import { play } from '/packages/runtime-web/play.js';
const NAMES = ${JSON.stringify(NAMES)};
const n = Number(new URLSearchParams(location.search).get('n'));
const names = Array.from({ length: n }, (_, i) => NAMES[i % NAMES.length]);
// Modules first, so this measures the player, not the network.
const mods = await Promise.all(names.map((x) => import('/effects/' + x + '/web/' + x + '.js')));
const images = await Promise.all(mods.map((m, i) => (m.IMAGE ? m.loadImage('/effects/' + names[i] + '/' + m.IMAGE.file) : null)));
const grid = document.getElementById('grid');
window.__start = performance.now();
window.players = mods.map((m, i) => { const d = document.createElement('div'); const c = document.createElement('canvas'); c.id = 'e' + i; c.dataset.i = i; d.append(c); grid.append(d); return play(c, m.mount, { image: images[i] ?? undefined, posterTime: 2 }); });
window.ready = true;
// Pixel runs only (?pixels=1): a canvas counts as drawn when it shows drawn pixels (below). Reading back costs main
// thread time, so the block and frame numbers come from runs without it.
if (new URLSearchParams(location.search).get('pixels') === '1') {
  const probe = document.createElement('canvas'); probe.width = probe.height = 16;
  const pc = probe.getContext('2d', { willReadFrequently: true });
  const flagged = (c) => globalThis.__isomerPool.stats().surfaces.some((s) => s.id === c.id && s.pictured);
  // Drawn pixels: first the whole canvas scaled down to 16 by 16 (cheap; misses very faint or sparse pictures), then,
  // once the player says it has drawn it, every pixel at full size. Inkdrop, Paperfall and Embers are clear in the
  // frame they start on (time 0: 0 of 384,000 pixels at full size on 400 by 240 cards), and Velvet shows nothing at
  // rest on small cards until the pointer brushes it (0 of 33,600 on 120 by 70); for these four alone, the player's
  // word.
  const clearAtStart = ['inkdrop', 'paperfall', 'embers', 'velvet'];
  const small = (c) => { pc.clearRect(0, 0, 16, 16); pc.drawImage(c, 0, 0, 16, 16); const d = pc.getImageData(0, 0, 16, 16).data; for (let k = 3; k < d.length; k += 4) if (d[k] > 0) return true; return false; };
  const full = (c) => { const x = document.createElement('canvas'); x.width = c.width; x.height = c.height; const g = x.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; for (let k = 3; k < d.length; k += 4) if (d[k] > 0) return true; return false; };
  window.__painted = (c) => {
    if (c.width < 2 || c.height < 2) return false;
    if (small(c)) return true;
    if (!flagged(c)) return false;
    return clearAtStart.includes(names[+c.dataset.i]) || full(c);
  };
  const canvases = [...grid.querySelectorAll('canvas')];
  const onScreen = () => canvases.filter((c) => { const r = c.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
  // the first screen: every effect on screen when the page opened shows drawn pixels
  const first = onScreen();
  window.__firstScreen = first.length;
  const shown = () => { if (first.every(window.__painted)) window.__shown = performance.now() - window.__start; else requestAnimationFrame(shown); };
  requestAnimationFrame(shown);
  // every effect on the page (a canvas keeps its picture once drawn, so each is read until it has one)
  const done = new Set();
  const all = () => { for (const c of canvases) if (!done.has(c) && window.__painted(c)) done.add(c); window.__allCount = done.size; if (done.size === canvases.length) window.__all = performance.now() - window.__start; else requestAnimationFrame(all); };
  window.__undrawn = () => canvases.filter((c) => !done.has(c)).map((c) => names[+c.dataset.i]);
  requestAnimationFrame(all);
}
</script></body></html>`;


mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/load.html': PAGE, '/prime.html': PRIME });
const max = (a) => (a.length ? +Math.max(...a).toFixed(1) : null);
const worst = (pairs, n) => [...pairs].sort((a, b) => b[1] - a[1]).slice(0, n).map(([at, ms]) => [Math.round(at), +ms.toFixed(1)]);
// In pixel runs "drawn" is read from the canvases' pixels; otherwise (block runs) it is the player's flag, used only to
// know when to stop.
const state = () => { const s = globalThis.__isomerPool?.stats?.() ?? null; if (!s) return null; return { surfaces: s.surfaces.length, onScreen: s.surfaces.filter((x) => x.visible).length, allDrawn: window.__painted ? window.__allCount ?? 0 : s.surfaces.filter((x) => x.pictured).length, pixels: Boolean(window.__painted), firstScreen: window.__firstScreen ?? null, scrollY: Math.round(scrollY), bottom: document.documentElement.scrollHeight - innerHeight, now: performance.now() }; };
const rows = [];
for (const name of BROWSERS) for (let k = 0; k < RUNS; k++) {
  if (MODE !== 'warm' && existsSync(METAL[name])) for (const f of readdirSync(METAL[name])) rmSync(join(METAL[name], f), { recursive: true, force: true });
  let primed = null;
  if (MODE === 'first') {
    const b = await launch(name);
    const { page, ctx } = await newPage(b, { viewport: { width: 640, height: 400 }, dpr: 2 });
    await page.goto(`${base}/prime.html`);
    await page.waitForFunction(() => window.primed !== undefined, null, { timeout: 30000 });
    primed = await page.evaluate(() => window.primed);
    await wait(1000);
    await ctx.close(); await b.close();
  }
  const browser = await launch(name);
  const { page, ctx } = await newPage(browser, { viewport: { width: 1280, height: 800 }, dpr: 2 });
  await page.addInitScript(PROBE);
  const opened = Date.now();
  await page.goto(`${base}/load.html?n=${N}${PIXELS ? '&pixels=1' : ''}`, { waitUntil: 'commit' });
  await page.mouse.move(640, 500);
  // until every effect has its picture, then one second more; scrolling all the while if asked
  let s = null, allAt = null, dir = 1, lastLook = 0, scrolledFrom = null;
  while (Date.now() - opened < LIMIT) {
    if (Date.now() - lastLook > 500) {
      lastLook = Date.now();
      s = await page.evaluate(state);
      if (s && s.surfaces === N && s.allDrawn === N && allAt === null) allAt = s.now; // (in pixel runs, by pixels)
      if (allAt !== null && s.now - allAt > 1000) break;
      if (SCROLL && s) { if (s.scrollY >= s.bottom - 2) dir = -1; else if (s.scrollY <= 0) dir = 1; }
    }
    if (SCROLL && s?.surfaces === N) { scrolledFrom ??= s.now; await page.mouse.wheel(0, 40 * dir); await wait(50); } else await wait(50);
  }
  const m = await page.evaluate(STOP);
  Object.assign(m, await page.evaluate(() => ({ gl: window.__gl, start: window.__start, shown: window.__shown ?? null, all: window.__all ?? null, firstScreen: window.__firstScreen ?? null, undrawn: window.__undrawn?.() ?? null })), { pool: await page.evaluate(state) });
  const glByName = {};
  for (const [n, d] of m.gl) { glByName[n] ??= { calls: 0, totalMs: 0, worstMs: 0 }; glByName[n].calls++; glByName[n].totalMs = +(glByName[n].totalMs + d).toFixed(1); glByName[n].worstMs = Math.max(glByName[n].worstMs, d); }
  const over = (pairs, ms) => pairs.filter(([, d]) => d > ms).length;
  // Pixel runs give the fill times (by pixels) and no block numbers; block runs give the block numbers and no fill.
  const row = { browser: name, mode: MODE, scroll: SCROLL, pixels: PIXELS, player: process.env.ISOMER_PLAY ? 'before' : 'after', run: k + 1, effects: N, primed,
    measuredMs: Math.round(m.beats.at(-1)[0] - (m.start ?? 0)), allDrawnMs: !PIXELS ? undefined : m.all === null ? null : Math.round(m.all), undrawn: !PIXELS ? undefined : m.undrawn, firstScreen: m.firstScreen, scrollingFromMs: scrolledFrom === null ? null : Math.round(scrolledFrom - m.start),
    longestBlockMs: max(m.beats.map(([, d]) => d)), longestFrameGapMs: max(m.frames.map(([, d]) => d)), blocksOver50: over(m.beats, 50), framesOver50: over(m.frames, 50), framesOver33: over(m.frames, 33.4),
    worstBlocks: worst(m.beats, 6), worstFrames: worst(m.frames, 6), longestTaskMs: max(m.longtasks.map(([, d]) => d)), longTasks: m.longtasks.length, firstPaintMs: m.fcp && +m.fcp.toFixed(1), onScreenShownMs: !PIXELS ? undefined : m.shown === null ? null : +m.shown.toFixed(0), pool: m.pool, slowGlCalls: glByName, worstGlCalls: [...m.gl].sort((a, b) => b[1] - a[1]).slice(0, 8), startAt: m.start && +m.start.toFixed(0) };
  if (PIXELS) for (const k of ['longestBlockMs', 'longestFrameGapMs', 'blocksOver50', 'framesOver50', 'framesOver33', 'worstBlocks', 'worstFrames', 'longestTaskMs', 'longTasks']) row[k] = undefined;
  rows.push(row);
  console.log(JSON.stringify({ ...row, worstGlCalls: undefined, slowGlCalls: undefined }));
  await ctx.close(); await browser.close();
}
writeFileSync(join(OUT, `cold-load-${MODE}${SCROLL ? '-scroll' : ''}${PIXELS ? '-pixels' : ''}${process.env.ISOMER_PLAY ? '-before' : ''}.json`), JSON.stringify(rows, null, 1));
await close();
