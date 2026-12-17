// By hand, real GPU: what one effect's first frame costs on the main thread, step by step, in each engine: making
// the shaders and program (compile + link + the first query that waits for them), the first draw, and copying that
// first frame into a 2D canvas (which waits for the GPU to finish it). Then the same effect's second frame. Each
// effect in a fresh page, so nothing is cached by the page; the browser's own shader cache may still help.
// Also reports whether the engine offers KHR_parallel_shader_compile.
//   OUT=/abs/dir [NAMES=a,b] node packages/react/test/hardware/compile-cost.mjs
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, BROWSERS, REPO, serve, launch, newPage } from './lib.mjs';

const NAMES = process.env.NAMES ? process.env.NAMES.split(',') : JSON.parse(readFileSync(join(REPO, 'catalog.json'), 'utf8')).effects.map((e) => e.name).filter((n) => n !== 'swing');
const PAGE = `<!doctype html><html><body><script type="module">
window.measure = async (name) => {
  const mod = await import('/effects/' + name + '/web/' + name + '.js');
  const img = mod.IMAGE ? await mod.loadImage('/effects/' + name + '/' + mod.IMAGE.file) : null;
  const pool = document.createElement('canvas'); pool.width = 800; pool.height = 480;
  const gl = pool.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  const parallel = Boolean(gl.getExtension('KHR_parallel_shader_compile'));
  gl.bindVertexArray(gl.createVertexArray());
  const vis = document.createElement('canvas'); vis.width = 800; vis.height = 480; const x = vis.getContext('2d');
  const shim = { width: 800, height: 480, getContext: () => gl };
  const a = performance.now();
  const r = mod.mount(shim, { dpr: () => 2 });
  if (img) r.image(img);
  const b = performance.now();
  r(1, {});
  const c = performance.now();
  x.drawImage(pool, 0, 0);
  const d = performance.now();
  r(1.1, {}); x.drawImage(pool, 0, 0);
  const e = performance.now();
  gl.getExtension('WEBGL_lose_context').loseContext();
  return { mountMs: +(b - a).toFixed(1), firstDrawMs: +(c - b).toFixed(1), firstCopyMs: +(d - c).toFixed(1), secondFrameMs: +(e - d).toFixed(1), parallel };
};
window.ready = true;
</script></body></html>`;
mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/compile.html': PAGE });
const report = {};
for (const name of BROWSERS) {
  const browser = await launch(name);
  const { page, ctx } = await newPage(browser, { viewport: { width: 800, height: 600 }, dpr: 2 });
  report[name] = {};
  for (const n of NAMES) {
    await page.goto(`${base}/compile.html?${n}`);
    await page.waitForFunction(() => window.ready);
    report[name][n] = await page.evaluate((n) => window.measure(n), n);
  }
  const rows = Object.entries(report[name]).map(([n, r]) => [n, r.mountMs + r.firstDrawMs + r.firstCopyMs, r]).sort((a, b) => b[1] - a[1]);
  console.log(name, 'parallel compile:', rows[0][2].parallel, 'slowest first frames:', rows.slice(0, 12).map(([n, t, r]) => `${n} ${t.toFixed(0)} (mount ${r.mountMs}, draw ${r.firstDrawMs}, copy ${r.firstCopyMs}, next ${r.secondFrameMs})`).join('; '));
  const all = rows.map((x) => x[1]).sort((a, b) => a - b);
  console.log(name, 'first frame median', all[all.length >> 1].toFixed(1), 'ms; total for all', all.reduce((s, x) => s + x, 0).toFixed(0), 'ms');
  await ctx.close(); await browser.close();
}
writeFileSync(join(OUT, 'compile-cost.json'), JSON.stringify(report, null, 1));
await close();
