// After a build: what is on the screen, compared with what should be. In Chromium (graphics card) and WebKit
// (Playwright build), at 1440x900, 1536x864 and 1728x972 (the wide layout still growing), 1920x1080 (the wide layout:
// larger cards and stage) and 390x844:
//   the catalogue at rest: each card's region of the screen matches its own still picture (its poster file, drawn
//     alone at the card's size, and the file its own): a blank card, a picture covered or missing all fail (a poster
//     whose content is another effect's is poster-check's: it compares each poster with its own effect's first frame);
//   a card played: with the page's clock fixed at a moment T (?t=, every view drawn at T), the card's region matches
//     the same effect drawn alone at T at the card's layout size (/capture, kept in .capture/), scaled and cropped as
//     the card shows it; T is chosen where the effect itself differs from its still picture, so a frozen picture, a
//     canvas clipped away, a cover or another effect all fail; and it must differ from its still picture about as much as
//     the effect at T does (a frozen picture does not). Effects that hardly change by themselves between their poster
//     moment and T (input-driven ones, slow ones) cannot be told from a frozen picture this way: they are listed;
//   after the visitor leaves it: its region matches its still picture again; played again, it matches again (a card
//     must come back, not only go once);
//   every effect page: its browser frame and phone frame at T match the effect drawn alone at their layout sizes.
// Played cards and page frames must also be nearer the effect than the same page with every canvas hidden, where the
// effect's drawing shows: a faint effect clipped away fails too.
// Compared at a quarter of the shot's size (a box filter: a pixel of rounding or a text edge drawn another way is not
// a different picture), as the mean difference per channel over the whole region and in its worst tile of 6 x 6.
// Controls, each failing on exactly the view it breaks: a frozen picture with a blinking square over a playing card; every
// demo canvas clipped away (clip-path inset 50%); a card covered for good; a card that never comes back after its first
// play; a card's canvas clipped away.
// In WebKit: the demo's text moved 4 px on a card (the text allowance must not hide it).
//   node scripts/screen-check.mjs   ONLY=rest|play|pages|control   BROWSERS=webkit   NAMES=a,b
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(site, '..', '..');
const OUT = join(site, 'out'), CAP = join(site, '.capture');
const { chromium, webkit } = createRequire(join(repo, 'packages', 'checker', 'web', 'package.json'))('playwright');
const { PNG } = createRequire(join(repo, 'packages', 'checker', 'score', 'package.json'))('pngjs');
const generated = JSON.parse(readFileSync(join(site, 'src', 'generated', 'site.json'), 'utf8'));
const all = (generated.effects ?? generated);
const names = all.map((e) => e.name).filter((n) => !process.env.NAMES || process.env.NAMES.split(',').includes(n));
const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
const server = createServer((rq, res) => {
  const p = normalize(decodeURIComponent(new URL(rq.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const f = [OUT, CAP].flatMap((d) => [join(d, p), join(d, p + '.html'), join(d, p, 'index.html')]).find((x) => existsSync(x) && statSync(x).isFile());
  if (p === '/__blank') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><html><head></head><body></body></html>'); return; }
  if (!f) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
let passed = 0, failed = 0, on = '';
const check = (ok, what, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${on}: ${what}${detail ? `  (${detail})` : ''}`); return ok; };
// 1536 and 1728: in-between widths of the wide layout, where its sizes are still growing, on the effects a resampled
// demo shows on most (a pattern at the pixel's own scale, fine grain or thin lines, and two of the text effects); the
// others are seen at 1440, 1920 and 390. WIDTHS=1500,1600 runs only the widths given, every effect at each (a width not
// listed here at 16:9).
const FINE = ['halftone', 'aurora', 'grainient', 'frost', 'terrazzo', 'glitter', 'lightleak', 'ember', 'silk', 'shallows', 'typewriter', 'stencil'];
const STANDARD = [{ width: 1440, height: 900 }, { width: 1536, height: 864, names: FINE }, { width: 1728, height: 972, names: FINE }, { width: 1920, height: 1080 }, { width: 390, height: 844 }];
const VIEWS = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number).map((w) => ({ width: w, height: STANDARD.find((v) => v.width === w)?.height ?? Math.round(w * 0.5625) })) : STANDARD;
const LIVE_MS = 8000;
// Limits, per channel (0 to 255), at a quarter size: the same picture drawn twice (poster against itself, an effect
// against itself drawn alone) measures under 4 mean and 9 in its worst tile; another moment of a moving effect, or a
// frozen picture over it, measures well over.
const SAME_MEAN = 8, SAME_TILE = 18;
// A played card is the effect at T, not a frozen picture: it differs from its own still picture at least AWAY times as
// much as the effect at T does (a frozen picture differs by nothing). Where the effect at T is itself within NOT_TOLD of
// its still picture, the two cannot be told apart on screen (listed).
const AWAY = 0.6, NOT_TOLD = 2.5;
// T: where an effect differs from its still picture by at least this much (mean, quarter size)
const MOVED = 6, MOVED_TILE = 20;
const moved = (r) => r.mean >= MOVED || r.tile >= MOVED_TILE;

// ---- pictures
const read = (buf) => PNG.sync.read(buf);
// a quarter-size box filter of a region [x0, y0, w, h] of a picture
const SCALE = Number(process.env.SCALE_K ?? 2);
const quarter = (png, [x0, y0, w, h] = [0, 0, png.width, png.height], K = SCALE) => {
  const W = Math.floor(w / K), H = Math.floor(h / K), out = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    let s = 0; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) s += png.data[((y0 + y * K + j) * png.width + (x0 + x * K + i)) * 4 + c];
    out[(y * W + x) * 3 + c] = s / (K * K);
  }
  return { W, H, d: out };
};
const compare = (a, b) => {
  if (a.W !== b.W || a.H !== b.H) return { mean: Infinity, tile: Infinity };
  let s = 0, n = 0, tile = 0; const G = 6;
  for (let i = 0; i < a.d.length; i++) { s += Math.abs(a.d[i] - b.d[i]); n++; }
  for (let ty = 0; ty < G; ty++) for (let tx = 0; tx < G; tx++) {
    let t = 0, m = 0;
    for (let y = Math.floor(a.H * ty / G); y < Math.floor(a.H * (ty + 1) / G); y++) for (let x = Math.floor(a.W * tx / G); x < Math.floor(a.W * (tx + 1) / G); x++) for (let c = 0; c < 3; c++) { t += Math.abs(a.d[(y * a.W + x) * 3 + c] - b.d[(y * a.W + x) * 3 + c]); m++; }
    if (m) tile = Math.max(tile, t / m);
  }
  return { mean: +(s / n).toFixed(2), tile: +tile.toFixed(2) };
};
const same = (r) => r.mean <= SAME_MEAN && r.tile <= SAME_TILE;
// A frame of a switch as a mix of the still picture P and the effect E, a P + (1 - a) E with a in [0, 1] fitted to it:
// what is left over (a blank frame, another size, another picture) is measured as a difference.
const blendResidual = (R, P, E) => {
  if (R.W !== P.W || R.H !== P.H || R.W !== E.W || R.H !== E.H) return { mean: Infinity, tile: Infinity };
  let num = 0, den = 0;
  for (let i = 0; i < R.d.length; i++) { const pe = P.d[i] - E.d[i]; num += (R.d[i] - E.d[i]) * pe; den += pe * pe; }
  const a = den > 0 ? Math.min(1, Math.max(0, num / den)) : 0;
  const B = { W: R.W, H: R.H, d: new Float32Array(R.d.length) };
  for (let i = 0; i < R.d.length; i++) B.d[i] = a * P.d[i] + (1 - a) * E.d[i];
  return compare(R, B);
};
// A flat picture of a picture's own mean colour.
const flatOf = (Q) => { const m = [0, 0, 0]; for (let i = 0; i < Q.d.length; i++) m[i % 3] += Q.d[i]; const n = Q.d.length / 3; const o = { W: Q.W, H: Q.H, d: new Float32Array(Q.d.length) }; for (let i = 0; i < Q.d.length; i++) o.d[i] = m[i % 3] / n; return o; };
// Where the effect at its poster moment A has structure (it differs from a flat picture F of the still picture's mean
// colour by DRAWN or more, summed over the channels), the share of points where the still picture P is nearer A than F
// is: a blank or flat file is F itself (0); the effect's own poster is near it almost everywhere.
const STILL_NEAR = 0.6;
const nearerThanFlat = (P, A) => {
  const F = flatOf(P); let n = 0, near = 0;
  for (let i = 0; i < A.d.length; i += 3) { let fa = 0, pa = 0; for (let c = 0; c < 3; c++) { fa += Math.abs(F.d[i + c] - A.d[i + c]); pa += Math.abs(P.d[i + c] - A.d[i + c]); } if (fa >= DRAWN) { n++; if (pa < fa) near++; } }
  return { n, share: n ? near / n : 1 };
};
// Every frame while `act` runs, at the page's CSS size: Chromium's own screencast (each frame it made), WebKit by shots
// as fast as they come (about one each 30 to 60 ms: a switch lasting a frame or two can fall between them there).
const filmed = async (page, act) => {
  const frames = [];
  const { width, height } = page.viewportSize();
  if (on === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    cdp.on('Page.screencastFrame', ({ data, sessionId }) => { frames.push(Buffer.from(data, 'base64')); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1, maxWidth: width, maxHeight: height });
    try { await act(); } finally { await cdp.send('Page.stopScreencast').catch(() => {}); await cdp.detach().catch(() => {}); }
  } else {
    let done = false;
    const loop = (async () => { while (!done) { try { frames.push(await page.screenshot({ scale: 'css' })); } catch { break; } } })();
    try { await act(); } finally { done = true; await loop; }
  }
  return frames.map(read).filter((f) => f.width >= width - 1 && f.height >= height - 1);
};
// Drawn there, not missing: where the effect's drawing changes the picture (the effect at T against the same page with
// every canvas hidden: pixels where the two differ by DRAWN or more, summed over the channels), the region on screen
// must be nearer the effect than the bare page: its difference from the effect there at most NEAR of the drawing's own
// (the bare page itself measures 1). A faint effect with its canvas clipped away stays within the fixed limits above,
// but there it is the bare page. Measured at twice the box filter's size (fine lines a little off still count as
// drawn): every effect drawn measures 0.6 or less (Ruler's ticks the most). Fewer than FEW such points: the drawing
// cannot be told on screen at T (listed).
const DRAWN = 30, NEAR = 0.8, FEW = 10;
const coarse = (png) => quarter(png, undefined, SCALE * 2);
const drawnShare = (now, alone, bare) => {
  if (now.W !== alone.W || now.H !== alone.H || bare.W !== alone.W || bare.H !== alone.H) return { n: 0, share: Infinity };
  let n = 0, off = 0, add = 0;
  for (let i = 0; i < alone.d.length; i += 3) {
    let ab = 0, na = 0; for (let c = 0; c < 3; c++) { ab += Math.abs(alone.d[i + c] - bare.d[i + c]); na += Math.abs(now.d[i + c] - alone.d[i + c]); }
    if (ab >= DRAWN) { n++; off += na; add += ab; }
  }
  return { n, share: n ? +(off / add).toFixed(2) : 0 };
};
const drawn = (r) => r.n < FEW || r.share <= NEAR;

// The region of the screen over an element, inset by its rounded corners' radius (the corners are the page's)
const region = async (page, el) => {
  const r = await el.evaluate((e) => { const b = e.getBoundingClientRect(); const rad = Math.ceil(parseFloat(getComputedStyle(e.closest('.preview,.phone-screen,.browser-view') ?? e).borderTopLeftRadius) || 0); return { x: b.left, y: b.top, w: b.width, h: b.height, rad }; });
  const k = Math.min(r.rad, 24);
  return { clip: { x: Math.max(0, r.x + k), y: Math.max(0, r.y + k), width: Math.min(r.w - 2 * k, page.viewportSize().width - r.x - k), height: Math.min(r.h - 2 * k, page.viewportSize().height - r.y - k) }, k, box: r };
};
const shot = async (page, clip) => read(await page.screenshot({ clip, scale: 'css' }));
// WebKit's accepted text snap (TEXT_SNAP_PX, as poster-check): a demo shown scaled snaps its lines of text to other rows
// than the same demo drawn alone. In WebKit only, and only for a view that fails without it, each visible text box of
// the demo (its layout box through the frame's scale, widened TEXT_SNAP_PX above and below) is left out: filled from the
// reference in the shot, so it counts for nothing, and only where the view's text boxes are where the effect drawn alone
// has them (within TEXT_SNAP_PX). Everything else is compared as in Chromium. (A control: the demo's text moved 4 px on
// screen must still fail.)
const TEXT_SNAP_PX = 2.5;
const textBoxes = (el, clip) => el.evaluate((e, r) => {
  const f = e.querySelector('iframe'), out = [];
  if (!r) { const b = e.getBoundingClientRect(); r = { x: b.left, y: b.top }; }
  let d; try { d = f?.contentDocument; } catch { return out; }
  if (!d?.body) return out;
  const fr = f.getBoundingClientRect(), k = fr.width / (f.contentWindow.innerWidth || fr.width);
  const w = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode()); ) {
    if (!n.textContent.trim()) continue;
    let seen = true;
    for (let a = n.parentElement; a; a = a.parentElement) { const cs = f.contentWindow.getComputedStyle(a); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) { seen = false; break; } }
    const col = n.parentElement && f.contentWindow.getComputedStyle(n.parentElement).color;
    if (!seen || /rgba\([^)]*,\s*0(\.0+)?\)$/.test(col ?? '') || col === 'transparent') continue;
    const g = d.createRange(); g.selectNodeContents(n);
    for (const b of g.getClientRects()) if (b.width > 0 && b.height > 0) out.push([fr.left + b.left * k - r.x, fr.top + b.top * k - r.y, fr.left + b.right * k - r.x, fr.top + b.bottom * k - r.y]);
  }
  return out;
}, clip).catch(() => []);
// The card's text where the reference has it: each of its boxes within TEXT_SNAP_PX of one of the reference's, edge by
// edge (WebKit snaps where lines are drawn, not where they are laid out; text really moved is not let off).
const textMoved = (boxes, ref) => boxes.filter((b) => !ref.some((r) => Math.max(...[0, 1, 2, 3].map((i) => Math.abs(b[i] - r[i]))) <= TEXT_SNAP_PX)).length + Math.max(0, ref.length - boxes.length);
const maskText = (img, ref, boxes) => {
  const out = new PNG({ width: img.width, height: img.height }); img.data.copy(out.data);
  for (const [l, t, rr, bb] of boxes) {
    const x0 = Math.max(0, Math.floor(l)), x1 = Math.min(img.width, Math.ceil(rr)), y0 = Math.max(0, Math.floor(t - TEXT_SNAP_PX)), y1 = Math.min(img.height, Math.ceil(bb + TEXT_SNAP_PX));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * img.width + x) * 4; for (let c = 0; c < 4; c++) out.data[i + c] = ref.data[i + c]; }
  }
  return out;
};
const snapped = [];
// What the card's still picture is: its poster element's own background (the file, size and place EffectView set),
// drawn alone on a scratch page at the card's size, the same region cut out.
const stillOf = async (ctx, el, reg) => {
  const s = await el.evaluate((e) => { const p = e.querySelector(':scope > .fxv-poster'); const cs = p && getComputedStyle(p); return cs && { img: cs.backgroundImage, size: cs.backgroundSize, pos: cs.backgroundPosition, color: getComputedStyle(e).backgroundColor }; });
  if (!s || s.img === 'none') return null;
  const p = await ctx.newPage();
  await p.setViewportSize({ width: Math.ceil(reg.box.w), height: Math.ceil(reg.box.h) });
  // (a blank page of this checker's own: the site's 404 page runs the site's scripts, which can replace what is set here)
  await p.goto(base + '/__blank');
  await p.setContent(`<style>html,body{margin:0;background:${s.color}}#s{width:${reg.box.w}px;height:${reg.box.h}px;background-image:${s.img.replace(/url\("?([^")]+)"?\)/, (m, u) => `url("${new URL(u, base).href}")`)};background-size:${s.size};background-position:${s.pos};background-repeat:no-repeat;background-color:${s.color}}</style><div id=s></div>`);
  await p.waitForFunction(() => { const u = getComputedStyle(document.getElementById('s')).backgroundImage.match(/url\("?([^")]+)"?\)/)?.[1]; if (!u) return true; const i = new Image(); i.src = u; return i.complete; });
  await p.waitForTimeout(150);
  const img = read(await p.screenshot({ clip: { x: reg.k, y: reg.k, width: reg.clip.width, height: reg.clip.height }, scale: 'css' }));
  const file = s.img;
  await p.close();
  return { img, file };
};
// The effect drawn alone at moment T at the view's layout size (/capture), then scaled and cropped as the view shows it
// (the layout's size, and where and how big it shows: measured from its box, whatever the transform's serialisation)
const measure = (el) => el.evaluate((e) => { const d = e.querySelector('.demo-scale'); const v = window.IsomerFx.views.find((x) => x.id === e.dataset.fxView); if (!d || !v) return null; const r = d.getBoundingClientRect(), o = e.getBoundingClientRect(); return { w: d.offsetWidth, h: d.offsetHeight, x: r.left - o.left, y: r.top - o.top, s: r.width / d.offsetWidth, offset: v.offset, dens: v.density ?? 1.5, card: !!e.closest('.card') }; });
// (card: with the knobs its catalogue card plays with, effect-notes.json cardKnobs)
// (held: drawn as a poster is, scripts/capture-posters.mjs: no fixed clock, the view held on its first shown frame)
const aloneAt = async (ctx, el, name, T, reg, f0 = null, bare = false, held = false) => {
  const f = f0 ?? await measure(el);
  if (!f) return null;
  // Chromium: the layout drawn at full size and box-filtered here into the region. Chromium shows a demo scaled into
  // a card as that: drawn at full size and shrunk (its type drawn at the final scale, below, is heavier: Dotgrid's
  // dashboard, every frame of its card off by a mean of 2.6).
  if (ctx.browser()?.browserType().name() === 'chromium') {
    const p = await ctx.newPage();
    await p.setViewportSize({ width: Math.ceil(f.w), height: Math.ceil(f.h) });
    if (held) await p.addInitScript(() => { window.__isomerHold = true; });
    const q = `fx=${name}&w=${f.w}&h=${f.h}&dpr=${f.dens}&fixed=1${f.card ? '&card=1' : ''}`;
    await p.goto(held ? `${base}/capture?${q}` : `${base}/capture?${q}&offset=${f.offset}&t=${T}`, { waitUntil: 'load' });
    await p.waitForFunction(() => document.querySelector('#capture .fxv')?.hasAttribute('data-live'), null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(600);
    // (bare: the same page with what the effect draws taken away, every canvas hidden: the picture a visitor would see
    // if the effect's drawing were missing)
    if (bare) { for (const fr of p.frames()) await fr.addStyleTag({ content: 'canvas{visibility:hidden!important}' }).catch(() => {}); await p.waitForTimeout(200); }
    const cap = read(await p.locator('#capture').screenshot({ scale: 'css' }));
    const capBoxes = bare ? [] : await textBoxes(p.locator('#capture'), null);
    await p.close();
    // into the view's space: a point (u, v) of the region shows the layout at ((u + k - x) / s, (v + k - y) / s)
    const out = new PNG({ width: reg.clip.width, height: reg.clip.height });
    // (each pixel of the region covers 1/s pixels of the layout: averaged over them, as the browser's scaling does)
    const span = 1 / f.s;
    for (let v = 0; v < out.height; v++) for (let u = 0; u < out.width; u++) {
      const x0 = (u + reg.k - f.x) / f.s, y0 = (v + reg.k - f.y) / f.s;
      const acc = [0, 0, 0, 0]; let n = 0;
      for (let yy = Math.floor(y0); yy < Math.ceil(y0 + span); yy++) for (let xx = Math.floor(x0); xx < Math.ceil(x0 + span); xx++) {
        const cx = Math.min(cap.width - 1, Math.max(0, xx)), cy = Math.min(cap.height - 1, Math.max(0, yy));
        for (let c = 0; c < 4; c++) acc[c] += cap.data[(cy * cap.width + cx) * 4 + c]; n++;
      }
      for (let c = 0; c < 4; c++) out.data[(v * out.width + u) * 4 + c] = acc[c] / n;
    }
    // (its text boxes, into the view's space the same way)
    out.boxes = capBoxes.map(([l, t, r, b]) => [l * f.s + f.x - reg.k, t * f.s + f.y - reg.k, r * f.s + f.x - reg.k, b * f.s + f.y - reg.k]);
    return out;
  }
  const p = await ctx.newPage();
  // WebKit: the layout placed and scaled exactly as the view shows it, on a page the region's size: the browser draws
  // its text and shrinks its effect at the scale and with the filters the screen does (the effect drawn at the view's density and
  // shrunk onto the screen's grid, engine.ts gridOf()), so the two are compared at the same physical scale, not the
  // layout drawn at full size and box-filtered here afterwards (which resampled fine sparkle and type differently:
  // Glitter, Dunes). A point (u, v) of the region shows the layout at ((u + k - x) / s, (v + k - y) / s).
  // (the region can have a fractional size, at a viewport's edge: the page is the whole pixels that hold it, and the
  // shot is cut to the region as the screen's is)
  await p.setViewportSize({ width: Math.ceil(reg.clip.width), height: Math.ceil(reg.clip.height) });
  const place = `html,body{margin:0!important;overflow:hidden!important}body::before,body::after,html::before,html::after{display:none!important}#capture{transform-origin:0 0!important;transform:translate(${f.x - reg.k}px,${f.y - reg.k}px) scale(${f.s})!important}`;
  await p.addInitScript((css) => { const add = () => { const st = document.createElement('style'); st.textContent = css; document.head.append(st); }; if (document.head) add(); else document.addEventListener('DOMContentLoaded', add); }, place);
  if (held) await p.addInitScript(() => { window.__isomerHold = true; });
  const q = `fx=${name}&w=${f.w}&h=${f.h}&dpr=${f.dens}&dens=${f.dens}&fixed=1${f.card ? '&card=1' : ''}`;
  await p.goto(held ? `${base}/capture?${q}` : `${base}/capture?${q}&offset=${f.offset}&t=${T}`, { waitUntil: 'load' });
  await p.waitForFunction(() => document.querySelector('#capture .fxv')?.hasAttribute('data-live'), null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(600);
  // (bare: the same page with what the effect draws taken away, every canvas hidden: the picture a visitor would see
  // if the effect's drawing were missing)
  if (bare) { for (const fr of p.frames()) await fr.addStyleTag({ content: 'canvas{visibility:hidden!important}' }).catch(() => {}); await p.waitForTimeout(200); }
  const cap = read(await p.screenshot({ clip: { x: 0, y: 0, width: reg.clip.width, height: reg.clip.height }, scale: 'css' }));
  // (its text boxes, in the region's space: the page's origin is the region's)
  const capBoxes = bare ? [] : await textBoxes(p.locator('#capture'), { x: 0, y: 0 });
  await p.close();
  if (Math.abs(cap.width - reg.clip.width) >= 1 || Math.abs(cap.height - reg.clip.height) >= 1) return null;
  cap.boxes = capBoxes;
  return cap;
};
// (the site's own chrome over a card: its play mark, its badge, the header, the filter bar, and the page's grain, one
// texture over everything: not the card's picture)
const hideChrome = (page) => page.addStyleTag({ content: '.card .play,.card .badge,header.nav,.filters{visibility:hidden!important}body::before,body::after,html::before,html::after{display:none!important}' });

// ---- the catalogue
const posterT = Object.fromEntries(all.map((e) => [e.name, e.posterT ?? 2]));
async function catalogue(browser, view, list = names, control = null) {
  const ctx = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: 2 });
  if (control) await control(ctx);
  const bad = [], notTold = [];
  // at rest: every card its still picture
  const page = await ctx.newPage();
  await page.goto(base + '/effects', { waitUntil: 'load' });
  await hideChrome(page);
  const rest = new Map();
  for (const n of list) {
    const el = page.locator(`#catalog-grid [data-card="${n}"] .fxv`);
    if (!(await el.count())) { bad.push({ n, why: 'no card' }); continue; }
    await el.evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.mouse.move(1, 1); await page.waitForTimeout(250);
    const reg = await region(page, el);
    const now = await shot(page, reg.clip);
    const st = await stillOf(ctx, el, reg);
    if (!st) { bad.push({ n, why: 'at rest: no still picture' }); continue; }
    if (!st.file.includes(`/${n}-`)) bad.push({ n, why: `at rest: another effect's still picture (${st.file.split('/').pop()})` });
    const c = compare(quarter(now), quarter(st.img));
    if (!same(c)) bad.push({ n, why: `at rest: its region is not its still picture (mean ${c.mean}, worst tile ${c.tile})` });
    rest.set(n, { reg, still: st.img });
    // played (as a visitor: the pointer on it), left, and played again, on the normal page: shown each time, and left,
    // its still picture again
    const bx = await el.boundingBox();
    const play = async (what) => { await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); const ok = await page.waitForFunction((n) => document.querySelector(`#catalog-grid [data-card="${n}"] .fxv`)?.hasAttribute('data-live'), n, { timeout: LIVE_MS }).then(() => true, () => false); if (!ok) bad.push({ n, why: `${what}: not shown within ${LIVE_MS / 1000} s` }); return ok; };
    if (await play('played')) {
      await page.waitForTimeout(700);
      rest.get(n).f = await measure(el);
      const moving = compare(quarter(await shot(page, reg.clip)), quarter(now));
      // (at once: a card left is its still picture again within a few frames, with no moment showing neither)
      await page.mouse.move(1, 1); await page.waitForTimeout(150);
      const leftShot = await shot(page, reg.clip);
      // (against the card as it was on screen before it was played: what the visitor saw, and must see again)
      const left = compare(quarter(leftShot), quarter(now));
      if (process.env.DEBUG) { const { writeFileSync } = await import('node:fs'); writeFileSync(`${process.env.DEBUG}/${on}-${view.width}-${n}-left.png`, PNG.sync.write(leftShot)); writeFileSync(`${process.env.DEBUG}/${on}-${view.width}-${n}-leftstill.png`, PNG.sync.write(st.img)); }
      if (!same(left)) bad.push({ n, why: `left: its region is not what it was before it was played (mean ${left.mean}, worst tile ${left.tile})` });
      // (its view was let go when it was left: played again, it is made again)
      await page.waitForTimeout(400);
      if (await play('played again')) { await page.waitForTimeout(400); await page.mouse.move(1, 1); }
      if (process.env.DEBUG) console.log(`  ${n}: played 0.7 s, against its still picture: ${JSON.stringify(moving)}; left: ${JSON.stringify(left)}`);
    }
  }
  await page.close();
  // played, at a fixed moment: the page's clock at T
  const tp = await ctx.newPage();
  for (const n of list) {
    if (!rest.has(n)) continue;
    const { f, reg: reg0, still } = rest.get(n);
    if (!f) continue; // (it was not shown when played: reported above)
    let T = null, alone = null;
    for (const dt of [5, 11, 17]) {
      const t = posterT[n] + dt;
      alone = await aloneAt(ctx, null, n, t, reg0, f);
      if (alone && moved(compare(quarter(alone), quarter(still)))) { T = t; break; }
    }
    const t = T ?? posterT[n] + 17;
    await tp.goto(`${base}/effects?t=${t}`, { waitUntil: 'load' }); await hideChrome(tp);
    const el = tp.locator(`#catalog-grid [data-card="${n}"] .fxv`);
    await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await tp.mouse.move(1, 1); await tp.waitForTimeout(300);
    const reg = await region(tp, el);
    // (its still picture cut to this page's region of it, which can differ from the resting page's by a pixel)
    const st2 = (await stillOf(ctx, el, reg))?.img ?? rest.get(n).still;
    if (!alone || reg.clip.width !== reg0.clip.width || reg.clip.height !== reg0.clip.height) alone = await aloneAt(ctx, null, n, t, reg, f);
    if (!alone) { bad.push({ n, why: 'played: no layout to compare' }); continue; }
    // The still picture is the effect's own, not only the file of its name: against the effect drawn alone at its
    // poster moment, it must be much nearer than a flat picture of its own mean colour is (a blank or flat file at the
    // poster's address passes the rest check, which compares the screen with that same file).
    // (drawn as its poster is: held on its first shown frame, scripts/capture-posters.mjs)
    const a0 = await aloneAt(ctx, null, n, posterT[n], reg, f, false, true);
    if (a0) { const r = nearerThanFlat(coarse(st2), coarse(a0)); if (r.n >= FEW && r.share < STILL_NEAR) bad.push({ n, why: `at rest: its still picture is not its effect at its poster moment (where the effect has structure, ${r.n} points, only ${Math.round(r.share * 100)}% of the still picture is nearer it than a flat picture of its colour)` }); }
    const bareC = await aloneAt(ctx, null, n, t, reg, f, true);
    // The other cards fully on screen, whose regions must not change while this one is played and left (B3).
    const others = await tp.evaluate(([n, W, H]) => [...document.querySelectorAll('#catalog-grid .card .fxv')].filter((e) => e.dataset.fx !== n).map((e) => { const b = e.getBoundingClientRect(); const k = Math.min(24, Math.ceil(parseFloat(getComputedStyle(e.closest('.preview') ?? e).borderTopLeftRadius) || 0)); return { n: e.dataset.fx, x: Math.round(b.left + k), y: Math.round(b.top + k), w: Math.floor(b.width - 2 * k), h: Math.floor(b.height - 2 * k) }; }).filter((r) => r.w > 8 && r.h > 8 && r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H), [n, tp.viewportSize().width, tp.viewportSize().height]);
    const bx = await el.boundingBox();
    const isLive = () => tp.waitForFunction((n) => document.querySelector(`#catalog-grid [data-card="${n}"] .fxv`)?.hasAttribute('data-live'), n, { timeout: LIVE_MS }).then(() => true, () => false);
    // Every frame across the switches (Chromium: every frame the page made; WebKit: shots as fast as they come), each:
    // played, left, played again. Each frame's region must be its still picture, the effect at T, or a mix of the two
    // (the poster fading): not blank, not another size, not anything else (B1); and the other cards on screen do not
    // change (B3).
    let live1 = false, live2 = false;
    const film1 = await filmed(tp, async () => { await tp.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); live1 = await isLive(); await tp.waitForTimeout(700); });
    if (!live1) { bad.push({ n, why: `played: not shown within ${LIVE_MS / 1000} s` }); continue; }
    const card = await shot(tp, reg.clip);
    const film2 = await filmed(tp, async () => { await tp.mouse.move(1, 1); await tp.waitForTimeout(500); await tp.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); live2 = await isLive(); await tp.waitForTimeout(700); });
    // Played again, its picture is the effect at T again, judged like the first (B2: a second play that showed its
    // poster still, under a live marker, passed on the marker alone).
    const card2 = live2 ? await shot(tp, reg.clip) : null;
    if (!live2) bad.push({ n, why: `played again: not shown within ${LIVE_MS / 1000} s` });
    await tp.mouse.move(1, 1); await tp.waitForTimeout(300);
    const P = quarter(st2), E = quarter(alone);
    const frames = [...film1, ...film2];
    if (process.env.DEBUG_FRAMES) { const { writeFileSync, mkdirSync } = await import('node:fs'); mkdirSync(process.env.DEBUG_FRAMES, { recursive: true }); frames.forEach((F, i) => { const cut = new PNG({ width: Math.floor(reg.clip.width), height: Math.floor(reg.clip.height) }); PNG.bitblt(F, cut, Math.round(reg.clip.x), Math.round(reg.clip.y), cut.width, cut.height, 0, 0); writeFileSync(`${process.env.DEBUG_FRAMES}/${on}-${view.width}-${n}-${String(i + 1).padStart(2, '0')}.png`, PNG.sync.write(cut)); }); }
    let worst = null, moved2 = null;
    const first = frames[0];
    for (let i = 0; i < frames.length; i++) {
      const F = frames[i];
      if (F.width < reg.clip.x + reg.clip.width || F.height < reg.clip.y + reg.clip.height) continue;
      const R = quarter(F, [Math.round(reg.clip.x), Math.round(reg.clip.y), Math.floor(reg.clip.width), Math.floor(reg.clip.height)]);
      const r = blendResidual(R, P, E);
      if (!same(r) && (!worst || r.mean > worst.mean)) { worst = { ...r, i, of: frames.length }; if (process.env.DEBUG) { const { writeFileSync } = await import('node:fs'); const cut = new PNG({ width: Math.floor(reg.clip.width), height: Math.floor(reg.clip.height) }); PNG.bitblt(F, cut, Math.round(reg.clip.x), Math.round(reg.clip.y), cut.width, cut.height, 0, 0); writeFileSync(`${process.env.DEBUG}/${on}-${view.width}-${n}-frame${i + 1}.png`, PNG.sync.write(cut)); } }
      for (const o of others) {
        if (F.width < o.x + o.w || F.height < o.y + o.h || first.width < o.x + o.w) continue;
        const c2 = compare(quarter(F, [o.x, o.y, o.w, o.h]), quarter(first, [o.x, o.y, o.w, o.h]));
        if (!same(c2) && (!moved2 || c2.mean > moved2.mean)) moved2 = { ...c2, other: o.n, i };
      }
    }
    if (worst) bad.push({ n, why: `across the switch, frame ${worst.i + 1} of ${worst.of} is neither its still picture nor the effect at T nor a mix of the two (off by mean ${worst.mean}, worst tile ${worst.tile})` });
    if (moved2) bad.push({ n, why: `while it was played and left, ${moved2.other} beside it changed (frame ${moved2.i + 1}: mean ${moved2.mean}, worst tile ${moved2.tile})` });
    const judge = async (pic, what) => {
      let c = compare(quarter(pic), quarter(alone));
      let textOff = 0;
      if (!same(c) && on === 'webkit') { const cb = await textBoxes(el, reg.clip); textOff = textMoved(cb, alone.boxes ?? []); if (!textOff) { const m = compare(quarter(maskText(pic, alone, alone.boxes ?? [])), quarter(alone)); if (same(m)) { snapped.push(`${n} card at ${view.width} (${what}): ${JSON.stringify(c)} -> ${JSON.stringify(m)}`); c = m; } } }
      const cs = compare(quarter(pic), quarter(st2)), as = compare(quarter(alone), quarter(st2)), d = drawnShare(coarse(pic), coarse(alone), coarse(bareC));
      const told = as.mean >= NOT_TOLD;
      if (!same(c) || !drawn(d) || (told && !(cs.mean >= as.mean * AWAY))) bad.push({ n, why: `${what} at ${t} s: its region is not the effect at that moment (against the effect: mean ${c.mean}, worst tile ${c.tile}; against its still picture: mean ${cs.mean}; where its drawing shows, ${d.n} points, off by ${d.share} of it${textOff ? `; ${textOff} of its text boxes not where the effect has them` : ''})` });
      return { c, cs, as, d, told };
    };
    const { c, cs, as, d, told } = await judge(card, 'played');
    if (card2) await judge(card2, 'played again');
    if (!told) notTold.push(n);
    if (process.env.DEBUG) { const { writeFileSync } = await import('node:fs'); for (const [k, im] of [['card', card], ['alone', alone], ['bare', bareC], ['still', rest.get(n).still]]) writeFileSync(`${process.env.DEBUG}/${on}-${tp.viewportSize().width}-${n}-${k}.png`, PNG.sync.write(im)); }
    if (process.env.DEBUG) console.log(`  ${n} at ${t}: card against the effect alone ${JSON.stringify(c)}; card against its still ${JSON.stringify(cs)}; the effect alone against its still picture ${JSON.stringify(as)}; its drawing adds ${JSON.stringify(d)}`);
    await tp.mouse.move(1, 1);
  }
  await ctx.close();
  return { bad, notTold };
}

// ---- effect pages: both frames at T against the effect drawn alone at their layouts
async function pages(browser, view, list = names, control = null) {
  const ctx = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: 2 });
  if (control) await control(ctx);
  const page = await ctx.newPage();
  const bad = [], untold = [];
  for (const n of list) {
    const t = posterT[n] + 5;
    await page.goto(`${base}/effects/${n}?t=${t}`, { waitUntil: 'load' }); await hideChrome(page);
    for (const [slot, sel] of [['browser frame', '.browser-view .fxv'], ['phone frame', '.phone-screen .fxv']]) {
      const el = page.locator(sel).first();
      if (!(await el.count())) continue; // (a phone frame that plays the simulator's recording has no view)
      await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const live = await page.waitForFunction((sel) => document.querySelector(sel)?.hasAttribute('data-live'), sel, { timeout: LIVE_MS }).then(() => true, () => false);
      if (!live) { bad.push({ n: `${n} ${slot}`, why: `not shown within ${LIVE_MS / 1000} s` }); continue; }
      await page.waitForTimeout(500);
      const reg = await region(page, el);
      const now = await shot(page, reg.clip);
      const alone = await aloneAt(ctx, el, n, t, reg);
      if (!alone) continue; // (a DOM scene, Swing, has no layout of its own to capture: stage-check)
      const bareP = await aloneAt(ctx, el, n, t, reg, null, true);
      let c = compare(quarter(now), quarter(alone));
      let textOff = 0;
      if (!same(c) && on === 'webkit') { const cb = await textBoxes(el, reg.clip); textOff = textMoved(cb, alone.boxes ?? []); if (process.env.DEBUG_TEXT) console.log(n, JSON.stringify({ card: cb.slice(0, 3).map((b) => b.map(Math.round)), ref: (alone.boxes ?? []).slice(0, 3).map((b) => b.map(Math.round)), nc: cb.length, nr: (alone.boxes ?? []).length, textOff })); if (!textOff) { const m = compare(quarter(maskText(now, alone, alone.boxes ?? [])), quarter(alone)); if (same(m)) { snapped.push(`${n} ${slot} at ${view.width}: ${JSON.stringify(c)} -> ${JSON.stringify(m)}`); c = m; } } }
      const d = drawnShare(coarse(now), coarse(alone), coarse(bareP));
      if (!same(c) || !drawn(d)) bad.push({ n: `${n} ${slot}`, why: `at ${t} s its region is not the effect at that moment (mean ${c.mean}, worst tile ${c.tile}; where its drawing shows, ${d.n} points, off by ${d.share} of it${textOff ? `; ${textOff} of its text boxes not where the effect has them` : ''})` });
      if (d.n < FEW) untold.push(`${n} ${slot}`);
      if (process.env.DEBUG) console.log(`  page ${n} ${slot} at ${t}: against the effect ${JSON.stringify(c)}; where its drawing shows ${JSON.stringify(d)}`);
    }
  }
  await ctx.close();
  return { bad, untold };
}

const named = (xs) => xs.map((x) => `${x.n}: ${x.why}`).join('; ');
const only = process.env.ONLY;
for (const bn of (process.env.BROWSERS ?? 'chromium,webkit').split(',')) {
  on = bn;
  const browser = await (bn === 'chromium' ? chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] }) : webkit.launch());
  for (const view of VIEWS) {
    const list = view.names ? names.filter((n) => view.names.includes(n)) : names;
    if (!only || only === 'play' || only === 'rest') {
      const r = await catalogue(browser, view, list);
      check(r.bad.length === 0, `/effects at ${view.width}x${view.height}: every card at rest is its still picture; played, the effect at the moment; left, its still picture; played again, the effect`, r.bad.length ? named(r.bad) : `${list.length} cards`);
      if (r.notTold.length) console.log(`note ${bn} ${view.width}: effects that do not change by themselves within 17 s of their poster moment (a frozen picture cannot be told from them on a card): ${r.notTold.join(', ')}`);
    }
    if (!only || only === 'pages') {
      const r = await pages(browser, view, list);
      check(r.bad.length === 0, `every effect page at ${view.width}x${view.height}: both frames at a fixed moment are the effect at that moment`, r.bad.length ? named(r.bad) : `${list.length} pages`);
      if (r.untold.length) console.log(`note ${bn} ${view.width}: frames where the effect's own drawing hardly shows at that moment (its canvas missing could not be told there): ${r.untold.join(', ')}`);
    }
  }
  if (!only || only === 'control') {
    const V = VIEWS[0];
    const ctl = async (what, fn, expect) => { const got = [...new Set(fn.bad.map((x) => x.n.split(' ')[0]))].sort(); check(got.join() === expect.sort().join(), `control: ${what} fails on exactly ${expect.join(', ')}`, named(fn.bad) || 'nothing failed'); };
    // a frozen picture with a jitter: Ember's poster over its live picture, inside the live layer, and a blinking square
    const jitter = (ctx) => ctx.addInitScript(() => { if (window.top !== window) return; const f = () => { const e = document.querySelector('.card .fxv[data-fx=ember]'); const l = e?.querySelector('.fxv-live'); if (e?.hasAttribute('data-live') && l && !l.querySelector('[data-frozen]')) { const cs = getComputedStyle(e.querySelector('.fxv-poster')); const o = document.createElement('div'); o.dataset.frozen = ''; o.style.cssText = `position:absolute;inset:0;z-index:9;background:${cs.backgroundImage.split(/,(?![^(]*\))/)[0]} ${cs.backgroundPositionX.split(',')[0]} ${cs.backgroundPositionY.split(',')[0]} / ${cs.backgroundSize.split(',')[0]} no-repeat`; const sq = document.createElement('div'); sq.style.cssText = 'position:absolute;left:20px;top:20px;width:24px;height:24px;background:#fff'; o.append(sq); setInterval(() => { sq.style.opacity = sq.style.opacity === '0' ? '1' : '0'; }, 120); l.append(o); } requestAnimationFrame(f); }; requestAnimationFrame(f); });
    await ctl("a frozen picture with a blinking square over Ember's playing card", await catalogue(browser, V, ['ember', 'bulbs'], jitter), ['ember']);
    // a card covered for good
    // (on Ember, which moves by itself: on an effect that does not, a cover shows what the card shows)
    const cover = (ctx) => ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { if (window.top !== window) return; const s = document.createElement('style'); s.textContent = '.card .fxv[data-fx=ember] .fxv-poster{opacity:1!important;transition:none!important}.card .fxv[data-fx=ember] .fxv-live{opacity:0!important}'; document.head.append(s); }));
    await ctl('a card covered for good (its poster on top, its live layer at opacity 0)', await catalogue(browser, V, ['ember', 'bulbs'], cover), ['ember']);
    // a released card that never comes back: Ember's second play makes no view
    const once = (ctx) => ctx.addInitScript(() => { if (window.top !== window) return; let fx; Object.defineProperty(window, 'IsomerFx', { configurable: true, get: () => fx, set: (v) => { const a = v.addView.bind(v); let n = 0; v.addView = (o) => { const x = a(o); if (o.effect === 'ember' && ++n > 1) { v.removeView(x); x.box = null; } return x; }; fx = v; } }); });
    await ctl('a card that never comes back after its first play (a released card)', await catalogue(browser, V, ['ember', 'bulbs'], once), ['ember']);
    // clipped canvases: every demo canvas clipped away, on Shimmer's and Matchstrike's pages, Bulbs' (a
    // shader effect too) and Swing's (no canvas at all: it must still pass)
    // (the site's pages only: the capture page, the reference, is left as it is)
    const clip = (ctx) => ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { if (window.top === window) return; try { if (window.top.location.pathname.startsWith('/capture')) return; } catch {} const s = document.createElement('style'); s.textContent = 'canvas{clip-path:inset(50%)!important}'; document.head.append(s); }));
    await ctl("every demo canvas clipped away, on effect pages", await pages(browser, V, ['shimmer', 'matchstrike', 'bulbs', 'swing'], clip), ['bulbs', 'matchstrike', 'shimmer']);
    // Broken switches, on Ember's card, Bulbs beside it as it is:
    // B1: the whole preview blank for 400 ms as it starts to play (`flash`)
    const onCatalogue = (fn) => (ctx) => ctx.addInitScript(fn);
    const flash = onCatalogue(() => { if (window !== top || !location.pathname.endsWith('/effects')) return; setInterval(() => { const e = document.querySelector('.card .fxv[data-fx=ember]'); if (e && e.hasAttribute('data-live') && !e.dataset.flashed) { e.dataset.flashed = '1'; e.style.visibility = 'hidden'; setTimeout(() => { e.style.visibility = ''; }, 400); } }, 10); });
    await ctl("the preview blank for 400 ms as it starts (a flash)", await catalogue(browser, V, ['ember', 'bulbs'], flash), ['ember']);
    // B2: played again, its poster kept on top and its live layer hidden, the live marker left as it is
    const covered2 = onCatalogue(() => { if (window !== top || !location.pathname.endsWith('/effects')) return; const seen = new WeakSet(); let plays = 0; setInterval(() => { const e = document.querySelector('.card .fxv[data-fx=ember]'); if (!e) return; const f = e.querySelector('iframe'); if (f && !seen.has(f)) { seen.add(f); plays++; } if (plays > 1) { e.querySelector('.fxv-live')?.style.setProperty('opacity', '0', 'important'); e.querySelector('.fxv-poster')?.style.setProperty('opacity', '1', 'important'); } }, 10); });
    await ctl("played again, its poster kept on top (covered on remount)", await catalogue(browser, V, ['ember', 'bulbs'], covered2), ['ember']);
    // B3: a neighbour pulsing while Ember plays (Shallows, beside Ember)
    const neighbour = onCatalogue(() => { if (window !== top || !location.pathname.endsWith('/effects')) return; setInterval(() => { const e = document.querySelector('.card .fxv[data-fx=ember]'); const nb = document.querySelector('[data-card=shallows]'); if (!e || !nb) return; if (!document.getElementById('pulsestyle')) { const st = document.createElement('style'); st.id = 'pulsestyle'; st.textContent = '@keyframes pulseflash{to{filter:brightness(2)}}'; document.head.append(st); } nb.style.animation = e.closest('.card').dataset.live === 'true' ? 'pulseflash .4s infinite alternate' : ''; }, 10); });
    await ctl("a neighbour pulsing while Ember plays", await catalogue(browser, V, ['ember'], neighbour), ['ember']);
    // C3: a flat brown picture at Ember's poster addresses (the screen and its still picture then agree)
    const brown = (() => { const png = new PNG({ width: 64, height: 40 }); for (let i = 0; i < png.data.length; i += 4) { png.data[i] = 96; png.data[i + 1] = 62; png.data[i + 2] = 40; png.data[i + 3] = 255; } return PNG.sync.write(png); })();
    const blankFile = (ctx) => ctx.route(/\/posters\/ember-/, (r) => r.fulfill({ contentType: 'image/png', body: brown }));
    await ctl("a flat picture at Ember's poster addresses (a blank file)", await catalogue(browser, V, ['ember', 'bulbs'], blankFile), ['ember']);
    // the same on catalogue cards: Bulbs' canvas clipped away when played; Embers draws no canvas, so it still passes
    await ctl('every demo canvas clipped away, on catalogue cards', await catalogue(browser, V, ['bulbs', 'embers'], clip), ['bulbs']);
    // the WebKit text allowance is exact: the demo's text moved down 4 px on screen (beyond the 2.5 px snap; 4 px divided
    // by the card's scale in the demo's own layout) on Ember's card fails
    if (bn === 'webkit') {
      // (driven from the page itself: a demo frame's own animation frames and timers are held while its clock is fixed)
      const textShift = (ctx) => ctx.addInitScript(() => { if (window.top !== window || location.pathname.startsWith('/capture')) return; setInterval(() => { for (const f of document.querySelectorAll('.card .fxv[data-fx=ember] iframe')) { let d; try { d = f.contentDocument; } catch { continue; } if (!d?.body) continue; const k = f.getBoundingClientRect().width / (f.contentWindow.innerWidth || 1) || 1; for (const e of d.body.querySelectorAll('*')) if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) e.style.setProperty('translate', `0 ${4 / k}px`, 'important'); } }, 50); });
      await ctl(`the demo's text moved down 4 px on screen (beyond the ${TEXT_SNAP_PX} px text snap) on a card`, await catalogue(browser, V, ['ember', 'bulbs'], textShift), ['ember']);
    }
  }
  await browser.close();
}
server.close();
if (snapped.length) console.log(`WebKit text allowance used (each visible text box widened ${TEXT_SNAP_PX} px above and below left out; everything else as in Chromium): ${snapped.length} views\n  ${snapped.join('\n  ')}`);
console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
