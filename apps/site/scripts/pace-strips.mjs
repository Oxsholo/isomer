// Frame strips of one row's reveal at matched moments, base against final: the page is scrolled so the row has just
// crossed the line, its reveal animations (base: CSS transitions; final: the rise) are paused and set to the same
// moments since they started (stagger delay included), and the row is photographed at each.
//   OUTS=base:/abs/out,final:/abs/out BROWSER=chromium DIR=/abs/dir node apps/site/scripts/pace-strips.mjs
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { chromium, webkit } = createRequire(join(repo, 'packages/checker/web/package.json'))('playwright');
const OUTS = process.env.OUTS.split(',').map((x) => x.split(':'));
const NAME = process.env.BROWSER ?? 'chromium', DIR = process.env.DIR;
mkdirSync(DIR, { recursive: true });
const TIMES = [0, 60, 120, 180, 240, 300, 400, 500, 600, 750];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
const serve = (dir) => new Promise((r) => { const s = createServer((req, res) => { const p = decodeURIComponent(new URL(req.url, 'http://x').pathname); const f = [join(dir, p), join(dir, p + '.html'), join(dir, p, 'index.html')].find((x) => existsSync(x) && statSync(x).isFile()); if (!f) { res.writeHead(404); res.end(); return; } res.setHeader('content-type', MIME[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f)); }); s.listen(0, '127.0.0.1', () => r(s)); });
const NOGL = () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return k === 'webgl2' || k === 'webgl' ? null : g.call(this, k, ...a); }; };
const meta = [];
const b = await (NAME === 'chromium' ? chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] }) : webkit.launch());
for (const [label, dir] of OUTS) {
  const server = await serve(dir); const base = `http://127.0.0.1:${server.address().port}`;
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.addInitScript(NOGL);
  await p.goto(base + '/effects', { waitUntil: 'load' });
  await p.waitForTimeout(1500);
  // the fourth row: walk down to it slowly (reading pace), so the page reveals it as designed
  const row = await p.evaluate(async () => {
    const cards = [...document.querySelectorAll('.card.reveal')];
    const tops = [...new Set(cards.map((e) => Math.round(e.getBoundingClientRect().top + scrollY)))].sort((a, b) => a - b);
    const top = tops[3];
    const target = top - innerHeight * 0.92 + 30;
    for (let y = scrollY; y < target; y += 8) { scrollTo(0, y); await new Promise((r) => requestAnimationFrame(r)); }
    scrollTo(0, target);
    const mine = cards.filter((e) => Math.round(e.getBoundingClientRect().top + scrollY) === top);
    await new Promise((r) => { const t0 = performance.now(); const f = () => (mine.every((e) => e.getAnimations().length) || performance.now() - t0 > 3000 ? r() : requestAnimationFrame(f)); f(); });
    window.__row = mine;
    const r0 = mine[0].getBoundingClientRect(), r1 = mine.at(-1).getBoundingClientRect();
    return { names: mine.map((e) => e.dataset.card), anims: mine.map((e) => e.getAnimations().map((a) => `${a.constructor.name}:${Math.round(a.effect.getTiming().delay)}+${Math.round(a.effect.getTiming().duration)}`)), clip: { x: Math.max(0, r0.left - 8), y: Math.max(0, r0.top - 24), width: r1.right - r0.left + 16, height: Math.min(innerHeight - r0.top + 24, r0.height + 48) } };
  });
  meta.push({ label, ...row });
  for (const t of TIMES) {
    await p.evaluate((t) => { for (const e of window.__row) for (const a of e.getAnimations()) { a.pause(); a.currentTime = t; } }, t);
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const op = await p.evaluate(() => window.__row.map((e) => +getComputedStyle(e).opacity));
    meta.push({ label, t, opacity: op });
    await p.screenshot({ path: join(DIR, `${NAME}-${label}-${t}.png`), clip: row.clip });
  }
  await p.close();
  server.close();
}
await b.close();
writeFileSync(join(DIR, `${NAME}-strips.json`), JSON.stringify(meta, null, 1));
console.log(JSON.stringify(meta.filter((m) => m.names).map((m) => [m.label, m.names, m.anims])));
console.log(meta.filter((m) => m.t !== undefined).map((m) => `${m.label} ${m.t}ms ${m.opacity.map((x) => x.toFixed(3)).join(' ')}`).join('\n'));
