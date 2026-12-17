// By hand, real GPU: does a page with many effects ever freeze while it loads? Pages of 1, 3, 12, 24 and 77 effect
// cards (400 by 240, catalog order, under a heading, a paragraph and a button), visible Chromium and WebKit, and
// Chromium with its CPU slowed four and six times. For the first six seconds of each load:
//   longest block   the longest gap between two runs of a 4 ms heartbeat task: the longest time the page could
//                   not have answered anything (also the longest gap between animation frames, and in Chromium the
//                   longest "long task" the browser itself reports)
//   first paint     when the heading and paragraph were first painted (first-contentful-paint)
//   on screen drawn when every effect in the window had its first frame; all drawn: every effect on the page
//   clicks          a real mouse click on a fixed button every 100 ms for the first 3 s: the longest wait from the
//                   click to its handler, and how many arrived
//   scroll          a real mouse wheel every 150 ms for the first 3 s: the longest wait from a wheel to the page's
//                   next scroll event, and how far it scrolled
//   OUT=/abs/dir node packages/react/test/hardware/load.mjs
//   ISOMER_PLAY=/abs/old/play.js OUT=... node ...    the same with another play.js (the "before" column)
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, BROWSERS, REPO, serve, launch, newPage, wait, gpuInfo } from './lib.mjs';

const NAMES = JSON.parse(readFileSync(join(REPO, 'catalog.json'), 'utf8')).effects.map((e) => e.name).filter((n) => n !== 'swing');
const COUNTS = (process.env.COUNTS ?? '1,3,12,24,77').split(',').map(Number);
const RATES = (process.env.RATES ?? '1,4,6').split(',').map(Number);
const PROBE = () => {
  const t0 = performance.now();
  window.__m = { beats: [], frames: [], longtasks: [], clicks: [], scrolls: [], fcp: null, wheelAt: [] };
  let last = t0;
  const ch = new MessageChannel();
  ch.port1.onmessage = () => { const now = performance.now(); if (now - t0 < 6000) { window.__m.beats.push(now - last); last = now; setTimeout(() => ch.port2.postMessage(0), 4); } };
  ch.port2.postMessage(0);
  let lf = t0;
  const frame = (now) => { if (now - t0 < 6000) { window.__m.frames.push(now - lf); lf = now; requestAnimationFrame(frame); } };
  requestAnimationFrame(frame);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.longtasks.push(e.duration); }).observe({ type: 'longtask', buffered: true }); } catch {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__m.fcp = e.startTime; }).observe({ type: 'paint', buffered: true }); } catch {}
  // the wait from the oldest wheel not yet answered to the scroll that answers it
  addEventListener('wheel', (e) => { window.__m.wheelAt.push(e.timeStamp); }, { passive: true, capture: true });
  addEventListener('scroll', () => { const w = window.__m.wheelAt[0]; if (w !== undefined) { window.__m.scrolls.push(performance.now() - w); window.__m.wheelAt = []; } }, { passive: true });
};
const PAGE = `<!doctype html><html><head><style>html,body{margin:0;background:#101010;color:#eee;font:16px system-ui}
#grid{display:flex;flex-wrap:wrap;gap:8px;padding:8px}#grid div{width:400px;height:240px}canvas{display:block;width:100%;height:100%}
button{font:inherit;position:fixed;right:16px;top:16px;width:140px;height:44px;z-index:2}</style><script>(${PROBE})()</script></head><body>
<h1 style="margin:8px">Isomer load test</h1><p style="margin:8px">Ordinary page content: this paragraph and the button below should paint at once and stay clickable while the effects load.</p>
<button id="b">Click me</button><div id="grid"></div>
<script type="module">
document.getElementById('b').addEventListener('click', (e) => window.__m.clicks.push(performance.now() - e.timeStamp));
import { play } from '/packages/runtime-web/play.js';
const NAMES = ${JSON.stringify(NAMES)};
const n = Number(new URLSearchParams(location.search).get('n'));
const names = Array.from({ length: n }, (_, i) => NAMES[i % NAMES.length]);
// Modules first, so this measures the player, not the network.
const mods = await Promise.all(names.map((x) => import('/effects/' + x + '/web/' + x + '.js')));
const images = await Promise.all(mods.map((m, i) => (m.IMAGE ? m.loadImage('/effects/' + names[i] + '/' + m.IMAGE.file) : null)));
const grid = document.getElementById('grid');
window.__start = performance.now();
window.players = mods.map((m, i) => { const d = document.createElement('div'); const c = document.createElement('canvas'); d.append(c); grid.append(d); return play(c, m.mount, { image: images[i] ?? undefined, posterTime: 2 }); });
window.ready = true;
</script></body></html>`;

mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/load.html': PAGE });
const report = { before: Boolean(process.env.ISOMER_PLAY), rows: [] };
const max = (a) => (a.length ? +Math.max(...a).toFixed(1) : null);
for (const name of BROWSERS) {
  const browser = await launch(name);
  const rates = name === 'chromium' ? RATES : [1];
  for (const rate of rates) for (const n of COUNTS) for (const first of n === COUNTS[0] && rate === rates[0] ? [true, false] : [false]) {
    const { page, ctx, logs } = await newPage(browser, { viewport: { width: 1280, height: 800 }, dpr: 2 });
    if (!report[name]) { await page.goto(base); report[name] = await gpuInfo(page); }
    if (rate !== 1) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate }); }
    const box = { x: 60, y: 120 };
    await page.goto(`${base}/load.html?n=${n}`, { waitUntil: 'commit' });
    // input while it loads: clicks every 100 ms, wheels every 150 ms, for 3 s
    const t0 = Date.now();
    let clicks = 0, wheels = 0;
    // the button is fixed at the top right, so a click there never scrolls the page
    const clicking = (async () => { while (Date.now() - t0 < 3000) { await page.mouse.click(1280 - 16 - 70, 16 + 22); clicks++; await wait(100); } })();
    const wheeling = (async () => { await wait(50); while (Date.now() - t0 < 3000) { await page.mouse.move(640, 600); await page.mouse.wheel(0, 40); wheels++; await wait(150); } })();
    await Promise.all([clicking, wheeling]);
    await wait(3500);
    const m = await page.evaluate(() => {
      const s = globalThis.__isomerPool?.stats?.() ?? null;
      return { ...window.__m, scrollY, start: window.__start, pool: s && { surfaces: s.surfaces.length, onScreen: s.surfaces.filter((x) => x.visible).length, onScreenDrawn: s.surfaces.filter((x) => x.visible && x.pictured).length, allDrawn: s.surfaces.filter((x) => x.pictured).length, contexts: s.contexts?.length } };
    });
    const row = { browser: name, cpuSlowdown: rate, effects: n, firstPageAfterLaunch: first,
      longestBlockMs: max(m.beats), longestFrameGapMs: max(m.frames), longestTaskMs: max(m.longtasks), longTasks: m.longtasks.length,
      firstPaintMs: m.fcp === null ? null : +m.fcp.toFixed(1), clicksSent: clicks, clicksHandled: m.clicks.length, worstClickWaitMs: max(m.clicks),
      wheelsSent: wheels, worstWheelToScrollMs: max(m.scrolls), scrolledPx: m.scrollY, pool: m.pool, console: logs.slice(0, 5) };
    report.rows.push(row);
    console.log(JSON.stringify(row));
    await ctx.close();
  }
  await browser.close();
}
writeFileSync(join(OUT, process.env.ISOMER_PLAY ? 'load-before.json' : 'load.json'), JSON.stringify(report, null, 1));
await close();
