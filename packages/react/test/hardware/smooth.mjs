// By hand, real GPU: frame times through the shared pool, visible Chromium and WebKit, window 1440 by 900 at pixel
// ratio 2 (the size of the earlier per-effect-context measurements: 8.33 ms in Chromium, 16.67 ms in WebKit).
//   full-window Dot Grid, Contour (with its atlas) and Aurora: idle 10 s; a tall page scrolled over it by script at
//   1000 px/s for 10 s; Dot Grid with the real mouse moving for 10 s
//   12 on screen: twelve different effects in a 4 by 3 grid filling the window, idle 10 s
//   24 on the page: the 24-effect stack (420 px boxes) scrolled top to bottom at 500 px/s
// For each: gaps between animation frames (mean, 95th percentile, worst, every gap over 33 ms with when it happened),
// how often each effect was drawn while it was on screen (frames a second), and the main-thread time of the copies onto the visible canvases.
//   OUT=/abs/dir node packages/react/test/hardware/smooth.mjs
//   ISOMER_PLAY=/abs/other/play.js ...   the same with another play.js
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, BROWSERS, REPO, serve, launch, newPage, stats, wait, gpuInfo } from './lib.mjs';

const CATALOG = JSON.parse(readFileSync(join(REPO, 'catalog.json'), 'utf8')).effects;
const BACKGROUNDS = CATALOG.filter((e) => e.category === 'Backgrounds' && e.name !== 'localsky').map((e) => e.name).slice(0, 24);
const TWELVE = CATALOG.map((e) => e.name).filter((n) => n !== 'swing').slice(0, 12);
const DUR = Number(process.env.DUR ?? 10000);
const VIEW = { width: 1440, height: 900 };

const PROBE = () => {
  window.__gaps = []; window.__at = []; window.__rec = false;
  const t0 = performance.now(); let last = 0;
  // also how long each effect canvas was on screen, to give its frames a second while it could be seen
  window.__seen = [];
  const loop = (t) => {
    if (window.__rec) {
      if (last) {
        window.__gaps.push(t - last); window.__at.push(t - window.__recStart);
        document.querySelectorAll('canvas').forEach((c, i) => { const r = c.getBoundingClientRect(); if (r.bottom > -64 && r.top < innerHeight + 64) window.__seen[i] = (window.__seen[i] ?? 0) + (t - last); });
      }
      last = t;
    } else last = 0;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  window.__copies = { n: 0, ms: 0, px: 0 };
  const copy = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (...a) {
    if (!window.__rec || !this.canvas.isConnected) return copy.apply(this, a);
    const s = performance.now(); const r = copy.apply(this, a);
    window.__copies.n++; window.__copies.ms += performance.now() - s; window.__copies.px += this.canvas.width * this.canvas.height;
    return r;
  };
  window.__start = () => { window.__gaps = []; window.__at = []; window.__seen = []; window.__copies = { n: 0, ms: 0, px: 0 }; window.__recStart = performance.now(); window.__rec = true; window.__draws0 = globalThis.__isomerPool?.stats().surfaces.map((s) => s.draws); };
  window.__stop = () => { window.__rec = false; return { gaps: window.__gaps, at: window.__at, copies: window.__copies, seen: window.__seen, draws: globalThis.__isomerPool?.stats().surfaces.map((s, i) => s.draws - (window.__draws0?.[i] ?? 0)), quota: globalThis.__isomerPool?.stats().quota }; };
};
const PAGE = `<!doctype html><html><head><style>html,body{margin:0;background:#000}canvas{display:block;width:100%;height:100%}
.full{position:fixed;inset:0}.grid{display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(3,1fr);position:fixed;inset:0;gap:4px}
.stack div{height:420px;margin-bottom:40px}</style><script>(${PROBE})()</script></head><body><script type="module">
import { play } from '/packages/runtime-web/play.js';
const q = new URLSearchParams(location.search), layout = q.get('layout');
const names = layout === 'full' ? [q.get('name')] : layout === 'layers' ? Array(12).fill(q.get('name')) : layout === 'grid' ? ${JSON.stringify(TWELVE)} : ${JSON.stringify(BACKGROUNDS)};
const mods = await Promise.all(names.map((n) => import('/effects/' + n + '/web/' + n + '.js')));
const images = await Promise.all(mods.map((m, i) => (m.IMAGE ? m.loadImage('/effects/' + names[i] + '/' + m.IMAGE.file) : null)));
const host = document.createElement('div'); host.className = layout === 'full' || layout === 'layers' ? 'full' : layout === 'grid' ? 'grid' : 'stack'; document.body.append(host);
if (q.has('tall')) { const s = document.createElement('div'); s.style.height = '12000px'; document.body.append(s); }
let pointer = null, movedAt = 0;
window.players = mods.map((m, i) => {
  const d = document.createElement('div'); d.style.cssText = layout === 'full' || layout === 'layers' ? 'position:absolute;inset:0' : ''; const c = document.createElement('canvas'); d.append(c); host.append(d);
  const p = play(c, m.mount, { image: images[i] ?? undefined, posterTime: 2, knobs: names[i] === 'dotgrid' ? (t) => (pointer ? { px: pointer.x, py: pointer.y, moveT: t - movedAt } : {}) : {} });
  if (names[i] === 'dotgrid') addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); pointer = { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height }; movedAt = p.t; }, { passive: true });
  return p;
});
window.names = names;
window.ready = true;
</script></body></html>`;

const RUNS = [
  ...['dotgrid', 'contour', 'aurora'].flatMap((n) => [
    { label: `${n} full-window, idle`, q: `layout=full&name=${n}` },
    { label: `${n} full-window, a tall page scrolled over it at 1000 px/s`, q: `layout=full&name=${n}&tall`, scroll: 1000 },
    ...(n === 'dotgrid' ? [{ label: 'dotgrid full-window, mouse moving', q: 'layout=full&name=dotgrid', mouse: true }] : []),
  ]),
  { label: '12 on screen (4 by 3 grid), idle', q: 'layout=grid' },
  { label: '24 on the page, scrolled top to bottom at 500 px/s', q: 'layout=stack', scroll: 500, whole: true },
  // More on screen than one frame can draw: twelve full-window Vapours stacked on each other (each counts as on
  // screen), the most expensive shader in the catalog. They take turns.
  { label: 'stress: 12 full-window Vapours stacked, all on screen', q: 'layout=layers&name=vapour' },
  { label: 'stress: 12 full-window Vapours stacked, scrolled over at 1000 px/s', q: 'layout=layers&name=vapour&tall', scroll: 1000 },
].filter((r) => !process.env.ONLY || r.label.includes(process.env.ONLY));

mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/smooth.html': PAGE });
const report = {};
for (const name of BROWSERS) {
  const browser = await launch(name);
  report[name] = { runs: [] };
  for (const run of RUNS) {
    const { page, ctx, logs } = await newPage(browser, { viewport: VIEW, dpr: 2 });
    if (!report[name].gpu) { await page.goto(base); report[name].gpu = await gpuInfo(page); }
    await page.goto(`${base}/smooth.html?${run.q}`);
    await page.waitForFunction(() => window.ready);
    await wait(2500); // first frames, compiles, settle
    await page.evaluate(() => window.__start());
    if (run.scroll) {
      await page.evaluate(([speed, whole]) => new Promise((done) => {
        const max = document.documentElement.scrollHeight - innerHeight; let y = 0, last = null;
        const step = (t) => { if (last !== null) y = Math.min(max, y + speed * (t - last) / 1000); last = t; scrollTo(0, y); if (y < max && (whole || performance.now() - window.__recStart < 10000)) requestAnimationFrame(step); else done(); };
        requestAnimationFrame(step);
      }), [run.scroll, Boolean(run.whole)]);
      const left = DUR - (await page.evaluate(() => performance.now() - window.__recStart));
      if (left > 0) await wait(left);
    } else if (run.mouse) {
      const t0 = Date.now(); let k = 0;
      while (Date.now() - t0 < DUR) { k++; await page.mouse.move(720 + 500 * Math.cos(k / 20), 450 + 300 * Math.sin(k / 13), { steps: 4 }); }
    } else await wait(DUR);
    const r = await page.evaluate(() => window.__stop());
    const s = stats(r.gaps);
    // frames a second while on screen
    const fps = (r.draws ?? []).map((d, i) => (r.seen[i] ? +(d / (r.seen[i] / 1000)).toFixed(1) : null));
    const names = await page.evaluate(() => window.names);
    const row = { run: run.label, ...s, over33: r.gaps.map((g, i) => ({ ms: +g.toFixed(1), atMs: +r.at[i].toFixed(0) })).filter((x) => x.ms > 33),
      fpsPerEffect: Object.fromEntries(names.map((n, i) => [names.indexOf(n) === i && names.lastIndexOf(n) === i ? n : `${n} ${i + 1}`, fps[i]])), copies: r.copies.n, copyMsPerFrame: +(r.copies.ms / Math.max(1, r.gaps.length)).toFixed(3),
      copyMsPerMegapixel: r.copies.px ? +(r.copies.ms / (r.copies.px / 1e6)).toFixed(4) : null, quotaAtEnd: r.quota, console: logs.slice(0, 5) };
    report[name].runs.push(row);
    console.log(name, run.label, JSON.stringify({ mean: s.mean, p95: s.p95, worst: s.worst, over33: row.over33.length, fps: Object.values(row.fpsPerEffect).join(','), copyMsPerFrame: row.copyMsPerFrame, copyMsPerMP: row.copyMsPerMegapixel, quota: r.quota }));
    await ctx.close();
  }
  await browser.close();
}
writeFileSync(join(OUT, process.env.ISOMER_PLAY ? 'smooth-other.json' : 'smooth.json'), JSON.stringify(report, null, 1));
await close();
