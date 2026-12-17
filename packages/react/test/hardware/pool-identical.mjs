// By hand, real GPU: every canvas effect drawn through the page's shared pool equals the same frame from the
// effect's own WebGL canvas, in visible Chromium and WebKit.
//
// All 77 canvas effects run on ONE page through play(), so they share one WebGL context and interleave frame by
// frame, exactly as on a real page. Each is drawn at a sequence of fixed times (and every effect's GL state has to
// survive the other 76 drawing in between). The reference for each frame is the effect's own runtime on its own
// WebGL canvas, read back with readPixels (premultiplied RGBA). The pooled frame is read from the visible 2D canvas.
// Two comparisons per frame:
//   exact:   reference readPixels against the 2D canvas's pixels, premultiplied again (getImageData returns
//            unpremultiplied values, so a pixel that is not fully opaque can differ by one level in this readback)
//   through: the reference canvas copied into a 2D canvas and read the same way as the pooled one: the same bytes
//            through the same readback, so any difference here is the pool's, not the readback's
// Swing is a DOM effect with no canvas and no WebGL, so it is not part of this. WARM=1: see below.
//   OUT=/abs/dir node packages/react/test/hardware/pool-identical.mjs
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, BROWSERS, REPO, serve, launch, newPage, gpuInfo } from './lib.mjs';

const NAMES = JSON.parse(readFileSync(join(REPO, 'catalog.json'), 'utf8')).effects.map((e) => e.name).filter((n) => n !== 'swing');
const TIMES = (process.env.TIMES ?? '0,0.5,1.25,3,7.5').split(',').map(Number);
const CSS = { w: 160, h: 100 }, DPR = 2;

const PAGE = `<!doctype html><html><head><style>html,body{margin:0;background:#000}#grid{display:flex;flex-wrap:wrap}
#grid div{width:${CSS.w}px;height:${CSS.h}px}canvas{display:block;width:100%;height:100%}</style></head><body><div id="grid"></div>
<script type="module">
import { play } from '/packages/runtime-web/play.js';
const NAMES = ${JSON.stringify(NAMES)};
const mods = await Promise.all(NAMES.map((n) => import('/effects/' + n + '/web/' + n + '.js')));
const images = await Promise.all(mods.map((m, i) => (m.IMAGE ? m.loadImage('/effects/' + NAMES[i] + '/' + m.IMAGE.file) : null)));
// WARM=1: compile and draw each effect once in a throwaway context first. Chromium (ANGLE on Metal) renders the first
// compile of a shader on a page a level differently in a few pixels from every later compile of the same source;
// warming makes the pool's compile and the reference's compile both later ones.
if (${process.env.WARM === '1'}) for (const [i, m] of mods.entries()) { const c = document.createElement('canvas'); c.width = 64; c.height = 40; const r = m.mount(c, { preserveDrawingBuffer: true }); if (images[i]) r.image(images[i]); r(0, {}); c.getContext('webgl2').readPixels(0, 0, 1, 1, 0x1908, 0x1401, new Uint8Array(4)); r.dispose?.({ loseContext: true }); }
const grid = document.getElementById('grid');
const canvases = NAMES.map(() => { const d = document.createElement('div'); const c = document.createElement('canvas'); d.append(c); grid.append(d); return c; });
// Every player starts paused at a fixed time: the frame each shows is exactly that time.
window.players = mods.map((m, i) => play(canvases[i], m.mount, { time: 0, image: images[i] ?? undefined }));
const draws = new WeakMap(), copy = CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage = function (...a) { draws.set(this.canvas, (draws.get(this.canvas) ?? 0) + 1); return copy.apply(this, a); };
const settled = async (before) => { for (;;) { await new Promise((r) => requestAnimationFrame(r)); if (canvases.every((c, i) => (draws.get(c) ?? 0) > before[i] && c.width > 1)) return; } };
const counts = () => canvases.map((c) => draws.get(c) ?? 0);
// premultiplied RGBA, bottom-up rows, from a 2D canvas (or anything drawImage reads)
function read2d(src, w, h) {
  const t = document.createElement('canvas'); t.width = w; t.height = h;
  const x = t.getContext('2d', { willReadFrequently: true }); x.globalCompositeOperation = 'copy'; copy.call(x, src, 0, 0);
  const d = x.getImageData(0, 0, w, h).data, out = new Uint8Array(d.length);
  for (let y = 0; y < h; y++) for (let i = 0; i < w * 4; i += 4) {
    const s = y * w * 4 + i, o = (h - 1 - y) * w * 4 + i, a = d[s + 3];
    out[o] = Math.round(d[s] * a / 255); out[o + 1] = Math.round(d[s + 1] * a / 255); out[o + 2] = Math.round(d[s + 2] * a / 255); out[o + 3] = a;
  }
  return out;
}
function diff(a, b) { let max = 0, n = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d) { n++; if (d > max) max = d; } } return { max, channels: n }; }
const ref = document.createElement('canvas');
window.step = async (t) => {
  const before = counts();
  for (const p of window.players) p.set({ time: t });
  await settled(before);
  const out = {};
  for (let i = 0; i < NAMES.length; i++) {
    const c = canvases[i], w = c.width, h = c.height;
    // the reference: a fresh canvas and context per effect, as the runtime would have on its own
    const own = document.createElement('canvas'); own.width = w; own.height = h;
    const r = mods[i].mount(own, { preserveDrawingBuffer: true, dpr: () => ${DPR} });
    if (images[i]) r.image(images[i]);
    r(t, {});
    const gl = own.getContext('webgl2'), px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const pooled = read2d(c, w, h);
    let opaque = true; for (let k = 3; k < px.length; k += 4) if (px[k] !== 255) { opaque = false; break; }
    out[NAMES[i]] = { w, h, opaque, exact: diff(px, pooled), through: diff(read2d(own, w, h), pooled) };
    r.dispose?.({ loseContext: true });
  }
  return out;
};
window.ready = true;
</script></body></html>`;

mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/identical.html': PAGE });
const report = {};
let failed = 0;
for (const name of BROWSERS) {
  const browser = await launch(name);
  const { page, ctx, logs } = await newPage(browser, { viewport: { width: 1280, height: 1100 }, dpr: DPR });
  await page.goto(`${base}/identical.html`);
  await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
  const r = report[name] = { gpu: await gpuInfo(page), times: TIMES, effects: NAMES.length, frames: {} };
  for (const t of TIMES) r.frames[t] = await page.evaluate((t) => window.step(t), t);
  // summary per effect over all times
  r.summary = {};
  for (const n of NAMES) {
    const per = TIMES.map((t) => r.frames[t][n]);
    r.summary[n] = { opaque: per.every((x) => x.opaque), exactMax: Math.max(...per.map((x) => x.exact.max)), exactChannels: per.reduce((s, x) => s + x.exact.channels, 0), throughMax: Math.max(...per.map((x) => x.through.max)), throughChannels: per.reduce((s, x) => s + x.through.channels, 0) };
  }
  const s = Object.entries(r.summary);
  // The verdict is "through": the same bytes read back the same way. "exact" can differ only where getImageData
  // unpremultiplies nearly transparent pixels, which then do not round-trip.
  r.byteIdentical = s.filter(([, x]) => x.throughMax === 0).map(([n]) => n);
  r.readbackOnly = s.filter(([, x]) => x.throughMax === 0 && x.exactMax > 0).map(([n, x]) => ({ n, exactMax: x.exactMax, exactChannels: x.exactChannels }));
  r.differ = s.filter(([, x]) => x.throughMax > 0).map(([n, x]) => ({ n, ...x }));
  r.logs = logs;
  failed += r.differ.length;
  console.log(name, JSON.stringify(r.gpu.renderer), `byte-identical ${r.byteIdentical.length}/${NAMES.length}; differing only in the readback of nearly transparent pixels ${JSON.stringify(r.readbackOnly)}; differ ${JSON.stringify(r.differ)}`);
  await ctx.close(); await browser.close();
}
writeFileSync(join(OUT, process.env.WARM === '1' ? 'pool-identical-warm.json' : 'pool-identical.json'), JSON.stringify(report, null, 1));
await close();
if (failed) process.exitCode = 1;
