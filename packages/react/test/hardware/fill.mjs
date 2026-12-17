// By hand, real GPU: how long a screen of different effects takes to fill. The first 12, 24 or 48 catalog effects,
// each a 120 by 70 canvas, all inside a 1280 by 800 viewport at pixel ratio 2, started together; the time until
// every canvas shows drawn pixels (read back, scaled down, any pixel counts), and the longest main-thread block
// meanwhile. "first": the system's Metal shader cache of Playwright's browser emptied, then one launch that shows a
// small WebGL page (a browser that has shown WebGL before but never these effects); "warm": the cache kept. A new
// browser process for every run. ISOMER_PLAY picks another player (base, to compare).
//   OUT=/abs MODE=first|warm RUNS=3 COUNTS=12,24,48 BROWSERS=chromium,webkit node packages/react/test/hardware/fill.mjs
import { writeFileSync, mkdirSync, readFileSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { OUT, BROWSERS, REPO, serve, launch, newPage, wait } from './lib.mjs';
import { PROBE, STOP } from './probe.mjs';

const MODE = process.env.MODE ?? 'first', RUNS = Number(process.env.RUNS ?? 3);
const COUNTS = (process.env.COUNTS ?? '12,24,48').split(',').map(Number);
const NAMES = JSON.parse(readFileSync(join(REPO, 'catalog.json'), 'utf8')).effects.map((e) => e.name).filter((n) => n !== 'swing');
const CACHE = execFileSync('getconf', ['DARWIN_USER_CACHE_DIR'], { encoding: 'utf8' }).trim();
const METAL = { chromium: join(CACHE, 'com.google.chrome.for.testing.helper', 'com.apple.metal'), webkit: join(CACHE, 'com.apple.WebKit.GPU+org.webkit.Playwright', 'com.apple.WebKit.GPU', 'com.apple.metal') };
const PRIME = `<!doctype html><canvas id=c width=64 height=64></canvas><script>
const gl = document.getElementById('c').getContext('webgl2');
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
const p = gl.createProgram();
gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\\nvoid main(){gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=8.;}'));
gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision mediump float;out vec4 o;void main(){o=vec4(1.);}'));
gl.linkProgram(p); gl.useProgram(p); gl.drawArrays(gl.POINTS, 0, 1); gl.finish();
window.primed = gl.getProgramParameter(p, gl.LINK_STATUS);
</script>`;
const PAGE = `<!doctype html><html><head><style>html,body{margin:0;background:#101010}canvas{width:120px;height:70px;display:inline-block;margin:2px}</style></head><body>
<script type="module">
import { play } from '/packages/runtime-web/play.js';
const NAMES = ${JSON.stringify(NAMES)};
const n = Number(new URLSearchParams(location.search).get('n'));
const names = NAMES.slice(0, n);
const mods = await Promise.all(names.map((x) => import('/effects/' + x + '/web/' + x + '.js')));
const images = await Promise.all(mods.map((m, i) => (m.IMAGE ? m.loadImage('/effects/' + names[i] + '/' + m.IMAGE.file) : null)));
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
const painted = (c) => { if (c.width < 2) return false; if (small(c)) return true; if (!flagged(c)) return false; return clearAtStart.includes(names[+c.dataset.i]) || full(c); };
window.fill = () => new Promise((done) => {
  const start = performance.now(), cs = [], at = {};
  for (let i = 0; i < n; i++) { const c = document.createElement('canvas'); c.dataset.i = i; c.id = 'f' + i; document.body.append(c); cs.push(c); play(c, mods[i].mount, { image: images[i] ?? undefined, posterTime: 2 }); }
  const look = () => {
    cs.forEach((c, i) => { if (at[i] === undefined && painted(c)) at[i] = performance.now() - start; });
    const left = n - Object.keys(at).length;
    if (!left) done({ fillMs: Math.round(Math.max(...Object.values(at))), halfMs: Math.round(Object.values(at).sort((a, b) => a - b)[(n >> 1) - 1]) });
    else if (performance.now() - start > 30000) done({ fillMs: null, left });
    else requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
});
window.ready = true;
</script></body></html>`;

mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/fill.html': PAGE, '/prime.html': PRIME });
const rows = [];
for (const name of BROWSERS) for (const n of COUNTS) for (let k = 0; k < RUNS; k++) {
  if (MODE === 'first') {
    if (existsSync(METAL[name])) for (const f of readdirSync(METAL[name])) rmSync(join(METAL[name], f), { recursive: true, force: true });
    const b = await launch(name); const { page, ctx } = await newPage(b, { viewport: { width: 640, height: 400 }, dpr: 2 });
    await page.goto(`${base}/prime.html`); await page.waitForFunction(() => window.primed !== undefined, null, { timeout: 30000 }); await wait(1000); await ctx.close(); await b.close();
  }
  const browser = await launch(name);
  const { page, ctx } = await newPage(browser, { viewport: { width: 1280, height: 800 }, dpr: 2 });
  await page.addInitScript(PROBE);
  await page.goto(`${base}/fill.html?n=${n}`);
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
  const r = await page.evaluate(() => window.fill());
  const m = await page.evaluate(STOP);
  const row = { browser: name, mode: MODE, player: process.env.ISOMER_PLAY ? 'other' : 'this', effects: n, run: k + 1, ...r, longestBlockMs: +Math.max(...m.beats.map(([, d]) => d)).toFixed(1) };
  rows.push(row);
  console.log(JSON.stringify(row));
  await ctx.close(); await browser.close();
}
writeFileSync(join(OUT, `fill-${MODE}${process.env.ISOMER_PLAY ? '-other' : ''}.json`), JSON.stringify(rows, null, 1));
await close();
