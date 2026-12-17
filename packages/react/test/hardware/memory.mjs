// By hand, real GPU, macOS: memory of the 77-card page (cards 400 by 240 stacked, window 1280 by 800 at pixel ratio
// 2), after every card has been scrolled past once and the page has rested. For each browser, the physical footprint
// (macOS `footprint`, which counts the graphics memory a process holds) of the page's own process and of the
// browser's GPU process, against the same browser showing an empty page; and, inside the page, the bytes of the
// canvases' backing stores (every canvas the page made, width x height x 4) and the JavaScript heap where the
// browser reports it.
//   OUT=/abs/dir node packages/react/test/hardware/memory.mjs
//   ISOMER_PLAY=/abs/old/play.js OUT=... node ...      the same with another play.js (the "before" column)
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { OUT, BROWSERS, REPO, serve, launch, newPage, wait } from './lib.mjs';

const NAMES = JSON.parse(readFileSync(join(REPO, 'catalog.json'), 'utf8')).effects.map((e) => e.name).filter((n) => n !== 'swing');
const PROBE = () => {
  window.__canvases = new Set();
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...a) { const c = get.apply(this, a); if (c) window.__canvases.add(this); return c; };
};
const PAGE = `<!doctype html><html><head><style>body{margin:0;background:#000}div{width:400px;height:240px}canvas{display:block;width:100%;height:100%}</style>
<script>(${PROBE})()</script></head><body><script type="module">
import { play } from '/packages/runtime-web/play.js';
const NAMES = ${JSON.stringify(NAMES)};
const mods = await Promise.all(NAMES.map((n) => import('/effects/' + n + '/web/' + n + '.js')));
const images = await Promise.all(mods.map((m, i) => (m.IMAGE ? m.loadImage('/effects/' + NAMES[i] + '/' + m.IMAGE.file) : null)));
window.players = mods.map((m, i) => { const d = document.createElement('div'); const c = document.createElement('canvas'); d.append(c); document.body.append(d); return play(c, m.mount, { image: images[i] ?? undefined, posterTime: 3 }); });
window.ready = true;
</script></body></html>`;

// Processes of the browsers this script started: they run from the private Playwright folder.
function processes() {
  const out = execFileSync('ps', ['-axo', 'pid=,command='], { encoding: 'utf8' });
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? 'ms-playwright';
  return out.split('\n').map((l) => l.trim()).filter((l) => l.includes(root)).map((l) => ({ pid: Number(l.split(' ')[0]), command: l.slice(l.indexOf(' ') + 1) }));
}
function footprintMB(pid) {
  try {
    const out = execFileSync('footprint', ['-p', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const m = out.match(/Footprint:\s*([\d.]+)\s*(KB|MB|GB)/);
    if (!m) return null;
    return +(Number(m[1]) * { KB: 1 / 1024, MB: 1, GB: 1024 }[m[2]]).toFixed(1);
  } catch { return null; }
}
function kind(command, browser) {
  if (browser === 'chromium') return /--type=gpu-process/.test(command) ? 'gpu' : /--type=renderer/.test(command) ? 'page' : null;
  return /GPU/i.test(command) && !/Web(Content)?Process/i.test(command) ? 'gpu' : /WebProcess|WebContent/i.test(command) ? 'page' : null;
}
function measure(browser) {
  const rows = processes().map((p) => ({ ...p, kind: kind(p.command, browser) })).filter((p) => p.kind);
  const sum = (k) => rows.filter((p) => p.kind === k).reduce((n, p) => n + (footprintMB(p.pid) ?? 0), 0);
  return { pageMB: +sum('page').toFixed(1), gpuMB: +sum('gpu').toFixed(1), processes: rows.map((p) => `${p.kind} ${p.pid}`) };
}

mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/memory.html': PAGE });
const report = { before: Boolean(process.env.ISOMER_PLAY) };
for (const name of BROWSERS) {
  const browser = await launch(name);
  const { page, ctx } = await newPage(browser, { viewport: { width: 1280, height: 800 }, dpr: 2 });
  await page.goto(base);
  await wait(3000);
  const empty = measure(name);
  await page.goto(`${base}/memory.html`);
  await page.waitForFunction(() => window.ready);
  await wait(4000);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 400) { await page.evaluate((y) => scrollTo(0, y), y); await wait(250); }
  await page.evaluate(() => scrollTo(0, 0));
  await wait(8000);
  const full = measure(name);
  const inPage = await page.evaluate(() => {
    const cs = [...window.__canvases];
    const bytes = (f) => cs.filter(f).reduce((n, c) => n + c.width * c.height * 4, 0);
    return { canvases: cs.length, onPage: cs.filter((c) => c.isConnected).length, onPageBytes: bytes((c) => c.isConnected), offPageBytes: bytes((c) => !c.isConnected), jsHeapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null,
      pool: globalThis.__isomerPool?.stats().contexts ?? null };
  });
  report[name] = { empty, full, extra: { pageMB: +(full.pageMB - empty.pageMB).toFixed(1), gpuMB: +(full.gpuMB - empty.gpuMB).toFixed(1) }, inPage };
  console.log(name, JSON.stringify(report[name]));
  await ctx.close(); await browser.close();
}
writeFileSync(join(OUT, process.env.ISOMER_PLAY ? 'memory-before.json' : 'memory.json'), JSON.stringify(report, null, 1));
await close();
