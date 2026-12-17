// After a build: the switch from a view's poster to its live view changes nothing a visitor can see, on every slot the
// site has. Chromium (graphics card) and WebKit (Playwright build), each at 1440x900, at 1920x1080 (the wide layout)
// and in a phone-sized window, 390x844, pixel ratio 2:
//   the catalogue: every card. Before it plays it shows its poster only (its live layer not shown); then it is
//                  played (the pointer on it) and held on its first shown frame;
//   every effect page: the browser frame and the phone frame, held on their first shown frames;
//   the home page: every view, in page order as a visitor scrolling down meets it, held likewise.
// The engine holds each view on its first shown frame (holdOnShow): the moment the poster is replaced. The view is shot
// as displayed (live), then with its poster brought back on top, in place, and the two compared:
//   moved: the scale and shift that line the poster up with live, from a 3 x 3 grid of tiles (register), as how far
//          the farthest corner of the frame moves. At most MOVE_PX (STABLE_PX on stable artwork: below).
//   changed: in each of 6 x 6 tiles, after a 1.5 px blur of both, the mean difference per colour channel (0 to
//            255) at most TILE_DIFF. Controls measured on real views: a headline gone 27, a sheet's edge gone 17, a
//            flash 40% brighter 49, against at most 5.2 for two drawings of the same picture. Not caught: a
//            one-pixel line that comes or goes (about 4), within that noise.
// A view with no poster at all fails (a cold visit would show it empty). Then, the phone frame against its own phone
// layout: each effect page played for 3 s (or until a one-shot comes to rest) and held, its phone frame (its own
// instance, on the browser frame's clock and input) against the same demo laid out on its own at the phone's size,
// played the same (the capture page, kept in .capture/), every effect, Swing included (its phone copies the browser
// frame's scene, and keeps its own layout). At every switch the live layer must also be what is on screen: taking it
// away for one shot must change the picture (a poster kept on top would make the comparison the poster against itself).
// Controls: a poster moved by 2 px, a poster from another effect, a phone frame laid out at the browser frame's size,
// a card covered for good (poster on top, live layer at opacity 0) and Swing's phone sign at the browser frame's
// fitting scale (its old clipping) must each fail; in WebKit, the demo's text moved down 4 px in live too (beyond its
// accepted text snap, TEXT_SNAP_PX).
// No effect is excused by name. Fails naming the effect, the slot, the browser and the numbers.
// Run order matters in WebKit: its numbers on the catalogue vary by up to about 0.75 px with which cards were checked
// before (WebKit shrinks each poster with a high-quality filter whose result depends on what it drew before; Silk at
// catalogue 390 moves 1.48 px checked alone, 0.72 px in the full run). Only the full-order run (no NAMES, no ONLY) is
// the verdict; a run of a few cards is a probe.
//   node scripts/poster-check.mjs   ONLY=catalog|pages|home|phone|control   NAMES=a,b   BROWSERS=chromium   SHOTS=dir   SCALE=device
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHONE_SHAPE } from './poster-shapes.mjs';

const MOVE_PX = 1;
const TILE_DIFF = 8;
// Up to STABLE_PX (a quarter pixel more) only for artwork shown to be stable, and only on the grid comparison: the move
// fitted from at least STABLE_TILES of the 3 x 3 tiles (not the whole-frame search a soft picture falls back to), every
// tile used within STABLE_SPREAD_PX of that fit (one move of the whole picture, its composition unchanged), a low
// residual (worst tile at most STABLE_TILE_DIFF), and the held first frame shot twice, 400 ms apart, the same picture
// (moved at most 0.25 px, changed at most 1): a sub-pixel registration estimate on a still, settled picture, not a
// jump. Controls: a poster moved by 2 px still fails, and in WebKit text moved 4 px.
const STABLE_PX = 1.25, STABLE_TILES = 6, STABLE_SPREAD_PX = 0.5, STABLE_TILE_DIFF = 4;
// Never for these, whose switch was judged visible (Grainient's grain, Lightleak's flare): they
// pass within MOVE_PX or not at all.
const NO_STABLE = new Set(['grainient', 'lightleak']);
// WebKit only: a line of text may sit up to this much higher or lower in live than in its poster. WebKit draws each
// line of text on the pixel grid of the scale it is shown at, and a demo shown scaled snaps its lines to other rows
// than the poster's capture did: measured up to about 2.5 px on these views (1.25 px seen since). The
// allowance covers only that: the boxes of the demo's visible text (each run of text's
// own boxes, read from the page; text at opacity 0, hidden or transparent has none), widened by this much above and
// below, are left out of the comparison, both pictures; everything else must pass as in Chromium (MOVE_PX, TILE_DIFF).
// Text moved further leaves its box and shows. Controls: text moved 4 px fails; the whole live layer moved
// 2 px under a large invisible run of text fails. Not seen by it: a change inside a visible text box itself.
const TEXT_SNAP_PX = 2.5;
const LIVE_MS = 10000;
const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(site, '..', '..');
const outDir = process.env.OUT ?? join(site, 'out');
const captureDir = process.env.CAPTURE ?? join(site, '.capture');
// SCALE=device: the shots at the screen's own pixels (2x), for side-by-sides; the corners are not masked then
const SCALE = process.env.SCALE === 'device' ? 'device' : 'css';
const req = createRequire(join(repo, 'packages', 'checker', 'web', 'package.json'));
const { chromium, webkit } = req('playwright');
const { PNG } = createRequire(join(repo, 'packages', 'checker', 'score', 'package.json'))('pngjs');
const generated = JSON.parse(readFileSync(join(site, 'src', 'generated', 'site.json'), 'utf8'));
const names = (generated.effects ?? generated).filter((e) => e.demo && (!process.env.NAMES || process.env.NAMES.split(',').includes(e.name))).map((e) => e.name);
const byName = new Map((generated.effects ?? generated).map((e) => [e.name, e]));
const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
const server = createServer((rq, res) => {
  const path = normalize(decodeURIComponent(new URL(rq.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  // (the capture page is kept out of the site, in .capture/, after the build: scripts/capture-posters.mjs)
  const file = [outDir, captureDir].flatMap((d) => [join(d, path), join(d, path + '.html'), join(d, path, 'index.html')].filter((f) => f.startsWith(d))).find((f) => existsSync(f) && statSync(f).isFile());
  if (!file) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

// ---- registration: poster against live, from their edges
const gray = (png) => { const g = new Float32Array(png.width * png.height); for (let i = 0; i < g.length; i++) g[i] = (png.data[i * 4] + png.data[i * 4 + 1] + png.data[i * 4 + 2]) / 3; return g; };
const half = (g, w, h) => { const W = w >> 1, H = h >> 1, o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 2 * y * w + 2 * x; o[y * W + x] = (g[i] + g[i + 1] + g[i + w] + g[i + w + 1]) / 4; } return [o, W, H]; };
// Smoothed first (1 4 6 4 1, about a one-pixel blur), so a soft image's JPEG grain and fine texture do not decide the
// scale: without it, soft effects (Ripples, Orb) read 0.5% scale changes that are not there.
const blur = (g, w, h) => {
  const K = [1, 4, 6, 4, 1], t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let j = -2; j <= 2; j++) v += K[j + 2] * g[y * w + Math.min(w - 1, Math.max(0, x + j))]; t[y * w + x] = v / 16; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let j = -2; j <= 2; j++) v += K[j + 2] * t[Math.min(h - 1, Math.max(0, y + j)) * w + x]; o[y * w + x] = v / 16; }
  return o;
};
const edges = (g0, w, h) => { const g = blur(g0, w, h); const e = new Float32Array(w * h); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; const gx = g[i + 1 - w] + 2 * g[i + 1] + g[i + 1 + w] - g[i - 1 - w] - 2 * g[i - 1] - g[i - 1 + w]; const gy = g[i + w - 1] + 2 * g[i + w] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - w] - g[i - w + 1]; e[i] = Math.hypot(gx, gy); } return e; };
// The poster scaled by k about the centre, shifted by (dx, dy), sampled bilinearly, against live: correlation of edges
// over the box [x0, x1) x [y0, y1).
const ncc = (a, b, w, h, k, dx, dy, x0, x1, y0, y1) => {
  const cx = (w - 1) / 2, cy = (h - 1) / 2;
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0;
  for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) {
    const px = cx + (x - dx - cx) / k, py = cy + (y - dy - cy) / k;
    const ix = Math.floor(px), iy = Math.floor(py);
    if (ix < 0 || iy < 0 || ix >= w - 1 || iy >= h - 1) continue;
    const fx = px - ix, fy = py - iy, i = iy * w + ix;
    const v = (b[i] * (1 - fx) + b[i + 1] * fx) * (1 - fy) + (b[i + w] * (1 - fx) + b[i + w + 1] * fx) * fy;
    const u = a[y * w + x];
    sa += u; sb += v; saa += u * u; sbb += v * v; sab += u * v; n++;
  }
  if (n < 16) return -1;
  const cov = sab - (sa * sb) / n, va = saa - (sa * sa) / n, vb = sbb - (sb * sb) / n;
  return cov / Math.sqrt(va * vb + 1e-9);
};
// How live sits against the poster: a point p of the poster shows in live at p + (k - 1)(p - c) + d.
//   1. At half size, over the whole frame: the scale (0.9 to 1.1) and shift (6 px) that line them up best, so a jump
//      of any size is found.
//   2. At full size, in a 3 x 3 grid of tiles: each tile's own shift from there, to a quarter pixel within 3 px (the
//      first search's step is 2 px).
//   3. The scale and shift that best explain the tiles' shifts (least squares, over the tiles with an edge to go by).
// One fit over the whole frame cannot tell a 0.5% scale from noise on a soft image (Ripples, Orb); the tiles can: a
// scale shows as tiles moving apart, a shift as all moving together.
// mask (optional, one byte a pixel): pixels left out of the fit, their edges taken away in both pictures after the
// edges are found (so the mask adds no edges of its own, and what it covers neither pulls the fit nor holds it still).
function register(livePng, posterPng, mask = null) {
  const w0 = livePng.width, h0 = livePng.height;
  const [lg, w, h] = half(gray(livePng), w0, h0), [pg] = half(gray(posterPng), w0, h0);
  const L = edges(lg, w, h), P = edges(pg, w, h), m = Math.max(4, Math.round(Math.min(w, h) * 0.06)) + 6;
  if (mask) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = 2 * y * w0 + 2 * x; if (mask[i] || mask[i + 1] || mask[i + w0] || mask[i + w0 + 1]) { L[y * w + x] = 0; P[y * w + x] = 0; } }
  let best = [-2, 1, 0, 0];
  for (let k = 0.9; k <= 1.1001; k += 0.005) for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    const s = ncc(L, P, w, h, k, dx, dy, m, w - m, m, h - m);
    if (s > best[0]) best = [s, k, dx, dy];
  }
  const [, k0, hx, hy] = best, dx0 = hx * 2, dy0 = hy * 2;
  const LF = edges(gray(livePng), w0, h0), PF = edges(gray(posterPng), w0, h0), mf = 2 * m;
  if (mask) for (let i = 0; i < mask.length; i++) if (mask[i]) { LF[i] = 0; PF[i] = 0; }
  const cx = (w0 - 1) / 2, cy = (h0 - 1) / 2, tw = (w0 - 2 * mf) / 3, th = (h0 - 2 * mf) / 3;
  const tiles = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const x0 = Math.round(mf + c * tw), x1 = Math.round(mf + (c + 1) * tw), y0 = Math.round(mf + r * th), y1 = Math.round(mf + (r + 1) * th);
    let e = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) e += LF[y * w0 + x];
    let t = [-2, 0, 0];
    for (let sy = -3; sy <= 3; sy += 0.25) for (let sx = -3; sx <= 3; sx += 0.25) {
      const s = ncc(LF, PF, w0, h0, k0, dx0 + sx, dy0 + sy, x0, x1, y0, y1);
      if (s > t[0]) t = [s, sx, sy];
    }
    // the tile's centre, and where the fit so far plus its own shift puts it
    const px = (x0 + x1) / 2 - cx, py = (y0 + y1) / 2 - cy;
    tiles.push({ px, py, sx: t[1], sy: t[2], mx: (k0 - 1) * px + dx0 + t[1], my: (k0 - 1) * py + dy0 + t[2], s: t[0], e: e / ((x1 - x0) * (y1 - y0)) });
  }
  // tiles with an edge to go by: well matched, not near blank, and not at the end of their own search (there the
  // content itself differs, an element moved inside the demo, which the difference limit judges, not the fit)
  const emax = Math.max(...tiles.map((t) => t.e));
  const good = tiles.filter((t) => t.s >= 0.6 && t.e >= 0.03 * emax && Math.abs(t.sx) < 3 && Math.abs(t.sy) < 3);
  // which column (or row) a tile is in: -1, 0 (the middle one) or 1; the fit needs tiles in at least two of each, or three of one
  const side = (p) => (Math.abs(p) < 1 ? 0 : Math.sign(p));
  const spread = (ts) => ts.length >= 3 && new Set(ts.map((t) => side(t.px))).size + new Set(ts.map((t) => side(t.py))).size >= 4;
  // least squares for mx = a px + dx, my = a py + dy; normal equations [spp sx sy; sx n 0; sy 0 n] [a dx dy] = [smp smx smy]
  const fit = (ts) => {
    let spp = 0, n = 0, smp = 0, smx = 0, smy = 0, sx = 0, sy = 0;
    for (const t of ts) { spp += t.px * t.px + t.py * t.py; sx += t.px; sy += t.py; smp += t.mx * t.px + t.my * t.py; smx += t.mx; smy += t.my; n++; }
    const det = spp * n - sx * sx - sy * sy;
    if (Math.abs(det) < 1e-6) return null;
    const a = (smp * n - sx * smx - sy * smy) / det;
    return { a, dx: (smx - a * sx) / n, dy: (smy - a * sy) / n };
  };
  let a = k0 - 1, dx = dx0, dy = dy0, use = good, grid = false, spreadPx = Infinity;
  let f = spread(good) ? fit(good) : null;
  if (f) {
    // then without the tile the fit leaves furthest out, one at a time while any is more than 0.75 px out and four or
    // more remain: a part of the demo that moves by itself (a button's hover lift, a transition) is not the frame
    const off = (f, t) => Math.hypot(f.a * t.px + f.dx - t.mx, f.a * t.py + f.dy - t.my);
    for (;;) {
      const worst = use.reduce((w, t) => (off(f, t) > off(f, w) ? t : w), use[0]);
      if (off(f, worst) <= 0.75 || use.length <= 4) break;
      const rest = use.filter((t) => t !== worst), g = spread(rest) ? fit(rest) : null;
      if (!g) break;
      f = g; use = rest;
    }
    ({ a, dx, dy } = f);
    grid = true;
    spreadPx = Math.max(...use.map((t) => off(f, t)));
  } else {
    // too few tiles to go by (a soft image): the whole frame at full size, scale to 0.0005 and shift to a quarter
    // pixel around the first search
    let best2 = [-2, k0, dx0, dy0];
    for (let k = k0 - 0.005; k <= k0 + 0.00501; k += 0.0005) for (let y = dy0 - 2; y <= dy0 + 2; y += 0.25) for (let x = dx0 - 2; x <= dx0 + 2; x += 0.25) {
      const sc = ncc(LF, PF, w0, h0, k, x, y, mf, w0 - mf, mf, h0 - mf);
      if (sc > best2[0]) best2 = [sc, k, x, y];
    }
    [, a, dx, dy] = best2; a -= 1;
  }
  const k = 1 + a;
  // how far the farthest point of the frame moves: the worst corner
  const move = Math.max(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => Math.hypot(a * sx * w0 / 2 + dx, a * sy * h0 / 2 + dy)));
  let diff = 0;
  for (let i = 0; i < livePng.data.length; i += 4) diff += Math.abs(livePng.data[i] - posterPng.data[i]) + Math.abs(livePng.data[i + 1] - posterPng.data[i + 1]) + Math.abs(livePng.data[i + 2] - posterPng.data[i + 2]);
  diff /= (livePng.data.length / 4) * 3;
  // a shift or scale at the edge of the first search is a jump at least that big
  const edge = Math.abs(k0 - 1) > 0.099 || Math.abs(hx) >= 6 || Math.abs(hy) >= 6;
  // What changed, tile by tile (6 x 6), after a 1.5 px blur of both: a part of the picture that changed (a headline,
  // a flash, a sheet's edge) shows here even when the frame as a whole lines up; the blur leaves out how the two
  // drew the same edges (antialiasing, a fine dot pattern sampled on another grid), which is not a change a visitor
  // sees. Its blind spot: a one-pixel line that comes or goes changes a tile by less than that noise.
  const soft = (png) => { const ch = [0, 1, 2].map((c) => { let g = new Float32Array(w0 * h0); for (let i = 0; i < g.length; i++) g[i] = png.data[i * 4 + c]; g = blur(blur(g, w0, h0), w0, h0); return g; }); return ch; };
  const sl = soft(livePng), sp = soft(posterPng), G = 6;
  let tileDiff = 0;
  for (let ty = 0; ty < G; ty++) for (let tx = 0; tx < G; tx++) {
    const x0 = Math.floor((w0 * tx) / G), x1 = Math.floor((w0 * (tx + 1)) / G), y0 = Math.floor((h0 * ty) / G), y1 = Math.floor((h0 * (ty + 1)) / G);
    let sum = 0, n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w0 + x; for (let c = 0; c < 3; c++) sum += Math.abs(sl[c][i] - sp[c][i]); n += 3; }
    tileDiff = Math.max(tileDiff, sum / n);
  }
  return { k: +k.toFixed(4), dx: +dx.toFixed(2), dy: +dy.toFixed(2), move: edge ? Infinity : +move.toFixed(2), diff: +diff.toFixed(2), tileDiff: +tileDiff.toFixed(2), score: +best[0].toFixed(3), tiles: use.length, grid, spread: +spreadPx.toFixed(2) };
}

// ---- capture
// The poster brought back on top of its own view, in place, for the second shot (the live layer hidden).
const FORCE = `.fxv[data-cmp=poster] .fxv-poster{opacity:1!important;transition:none!important}.fxv[data-cmp=poster] .fxv-live{opacity:0!important}
.card .play,.card .badge{visibility:hidden!important}.card .preview::after{box-shadow:none!important}header.nav{visibility:hidden!important}`;
// Before the page's own scripts: hold every view on its first shown frame, and bring the FORCE rules in.
const prepare = (ctx) => ctx.addInitScript((css) => {
  window.__isomerHold = true;
  if (window.top === window) addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); });
}, FORCE);
// Wait until a view shows its live layer (held on its first shown frame), or its engine reported it cannot.
const shown = (el, ms = LIVE_MS) => el.evaluate((e, ms) => new Promise((done) => { const t0 = performance.now(); const f = () => (e.hasAttribute('data-live') ? done('live') : e.hasAttribute('data-fx-failed') ? done(`failed: ${e.getAttribute('data-fx-failed')}`) : performance.now() - t0 > ms ? done('not shown') : requestAnimationFrame(f)); f(); }), ms);
const layers = (el) => el.evaluate((e) => { const l = e.querySelector(':scope > .fxv-live'), p = e.querySelector(':scope > .fxv-poster'); const op = (x) => (x ? Number(getComputedStyle(x).opacity) : null); const bg = p ? getComputedStyle(p).backgroundImage : 'none'; return { live: op(l), poster: op(p), hasPoster: !!p && bg !== 'none', posterOnTop: !!p && !!l && Number(getComputedStyle(p).zIndex) > (Number(getComputedStyle(l).zIndex) || 0), content: !!l?.querySelector('iframe, canvas') }; });
const shoot = async (page, el) => {
  // anything fixed or sticky outside the view (the site's header slides in and out with the scroll) out of the shots:
  // by opacity, which a child cannot undo (the header sets its own visibility when it slides in), and again just
  // before each shot, for anything that became fixed or sticky with the scroll
  const hide = () => el.evaluate((v) => { for (const e of document.querySelectorAll('body *')) { if (e.contains(v) || v.contains(e)) continue; const p = getComputedStyle(e).position; if (p === 'fixed' || p === 'sticky') { e.style.setProperty('opacity', '0', 'important'); e.style.setProperty('transition', 'none', 'important'); e.style.setProperty('animation', 'none', 'important'); } } });
  await hide();
  await page.waitForTimeout(250);
  // what is on the screen there, composited as the visitor sees it (an element shot draws a clipped frame its own way)
  // (in the middle of the screen, clear of the site's header; one taller than the screen from its top)
  await el.evaluate((e) => { const r = e.getBoundingClientRect(); e.scrollIntoView({ block: r.height > innerHeight * 0.8 ? 'start' : 'center' }); });
  await page.waitForTimeout(300);
  await hide();
  const r = await el.evaluate((e) => { const b = e.getBoundingClientRect(); return { x: Math.max(0, b.left), y: Math.max(0, b.top), width: Math.min(innerWidth, b.right) - Math.max(0, b.left), height: Math.min(innerHeight, b.bottom) - Math.max(0, b.top) }; });
  const live = PNG.sync.read(await page.screenshot({ clip: r, scale: SCALE }));
  // (the held first frame again, 400 ms on: whether it is a settled, still picture, for STABLE_PX)
  await page.waitForTimeout(400);
  const live2 = PNG.sync.read(await page.screenshot({ clip: r, scale: SCALE }));
  // the demo's text lines, in the shot's pixels: their layout boxes on the page, through the frame's scale
  const lines = await el.evaluate((e, r) => {
    const f = e.querySelector('iframe'), out = [];
    let d; try { d = f?.contentDocument; } catch { return out; }
    if (!d?.body) return out;
    const fr = f.getBoundingClientRect(), k = fr.width / (f.contentWindow.innerWidth || fr.width);
    const w = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) {
      if (!n.textContent.trim()) continue;
      // visible text only: not hidden, not at opacity 0 anywhere up its parents, not a transparent colour
      let seen = true;
      for (let e = n.parentElement; e; e = e.parentElement) { const cs = f.contentWindow.getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) { seen = false; break; } }
      const col = n.parentElement && f.contentWindow.getComputedStyle(n.parentElement).color;
      if (!seen || /rgba\([^)]*,\s*0(\.0+)?\)$/.test(col ?? '') || col === 'transparent') continue;
      const g = d.createRange(); g.selectNodeContents(n);
      for (const b of g.getClientRects()) if (b.width > 0 && b.height > 0) out.push([fr.left + b.left * k - r.x, fr.top + b.top * k - r.y, fr.left + b.right * k - r.x, fr.top + b.bottom * k - r.y]);
    }
    return out;
  }, r).catch(() => []);
  // the live layer taken away for one shot: if that changes nothing, the live layer was not what was on screen (a poster
  // kept on top, the live layer at opacity 0: the two shots below would be one picture and pass). The view's own
  // background (its blurred placeholder, near the picture for a smooth effect) is a flat magenta for that shot.
  await el.evaluate((e) => { const l = e.querySelector(':scope > .fxv-live'); l.style.setProperty('visibility', 'hidden', 'important'); e.style.setProperty('background', '#f0f', 'important'); });
  await page.evaluate(() => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d))));
  const away = PNG.sync.read(await page.screenshot({ clip: r, scale: SCALE }));
  await el.evaluate((e) => { e.querySelector(':scope > .fxv-live').style.removeProperty('visibility'); e.style.removeProperty('background'); });
  let onScreen = 0;
  for (let i = 0; i < live.data.length; i += 4) if (Math.abs(live.data[i] - away.data[i]) > 24 || Math.abs(live.data[i + 1] - away.data[i + 1]) > 24 || Math.abs(live.data[i + 2] - away.data[i + 2]) > 24) onScreen++;
  await el.evaluate((e) => e.setAttribute('data-cmp', 'poster'));
  await page.waitForTimeout(250);
  await hide();
  const poster = PNG.sync.read(await page.screenshot({ clip: r, scale: SCALE }));
  await el.evaluate((e) => e.removeAttribute('data-cmp'));
  // only what is inside the view's rounded clip counts (the phone screen's corners: outside them is the phone's body)
  const clip = await el.evaluate((e, r) => { for (let a = e; a; a = a.parentElement) { const cs = getComputedStyle(a); const rad = parseFloat(cs.borderTopLeftRadius); if (rad > 0 && cs.overflow !== 'visible') { const b = a.getBoundingClientRect(); return { x: b.left - r.x, y: b.top - r.y, w: b.width, h: b.height, rad }; } } return null; }, r);
  if (clip && SCALE === 'css') for (let y = 0; y < live.height; y++) for (let x = 0; x < live.width; x++) {
    const cx = Math.min(Math.max(x + 0.5, clip.x + clip.rad), clip.x + clip.w - clip.rad), cy = Math.min(Math.max(y + 0.5, clip.y + clip.rad), clip.y + clip.h - clip.rad);
    if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > clip.rad - 1) { const i = (y * live.width + x) * 4; for (let c = 0; c < 4; c++) live.data[i + c] = poster.data[i + c]; }
  }
  return { live, live2, poster, onScreen, lines };
};
// At least this many pixels change (by more than 24 levels) when the live layer is taken away: it is on screen.
const ON_SCREEN_PX = 200;
// Both pictures with the boxes of the demo's visible text, widened by TEXT_SNAP_PX above and below, filled from live (so
// they are equal there and count for nothing). Returns the masked poster and how much of the picture was left out.
function maskText(live, poster, lines) {
  const W = live.width, H = live.height, out = new PNG({ width: W, height: H });
  poster.data.copy(out.data);
  const masked = new Uint8Array(W * H);
  for (const [l, t, rr, bb] of lines) {
    const x0 = Math.max(0, Math.floor(l)), x1 = Math.min(W, Math.ceil(rr)), y0 = Math.max(0, Math.floor(t - TEXT_SNAP_PX)), y1 = Math.min(H, Math.ceil(bb + TEXT_SNAP_PX));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; masked[y * W + x] = 1; for (let c = 0; c < 4; c++) out.data[i + c] = live.data[i + c]; }
  }
  let n = 0; for (const m of masked) n += m;
  return { poster: out, share: n / (W * H), mask: masked };
}

let passed = 0, failed = 0;
const fails = [], results = [], snapAllowed = [], stableAllowed = [];
const fail = (what) => { failed++; fails.push(what); };
const judge = (browser, where, name, shots, lim = {}) => {
  const r = register(shots.live, shots.poster);
  const L = { move: MOVE_PX, tile: TILE_DIFF, ...lim };
  const covered = shots.onScreen !== undefined && shots.onScreen < ON_SCREEN_PX;
  let ok = r.move <= L.move && r.tileDiff <= L.tile && !covered;
  // a sub-pixel estimate over MOVE_PX on stable artwork (STABLE_PX), and only that
  let stable = null;
  const stableOk = (q) => q.grid && q.tiles >= STABLE_TILES && q.spread <= STABLE_SPREAD_PX && q.tileDiff <= STABLE_TILE_DIFF && q.move <= STABLE_PX;
  const settled = () => { if (stable === null) { const q = shots.live2 ? register(shots.live2, shots.live) : null; stable = !!q && q.move <= 0.25 && q.tileDiff <= 1; } return stable; };
  if (!ok && !covered && !lim.noStable && !NO_STABLE.has(name) && r.move > L.move && stableOk(r) && settled()) { ok = true; stableAllowed.push(`${name} (${where}, ${browser}): moves ${r.move} px, a sub-pixel estimate on stable artwork (${r.tiles} tiles within ${r.spread} px, worst tile ${r.tileDiff})`); }
  // WebKit's text snapping, and only that (TEXT_SNAP_PX)
  let snapped = null;
  if (!ok && !covered && browser === 'webkit' && shots.lines?.length && !lim.noSnap) {
    const s = maskText(shots.live, shots.poster, shots.lines);
    const r2 = register(shots.live, s.poster, s.mask);
    snapped = { share: +s.share.toFixed(3), move: r2.move, tileDiff: r2.tileDiff, diff: r2.diff };
    if (r2.move <= L.move && r2.tileDiff <= L.tile) { ok = true; snapAllowed.push(`${name} (${where}): passes with its text boxes left out (${(s.share * 100).toFixed(1)}% of the view)`); }
    else if (!lim.noStable && !NO_STABLE.has(name) && r2.move > L.move && stableOk(r2) && settled()) { ok = true; stableAllowed.push(`${name} (${where}, ${browser}): with its text boxes left out moves ${r2.move} px, a sub-pixel estimate on stable artwork (${r2.tiles} tiles within ${r2.spread} px, worst tile ${r2.tileDiff})`); }
  }
  if (ok) passed++;
  else if (covered) fail(`${name} (${where}, ${browser}): its live layer is not what is on screen (taking it away changed ${shots.onScreen} pixels): the comparison would be the poster against itself`);
  else fail(`${name} (${where}, ${browser}): moves ${r.move} px (scale ${r.k}, shift ${r.dx}, ${r.dy}), changed ${r.tileDiff} in its worst tile (whole view ${r.diff})${snapped ? `; with its text boxes left out (${(snapped.share * 100).toFixed(1)}%) still moves ${snapped.move} px, changed ${snapped.tileDiff}` : ''}`);
  if (!ok && process.env.SHOTS) {
    mkdirSync(process.env.SHOTS, { recursive: true });
    const tag = `${name}-${where.replace(/\W+/g, '-')}-${browser}`;
    for (const m of ['poster', 'live']) writeFileSync(join(process.env.SHOTS, `${tag}-${m}.png`), PNG.sync.write(shots[m]));
  }
  results.push({ name, where, browser, ...r, onScreen: shots.onScreen, snapped, stable, ok });
  return ok;
};
// 1920x1080: the wide layout (globals.css, wide screens), its larger cards and stage.
const VIEWS = [[1440, 900], [390, 844], [1920, 1080]];
const only = process.env.ONLY;

async function catalogue(browser, bname, [W, H], opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await prepare(ctx);
  if (opts.route) await opts.route(ctx);
  const page = await ctx.newPage();
  await page.goto(base + '/effects', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const out = [];
  for (const name of opts.names ?? names) {
    const el = page.locator(`.card .fxv[data-fx="${name}"]`).first();
    if (!(await el.count())) continue;
    const where = `catalogue ${W}x${H}`;
    await el.evaluate((x) => x.scrollIntoView({ block: 'center' }));
    await page.mouse.move(0, 0);
    // never played: its poster, and nothing of its live layer
    await page.waitForTimeout(600);
    const before = await layers(el);
    if (!before.hasPoster) { fail(`${name} (${where}, ${bname}): no poster (a cold visit shows an empty card)`); continue; }
    // (its poster opaque and on top; a card not played has nothing in its live layer at all: no demo page, no canvas)
    if (before.poster < 0.99 || !before.posterOnTop || before.content) { fail(`${name} (${where}, ${bname}): before it plays it does not show its poster alone (poster ${before.poster}, on top ${before.posterOnTop}, live layer content ${before.content})`); continue; }
    passed++;
    // played: the pointer on it, held on its first shown frame, and kept on it for the shots (a card the pointer
    // leaves stops at once, its poster back)
    const box = await el.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
    const s = await shown(el);
    if (s !== 'live') { await page.mouse.move(0, 0); fail(`${name} (${where}, ${bname}): ${s}`); continue; }
    out.push(judge(bname, where, name, await shoot(page, el), opts.lim) ? null : name);
    await page.mouse.move(0, 0);
  }
  await ctx.close();
  return out.filter(Boolean);
}

async function pages(browser, bname, [W, H]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await prepare(ctx);
  for (const name of names) {
    const page = await ctx.newPage();
    await page.goto(`${base}/effects/${name}`, { waitUntil: 'commit' });
    for (const [slot, sel] of [['browser frame', '.browser-view .fxv'], ['phone frame', '.phone-screen .fxv']]) {
      const el = page.locator(sel).first();
      const where = `${slot} ${W}x${H}`;
      try { await el.waitFor({ timeout: 15000 }); } catch { fail(`${name} (${where}, ${bname}): no view`); continue; }
      await el.evaluate((x) => x.scrollIntoView({ block: 'center' }));
      if (!(await layers(el)).hasPoster) { fail(`${name} (${where}, ${bname}): no poster (a cold visit shows it empty)`); continue; }
      const s = await shown(el);
      if (s !== 'live') { fail(`${name} (${where}, ${bname}): ${s}`); continue; }
      judge(bname, where, name, await shoot(page, el));
    }
    await page.close();
  }
  await ctx.close();
}

async function home(browser, bname, [W, H]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await prepare(ctx);
  const page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'load' });
  // each view in page order, brought on screen as a visitor scrolling down meets it (in the middle of the screen; one
  // taller than the screen from its top). Stepping a screen at a time skipped one taller than the step's window.
  const total = await page.locator('.fxv[data-fx]').count();
  let judged = 0;
  for (let i = 0; i < total; i++) {
    const el = page.locator('.fxv[data-fx]').nth(i);
    await el.evaluate((e) => { const r = e.getBoundingClientRect(); e.scrollIntoView({ block: r.height > innerHeight * 0.8 ? 'start' : 'center' }); });
    await page.waitForTimeout(300);
    const name = `${await el.getAttribute('data-fx')}#${i}`;
    const where = `home ${W}x${H}`;
    const vis = await el.evaluate((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    if (!vis) { fail(`${name} (${where}, ${bname}): not laid out (no size)`); continue; }
    judged++;
    if (!(await layers(el)).hasPoster) { fail(`${name} (${where}, ${bname}): no poster (a cold visit shows it empty)`); continue; }
    const s = await shown(el);
    if (s !== 'live') { fail(`${name} (${where}, ${bname}): ${s}`); continue; }
    judge(bname, where, name, await shoot(page, el));
  }
  if (judged !== total) fail(`home ${W}x${H}, ${bname}: ${total - judged} of ${total} views not judged`); else passed++;
  await ctx.close();
}

// The phone frame copies the browser frame's page; its own layout must still be its own. Each effect page with its
// clock fixed at a moment T (?t=, 3 s past the poster moment: every view, and every demo's own clock, at T); the phone
// frame against the demo laid out alone at the phone's size (/capture, 402 x 793 (PHONE_SHAPE), laid out at exactly
// that size as the phone frame is), its clock fixed at the same moment. (Played for 3 s on each side instead, the two
// could sit at different moments of a loop: Stencil at its loop's start in one, with its stamp in the other.)
const PLAY_S = 3;
async function phones(browser, bname, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  if (opts.route) await opts.route(ctx);
  const bad = [];
  for (const name of opts.names ?? names) {
    const page = await ctx.newPage();
    const T = (byName.get(name)?.posterT ?? 2) + PLAY_S;
    await page.goto(`${base}/effects/${name}?t=${T}`, { waitUntil: 'commit' });
    const ph = page.locator('.phone-screen .fxv').first();
    try { await ph.waitFor({ timeout: 15000 }); await ph.evaluate((x) => x.scrollIntoView({ block: 'center' })); } catch { fail(`${name} (phone against its own layout, ${bname}): no phone frame`); bad.push(name); await page.close(); continue; }
    const shown = await page.waitForFunction(() => document.querySelector('.phone-screen .fxv')?.hasAttribute('data-live'), null, { timeout: 15000 }).then(() => true, () => false);
    if (!shown) { fail(`${name} (phone against its own layout, ${bname}): not shown`); bad.push(name); await page.close(); continue; }
    // (the phone shows the browser frame's moment: T plus that view's offset)
    const offset = await page.evaluate(() => window.IsomerFx.views.find((v) => !v.parent && !v.mirror && v.box?.closest?.('.browser-view'))?.offset ?? 0);
    await page.waitForTimeout(600);
    // the phone's own hardware (its island and home bar) is not the page: out of the shot
    await page.evaluate(() => { for (const e of document.querySelectorAll('.island, .home-ind')) e.style.setProperty('visibility', 'hidden', 'important'); });
    const mirror = PNG.sync.read(await ph.screenshot({ scale: 'css' }));
    const rad = await ph.evaluate((e) => parseFloat(getComputedStyle(e.closest('.phone-screen')).borderTopLeftRadius) || 0);
    const box = await ph.boundingBox();
    // its own layout: the demo alone, PHONE_SHAPE (402 x 793), at the phone frame's size on screen
    // (a context of its own, sized from the start: in WebKit a second page in the same context, resized, laid out
    // wider, and often got no animation frames behind the first)
    const ownCtx = await browser.newContext({ viewport: { width: PHONE_SHAPE.width, height: PHONE_SHAPE.height }, deviceScaleFactor: 2 });
    const own = await ownCtx.newPage();
    await own.bringToFront();
    await own.goto(`${base}/capture?fx=${name}&w=${PHONE_SHAPE.width}&h=${PHONE_SHAPE.height}&dpr=2&fixed=1&offset=${offset}&t=${T}`, { waitUntil: 'load' });
    const ot = await own.waitForFunction(() => document.querySelector('#capture .fxv')?.hasAttribute('data-live'), null, { timeout: 15000 }).then(() => true, () => null);
    await own.waitForTimeout(600);
    let ref = ot === null ? null : PNG.sync.read(await own.locator('#capture').screenshot({ scale: 'css' }));
    await ownCtx.close();
    if (!ref) { fail(`${name} (phone against its own layout, ${bname}): its own layout did not play`); bad.push(name); await page.close(); continue; }
    // the phone frame's size on screen: its own layout resampled to it
    ref = resample(ref, mirror.width, mirror.height);
    // outside the screen's rounded corners is the phone's body, not the page: the same in both
    if (rad > 0) for (let y = 0; y < mirror.height; y++) for (let x = 0; x < mirror.width; x++) {
      const cx = Math.min(Math.max(x + 0.5, rad), mirror.width - rad), cy = Math.min(Math.max(y + 0.5, rad), mirror.height - rad);
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > rad - 1) { const i = (y * mirror.width + x) * 4; for (let c = 0; c < 4; c++) mirror.data[i + c] = ref.data[i + c]; }
    }
    const ok = judge(bname, 'phone against its own layout', name, { live: mirror, poster: ref }, { move: 2, tile: 12 });
    if (!ok) bad.push(name);
    await page.close();
  }
  await ctx.close();
  return bad;
}
// Bilinear resample of a PNG to w x h.
function resample(png, w, h) {
  const out = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = ((x + 0.5) * png.width) / w - 0.5, sy = ((y + 0.5) * png.height) / h - 0.5;
    const x0 = Math.max(0, Math.floor(sx)), y0 = Math.max(0, Math.floor(sy)), x1 = Math.min(png.width - 1, x0 + 1), y1 = Math.min(png.height - 1, y0 + 1);
    const fx = Math.min(1, Math.max(0, sx - x0)), fy = Math.min(1, Math.max(0, sy - y0));
    for (let c = 0; c < 4; c++) {
      const g = (xx, yy) => png.data[(yy * png.width + xx) * 4 + c];
      out.data[(y * w + x) * 4 + c] = (g(x0, y0) * (1 - fx) + g(x1, y0) * fx) * (1 - fy) + (g(x0, y1) * (1 - fx) + g(x1, y1) * fx) * fy;
    }
  }
  return out;
}

for (const bname of (process.env.BROWSERS ?? 'chromium,webkit').split(',')) {
  const browser = await (bname === 'chromium' ? chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] }) : webkit.launch());
  for (const v of VIEWS) {
    if (!only || only === 'catalog') await catalogue(browser, bname, v);
    if (!only || only === 'pages') await pages(browser, bname, v);
    if (!only || only === 'home') await home(browser, bname, v);
  }
  if (!only || only === 'phone') await phones(browser, bname);
  if (!only || only === 'control') {
    const before = [passed, failed, fails.length, snapAllowed.length, stableAllowed.length];
    // a poster moved by 2 px; a poster from another effect: each must fail on exactly that card
    const moved = await catalogue(browser, bname, VIEWS[0], { names: ['ember', 'bulbs'], route: (ctx) => ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.fxv[data-fx=ember] .fxv-poster{translate:2px 0}'; document.head.append(s); })) });
    const other = await catalogue(browser, bname, VIEWS[0], { names: ['glasscast', 'bulbs'], route: (ctx) => ctx.route(/\/posters\/glasscast-/, async (r) => r.fulfill({ response: await ctx.request.get(r.request().url().replace('glasscast-', 'oxide-')) })) });
    // a phone frame laid out at the browser frame's size (the old mirror's fault: Origami, Glitter, Crackle)
    const phone = await phones(browser, bname, { names: ['shimmer', 'glasscast'], route: (ctx) => ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { if (window.top !== window) return; const s = document.createElement('style'); s.textContent = '.phone-screen .fxv .demo-scale{width:1245px!important;height:780px!important}'; document.head.append(s); })) });
    // a card covered for good: its poster kept on top, its live layer at opacity 0 (the engine untouched)
    const masked = await catalogue(browser, bname, VIEWS[0], { names: ['bulbs', 'ember'], route: (ctx) => ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { if (window.top !== window) return; const s = document.createElement('style'); s.textContent = '.card .fxv[data-fx=bulbs] .fxv-poster{opacity:1!important;transition:none!important}.card .fxv[data-fx=bulbs] .fxv-live{opacity:0!important}'; document.head.append(s); })) });
    // Swing's old phone fault: its phone frame's sign at the browser frame's fitting scale (clipped)
    const swing = await phones(browser, bname, { names: ['swing', 'glasscast'], route: (ctx) => ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { if (window.top === window || !window.frameElement?.closest('.phone-screen')) return; const s = document.createElement('style'); s.textContent = '.sw-rig{--fit:1.45!important}'; document.head.append(s); })) });
    // WebKit's text-snap allowance, and no more: the demo's text moved down in live by 4 px (beyond it) must fail, on
    // Ember's card
    const textShift = (px) => (ctx) => ctx.addInitScript((px) => { if (window.top === window) return; const f = () => { for (const e of document.body?.querySelectorAll('*') ?? []) if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) e.style.setProperty('translate', `0 ${px}px`, 'important'); requestAnimationFrame(f); }; addEventListener('DOMContentLoaded', () => requestAnimationFrame(f)); }, px);
    const snap4 = bname === 'webkit' ? await catalogue(browser, bname, VIEWS[0], { names: ['ember'], route: textShift(4) }) : null;
    // Bulbs' whole live layer moved down 2 px, with a large run of text at opacity 0 laid over its demo
    const bg2 = (ctx) => ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => {
      if (window.top === window) { const st = document.createElement('style'); st.textContent = '.card .fxv[data-fx=bulbs] .fxv-live{translate:0 2px}'; document.head.append(st); return; }
      if (!window.frameElement?.closest('.card [data-fx=bulbs]')) return;
      const sp = document.createElement('span'); sp.textContent = 'MMMMMMMMMMMM MMMMMMMMMMMM MMMMMMMMMMMM'; sp.style.cssText = 'position:absolute;inset:0;font-size:220px;line-height:1;opacity:0;pointer-events:none;z-index:9'; document.body.append(sp);
    }));
    const textBg = bname === 'webkit' ? await catalogue(browser, bname, VIEWS[0], { names: ['bulbs', 'ember'], route: bg2 }) : null;
    [passed, failed] = before; fails.length = before[2]; snapAllowed.length = before[3]; stableAllowed.length = before[4];
    const ok = (c, what) => { if (c) passed++; else fail(`control: ${what}`); console.log(`${c ? 'ok  ' : 'FAIL'} ${bname}: control: ${what}`); };
    ok(moved.join() === 'ember', `a poster moved by 2 px fails on exactly that card (failed: ${moved.join(', ') || 'none'})`);
    ok(other.join() === 'glasscast', `a poster from another effect fails on exactly that card (failed: ${other.join(', ') || 'none'})`);
    ok(phone.slice().sort().join() === 'glasscast,shimmer', `a phone frame laid out at the browser frame's size fails on both (failed: ${phone.join(', ') || 'none'})`);
    ok(masked.join() === 'bulbs', `a card covered for good (poster on top, live layer at opacity 0) fails on exactly that card (failed: ${masked.join(', ') || 'none'})`);
    ok(swing.join() === 'swing', `Swing's phone sign at the browser frame's fitting scale (its old clipping) fails on exactly Swing (failed: ${swing.join(', ') || 'none'})`);
    if (bname === 'webkit') {
      ok(snap4.join() === 'ember', `the demo's text moved down 4 px in live (beyond the ${TEXT_SNAP_PX} px text snap) fails on Ember's card (failed: ${snap4.join(', ') || 'none'})`);
      ok(textBg.join() === 'bulbs', `the whole live layer moved 2 px under a large invisible run of text fails on exactly Bulbs' card (failed: ${textBg.join(', ') || 'none'})`);
    }
  }
  await browser.close();
}
server.close();
if (snapAllowed.length) console.log(`WebKit text allowance used (each visible text box, widened ${TEXT_SNAP_PX} px above and below, left out; everything else as in Chromium): ${snapAllowed.length} views\n  ${snapAllowed.join('\n  ')}`);
if (stableAllowed.length) console.log(`Stable-artwork allowance used (up to ${STABLE_PX} px on the grid comparison, the held frame unchanged 400 ms on): ${stableAllowed.length} views\n  ${stableAllowed.join('\n  ')}`);
for (const f of fails) console.log(`FAIL ${f}`);
if ((process.env.BROWSERS ?? 'chromium,webkit').split(',').includes('webkit')) {
  console.log('Note: WebKit catalogue numbers vary by up to about 0.75 px with run order (WebKit\'s high-quality shrink of a poster depends on what it drew before); only the full-order run is the verdict.');
  if (process.env.NAMES || process.env.ONLY) console.log('This was not the full-order run (NAMES or ONLY set): a probe, not the verdict.');
}
console.log(`${passed} passed, ${failed} failed`);
if (process.env.JSON) writeFileSync(process.env.JSON, JSON.stringify(results, null, 1));
process.exitCode = failed ? 1 : 0;
