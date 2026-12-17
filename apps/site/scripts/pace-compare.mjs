// The reveal at a reading pace, base against final, from computed opacity and position (not class names). WebGL off,
// so effect drawing does not disturb timing (the DOM, posters, CSS and reveal script are the production ones).
// For every card that comes in during a scripted scroll at PX_S px/s: when its top crosses the design's line (92% of
// the screen), and from there when it first shows (opacity > 0.02), reaches 0.5 and 0.98, and where its rise is at the
// 0.5 moment. Then the page stops part way and rests 1.5 s: every card in view must be fully shown.
//   OUTS=base:/abs/out,final:/abs/out BROWSERS=chromium,webkit PX_S=500 RES=/abs/res.json node apps/site/scripts/pace-compare.mjs
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { chromium, webkit } = createRequire(join(repo, 'packages/checker/web/package.json'))('playwright');
const OUTS = process.env.OUTS.split(',').map((x) => x.split(':'));
const BROWSERS = (process.env.BROWSERS ?? 'chromium,webkit').split(',');
const PX_S = Number(process.env.PX_S ?? 500), RUN_MS = Number(process.env.RUN_MS ?? 7000), STOP_MS = Number(process.env.STOP_MS ?? 2300);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
const serve = (dir) => new Promise((r) => { const s = createServer((req, res) => { const p = decodeURIComponent(new URL(req.url, 'http://x').pathname); const f = [join(dir, p), join(dir, p + '.html'), join(dir, p, 'index.html')].find((x) => existsSync(x) && statSync(x).isFile()); if (!f) { res.writeHead(404); res.end(); return; } res.setHeader('content-type', MIME[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f)); }); s.listen(0, '127.0.0.1', () => r(s)); });
const NOGL = () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return k === 'webgl2' || k === 'webgl' ? null : g.call(this, k, ...a); }; };
const out = [];
for (const [label, dir] of OUTS) {
  const server = await serve(dir); const base = `http://127.0.0.1:${server.address().port}`;
  for (const name of BROWSERS) {
    const b = await (name === 'chromium' ? chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] }) : webkit.launch());
    const res = { label, browser: name, pace: PX_S };
    for (const mode of ['run', 'stop']) {
      const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
      await p.addInitScript(NOGL);
      await p.goto(base + '/effects', { waitUntil: 'load' });
      await p.waitForTimeout(1500);
      const frames = await p.evaluate(([pxs, ms]) => new Promise((done) => {
        const outF = [], t0 = performance.now();
        const f = () => {
          const t = performance.now() - t0;
          scrollTo(0, Math.round(pxs * Math.min(t, ms) / 1000));
          const cards = [];
          for (const e of document.querySelectorAll('.card.reveal')) { const r = e.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) { const s = getComputedStyle(e); cards.push([e.dataset.card, Math.round(r.top * 10) / 10, +s.opacity, s.transform === 'none' ? 0 : +new DOMMatrix(s.transform).m42.toFixed(2)]); } }
          outF.push([Math.round(t * 10) / 10, cards]);
          if (t < ms + 1500) requestAnimationFrame(f); else done(outF);
        };
        requestAnimationFrame(f);
      }), [PX_S, mode === 'run' ? RUN_MS : STOP_MS]);
      if (mode === 'run') {
        const line = 900 * 0.92, cards = {};
        for (let k = 1; k < frames.length; k++) for (const [n, top, op, ty] of frames[k][1]) {
          const prev = frames[k - 1][1].find((c) => c[0] === n);
          const c = (cards[n] ??= { name: n });
          if (c.cross === undefined && prev && prev[1] >= line && top < line) c.cross = frames[k - 1][0] + (frames[k][0] - frames[k - 1][0]) * (prev[1] - line) / (prev[1] - top);
          if (c.cross === undefined) continue;
          const t = frames[k][0] - c.cross;
          if (c.first === undefined && op > 0.02) c.first = Math.round(t);
          if (c.half === undefined && op >= 0.5) { c.half = Math.round(t); c.tyHalf = ty; }
          if (c.full === undefined && op >= 0.98) c.full = Math.round(t);
        }
        res.frames = frames.length;
        res.cards = Object.values(cards).filter((c) => c.cross !== undefined && c.full !== undefined);
      } else {
        const last = frames.at(-1);
        res.atRest = { y: Math.round(PX_S * STOP_MS / 1000), inView: last[1].length, notShown: last[1].filter((c) => c[2] < 0.98).map((c) => `${c[0]}@${c[1]}:${c[2]}`) };
      }
      await p.close();
    }
    out.push(res);
    await b.close();
  }
  server.close();
}
writeFileSync(process.env.RES, JSON.stringify(out, null, 1));
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
for (const r of out) console.log(r.label.padEnd(6), r.browser.padEnd(8), r.pace, 'px/s', `${r.cards.length} cards, ${r.frames} frames;`, 'median first/half/full', med(r.cards.map((c) => c.first)), med(r.cards.map((c) => c.half)), med(r.cards.map((c) => c.full)), 'rise at half', med(r.cards.map((c) => c.tyHalf)), '| at rest', r.atRest.inView, 'in view,', r.atRest.notShown.length, 'not shown');
