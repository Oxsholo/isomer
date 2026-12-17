// By hand, real GPU: the size budget for an effect's backing store. For a range of sizes, in visible Chromium and
// WebKit: does a WebGL canvas get a drawing buffer of exactly that size, and a 2D canvas take a copy of it (read
// back at the far corner); and how fast do Dot Grid, Aurora, Contour and Vapour run through the player at that size
// (frame gaps, frames a second). ISOMER_PLAY picks the player (one without a budget measures the raw sizes).
// Each size runs in a browser of its own: Playwright's WebKit halves any page's animation frames to 30 a second about
// a minute after it opens, whatever it draws (bare-rate.mjs; Safari itself does not), and a longer page would
// measure that instead of the size.
//   OUT=/abs/dir node packages/react/test/hardware/budget.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, BROWSERS, serve, launch, newPage, stats, wait } from './lib.mjs';

const SIZES = (process.env.SIZES ?? '2880x1800,2896x2896,4096x2048,3840x2160,4096x4096,5792x5792,8192x8192').split(',').map((s) => s.split('x').map(Number));
const EFFECTS = (process.env.EFFECTS ?? 'dotgrid,aurora,contour,vapour').split(',');
const RUN = (process.env.RUN ?? '2880x1800,2896x2896,4096x2048,4096x4096').split(',').map((s) => s.split('x').map(Number));
const PAGE = `<!doctype html><html><head><style>html,body{margin:0;background:#000;overflow:hidden}canvas{position:fixed;left:0;top:0;display:block}</style></head><body><script type="module">
import { play } from '/packages/runtime-web/play.js';
window.alloc = (w, h) => {
  const g = document.createElement('canvas'); g.width = w; g.height = h;
  const gl = g.getContext('webgl2'); const out = { drawingBuffer: gl ? [gl.drawingBufferWidth, gl.drawingBufferHeight] : null };
  if (gl) { gl.clearColor(0, 1, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
  const v = document.createElement('canvas'); v.width = w; v.height = h; const x = v.getContext('2d');
  x.drawImage(g, 0, 0);
  const px = x.getImageData(w - 1, h - 1, 1, 1).data;
  out.copiedCorner = [...px]; out.twoDLost = typeof x.isContextLost === 'function' ? x.isContextLost() : null;
  gl?.getExtension('WEBGL_lose_context')?.loseContext(); v.width = v.height = 1;
  return out;
};
window.run = async (name, w, h) => {
  const m = await import('/effects/' + name + '/web/' + name + '.js');
  const image = m.IMAGE ? await m.loadImage('/effects/' + name + '/' + m.IMAGE.file) : undefined;
  const c = document.createElement('canvas'); c.style.width = (w / devicePixelRatio) + 'px'; c.style.height = (h / devicePixelRatio) + 'px'; document.body.append(c);
  let draws = 0; const counted = (cv, o) => { const r = m.mount(cv, o); const f = (t, k) => { draws++; r(t, k); }; f.dispose = r.dispose; if (r.image) f.image = r.image; return f; };
  const p = play(c, counted, { image });
  await new Promise((r) => setTimeout(r, 1500));
  const gaps = []; let last = 0; const d0 = draws; const t0 = performance.now();
  await new Promise((done) => { const f = (t) => { if (last) gaps.push(t - last); last = t; if (performance.now() - t0 < 4000) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
  const fps = (draws - d0) / ((performance.now() - t0) / 1000);
  const size = [c.width, c.height];
  p.dispose(); c.remove();
  return { gaps, fps, size };
};
window.ready = true;
</script></body></html>`;
mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/budget.html': PAGE });
const report = {};
for (const name of BROWSERS) {
  const fresh = async () => {
    const browser = await launch(name);
    const { page, ctx } = await newPage(browser, { viewport: { width: 1440, height: 900 }, dpr: 2 });
    await page.goto(`${base}/budget.html`);
    await page.waitForFunction(() => window.ready);
    return { page, done: async () => { await ctx.close(); await browser.close(); } };
  };
  report[name] = { alloc: {}, run: {} };
  let { page, done } = await fresh();
  for (const [w, h] of SIZES) { report[name].alloc[`${w}x${h}`] = await page.evaluate(([w, h]) => window.alloc(w, h), [w, h]); console.log(name, 'alloc', w, h, JSON.stringify(report[name].alloc[`${w}x${h}`])); }
  await done();
  for (const [w, h] of RUN) {
    ({ page, done } = await fresh());
    for (const e of EFFECTS) {
      const r = await page.evaluate(([e, w, h]) => window.run(e, w, h), [e, w, h]);
      const s = stats(r.gaps);
      report[name].run[`${e} ${w}x${h}`] = { ...s, fps: +r.fps.toFixed(1), backing: r.size };
      console.log(name, e, `${w}x${h}`, `(${(w * h / 1e6).toFixed(1)} MP)`, 'mean', s.mean, 'p95', s.p95, 'worst', s.worst, 'fps', r.fps.toFixed(1), 'backing', r.size.join('x'));
      await wait(300);
    }
    await done();
  }
}
writeFileSync(join(OUT, process.env.ISOMER_PLAY ? 'budget-other.json' : 'budget.json'), JSON.stringify(report, null, 1));
await close();
