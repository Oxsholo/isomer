// By hand, real GPU: a visitor who jumps or scrolls fast straight after opening the page, before the effects have
// their first pictures. The 77-effect page (1280 by 800, pixel ratio 2) on a first visit (the system's Metal shader
// cache of Playwright's browser emptied, then one launch that shows a small WebGL page: a browser that has shown
// WebGL before but never these effects), a new browser process for every run. As soon as the page has started its
// effects: a jump to the bottom, then (once that view is pictured) a jump to the middle, then two seconds of scrolling
// at 1500 px a frame and a stop. After each, the time until every effect on screen has its first picture: how long a
// just-revealed effect stays blank: the canvases on screen by where they are, each until it shows drawn pixels. The
// promise: never longer than REVEAL_BAR_MS. A run where no effect is on screen, or one stays blank, fails.
//   OUT=/abs RUNS=3 BROWSERS=chromium,webkit [ISOMER_PLAY=/abs/play.js] node packages/react/test/hardware/reveal.mjs
import { writeFileSync, mkdirSync, readFileSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { OUT, BROWSERS, REPO, serve, launch, newPage, wait } from './lib.mjs';

const REVEAL_BAR_MS = Number(process.env.REVEAL_BAR_MS ?? 2000);
const RUNS = Number(process.env.RUNS ?? 3);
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
const PAGE = `<!doctype html><html><head><style>html,body{margin:0;background:#101010}
#grid{display:flex;flex-wrap:wrap;gap:8px;padding:8px}#grid div{width:400px;height:240px}canvas{display:block;width:100%;height:100%}</style></head><body>
<div id="grid"></div><script type="module">
import { play } from '/packages/runtime-web/play.js';
const NAMES = ${JSON.stringify(NAMES)};
const mods = await Promise.all(NAMES.map((x) => import('/effects/' + x + '/web/' + x + '.js')));
const images = await Promise.all(mods.map((m, i) => (m.IMAGE ? m.loadImage('/effects/' + NAMES[i] + '/' + m.IMAGE.file) : null)));
const grid = document.getElementById('grid');
window.players = mods.map((m, i) => { const d = document.createElement('div'); const c = document.createElement('canvas'); c.dataset.i = i; c.id = 'e' + i; d.append(c); grid.append(d); return play(c, m.mount, { image: images[i] ?? undefined, posterTime: 2 }); });
// how long until every effect on screen has its first picture, from now
// How long until every effect now on screen shows a picture of its own. The effects on screen are taken from where
// the canvases are now (after the scroll has been laid out), not from what the player last saw; there must be some;
// and a picture is real pixels on the canvas, not the player's word for it.
const onScreen = () => [...document.querySelectorAll('#grid canvas')].filter((c) => { const r = c.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; });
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
const painted = (c) => { if (c.width < 2 || c.height < 2) return false; if (small(c)) return true; if (!flagged(c)) return false; return clearAtStart.includes(NAMES[+c.dataset.i]) || full(c); };
window.revealed = (limit) => new Promise((done) => {
  const t0 = performance.now();
  requestAnimationFrame(() => requestAnimationFrame(() => { // the scroll laid out and painted once
    const on = onScreen();
    if (!on.length) { done({ ms: null, onScreen: 0, error: 'no effect on screen' }); return; }
    const look = () => {
      const blank = on.filter((c) => !painted(c));
      if (!blank.length) done({ ms: Math.round(performance.now() - t0), onScreen: on.length, ids: on.map((c) => +c.dataset.i) });
      else if (performance.now() - t0 > limit) done({ ms: null, onScreen: on.length, blank: blank.map((c) => +c.dataset.i) });
      else requestAnimationFrame(look);
    };
    look();
  }));
});
window.fast = () => new Promise((done) => {
  const max = document.documentElement.scrollHeight - innerHeight, t0 = performance.now();
  let y = scrollY, dir = 1;
  const step = () => { y += dir * 1500; if (y >= max) { y = max; dir = -1; } else if (y <= 0) { y = 0; dir = 1; } scrollTo(0, y); if (performance.now() - t0 < 2000) requestAnimationFrame(step); else done(); };
  requestAnimationFrame(step);
});
window.ready = true;
</script></body></html>`;

mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/reveal.html': PAGE, '/prime.html': PRIME });
const rows = [];
for (const name of BROWSERS) for (let k = 0; k < RUNS; k++) {
  if (existsSync(METAL[name])) for (const f of readdirSync(METAL[name])) rmSync(join(METAL[name], f), { recursive: true, force: true });
  { const b = await launch(name); const { page, ctx } = await newPage(b, { viewport: { width: 640, height: 400 }, dpr: 2 }); await page.goto(`${base}/prime.html`); await page.waitForFunction(() => window.primed !== undefined, null, { timeout: 30000 }); await wait(1000); await ctx.close(); await b.close(); }
  const browser = await launch(name);
  const { page, ctx } = await newPage(browser, { viewport: { width: 1280, height: 800 }, dpr: 2 });
  await page.goto(`${base}/reveal.html`);
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
  const limit = 20000;
  const bottom = await page.evaluate((limit) => { scrollTo(0, document.documentElement.scrollHeight); return window.revealed(limit); }, limit);
  const middle = await page.evaluate((limit) => { scrollTo(0, (document.documentElement.scrollHeight - innerHeight) / 2); return window.revealed(limit); }, limit);
  await page.evaluate(() => window.fast());
  const afterFast = await page.evaluate((limit) => window.revealed(limit), limit);
  const row = { browser: name, player: process.env.ISOMER_PLAY ? 'other' : 'this', run: k + 1, jumpToBottom: bottom, jumpToMiddle: middle, afterFastScroll: afterFast };
  row.worstMs = Math.max(...[bottom, middle, afterFast].map((x) => (x.ms === null ? Infinity : x.ms)));
  row.withinBar = row.worstMs <= REVEAL_BAR_MS;
  rows.push(row);
  console.log(JSON.stringify(row));
  await ctx.close(); await browser.close();
}
writeFileSync(join(OUT, `reveal${process.env.ISOMER_PLAY ? '-other' : ''}.json`), JSON.stringify(rows, null, 1));
await close();
const failed = rows.filter((r) => !r.withinBar);
console.log(`reveal: ${rows.length - failed.length}/${rows.length} runs within ${REVEAL_BAR_MS} ms`);
process.exitCode = failed.length && !process.env.ISOMER_PLAY ? 1 : 0;
