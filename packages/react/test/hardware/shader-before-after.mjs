// By hand, real GPU: an effect's frames from two versions of its generated runtime, in visible Chromium and WebKit,
// read back pixel for pixel. Used to prove that a guard against undefined maths changes no pixel whose value was
// defined: every fixture time and knob variant, at an even and an odd canvas size (the odd one has a pixel exactly at
// the centre, where atan(0, 0) used to be reached). Each version is compiled and drawn twice and the second frame
// kept, so Chromium's first-compile difference (see pool-identical-why.mjs) cannot show up as a change.
// A frame is compared only when both versions were really read: a lost context, a draw that throws, a readPixels
// error or an all-zero frame makes that frame unread, and it is tried again in a fresh page (twice at most). A frame
// still unread is reported as unread, never as identical. The report counts frames planned, compared and unread.
//   BEFORE=/abs/old/effects OUT=/abs/dir NAMES=ember,orb node packages/react/test/hardware/shader-before-after.mjs
//   SOFTWARE=1 BROWSERS=chromium ... runs it in the software renderer instead.
//   BEFORE is a copy of effects/ (each <name>/web/) from before the change; the repo's effects/ is after.
//   FAULT=zeros (the first two readbacks of the first page return nothing), FAULT=lose (the first page loses its
//   context on the third readback), FAULT=draw (every draw after a context's first fails, leaving the old pixels) or
//   FAULT=zeros-always / draw-always (the same on every page) checks the checks: such frames must come out unread,
//   or read on a retry, never identical.
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { OUT, BROWSERS, REPO, launch, newPage, gpuInfo } from './lib.mjs';

const BEFORE = process.env.BEFORE;
if (!BEFORE) throw new Error('Set BEFORE to a copy of effects/ from before the change');
const NAMES = process.env.NAMES.split(',');
const SIZES = [[400, 300], [401, 301]];
const fixtureOf = (n) => {
  const f = join(REPO, 'effects', n, 'fixture.json');
  const fx = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
  const base = fx.knobs ?? {};
  return { times: fx.times ?? [0, 0.5, 1, 2, 4, 8], sets: [{ name: 'base', knobs: base }, ...(fx.variants ?? []).map((v) => ({ name: v.name, knobs: { ...base, ...v.knobs } }))] };
};

const PAGE = `<!doctype html><html><body><script type="module">
// Negative control (FAULT, below): readPixels leaves the buffer untouched (zeros) or the context is lost mid-run.
const fault = new URLSearchParams(location.search).get('fault');
if (fault === 'draw') {
  // every draw after the first on a context fails (an invalid count), leaving the last frame's pixels in place
  const counts = new WeakMap();
  for (const name of ['drawArrays', 'drawElements']) {
    const real = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function (mode, a, b, c) {
      const n = (counts.get(this) ?? 0) + 1; counts.set(this, n);
      return name === 'drawArrays' ? real.call(this, mode, a, n > 1 ? -1 : b) : real.call(this, mode, n > 1 ? -1 : a, b, c);
    };
  }
} else if (fault) {
  let calls = 0;
  const real = WebGL2RenderingContext.prototype.readPixels;
  WebGL2RenderingContext.prototype.readPixels = function (...a) {
    calls++;
    if (fault === 'zeros' && (calls <= 2 || window.alwaysFault)) return;
    if (fault === 'lose' && calls === 3) this.getExtension('WEBGL_lose_context')?.loseContext();
    return real.apply(this, a);
  };
}
// One version's surface at one size: mounted, drawn and disposed once, then mounted again and kept, so the frames
// come from the second compile of the shader (Chromium's first compile can differ, see pool-identical-why.mjs).
const surface = (mod, w, h, img, knobs) => {
  for (let k = 0; ; k++) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const r = mod.mount(c, { preserveDrawingBuffer: true, dpr: () => 1 });
    if (img) r.image(img);
    if (k === 1) return { c, r, gl: c.getContext('webgl2') };
    r(0, knobs);
    r.dispose?.({ loseContext: true }); c.width = 0; c.height = 0;
  }
};
// A frame counts only if it was drawn and read without error: no graphics error is pending before the draw, none is
// raised by it or by the read, the context is not lost, and the canvas, cleared to a sentinel colour just before the
// draw, no longer shows it everywhere (so pixels kept from an earlier frame can never pass for a new one). An
// all-zero frame (what a lost context or a failed readback gives) does not count either.
const SENTINEL = [51, 229, 102, 153];
const sentinel = (gl) => {
  // the effect's own clear colour, scissor and colour mask are put back afterwards
  const colour = gl.getParameter(gl.COLOR_CLEAR_VALUE), scissor = gl.isEnabled(gl.SCISSOR_TEST), mask = gl.getParameter(gl.COLOR_WRITEMASK);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true);
  gl.clearColor(...SENTINEL.map((v) => v / 255)); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.clearColor(...colour); gl.colorMask(...mask); if (scissor) gl.enable(gl.SCISSOR_TEST);
};
const read = (s, w, h, t, knobs) => {
  const gl = s.gl;
  if (!gl || gl.isContextLost()) return { why: 'context lost before drawing' };
  const pending = gl.getError();
  if (pending !== gl.NO_ERROR) return { why: 'a graphics error was pending before the draw: 0x' + pending.toString(16) };
  sentinel(gl);
  try { s.r(t, knobs); } catch (e) { return { why: 'draw threw: ' + e.message }; }
  const drawn = gl.getError();
  if (gl.isContextLost()) return { why: 'context lost while drawing' };
  if (drawn !== gl.NO_ERROR) { while (gl.getError() !== gl.NO_ERROR && !gl.isContextLost()) {} return { why: 'the draw raised a graphics error: 0x' + drawn.toString(16) }; }
  const px = new Uint8Array(w * h * 4);
  try { gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); } catch (e) { return { why: 'readPixels threw: ' + e.message }; }
  const err = gl.getError();
  if (gl.isContextLost()) return { why: 'context lost while reading' };
  if (err !== gl.NO_ERROR) return { why: 'readPixels error 0x' + err.toString(16) };
  if (!px.some((v) => v !== 0)) return { why: 'all-zero frame' };
  let untouched = true;
  for (let i = 0; i < px.length && untouched; i += 4) untouched = px[i] === SENTINEL[0] && px[i + 1] === SENTINEL[1] && px[i + 2] === SENTINEL[2] && px[i + 3] === SENTINEL[3];
  if (untouched) return { why: 'the canvas still shows the sentinel colour: nothing was drawn' };
  return { px };
};
window.compare = async (name, plan, sizes, only) => {
  const load = async (root) => import(root + '/' + name + '/web/' + name + '.js?' + Math.random());
  const before = await load('/before'), after = await load('/effects');
  const img = after.IMAGE ? await after.loadImage('/effects/' + name + '/' + after.IMAGE.file) : null;
  const out = [];
  for (const [w, h] of sizes) {
    const size = w + 'x' + h;
    if (only && !only.some((k) => k.startsWith(size + ' '))) continue;
    const knobs0 = plan.sets[0].knobs;
    const a = surface(before, w, h, img, knobs0), b = surface(after, w, h, img, knobs0);
    for (const set of plan.sets) for (const t of plan.times) {
      const key = size + ' ' + set.name + ' ' + t;
      if (only && !only.includes(key)) continue;
      const ra = read(a, w, h, t, set.knobs), rb = read(b, w, h, t, set.knobs);
      if (!ra.px || !rb.px) { out.push({ key, size, set: set.name, t, read: false, why: [ra.why && 'before: ' + ra.why, rb.why && 'after: ' + rb.why].filter(Boolean).join('; ') }); continue; }
      let n = 0, max = 0; const where = [];
      for (let i = 0; i < ra.px.length; i += 4) {
        let d = 0; for (let k = 0; k < 4; k++) d = Math.max(d, Math.abs(ra.px[i + k] - rb.px[i + k]));
        if (d) { n++; max = Math.max(max, d); if (where.length < 6) { const p = i / 4; where.push([p % w, Math.floor(p / w), [...ra.px.slice(i, i + 4)], [...rb.px.slice(i, i + 4)]]); } }
      }
      out.push({ key, size, set: set.name, t, read: true, pixels: n, max, where });
    }
    for (const s of [a, b]) { s.r.dispose?.({ loseContext: true }); s.c.width = 0; s.c.height = 0; }
  }
  return out;
};
window.ready = true;
</script></body></html>`;

const MIME = { '.js': 'text/javascript', '.png': 'image/png', '.html': 'text/html', '.json': 'application/json' };
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  if (path === '/compare.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return; }
  const file = path.startsWith('/before/') ? join(BEFORE, path.slice(8)) : join(REPO, path);
  if (!existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
mkdirSync(OUT, { recursive: true });
const report = {};
const RETRIES = 2;
for (const browser of BROWSERS) {
  // SOFTWARE=1: the repo's software renderer (SwiftShader in headless Chromium), what npm test and the parity check use
  const b = process.env.SOFTWARE ? await (await import('playwright')).chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] }) : await launch(browser);
  const FAULT = process.env.FAULT ?? '';
  let pages = 0;
  const fresh = async () => {
    const p = await newPage(b, { viewport: { width: 800, height: 600 }, dpr: 1 });
    const always = FAULT.endsWith('-always'), mode = FAULT.replace(/-always$/, '');
    await p.page.goto(`${base}/compare.html${mode && (always || pages === 0) ? `?fault=${mode}` : ''}`);
    pages++;
    await p.page.waitForFunction(() => window.ready);
    if (always) await p.page.evaluate(() => { window.alwaysFault = true; });
    return p;
  };
  let main = await fresh();
  report[browser] = { gpu: await gpuInfo(main.page), effects: {}, console: [] };
  const run = async (p, n, only) => {
    try { return await p.page.evaluate(([n, plan, sizes, only]) => window.compare(n, plan, sizes, only), [n, fixtureOf(n), SIZES, only]); }
    catch (e) { return null; }
  };
  for (const n of NAMES) {
    const plan = fixtureOf(n);
    const keys = SIZES.flatMap(([w, h]) => plan.sets.flatMap((s) => plan.times.map((t) => `${w}x${h} ${s.name} ${t}`)));
    const rows = new Map();
    let rowsNow = await run(main, n, null);
    if (!rowsNow) { report[browser].console.push(...main.logs); await main.ctx.close(); main = await fresh(); rowsNow = []; }
    for (const r of rowsNow) rows.set(r.key, { ...r, attempts: 1 });
    // a frame that could not be read is tried again in a fresh page, up to RETRIES times
    for (let k = 0; k < RETRIES; k++) {
      const missing = keys.filter((key) => !rows.get(key)?.read);
      if (!missing.length) break;
      const p = await fresh();
      for (const r of (await run(p, n, missing)) ?? []) rows.set(r.key, { ...r, attempts: (rows.get(r.key)?.attempts ?? 0) + 1, retried: true });
      report[browser].console.push(...p.logs);
      await p.ctx.close();
    }
    const all = keys.map((key) => rows.get(key) ?? { key, read: false, why: 'never answered (the page failed)' });
    const read = all.filter((r) => r.read), changed = read.filter((r) => r.pixels), unread = all.filter((r) => !r.read);
    report[browser].effects[n] = {
      framesPlanned: all.length, framesCompared: read.length, framesIdentical: read.length - changed.length, framesChanged: changed.length,
      framesUnread: unread.length, framesReadOnRetry: read.filter((r) => r.retried).length,
      pixelsChanged: changed.reduce((s, r) => s + r.pixels, 0), maxLevels: Math.max(0, ...read.map((r) => r.max)),
      changed: changed.slice(0, 12), unread: unread.map((r) => ({ frame: r.key, why: r.why })),
    };
    const e = report[browser].effects[n];
    console.log(browser, n, `${e.framesPlanned} frames: ${e.framesCompared} compared (${e.framesReadOnRetry} on a retry), ${e.framesIdentical} identical, ${e.framesChanged} changed, ${e.framesUnread} unread; ${e.pixelsChanged} pixels, max ${e.maxLevels} levels`,
      unread.slice(0, 2).map((r) => `${r.key}: ${r.why}`).join(' | '));
  }
  report[browser].console.push(...main.logs);
  const effects = Object.values(report[browser].effects);
  const sum = (k) => effects.reduce((s, e) => s + e[k], 0);
  report[browser].totals = { effects: effects.length, framesPlanned: sum('framesPlanned'), framesCompared: sum('framesCompared'), framesIdentical: sum('framesIdentical'), framesChanged: sum('framesChanged'), framesUnread: sum('framesUnread'), framesReadOnRetry: sum('framesReadOnRetry') };
  report[browser].console = [...new Set(report[browser].console)].slice(0, 20);
  console.log(browser, 'TOTAL', JSON.stringify(report[browser].totals));
  await main.ctx.close(); await b.close();
}
writeFileSync(join(OUT, process.env.SOFTWARE ? 'shader-before-after-software.json' : 'shader-before-after.json'), JSON.stringify(report, null, 1));
server.close();
