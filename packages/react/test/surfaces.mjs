// The page's shared pool: effects on screen always show a frame of themselves, never an empty box, however many
// canvases the page holds and however it is scrolled, and the page never holds more than the pool's WebGL contexts.
//
//   node test/surfaces.mjs --quick            the fast subset npm test runs: each behaviour once
//   node test/surfaces.mjs                    every scenario on React components and again on the plain player
//   node test/surfaces.mjs --gpu [--webkit]   a visible window on the real graphics card (by hand, see hardware/)
//   ISOMER_SCREENCAST=1 (Chromium)            also check every frame the compositor sends (DevTools screencast): every
//                                             effect box in it that has had a first frame must not be the page's colour
//   ISOMER_CONTROL=1                          with ISOMER_SCREENCAST: hides one canvas for 0.5 s; the check must fail
//   node test/surfaces.mjs --hook <file> --play <file>
//                                             the same scenarios against another useIsomerCanvas.ts and play.js
//                                             (older ones): reports what fails and asserts nothing
//
// Every effect canvas is a 2D canvas the pool copies frames onto. The page behind the canvases is bright magenta,
// so a canvas that is nearly all magenta (or white) in a screenshot shows no effect. Inside the page, after every
// animation frame, a sampler looks at every effect canvas in the viewport two ways: has it been drawn since its
// size last changed, and do its pixels hold anything (a 4 by 4 copy of it that is fully transparent shows the page
// through). Scenarios:
//   pairgrid   an 800 by 700 window, two canvases on screen and 22 small ones
//              just below. Both visible ones must still be drawing eight seconds later; then the page scrolls to
//              the 22: every one is drawing (taking turns if the frame is full) and none is blank.
//   jumps      24 effects stacked; anchor links jump between far-apart ones
//   fast       the same page scrolled 1500 px a frame, down and up, twice
//   tall       an effect four screens tall keeps drawing as the page scrolls along it
//   crowd      12 on screen at once: all of them draw; when one goes away the rest carry on
//   stops      24 effects stacked, scrolled a box at a time from top to bottom and back, twice, with a screenshot
//              at every stop; also run with 12 React components and 12 on the plain player sharing the pool
//   steady     the 24 scrolled at a steady 500 px/s, twice, with a screenshot every 0.6 s
//   jumpdiag   twelve screenshots after each far anchor jump
//   ahead      "one screen ahead" is the viewport's height in pixels (not its width), follows a resize, and reaches
//              inside a scrolling container
//   noio       no IntersectionObserver: nothing is paused, an effect below the fold draws all along
//   hidden     visibility: hidden and a zero-sized box stop the drawing; undoing them starts it again
//   startup    twelve one-shots: prompt first frames with no long block, a resize and a pixel-ratio change redrawn
//              at once and never stretched, the browser taking the shared context and giving it back with every
//              canvas keeping its frame meanwhile, and a one-shot that carries on from its frame
import { chromium, webkit } from 'playwright';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import assert from 'node:assert/strict';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const { PNG } = createRequire(here('../../checker/score/package.json'))('pngjs');
const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const hookFile = flag('--hook'), playFile = flag('--play');
const before = hookFile !== null || playFile !== null;
const quick = argv.includes('--quick');
// --speed: the timing gates (startupGates below), on the graphics card in a visible window; it refuses a software
// renderer or a locked screen. Without it nothing here is judged on speed: npm test runs --quick in software.
const speed = argv.includes('--speed');
const gpu = argv.includes('--gpu') || speed;
if (speed) (await import('../../checker/lib/speed-guard.mjs')).refuseUnlessMeasurable('surfaces --speed');
const browserName = argv.includes('--webkit') ? 'webkit' : 'chromium';
const only = argv.filter((a) => !a.startsWith('--'));
const CHROMIUM_ARGS = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'];
const VIEW = { width: 800, height: 700 };
// The hidden WebGL contexts the pool uses; the page has no others.
const POOL = 1;

const catalog = JSON.parse(readFileSync(here('../../../catalog.json'), 'utf8')).effects;
// Backgrounds in catalog order, including Frost's one-shot.
const EFFECTS = catalog.filter((e) => e.category === 'Backgrounds' && e.name !== 'localsky').map((e) => e.name).slice(0, 24);
const FROST = EFFECTS.indexOf('frost');

const tmp = mkdtempSync(join(tmpdir(), 'isomer-surfaces-'));
writeFileSync(join(tmp, 'entry.tsx'), `
import { useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as All from ${JSON.stringify(here('../src/index.ts'))};
import { play } from ${JSON.stringify(here('../../runtime-web/play.js'))};
import { useIsomerCanvas } from ${JSON.stringify(here('../src/useIsomerCanvas.js'))};
const EFFECTS: string[] = ${JSON.stringify(EFFECTS)};
const q = new URLSearchParams(location.search);
const host = q.get('host') ?? 'react', layout = q.get('layout') ?? 'stack';
const typeName = (n: string) => n[0].toUpperCase() + n.slice(1);

// Resolve modules before adding canvases, so startup measures the player, not network fetches.
const runtimes = Object.fromEntries(await Promise.all(EFFECTS.map(async (name) => [name, await import('/effects/' + name + '/web/' + name + '.js')])));
// The plain route: the effect's own runtime on a bare canvas, driven by the player.
function Plain({ name }: { name: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const player = play(ref.current!, runtimes[name].mount);
    return () => player.dispose();
  }, [name]);
  return <canvas ref={ref} style={{ display: 'block', width: '100%', height: '100%' }} />;
}
function Effect({ name }: { name: string }) {
  const C = (All as any)[typeName(name)];
  return host === 'plain' ? <Plain name={name} /> : <C />;
}
// host=mixed: every other one is on the plain player, so the hook and the player share one budget
const box = (i: number, style: any) => <div key={i} id={'e' + i} data-effect={EFFECTS[i]} style={style}>
  {host === 'mixed' && i % 2 ? <Plain name={EFFECTS[i]} /> : <Effect name={EFFECTS[i]} />}
</div>;
const range = (a: number, b: number) => Array.from({ length: b - a }, (_, k) => a + k);

// startup: twelve Dot Grids that record every time they draw; the first six are one-shots that settle at 5 s.
const drawTimes: number[][] = Array.from({ length: 12 }, () => []);
(window as any).drawTimes = drawTimes;
const timedMounts = drawTimes.map((times) => (canvas: HTMLCanvasElement, options: any) => {
  const r = runtimes.dotgrid.mount(canvas, options);
  const f = (t: number, k: any) => { times.push(t); r(t, k); };
  f.dispose = r.dispose;
  return f;
});
const settleOf = (i: number) => (i < 6 ? 5 : undefined);
function ReactTimed({ i }: { i: number }) {
  const ref = useIsomerCanvas({ mount: timedMounts[i], knobs: {}, posterTime: 2, settleAt: settleOf(i) });
  return <canvas ref={ref} style={{ display: 'block', width: '100%', height: '100%' }} />;
}
function PlainTimed({ i }: { i: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const p = play(ref.current!, timedMounts[i], { posterTime: 2, settleAt: settleOf(i) });
    return () => p.dispose();
  }, [i]);
  return <canvas ref={ref} style={{ display: 'block', width: '100%', height: '100%' }} />;
}
function App() {
  const [gone, setGone] = useState<number[]>([]);
  const [style, setStyle] = useState<any>({});
  (window as any).removeEffect = (i: number) => setGone((g) => [...g, i]);
  (window as any).setBoxStyle = (s: any) => setStyle(s);
  const keep = (i: number) => !gone.includes(i);
  if (layout === 'startup') return <div style={{ display: 'flex', flexWrap: 'wrap' }}>{range(0, 12).filter(keep).map((i) => <div key={i} id={'e' + i} style={{ width: 180, height: 120 }}>{host === 'react' ? <ReactTimed i={i} /> : <PlainTimed i={i} />}</div>)}</div>;
  if (layout === 'pairgrid') return <>
    {range(0, 2).filter(keep).map((i) => box(i, { height: 300 }))}
    <div style={{ height: 110 }} />
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{range(2, 24).filter(keep).map((i) => box(i, { width: 120, height: 70 }))}</div>
    <div style={{ height: 400 }} />
  </>;
  if (layout === 'crowd') return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>{range(0, 12).filter(keep).map((i) => box(i, { width: 180, height: 120 }))}</div>;
  if (layout === 'tall') return <>{box(0, { height: 2800, marginBottom: 40 })}{range(1, 5).map((i) => box(i, { height: 420, marginBottom: 40 }))}</>;
  if (layout === 'below') return <><div style={{ height: 3000 }} />{box(0, { height: 300 })}<div style={{ height: 600 }} /></>;
  if (layout === 'one') return <>{box(0, { height: 300, ...style })}</>;
  // e1 starts 900 px below a 500 px tall window, e2 far below
  if (layout === 'spaced') return <>{box(0, { height: 300 })}<div style={{ height: 1100 }} />{box(1, { height: 300 })}<div style={{ height: 2600 }} />{box(2, { height: 300 })}</>;
  // ten boxes in a 600 px tall scrolling container: e2 and e3 are just under its fold, e9 2100 px under it
  if (layout === 'nested') return <div style={{ height: 600, overflow: 'auto' }}>{range(0, 10).map((i) => box(i, { height: 300 }))}</div>;
  return <>{range(0, 24).filter(keep).map((i) => box(i, { height: 420, marginBottom: 40 }))}</>;
}
createRoot(document.getElementById('root')!).render(<><span style={{ position: 'fixed', top: 0, left: 0, zIndex: 1 }}>Effects</span><App /></>);
`);
// Runs in the page before anything else.
const WATCH = () => {
  const get = HTMLCanvasElement.prototype.getContext, copy = CanvasRenderingContext2D.prototype.drawImage;
  const contexts = new Set();
  window.__glCanvases = [];
  HTMLCanvasElement.prototype.getContext = function (...a) {
    const ctx = get.apply(this, a);
    if (/webgl/.test(a[0]) && ctx && !contexts.has(ctx)) { contexts.add(ctx); window.__glCanvases.push(this); }
    return ctx;
  };
  // A frame copied onto an effect canvas; a new size clears it until the next copy.
  CanvasRenderingContext2D.prototype.drawImage = function (...a) {
    const c = this.canvas;
    if (c.isConnected) { c.__drawn = true; c.__draws = (c.__draws ?? 0) + 1; }
    return copy.apply(this, a);
  };
  for (const prop of ['width', 'height']) {
    const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, prop);
    Object.defineProperty(HTMLCanvasElement.prototype, prop, { configurable: true, get() { return d.get.call(this); }, set(v) { if (v !== d.get.call(this)) this.__drawn = false; d.set.call(this, v); } });
  }
  const effects = () => [...document.querySelectorAll('[data-effect] canvas, [id^=e] > canvas')];
  const indexOf = (c) => Number(c.closest('[id^=e]').id.slice(1));
  const pictured = (c) => Boolean(c.__drawn);
  const inView = (c) => { const r = c.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  // Does the canvas hold any pixels at all? A 4 by 4 copy of it, fully transparent, would show the page through.
  const probe = document.createElement('canvas'); probe.width = probe.height = 4;
  const px = probe.getContext('2d', { willReadFrequently: true });
  const empty = (c) => {
    if (!c.width || !c.height) return true;
    px.clearRect(0, 0, 4, 4); copy.call(px, c, 0, 0, 4, 4);
    const d = px.getImageData(0, 0, 4, 4).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 8) return false;
    return true;
  };
  window.__state = () => effects().map((c) => ({ i: indexOf(c), draws: c.__draws ?? 0, pictured: pictured(c), inView: inView(c) }));
  const alive = () => [...contexts].filter((x) => !x.isContextLost()).length;
  window.__held = alive;
  window.__blanks = [];
  window.__pixelBlanks = [];
  window.__pixelLooks = 0;
  window.__maxHeld = 0;
  window.__firstPicture = {};
  const startedAt = performance.now();
  window.__t0Epoch = performance.timeOrigin + startedAt;
  window.__loadBlocks = []; window.__firstPaint = null; window.__longTasks = [];
  // the browser's own report of main-thread tasks of 50 ms or more (Chromium)
  try { new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__longTasks.push(e.duration); }).observe({ type: 'longtask', buffered: true }); } catch {}
  let previousFrame = startedAt;
  if (typeof PerformanceObserver !== 'undefined') {
    try { new PerformanceObserver((list) => { for (const e of list.getEntries()) if (e.name === 'first-contentful-paint') window.__firstPaint = e.startTime; }).observe({ type: 'paint', buffered: true }); } catch {}
  }
  // On from the start: a canvas only counts as blank once it has had a first frame (or, by its pixels, ever).
  let sampling = true;
  window.__sample = (on) => { sampling = on; };
  // Checks every effect canvas in view after every frame, before the next one is drawn.
  const tick = () => {
    const now = performance.now();
    if (now - startedAt < 10000) window.__loadBlocks.push(now - previousFrame);
    previousFrame = now;
    setTimeout(() => {
      window.__maxHeld = Math.max(window.__maxHeld, alive());
      if (sampling) for (const c of effects()) if (inView(c)) {
        const i = indexOf(c);
        if (pictured(c)) window.__firstPicture[i] ??= performance.now() - startedAt;
        else if (window.__firstPicture[i] !== undefined) window.__blanks.push(i);
        if (window.__firstPicture[i] !== undefined) { window.__pixelLooks++; if (empty(c)) window.__pixelBlanks.push(i); }
      }
    }, 0);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
writeFileSync(join(tmp, 'page.html'), `<!doctype html><html lang="en"><head><style>html,body{margin:0;background:#ff00ff}</style><script>(${WATCH})()</script></head><body><div id="root"></div><script type="module" src="./entry.js"></script></body></html>`);
// Another file in place of the hook or the player. An older hook has no watchVisibility for today's Swing to import,
// so it gets one that always says "visible".
const swap = (pattern, file, add = '') => file && { name: `swap-${file}`, setup(b) {
  b.onResolve({ filter: pattern }, () => ({ path: resolve(file) }));
  if (add) b.onLoad({ filter: new RegExp(resolve(file).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }, () => {
    const text = readFileSync(resolve(file), 'utf8');
    return { contents: text.includes('watchVisibility') ? text : text + add, loader: 'ts' };
  });
} };
const OLD_HOOK_SHIM = '\nexport function watchVisibility(el: Element, change: (visible: boolean) => void) { change(true); return () => {}; }\n';
await build({
  entryPoints: [join(tmp, 'entry.tsx')], outfile: join(tmp, 'entry.js'), bundle: true, format: 'esm', jsx: 'automatic', logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [swap(/useIsomerCanvas(\.js)?$/, hookFile, OLD_HOOK_SHIM), swap(/runtime-web\/play\.js$/, playFile)].filter(Boolean),
  nodePaths: [here('../node_modules'), here('../../../node_modules')],
});

const repo = here('../../../');
const server = createServer((req, res) => {
  if (req.url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const path = decodeURIComponent(req.url.split('?')[0]);
  let body;
  try { body = readFileSync(path.startsWith('/effects/') ? join(repo, path) : join(tmp, path)); } catch { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[extname(path)] ?? 'application/octet-stream' });
  res.end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// The share of a screenshot that shows no effect: the page's magenta, or Chromium's white box. 1 is blank.
function blankShare(png) {
  const { data } = PNG.sync.read(png);
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if ((r > 240 && g < 16 && b > 240) || (r > 251 && g > 251 && b > 251)) n++;
  }
  return n / (data.length / 4);
}

let currentScenario = ''; const warningCounts = {}, detailedResults = [];
const browser = await (browserName === 'webkit' ? webkit : chromium).launch({ headless: !gpu, args: gpu || browserName === 'webkit' ? [] : CHROMIUM_ARGS });
if (speed) console.log(`surfaces --speed: renderer ${await (await import('../../checker/lib/speed-guard.mjs')).refuseSoftwareBrowser('surfaces --speed', browser)}`);
console.log(`surfaces: ${browserName} ${browser.version()}${gpu ? ', visible, graphics card' : ', headless, software renderer'}`);
async function open(host, layout, { init, viewport = VIEW } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: gpu ? 2 : 1, ...(process.env.ISOMER_VIDEO ? { recordVideo: { dir: process.env.ISOMER_VIDEO, size: viewport } } : {}) });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors = [], evicted = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (/too many active WebGL contexts/i.test(m.text())) evicted.push(m.text());
    else if (m.type() === 'error') errors.push(m.text());
  });
  try {
    await page.goto(`${base}/page.html?host=${host}&layout=${layout}`);
    await page.waitForFunction(() => document.querySelectorAll('canvas').length > 0);
  } catch (e) {
    await ctx.close();
    throw new Error(`${e.message}; page errors: ${errors.join(' | ')}`);
  }
  const state = () => page.evaluate(() => window.__state());
  // Every canvas in the viewport, looked at in a screenshot: the ones that show nothing.
  const blankInView = async () => {
    const boxes = await page.evaluate(() => [...document.querySelectorAll('[data-effect]')].map((el) => { const r = el.getBoundingClientRect(); return { i: Number(el.id.slice(1)), x: r.left, y: r.top, w: r.width, h: r.height }; }));
    const shot = PNG.sync.read(await page.screenshot({ scale: 'css' }));
    const out = [];
    for (const b of boxes) {
      const x0 = Math.max(0, Math.ceil(b.x)), y0 = Math.max(0, Math.ceil(b.y)), x1 = Math.min(VIEW.width, Math.floor(b.x + b.w)), y1 = Math.min(VIEW.height, Math.floor(b.y + b.h));
      if (x1 - x0 < 8 || y1 - y0 < 8) continue;
      const part = new PNG({ width: x1 - x0, height: y1 - y0 });
      PNG.bitblt(shot, part, x0, y0, x1 - x0, y1 - y0, 0, 0);
      if (blankShare(PNG.sync.write(part)) >= 0.9) out.push(b.i);
    }
    return out;
  };
  // Settled: every canvas on the page, near or far, has been drawn once.
  const settle = async (ms = before ? 12000 : 30000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if ((await state()).every((s) => s.pictured)) return true; await wait(250); }
    return false;
  };
  const drawing = async (ms = 1500, min = 2) => { const a = await state(); await wait(ms); const b = await state(); return b.filter((s) => s.draws - (a.find((x) => x.i === s.i)?.draws ?? 0) > min).map((s) => s.i); };
  const close = async () => {
    if (process.env.ISOMER_CONTROL && castState.started) console.log(`control: screencast saw ${castState.blank.length} blank box frames of ${castState.frames}: ${castState.blank.slice(0, 5).join(' ')}`);
    warningCounts[currentScenario] = evicted.length;
    const video = process.env.ISOMER_VIDEO ? page.video() : null;
    await ctx.close();
    if (video) await video.saveAs(process.env.ISOMER_VIDEO + '/' + browserName + '-' + currentScenario.replace(/[^a-z0-9]+/gi, '_') + '.webm');
  };
  // Every compositor frame, by DevTools screencast (Chromium): each effect box in view that has had its first frame
  // must not be the page's colour. Frames are checked as they arrive, against the boxes' places in the document
  // read for each frame.
  const castState = { frames: 0, blank: [], started: false };
  const cast = async () => {
    if (!process.env.ISOMER_SCREENCAST || browserName !== 'chromium' || castState.started) return;
    castState.started = true;
    const t0 = await page.evaluate(() => window.__t0Epoch);
    const cdp = await page.context().newCDPSession(page);
    cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
      cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
      castState.frames++;
      // where the boxes are in the document now (a removed effect lets the others move up)
      const { first, boxes } = await page.evaluate(() => ({ first: window.__firstPicture, boxes: [...document.querySelectorAll('[data-effect]')].map((el) => { const r = el.getBoundingClientRect(); return { i: Number(el.id.slice(1)), x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; }) })).catch(() => ({ first: {}, boxes: [] }));
      const at = metadata.timestamp * 1000 - t0;
      const img = PNG.sync.read(Buffer.from(data, 'base64'));
      const k = img.width / VIEW.width;
      for (const b of boxes) {
        if (first[b.i] === undefined || at < first[b.i] + 50) continue;
        const top = b.y - metadata.scrollOffsetY;
        const x0 = Math.max(0, Math.ceil(b.x)), y0 = Math.max(0, Math.ceil(top)), x1 = Math.min(VIEW.width, Math.floor(b.x + b.w)), y1 = Math.min(VIEW.height, Math.floor(top + b.h));
        if (x1 - x0 < 8 || y1 - y0 < 8) continue;
        let n = 0, all = 0;
        for (let y = Math.floor(y0 * k); y < Math.floor(y1 * k); y += 2) for (let x = Math.floor(x0 * k); x < Math.floor(x1 * k); x += 2) {
          const o = (y * img.width + x) * 4, r = img.data[o], g = img.data[o + 1], bl = img.data[o + 2];
          all++; if ((r > 240 && g < 16 && bl > 240) || (r > 251 && g > 251 && bl > 251)) n++;
        }
        if (all && n / all >= 0.9) castState.blank.push(`e${b.i}@${Math.round(at)}ms`);
      }
    });
    await cdp.send('Page.startScreencast', { format: 'png', maxWidth: VIEW.width, maxHeight: VIEW.height, everyNthFrame: 1 });
    castState.cdp = cdp; castState.startedAt = Date.now();
    // ISOMER_CONTROL=1: a negative control. The first effect's canvas is hidden for half a second, so the page shows
    // through its box: the screencast check must report it.
    if (process.env.ISOMER_CONTROL) await page.evaluate(() => { const c = document.querySelector('#e0 canvas'); c.style.visibility = 'hidden'; setTimeout(() => { c.style.visibility = ''; }, 500); });
  };
  const castFacts = async (facts) => {
    if (!castState.started) return;
    await castState.cdp.send('Page.stopScreencast').catch(() => {});
    facts.screencastFrames = castState.frames;
    facts.screencastFps = +(castState.frames / ((Date.now() - castState.startedAt) / 1000)).toFixed(1);
    facts.screencastBlank = castState.blank.slice(0, 10);
    assert.deepEqual(castState.blank, [], 'no effect box was the page colour in any screencast frame');
  };
  return { page, errors, evicted, state, blankInView, settle, drawing, close, cast, castFacts };
}

const results = [];
const scenario = async (name, host, fn) => {
  if (only.length && !only.includes(name)) return;
  const label = `${name} (${{ react: 'React components', plain: 'plain player', mixed: '12 React + 12 plain player' }[host]})`;
  currentScenario = label;
  const facts = {};
  try {
    await fn(host, facts);
    console.log(`ok   ${label}: ${Object.entries(facts).map(([k, v]) => `${k} ${Array.isArray(v) ? `[${v.join(',')}]` : v}`).join('; ')}`);
    results.push(true); detailedResults.push({ name, host, passed: true, facts, warnings: warningCounts[label] ?? 0 });
  } catch (e) {
    console.log(`${before ? 'fails' : 'FAIL'} ${label}: ${e.message.split('\n')[0]}${Object.keys(facts).length ? `  (${Object.entries(facts).map(([k, v]) => `${k} ${Array.isArray(v) ? `[${v.join(',')}]` : v}`).join('; ')})` : ''}`);
    results.push(false); detailedResults.push({ name, host, passed: false, error: e.message, facts, warnings: warningCounts[label] ?? 0 });
  }
};

// Facts every scenario reports and checks: no blank frame by either in-page look, no more WebGL contexts than the
// pool's, none taken by the browser, no page errors.
const common = async (p, facts) => {
  await p.castFacts(facts);
  facts.blankSamples = (await p.page.evaluate(() => window.__blanks)).length;
  facts.pixelBlankSamples = (await p.page.evaluate(() => window.__pixelBlanks)).length;
  facts.pixelLooks = await p.page.evaluate(() => window.__pixelLooks);
  facts.mostContexts = await p.page.evaluate(() => window.__maxHeld);
  facts.contextWarnings = p.evicted.length;
  assert.equal(facts.blankSamples, 0, 'no canvas in view was without a frame after any animation frame');
  assert.equal(facts.pixelBlankSamples, 0, 'no canvas in view had empty pixels after any animation frame');
  assert.ok(facts.mostContexts <= POOL, `never more than ${POOL} WebGL context (${facts.mostContexts})`);
  assert.equal(facts.contextWarnings, 0, 'the browser never warned about or took a context');
  assert.deepEqual(p.errors, [], 'page errors');
};

// Two on screen with 22 small ones just below, then the 22 small ones on screen at once.
const pairgrid = async (host, facts) => {
  const p = await open(host, 'pairgrid');
  try {
    await wait(8000);
    facts.visibleDrawing = (await p.drawing()).filter((i) => i < 2).length;
    facts.blankOnScreen = await p.blankInView();
    assert.equal(facts.visibleDrawing, 2, 'both visible canvases are drawing after eight seconds');
    assert.deepEqual(facts.blankOnScreen, [], 'nothing on screen is blank');
    if (!quick) {
      facts.settled = await p.settle();
    await p.cast();
      await p.page.evaluate(() => window.__sample(true));
      await p.page.evaluate(() => window.scrollTo(0, 720));
      await wait(1000);
      const running = await p.drawing(3000, 0);
      const onScreen = (await p.state()).filter((x) => x.inView);
      facts.onScreen = onScreen.length;
      facts.drawing = running.filter((i) => onScreen.some((x) => x.i === i)).length;
      facts.blankBelow = await p.blankInView();
      assert.ok(facts.onScreen > 8, 'more than eight canvases on screen');
      assert.equal(facts.drawing, onScreen.filter((x) => x.i !== FROST).length + (running.includes(FROST) ? 1 : 0), 'every one on screen draws (Frost, a one-shot, may have settled)');
      assert.deepEqual(facts.blankBelow, [], 'none of them is blank');
    }
    await common(p, facts);
  } finally { await p.close(); }
};

const jumps = async (host, facts) => {
  const p = await open(host, 'stack');
  try {
    facts.settled = await p.settle();
    await p.cast();
    await p.page.evaluate(() => window.__sample(true));
    const blankAt = [];
    for (const i of [17, 3, 23, 9, 20, 0, 14, 6]) {
      await p.page.evaluate((i) => { location.hash = '#e' + i; }, i);
      for (let frame = 0; frame < (browserName === 'webkit' ? 6 : 1); frame++) {
        const blank = await p.blankInView();
        if (blank.length) blankAt.push(`e${i} frame${frame}:[${blank.join(',')}]`);
      }
      await wait(700);
      const running = await p.drawing(800);
      assert.ok(running.includes(i), `the effect jumped to (e${i}) is drawing within a second and a half`);
    }
    facts.jumps = 8;
    facts.blankInScreenshots = blankAt;
    assert.ok(facts.settled, 'every canvas got a picture after the page loaded');
    assert.deepEqual(blankAt, [], 'no canvas on screen is blank straight after a jump');
    await common(p, facts);
  } finally { await p.close(); }
};

const fast = async (host, facts) => {
  const p = await open(host, 'stack');
  try {
    facts.settled = await p.settle();
    await p.cast();
    await p.page.evaluate(() => window.__sample(true));
    // 1500 px a frame, more than two screens: no look-ahead can keep up with this
    await p.page.evaluate(() => new Promise((done) => {
      const max = document.documentElement.scrollHeight - innerHeight;
      let y = 0, dir = 1, turns = 0;
      const step = () => {
        y += dir * 1500;
        if (y >= max) { y = max; dir = -1; turns++; } else if (y <= 0) { y = 0; dir = 1; turns++; }
        window.scrollTo(0, y);
        if (turns >= 4) done(); else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }));
    const blankAtEnd = await p.blankInView();
    await wait(1500);
    facts.blankAtEnd = blankAtEnd;
    facts.runningAtEnd = (await p.drawing()).length;
    assert.ok(facts.settled, 'every canvas got a picture after the page loaded');
    assert.deepEqual(blankAtEnd, [], 'nothing on screen is blank when the scrolling stops');
    assert.ok(facts.runningAtEnd >= 1, 'the effects on screen run once it stops');
    await common(p, facts);
  } finally { await p.close(); }
};

// The long page, a box at a time: at every stop, straight away, every canvas on screen shows something.
const stops = async (host, facts) => {
  const p = await open(host, 'stack');
  try {
    facts.settled = await p.settle();
    await p.cast();
    await p.page.evaluate(() => window.__sample(true));
    const height = await p.page.evaluate(() => document.documentElement.scrollHeight);
    const ys = [];
    for (let y = 0; y < height - VIEW.height; y += 460) ys.push(y);
    ys.push(height - VIEW.height);
    const blankAt = [];
    let looked = 0;
    for (let pass = 1; pass <= 2; pass++) {
      for (const y of [...ys, ...[...ys].reverse()]) {
        await p.page.evaluate((y) => window.scrollTo(0, y), y);
        const blank = await p.blankInView();
        looked++;
        if (blank.length) blankAt.push(`pass ${pass} at ${y}:[${blank.join(',')}]`);
      }
    }
    facts.stops = looked;
    facts.blankInScreenshots = blankAt;
    assert.ok(facts.settled, 'every canvas got a picture after the page loaded');
    assert.deepEqual(blankAt, [], 'no canvas on screen is blank at any stop');
    await common(p, facts);
  } finally { await p.close(); }
};

const tall = async (host, facts) => {
  const p = await open(host, 'tall');
  try {
    await p.settle();
    await p.cast();
    await p.page.evaluate(() => window.__sample(true));
    const stops = [];
    for (const y of [0, 700, 1400, 2100]) { // all inside the 2800 px effect
      await p.page.evaluate((y) => window.scrollTo(0, y), y);
      await wait(300);
      stops.push((await p.drawing(900)).includes(0));
    }
    facts.drawingAtEachStop = stops.map((ok) => (ok ? 'yes' : 'no'));
    assert.ok(stops.every(Boolean), 'the tall effect draws wherever the page is scrolled along it');
    await common(p, facts);
  } finally { await p.close(); }
};

const crowd = async (host, facts) => {
  const p = await open(host, 'crowd');
  try {
    facts.settled = await p.settle();
    await p.cast();
    await p.page.evaluate(() => window.__sample(true));
    const running = await p.drawing(2000, 0);
    facts.onScreen = (await p.state()).filter((x) => x.inView).length;
    facts.drawing = running;
    facts.fps = await p.page.evaluate(() => globalThis.__isomerPool.stats().surfaces.map((s) => s.fps).join(','));
    facts.worstFirstPictureMs = Math.round(await p.page.evaluate(() => Math.max(...Object.values(window.__firstPicture))));
    Object.assign(facts, await p.page.evaluate(() => ({ firstPaintMs: window.__firstPaint, longestFrameGapMs: Math.round(Math.max(...window.__loadBlocks)), longestTaskMs: Math.round(Math.max(0, ...window.__longTasks)) })));
    startupGates(facts);
    facts.blank = await p.blankInView();
    assert.equal(facts.onScreen, 12);
    assert.deepEqual(running.filter((i) => i !== FROST), range12().filter((i) => i !== FROST), 'all twelve draw (Frost, a one-shot, may have settled)');
    assert.deepEqual(facts.blank, [], 'none is blank');
    // one leaves the page: the rest carry on
    await p.page.evaluate(() => window.removeEffect(2));
    await wait(500);
    const then = await p.drawing(1500, 0);
    facts.drawingAfterOneLeft = then;
    facts.blankAfter = await p.blankInView();
    assert.ok(!then.includes(2));
    assert.deepEqual(then.filter((i) => i !== FROST), range12().filter((i) => i !== 2 && i !== FROST), 'the other eleven carry on');
    assert.deepEqual(facts.blankAfter, [], 'none is blank afterwards');
    await common(p, facts);
  } finally { await p.close(); }
};
const range12 = () => Array.from({ length: 12 }, (_, i) => i);

// What a visitor feels while a page of effects starts: the worst gap between frames and the longest single
// main-thread task. Shader compiles and first frames have to be spread across frames, never batched into one.
// Limits from repeated runs on an Apple silicon Mac, with headroom: software rendering (npm test) measured a worst gap of
// 188 to 287 ms and startup 40 to 45 ms over five runs each (it was about 1,000 ms when first frames were batched);
// the graphics card 15 to 20 ms. The time until every effect has a first picture is recorded, not judged: it is the
// sum of the compiles, and on the software renderer it varies with the machine's load.
const startupGates = (facts) => {
  if (!speed) return; // recorded in the facts, judged only by --speed
  assert.ok(facts.firstPaintMs == null || facts.firstPaintMs < (gpu ? 500 : 1500), 'page text paints promptly');
  assert.ok(facts.longestFrameGapMs < (gpu ? 120 : 600), `no gap between frames while it starts is long enough to feel (${facts.longestFrameGapMs} ms)`);
  assert.ok(facts.longestTaskMs < (gpu ? 120 : 600), `and no single main-thread task is (${facts.longestTaskMs} ms)`);
};

// The manager's own report of which canvases are within a screen of the viewport.
const ahead = async (host, facts) => {
  const near = (p) => p.page.evaluate(() => Object.fromEntries(globalThis.__isomerPool.stats().surfaces.map((s) => [s.id, s.near])));
  // a wide, short window: 1400 by 500
  let p = await open(host, 'spaced', { viewport: { width: 1400, height: 500 } });
  try {
    await wait(1500);
    // for the record: what a "100%" margin says here. It could be read as taking the width (1400 px) for the
    // vertical sides; this Chromium takes the height. Pixels leave no doubt in any browser.
    facts.percentMarginWouldSayNear = await p.page.evaluate(() => new Promise((done) => {
      const io = new IntersectionObserver((entries) => { io.disconnect(); done(entries[0].isIntersecting); }, { rootMargin: '100%' });
      io.observe(document.querySelector('#e1 canvas'));
    }));
    const a = await near(p);
    facts.at500tall = `e0 ${a.e0}, e1 ${a.e1}, e2 ${a.e2}`;
    assert.deepEqual([a.e0, a.e1, a.e2], [true, false, false], 'one screen ahead is 500 px here: e1, 900 px below, is not near');
    await p.page.setViewportSize({ width: 1400, height: 1000 });
    await wait(1000);
    const b = await near(p);
    facts.at1000tall = `e0 ${b.e0}, e1 ${b.e1}, e2 ${b.e2}`;
    assert.deepEqual([b.e0, b.e1, b.e2], [true, true, false], 'after the window grows to 1000 px tall, e1 (400 px below it) is near');
    await common(p, facts);
  } finally { await p.close(); }
  // inside a scrolling container
  p = await open(host, 'nested');
  try {
    await wait(1500);
    // control: an observer on the window alone, however wide its margin, cannot see under the container's fold
    // (e2 touches the fold, which counts as seen; e3 is the first one clear of it)
    facts.windowObserverSeesE3 = await p.page.evaluate(() => new Promise((done) => {
      const io = new IntersectionObserver((entries) => { io.disconnect(); done(entries[0].isIntersecting); }, { rootMargin: '700px' });
      io.observe(document.querySelector('#e3 canvas'));
    }));
    const n = await near(p);
    facts.nested = Object.entries(n).filter(([, v]) => v).map(([k]) => k).sort().join(' ');
    assert.equal(facts.windowObserverSeesE3, false, 'control: the old way (one observer on the window) calls e3 far');
    assert.ok(n.e0 && n.e1, 'the boxes showing in the container are near');
    assert.ok(n.e2 && n.e3, 'so are the ones just under its fold, within a screen: the look-ahead reaches inside the container');
    assert.equal(n.e9, false, 'the one 2100 px under its fold is not');
    await p.page.evaluate(() => { document.querySelector('#root > div').scrollTop = 2400; });
    await wait(1000);
    const m = await near(p);
    facts.nestedScrolled = Object.entries(m).filter(([, v]) => v).map(([k]) => k).sort().join(' ');
    assert.ok(m.e8 && m.e9 && !m.e0, 'scrolling the container moves what is near');
    await common(p, facts);
  } finally { await p.close(); }
};

const noio = async (host, facts) => {
  const p = await open(host, 'below', { init: () => { delete window.IntersectionObserver; } });
  try {
    await wait(1500);
    facts.drawingBelowTheFold = (await p.drawing()).length;
    await p.page.evaluate(() => window.scrollTo(0, 3000));
    await wait(300);
    facts.drawingOnceScrolledTo = (await p.drawing()).length;
    assert.equal(facts.drawingBelowTheFold, 1, 'with nothing to say when it comes on screen, the effect draws all along');
    assert.equal(facts.drawingOnceScrolledTo, 1, 'and is running when the page gets to it');
    await common(p, facts);
  } finally { await p.close(); }
};

const hidden = async (host, facts) => {
  const p = await open(host, 'one');
  try {
    await wait(800);
    const draws = async (ms) => { const a = (await p.state())[0].draws; await wait(ms); return (await p.state())[0].draws - a; };
    facts.shown = await draws(600);
    await p.page.evaluate(() => window.setBoxStyle({ visibility: 'hidden' }));
    await wait(600); // longer than the 250 ms between looks at CSS visibility
    facts.visibilityHidden = await draws(800);
    await p.page.evaluate(() => window.setBoxStyle({}));
    await wait(600);
    facts.shownAgain = await draws(600);
    await p.page.evaluate(() => window.setBoxStyle({ height: 0 }));
    await wait(600);
    facts.zeroHeight = await draws(800);
    await p.page.evaluate(() => window.setBoxStyle({}));
    await wait(600);
    facts.sizedAgain = await draws(600);
    assert.ok(facts.shown > 5, 'draws while shown');
    assert.equal(facts.visibilityHidden, 0, 'draws nothing under visibility: hidden');
    assert.ok(facts.shownAgain > 5, 'draws again once shown');
    assert.equal(facts.zeroHeight, 0, 'draws nothing in a zero-height box');
    assert.ok(facts.sizedAgain > 5, 'draws again once it has a size');
    await common(p, facts);
  } finally { await p.close(); }
};

const startup = async (host, facts) => {
  const p = await open(host, 'startup', { init: () => {
    const real = window.matchMedia.bind(window);
    let dpr = 1; const queries = [];
    Object.defineProperty(window, 'devicePixelRatio', { get: () => dpr });
    window.matchMedia = (q) => {
      const m = /^\(resolution: ([\d.]+)dppx\)$/.exec(q);
      if (!m) return real(q);
      const listeners = new Set(), at = +m[1];
      const mq = { get matches() { return dpr === at; }, addEventListener: (_, f) => listeners.add(f), removeEventListener: (_, f) => listeners.delete(f) };
      queries.push({ at, listeners }); return mq;
    };
    window.changeDpr = (n) => { const old = dpr; dpr = n; for (const q of [...queries]) if ((q.at === old) !== (q.at === n)) for (const f of [...q.listeners]) f(); };
  } });
  try {
    assert.ok(await p.settle());
    await p.cast();
    facts.worstFirstPictureMs = Math.round(await p.page.evaluate(() => Math.max(...Object.values(window.__firstPicture))));
    Object.assign(facts, await p.page.evaluate(() => ({ firstPaintMs: window.__firstPaint, longestFrameGapMs: Math.round(Math.max(...window.__loadBlocks)), longestTaskMs: Math.round(Math.max(0, ...window.__longTasks)) })));
    startupGates(facts);
    // A new box size and a new pixel ratio: the next frame on screen is already the new size, and drawn.
    const look = () => p.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(() => {
      const c = document.querySelector('#e11 canvas'); done([c.width, c.height, Boolean(c.__drawn)]);
    }, 0))));
    await p.page.evaluate(() => { const c = document.getElementById('e11'); c.style.width = '360px'; c.style.height = '60px'; });
    assert.deepEqual(await look(), [360, 60, true], 'resized and drawn in the same frame');
    await p.page.evaluate(() => window.changeDpr(2));
    assert.deepEqual(await look(), [720, 120, true], 'a new pixel ratio is drawn in the same frame');
    facts.resized = '360x60 @2x';
    // The browser takes the shared context and gives it back; then takes it and does not: every canvas keeps its
    // frame meanwhile, and the running ones draw again.
    const draws = () => p.page.evaluate(() => window.drawTimes.map((x) => x.length));
    const lose = (back) => p.page.evaluate((back) => {
      const gl = window.__glCanvases.at(-1).getContext('webgl2'), ext = gl.getExtension('WEBGL_lose_context');
      ext.loseContext();
      if (back) setTimeout(() => ext.restoreContext(), 900);
    }, back);
    for (const back of [true, false]) {
      await lose(back);
      await wait(200);
      const during = await draws();
      await wait(back ? 400 : 1500);
      assert.deepEqual(await draws(), during, 'nothing draws while the context is gone');
      await wait(back ? 1300 : 1600);
      const after = await draws();
      assert.ok(after.slice(6).every((n, k) => n > during[6 + k]), `the running ones draw again once it is ${back ? 'given back' : 'replaced'}`);
    }
    facts.contextLost = 'given back, then replaced';
    facts.contextsMade = await p.page.evaluate(() => window.__glCanvases.length);
    await common(p, facts);
  } finally { await p.close(); }
};

const steady = async (host, facts) => {
  const p = await open(host, 'stack');
  try {
    assert.ok(await p.settle());
    await p.cast();
    await p.page.evaluate(() => window.__sample(true));
    facts.blankInScreenshots = []; facts.pixelLooks = 0;
    for (let pass = 0; pass < 2; pass++) {
      await p.page.evaluate(() => scrollTo(0, 0)); await wait(800);
      await p.page.evaluate(() => {
        let y = 0, last = null; window.__holdScroll = false; window.__scrolling = true;
        const max = document.documentElement.scrollHeight - innerHeight;
        const step = (t) => {
          if (last === null) last = t;
          const dt = t - last; last = t;
          if (!window.__holdScroll) { y = Math.min(max, y + 500 * dt / 1000); scrollTo(0, y); }
          if (y < max) requestAnimationFrame(step); else window.__scrolling = false;
        };
        requestAnimationFrame(step);
      });
      while (await p.page.evaluate(() => window.__scrolling)) {
        await wait(600);
        await p.page.evaluate(() => { window.__holdScroll = true; }); await wait(80);
        const blank = await p.blankInView(); facts.pixelLooks++;
        if (blank.length) facts.blankInScreenshots.push({ pass, blank });
        await p.page.evaluate(() => { window.__holdScroll = false; });
      }
    }
    assert.deepEqual(facts.blankInScreenshots, []);
    await common(p, facts);
  } finally { await p.close(); }
};

// The original hardware diagnostic: twelve consecutive pixel checks after each far anchor jump.
const jumpdiag = async (host, facts) => {
  const p = await open(host, 'stack');
  try {
    assert.ok(await p.settle()); facts.blankInScreenshots = []; facts.pixelLooks = 0;
    for (const i of [17, 3, 23, 9, 20, 0, 14, 6]) {
      await p.page.evaluate((i) => { location.hash = '#e' + i; }, i);
      for (let frame = 0; frame < 12; frame++) {
        if (frame >= 6) await wait(250);
        const blank = await p.blankInView(); facts.pixelLooks++;
        if (blank.length) facts.blankInScreenshots.push({ jump: i, frame, blank });
      }
    }
    assert.deepEqual(facts.blankInScreenshots, [], 'every sampled jump frame contains an effect');
    await common(p, facts);
  } finally { await p.close(); }
};

const ALL = { startup, pairgrid, steady, jumpdiag, stops, jumps, fast, tall, crowd, ahead, noio, hidden };
// The fast subset: each behaviour once, split between the two hosts.
const QUICK = [['startup', 'react'], ['pairgrid', 'react'], ['crowd', 'plain'], ['ahead', 'react'], ['noio', 'react'], ['hidden', 'plain']];
const SPEED = [['startup', 'react'], ['startup', 'plain'], ['crowd', 'react'], ['crowd', 'plain']];
const plan = speed ? SPEED : quick ? QUICK : Object.keys(ALL).flatMap((name) => [[name, 'react'], [name, 'plain'], ...(name === 'stops' ? [[name, 'mixed']] : [])]);
const t0 = Date.now();
for (const [name, host] of plan) await scenario(name, host, ALL[name]);
await browser.close();
server.close();
rmSync(tmp, { recursive: true, force: true });
if (process.env.ISOMER_RESULTS) writeFileSync(process.env.ISOMER_RESULTS, JSON.stringify(detailedResults, null, 2));
const passed = results.filter(Boolean).length;
console.log(`surfaces: ${passed}/${results.length} scenarios passed in ${Math.round((Date.now() - t0) / 1000)} s${before ? ' (other hook or player: measured only, nothing asserted)' : ''}`);
if (!before && results.includes(false)) process.exit(1);
