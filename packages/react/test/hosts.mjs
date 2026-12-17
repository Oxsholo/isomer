// What the installed host decides beyond one frame:
// the ratio a point-geometry runtime divides by, the drawing buffer, the poster under reduced motion, a clock
// that stops at settleAt, a clock that is off, and the image prop. Same server flags as parity.mjs.
// The component's canvas is a 2D canvas the page's shared WebGL context copies each frame onto.
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import assert from 'node:assert/strict';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'isomer-hosts-'));
const W = 200, H = 120;

writeFileSync(join(tmp, 'entry.tsx'), `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Halftone } from ${JSON.stringify(here('../src/Halftone.tsx'))};
import { useIsomerCanvas } from ${JSON.stringify(here('../src/useIsomerCanvas.ts'))};
// @ts-ignore: plain JS
import { mount as halftoneMount } from ${JSON.stringify(here('../src/runtimes/halftone/halftone.js'))};

const w = window as any;
w.log = [] as number[];
w.images = [] as number[];
// A toy runtime that records every t it draws, and every image it is given.
const toy = (canvas: HTMLCanvasElement) => {
  canvas.getContext('webgl2');
  const render: any = (t: number) => { w.log.push(t); if (w.images.length) w.afterImage = (w.afterImage ?? 0) + 1; };
  render.image = (source: { width: number }) => { w.images.push(source.width); };
  return render;
};

function Toy(props: any) {
  const [knob, setKnob] = useState(0);
  const [image, setImage] = useState(props.image);
  w.setKnob = setKnob;
  w.setImage = setImage;
  const ref = useIsomerCanvas({ mount: toy, knobs: { knob }, ...props, image });
  return <canvas ref={ref} style={{ display: 'block', width: '100%', height: '100%' }} />;
}

const q = new URLSearchParams(location.search);
const box = (el: any) => <div style={{ width: ${W}, height: ${H} }}>{el}</div>;
const root = createRoot(document.getElementById('root')!);
const which = q.get('case');
if (which === 'halftone') root.render(box(<Halftone time={1} preserveDrawingBuffer={q.has('preserve')} />));
else {
  const opts = JSON.parse(q.get('opts') ?? '{}');
  if (q.has('imageData')) opts.image = new ImageData(3, 2);
  if (q.has('imageUrl')) { opts.image = 'data:fake'; opts.loadImage = async (url: string) => (url === 'data:fake' ? new ImageData(5, 1) : null); }
  // Bitmaps that count their close() calls: decoded by loadImage (the hook's to free), or the caller's own.
  w.closes = 0;
  w.started = 0;
  w.decoded = 0;
  const bitmap = async (width: number) => {
    const b = await createImageBitmap(new ImageData(width, 1));
    const close = b.close.bind(b);
    b.close = () => { w.closes++; close(); };
    return b;
  };
  if (q.has('bitmapUrl')) {
    opts.image = 'bitmap:4';
    opts.loadImage = async (url: string) => {
      w.started++;
      await new Promise((r) => setTimeout(r, 50));
      const b = await bitmap(Number(url.slice(7)));
      w.decoded++;
      return b;
    };
  }
  if (q.has('ownBitmap')) { w.own = await bitmap(6); opts.image = w.own; }
  w.unmount = () => root.unmount();
  root.render(box(<Toy {...opts} />));
}
// The plain runtime at the backing size a 4x screen gets once capped at 3, but told the uncapped ratio:
// what the component drew before the fix.
w.uncapped = () => {
  const c = document.createElement('canvas');
  c.width = ${W * 3}; c.height = ${H * 3};
  const render = halftoneMount(c, { preserveDrawingBuffer: true });
  render(1, {});
  return c.toDataURL();
};
`);
writeFileSync(join(tmp, 'page.html'), '<!doctype html><html lang="en"><head><style>html,body{margin:0;background:#000;overflow:hidden}</style></head><body><div id="root"></div><script type="module" src="./entry.js"></script></body></html>');
await build({
  entryPoints: [join(tmp, 'entry.tsx')], outfile: join(tmp, 'entry.js'), bundle: true, format: 'esm', jsx: 'automatic', logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
  nodePaths: [here('../node_modules'), here('../../../node_modules')],
});

const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = createServer((req, res) => {
  const f = join(tmp, decodeURIComponent(req.url.split('?')[0]));
  try { res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f)); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
const results = [];
const run = async (name, opts, fn) => {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try { await fn(page); assert.deepEqual(errors, [], 'page errors'); console.log(`ok   ${name}`); results.push(true); }
  catch (e) { console.error(`FAIL ${name}\n${e.stack ?? e}`); results.push(false); }
  await ctx.close();
};
const frames = (page, n = 3) => page.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const sized = (page, w, h) => page.waitForFunction(([w, h]) => { const c = document.querySelector('canvas'); return c && c.width === w && c.height === h; }, [w, h]);
const log = (page) => page.evaluate(() => [...window.log]);
// A first frame is copied in at rising alpha (play.js FADE_MS): read the frame once it is whole.
const whole = (page) => page.waitForFunction(() => !(globalThis.__isomerPool?.stats().surfaces ?? []).some((s) => s.fading));
const canvasUrl = async (page) => { await whole(page); return page.evaluate(() => document.querySelector('canvas').toDataURL()); };
// Records the value every `dpr` uniform receives.
const WATCH_DPR = () => {
  const P = WebGL2RenderingContext.prototype, get = P.getUniformLocation, set = P.uniform1f;
  const names = new WeakMap();
  window.dprs = [];
  P.getUniformLocation = function (pr, n) { const l = get.call(this, pr, n); if (l) names.set(l, n); return l; };
  P.uniform1f = function (l, x) { if (l && names.get(l) === 'dpr') window.dprs.push(x); return set.call(this, l, x); };
};

// At a fake ratio of 4 the canvas is capped at 3x, and the runtime must divide by 3, not 4.
const frameAt = async (dsf) => {
  let out;
  await run(`halftone at devicePixelRatio ${dsf}: the runtime gets the capped ratio`, { deviceScaleFactor: dsf }, async (page) => {
    await page.addInitScript(WATCH_DPR);
    await page.goto(`${base}/page.html?case=halftone&preserve`);
    await sized(page, W * 3, H * 3); await frames(page);
    const dprs = await page.evaluate(() => window.dprs);
    assert.ok(dprs.length > 0 && dprs.every((x) => x === 3), `dpr uniforms: ${dprs}`);
    out = { frame: await canvasUrl(page), uncapped: dsf === 4 ? await page.evaluate(() => window.uncapped()) : null };
  });
  return out;
};
const at3 = await frameAt(3), at4 = await frameAt(4);
await run('a 4x screen draws the 3x frame exactly; the uncapped ratio would not', {}, async () => {
  assert.ok(at3 && at4, 'both frames captured');
  assert.ok(at3.frame.length > 5000, 'the frame has content');
  assert.equal(at4.frame, at3.frame, 'same backing size, same points: same pixels');
  assert.notEqual(at4.uncapped, at3.frame, 'dividing by the uncapped 4 shrinks the geometry, so the check can see it');
});

// The component's canvas is a 2D canvas, so its frame is readable with or without
// preserveDrawingBuffer, and the page has one WebGL context, the pool's, whose buffer is not preserved.
await run('the frame is readable with or without preserveDrawingBuffer; the page holds one WebGL context', {}, async (page) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    window.kinds = [];
    HTMLCanvasElement.prototype.getContext = function (...a) { window.kinds.push([a[0], this.isConnected, a[1]?.preserveDrawingBuffer ?? false]); return get.apply(this, a); };
  });
  const urls = [];
  for (const q of ['', '&preserve']) {
    await page.goto(`${base}/page.html?case=halftone${q}`);
    await sized(page, W, H); await frames(page);
    urls.push(await canvasUrl(page));
    const kinds = await page.evaluate(() => window.kinds);
    assert.deepEqual(kinds.filter((k) => k[1]).map((k) => k[0]), ['2d'], 'the component canvas has a 2D context');
    assert.deepEqual(kinds.filter((k) => /webgl/.test(k[0])).map((k) => [k[1], k[2]]), [[false, false]], 'one hidden WebGL context, buffer not preserved');
  }
  assert.ok(urls[0].length > 5000 && urls[0] === urls[1], 'the same readable frame either way');
});

// Reduced motion draws the poster time, once.
await run('reduced motion draws posterTime once and runs no clock', { reducedMotion: 'reduce' }, async (page) => {
  await page.goto(`${base}/page.html?opts=${encodeURIComponent(JSON.stringify({ posterTime: 3 }))}`);
  await sized(page, W, H); await frames(page, 5); await wait(200);
  const a = await log(page);
  assert.ok(a.length >= 1 && a.every((t) => t === 3), `drawn: ${a}`);
  await frames(page, 10);
  assert.deepEqual(await log(page), a, 'no more frames');
});

// A one-shot's clock stops at settleAt; a knob change redraws the settled frame.
await run('settleAt stops the clock on that exact frame; a knob change redraws it', {}, async (page) => {
  await page.goto(`${base}/page.html?opts=${encodeURIComponent(JSON.stringify({ settleAt: 0.3 }))}`);
  await sized(page, W, H);
  await page.waitForFunction(() => window.log.includes(0.3));
  const a = await log(page);
  assert.equal(a.at(-1), 0.3, 'the last frame is settleAt');
  assert.ok(a.slice(0, -1).every((t) => t < 0.3), 'every earlier frame is before it');
  assert.ok(a.length > 3, 'the clock ran first');
  await frames(page, 10); await wait(100);
  assert.deepEqual(await log(page), a, 'nothing after settling');
  await page.evaluate(() => window.setKnob(1));
  await frames(page, 3);
  assert.deepEqual((await log(page)).slice(a.length), [0.3], 'one redraw at settleAt');
});

// No clock draws the poster once per knob change.
await run('clock: false draws posterTime once, then once per knob change', {}, async (page) => {
  await page.goto(`${base}/page.html?opts=${encodeURIComponent(JSON.stringify({ clock: false, posterTime: 2 }))}`);
  await sized(page, W, H); await frames(page, 5);
  const a = await log(page);
  assert.ok(a.length >= 1 && a.every((t) => t === 2), `drawn: ${a}`);
  await frames(page, 10);
  assert.equal((await log(page)).length, a.length, 'no clock');
  await page.evaluate(() => window.setKnob(1));
  await frames(page, 3);
  assert.deepEqual((await log(page)).slice(a.length), [2], 'one redraw for the knob');
});

await run('image: a source is uploaded, a URL goes through loadImage, then the frame is drawn again', {}, async (page) => {
  await page.goto(`${base}/page.html?imageData&opts=${encodeURIComponent(JSON.stringify({ time: 1 }))}`);
  await sized(page, W, H); await frames(page);
  assert.deepEqual(await page.evaluate(() => window.images), [3]);
  const a = await log(page);
  assert.ok(a.length >= 1 && a.every((t) => t === 1), `drawn: ${a}`);
  await page.goto(`${base}/page.html?imageUrl&opts=${encodeURIComponent(JSON.stringify({ time: 1 }))}`);
  await sized(page, W, H); await page.waitForFunction(() => window.images.length > 0); await frames(page);
  assert.deepEqual(await page.evaluate(() => window.images), [5]);
  await page.waitForFunction(() => window.afterImage > 0);
  const b = await log(page);
  assert.ok(b.length >= 1 && b.every((t) => t === 1), `drawn at the fixed time: ${b}`);
});

// An ImageBitmap the hook decoded is kept while it is the current image (the browser may reset the shared context,
// and then it is uploaded again) and closed once replaced, once stale or at unmount; a caller's is never closed.
await run('image: hook-decoded ImageBitmaps are closed on replacement, when stale and at unmount; the caller\'s own stays open', {}, async (page) => {
  await page.goto(`${base}/page.html?bitmapUrl&opts=${encodeURIComponent(JSON.stringify({ time: 1 }))}`);
  await sized(page, W, H); await page.waitForFunction(() => window.images.length > 0); await frames(page);
  assert.deepEqual(await page.evaluate(() => [window.images, window.decoded, window.closes]), [[4], 1, 0], 'kept while current');
  await page.evaluate(() => window.setImage('bitmap:7'));
  await page.waitForFunction(() => window.images.length > 1); await frames(page);
  assert.deepEqual(await page.evaluate(() => [window.images, window.decoded, window.closes]), [[4, 7], 2, 1], 'the replaced one is closed');
  // a decode that finishes after unmount is never uploaded, and still closed
  await page.evaluate(() => window.setImage('bitmap:9'));
  await page.waitForFunction(() => window.started === 3);
  await page.evaluate(() => window.unmount());
  await page.waitForFunction(() => window.decoded === 3); await wait(50);
  assert.deepEqual(await page.evaluate(() => [window.images, window.closes]), [[4, 7], 3], 'the stale decode is freed, and the current one at unmount');
  await page.goto(`${base}/page.html?ownBitmap&opts=${encodeURIComponent(JSON.stringify({ time: 1 }))}`);
  await sized(page, W, H); await page.waitForFunction(() => window.images.length > 0); await frames(page);
  assert.deepEqual(await page.evaluate(() => [window.images, window.closes, window.own.width]), [[6], 0, 6], 'the caller\'s bitmap is left open');
});

await browser.close();
server.close();
rmSync(tmp, { recursive: true, force: true });
const passed = results.filter(Boolean).length;
console.log(`hosts: ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

// Native DOM scenes have the same host-owned clocks and cleanup contract.
await import('./scenes.mjs');
