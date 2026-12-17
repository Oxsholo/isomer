// By hand, real GPU: where a one-level difference between a pooled frame and the effect's own canvas comes from.
// For each named effect, the same frame is rendered several ways, all read back with readPixels:
//   own      a fresh canvas and context of exactly the frame's size (the reference)
//   own2     another fresh one: is the GPU itself repeatable from context to context?
//   bigger   a fresh context whose canvas is larger than the frame (the frame in its bottom-left corner)
//   attrs    a fresh context of the frame's size made with the pool's attributes (no depth or stencil buffer)
//   pooled   the pool's frame, copied out of the visible 2D canvas through a second WebGL upload is not exact, so
//            this one is compared through the 2D readback against own's 2D readback
//   OUT=/abs/dir NAMES=waxseal,newton node packages/react/test/hardware/pool-identical-why.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, BROWSERS, serve, launch, newPage } from './lib.mjs';

const NAMES = (process.env.NAMES ?? 'waxseal,eulercoin,newton,lathe,filament,compass,taffy,mercury,wetink,level,aurora').split(',');
const TIMES = [0, 0.5, 1.25, 3, 7.5];
const PAGE = `<!doctype html><html><body><script type="module">
const W = 320, H = 200;
function diff(a, b) { let max = 0, n = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d) { n++; if (d > max) max = d; } } return n ? max + '/' + n : '0'; }
async function frame(name, t, how) {
  const mod = await import('/effects/' + name + '/web/' + name + '.js');
  const img = mod.IMAGE ? await mod.loadImage('/effects/' + name + '/' + mod.IMAGE.file) : null;
  const c = document.createElement('canvas');
  c.width = how === 'bigger' ? W + 64 : W; c.height = how === 'bigger' ? H + 64 : H;
  const attrs = how === 'attrs' || how === 'bigger' ? { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true } : null;
  const gl = attrs ? c.getContext('webgl2', attrs) : null;
  const shim = attrs ? { width: W, height: H, getContext: () => gl } : c;
  const r = mod.mount(shim, { preserveDrawingBuffer: true, dpr: () => 2 });
  if (img) r.image(img);
  r(t, {});
  const g = gl ?? c.getContext('webgl2'), px = new Uint8Array(W * H * 4);
  g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, px);
  r.dispose?.({ loseContext: true });
  return px;
}
window.run = async (names, times) => {
  const out = {};
  for (const n of names) for (const t of times) {
    const own = await frame(n, t, 'own');
    out[n + ' t' + t] = { own2: diff(own, await frame(n, t, 'own')), bigger: diff(own, await frame(n, t, 'bigger')), attrs: diff(own, await frame(n, t, 'attrs')) };
  }
  return out;
};
window.ready = true;
</script></body></html>`;
mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/why.html': PAGE });
const report = {};
for (const name of BROWSERS) {
  const browser = await launch(name);
  const { page, ctx } = await newPage(browser, { viewport: { width: 800, height: 600 }, dpr: 2 });
  await page.goto(`${base}/why.html`);
  await page.waitForFunction(() => window.ready);
  report[name] = await page.evaluate(([n, t]) => window.run(n, t), [NAMES, TIMES]);
  for (const [k, v] of Object.entries(report[name])) if (v.own2 !== '0' || v.bigger !== '0' || v.attrs !== '0') console.log(name, k, JSON.stringify(v));
  console.log(name, 'done');
  await ctx.close(); await browser.close();
}
writeFileSync(join(OUT, 'pool-identical-why.json'), JSON.stringify(report, null, 1));
await close();
