// By hand, real GPU: compares the ways a frame rendered in a shared WebGL context can reach an effect's visible
// canvas, in visible Chromium and WebKit.
//   A  drawImage from a hidden <canvas> WebGL context into a 2D canvas (the pool's route)
//   B  OffscreenCanvas WebGL, transferToImageBitmap, ImageBitmapRenderingContext.transferFromImageBitmap
//   C  OffscreenCanvas WebGL, drawImage into a 2D canvas
// For each route: is the frame identical to the effect's own WebGL canvas (read back with readPixels), opaque and
// transparent effects, and what does presenting cost per megapixel (main-thread time and frame gaps when K canvases
// are presented every animation frame).
//   OUT=/abs/dir node packages/react/test/hardware/presentation-routes.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, BROWSERS, serve, launch, newPage, stats, gpuInfo, wait } from './lib.mjs';

const PAGE = `<!doctype html><html><head><style>html,body{margin:0;background:#000}canvas{display:block}</style></head><body>
<div id="host"></div>
<script type="module">
const PRE = (gl) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); return v; };
function shim(gl, w, h) { return { width: w, height: h, getContext: () => gl }; }
// premultiplied RGBA of a 2D canvas, flipped to GL's bottom-up order
function read2d(c) {
  const t = document.createElement('canvas'); t.width = c.width; t.height = c.height;
  const x = t.getContext('2d'); x.drawImage(c, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height, out = new Uint8Array(d.length);
  for (let y = 0; y < h; y++) for (let i = 0; i < w * 4; i += 4) {
    const s = y * w * 4 + i, o = (h - 1 - y) * w * 4 + i, a = d[s + 3];
    out[o] = Math.round(d[s] * a / 255); out[o + 1] = Math.round(d[s + 1] * a / 255); out[o + 2] = Math.round(d[s + 2] * a / 255); out[o + 3] = a;
  }
  return out;
}
function readGl(gl, w, h) { const p = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; }
function diff(a, b) { let max = 0, n = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d) { n++; if (d > max) max = d; } } return { max, channels: n }; }
const opts = { antialias: false, premultipliedAlpha: true, alpha: true };
window.check = async (name, w, h, t) => {
  const mod = await import('/effects/' + name + '/web/' + name + '.js');
  let img = null;
  if (mod.loadImage && mod.IMAGE) img = await mod.loadImage('/effects/' + name + '/' + mod.IMAGE.file);
  const ref = document.createElement('canvas'); ref.width = w; ref.height = h;
  const rr = mod.mount(ref, { preserveDrawingBuffer: true, dpr: () => 2 }); if (img) rr.image(img); rr(t, {});
  const want = readGl(ref.getContext('webgl2'), w, h);
  rr.dispose({ loseContext: true });
  const res = {};
  // A: hidden canvas, larger than the target, frame in its bottom-left corner
  { const pool = document.createElement('canvas'); pool.width = w + 37; pool.height = h + 23; const gl = pool.getContext('webgl2', { ...opts, preserveDrawingBuffer: false });
    PRE(gl); const r = mod.mount(shim(gl, w, h), { dpr: () => 2 }); if (img) r.image(img); r(t, {});
    const vis = document.createElement('canvas'); vis.width = w; vis.height = h; const x = vis.getContext('2d');
    x.globalCompositeOperation = 'copy'; x.drawImage(pool, 0, pool.height - h, w, h, 0, 0, w, h);
    res.A = diff(want, read2d(vis)); gl.getExtension('WEBGL_lose_context').loseContext(); }
  // B: OffscreenCanvas exactly the size, transferred
  { const off = new OffscreenCanvas(w, h); const gl = off.getContext('webgl2', opts);
    PRE(gl); const r = mod.mount(shim(gl, w, h), { dpr: () => 2 }); if (img) r.image(img); r(t, {});
    const vis = document.createElement('canvas'); vis.width = w; vis.height = h; vis.getContext('bitmaprenderer').transferFromImageBitmap(off.transferToImageBitmap());
    res.B = diff(want, read2d(vis)); gl.getExtension('WEBGL_lose_context').loseContext(); }
  // C: OffscreenCanvas drawn into 2D
  { const off = new OffscreenCanvas(w + 37, h + 23); const gl = off.getContext('webgl2', opts);
    PRE(gl); const r = mod.mount(shim(gl, w, h), { dpr: () => 2 }); if (img) r.image(img); r(t, {});
    const vis = document.createElement('canvas'); vis.width = w; vis.height = h; const x = vis.getContext('2d');
    x.globalCompositeOperation = 'copy'; x.drawImage(off, 0, off.height - h, w, h, 0, 0, w, h);
    res.C = diff(want, read2d(vis)); gl.getExtension('WEBGL_lose_context').loseContext(); }
  return res;
};
// Cost: K visible canvases of w x h backing pixels, each presented every frame for ms. The "effect" is a clear
// to a changing colour, so this is the presentation cost. Route N presents nothing (render only).
window.cost = (route, k, w, h, ms) => new Promise((done) => {
  const host = document.getElementById('host'); host.innerHTML = '';
  const cols = Math.ceil(Math.sqrt(k));
  const vis = [...Array(k)].map(() => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.style.cssText = 'position:absolute;width:' + (w / devicePixelRatio) / cols + 'px;height:' + (h / devicePixelRatio) / cols + 'px'; host.append(c); return c; });
  vis.forEach((c, i) => { c.style.left = (i % cols) * parseFloat(c.style.width) + 'px'; c.style.top = Math.floor(i / cols) * parseFloat(c.style.height) + 'px'; });
  let gl, pool, ctxs;
  if (route === 'B') { pool = new OffscreenCanvas(w, h); gl = pool.getContext('webgl2', opts); ctxs = vis.map((c) => c.getContext('bitmaprenderer')); }
  else if (route === 'C') { pool = new OffscreenCanvas(w, h); gl = pool.getContext('webgl2', opts); ctxs = vis.map((c) => c.getContext('2d')); }
  else { pool = document.createElement('canvas'); pool.width = w; pool.height = h; gl = pool.getContext('webgl2', opts); ctxs = vis.map((c) => c.getContext('2d')); }
  for (const x of ctxs) if (x.globalCompositeOperation) x.globalCompositeOperation = 'copy';
  const gaps = [], cpu = []; let last = 0, frame = 0; const end = performance.now() + ms;
  requestAnimationFrame(function f(now) {
    if (last) gaps.push(now - last); last = now; frame++;
    const t0 = performance.now();
    for (let i = 0; i < k; i++) {
      gl.viewport(0, 0, w, h); gl.clearColor((frame % 60) / 60, i / k, 0.5, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (route === 'B') ctxs[i].transferFromImageBitmap(pool.transferToImageBitmap());
      else if (route !== 'N') ctxs[i].drawImage(pool, 0, 0, w, h, 0, 0, w, h);
    }
    if (route === 'N') gl.flush();
    cpu.push(performance.now() - t0);
    if (now < end) requestAnimationFrame(f); else { gl.getExtension('WEBGL_lose_context')?.loseContext(); host.innerHTML = ''; done({ gaps, cpu }); }
  });
});
window.ready = true;
</script></body></html>`;

const EFFECTS = [['aurora', 0, 8], ['dotgrid', 0, 2], ['grainient', 0, 3], ['contour', 0, 6], ['level', 1, 2], ['gilt', 1, 2], ['lantern', 1, 2], ['orb', 1, 1.5]];
const SIZES = [[640, 400], [1201, 799]];
// COST=k:w:h,... (canvases of w x h, each presented every frame); ROUTES=N,A,...; SKIP_IDENTICAL=1
const COST = process.env.COST ? process.env.COST.split(',').map((x) => x.split(':').map(Number)) : [[1, 2560, 1600], [4, 1280, 800], [12, 800, 600], [24, 640, 400], [1, 1280, 800], [12, 400, 300]];
const ROUTES = (process.env.ROUTES ?? 'N,A,B,C').split(',');

mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/routes.html': PAGE });
const report = {};
for (const name of BROWSERS) {
  const browser = await launch(name);
  const { page, ctx, logs } = await newPage(browser, { viewport: { width: 1280, height: 800 }, dpr: 2 });
  await page.goto(`${base}/routes.html`);
  await page.waitForFunction(() => window.ready);
  const r = report[name] = { gpu: await gpuInfo(page), identical: {}, cost: [] };
  if (!process.env.SKIP_IDENTICAL) for (const [eff, , t] of EFFECTS) for (const [w, h] of SIZES) r.identical[`${eff} ${w}x${h} t${t}`] = await page.evaluate(([e, w, h, t]) => window.check(e, w, h, t), [eff, w, h, t]);
  for (const [k, w, h] of COST) for (const route of ROUTES) {
    const { gaps, cpu } = await page.evaluate(([route, k, w, h]) => window.cost(route, k, w, h, 2500), [route, k, w, h]);
    const mp = (k * w * h) / 1e6;
    r.cost.push({ route, k, w, h, megapixelsPerFrame: +mp.toFixed(2), gaps: stats(gaps.slice(10)), cpu: stats(cpu.slice(10)), cpuMsPerMegapixel: +(stats(cpu.slice(10)).mean / mp).toFixed(3) });
    console.log(name, route, k, `${w}x${h}`, JSON.stringify(r.cost.at(-1).gaps), 'cpu', r.cost.at(-1).cpu.mean);
    await wait(200);
  }
  r.logs = logs;
  console.log(name, JSON.stringify(r.identical));
  await ctx.close(); await browser.close();
}
writeFileSync(join(OUT, process.env.COST ? 'presentation-cost.json' : 'presentation-routes.json'), JSON.stringify(report, null, 1));
await close();
