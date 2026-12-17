// After a build: the catalog's cards are never left invisible, and at a reading pace the reveal is the design's
// (src/components/Reveal.tsx, globals.css "reveal"). Chromium (on the graphics card where there is one) and WebKit.
//
// Everything is judged from what the page shows: each card's computed opacity and place, sampled every frame over the
// whole viewport (any part of a card in it counts), never from class names. Keys are real, trusted key presses.
//   1. Hidden in view: no card stays at opacity < 0.02 with any part in the viewport for longer than the design allows
//      (the bottom strip before the line, plus its stagger, plus a frame or two at a reading pace; a hold's lifetime
//      elsewhere), and 1 s after the page comes to rest every card in view is at 0.98 or more. Cases: scrolls top to
//      bottom in 12, 10, 8, 6 and 4 s; a jump to the bottom; End, Home, Space and Page Down; reload half way down;
//      back and forward; a resize; a filter change; reduced motion; JavaScript off; the page's scripts failing to load;
//      print.
//   2. No flash from the server's HTML: a card on the first screen never goes from shown to hidden.
//   3. The main thread blocked for 1.8 s during a smooth scroll (Chromium): judged from the compositor's own frames
//      (DevTools screencast), not from the page: a card fully in view is never missing for longer than a hold's life.
//   4. At a reading pace (12 s and 10 s scrolls) the reveal is the design's: from every sample of a card mid-rise, the
//      moment its rise began is worked back through the design's curve (cubic-bezier(0.2, 0.8, 0.2, 1), 600 ms, 14 px)
//      and must agree to within two frames, so duration and easing match; that moment is at the card's crossing of the
//      line (92% down) plus 45 ms per column, so the trigger and the stagger match; the rise matches the fade.
//   5. A negative control: the same checks against a deliberately broken page (cards past the first screen forced
//      invisible in CSS) must fail.
//   node scripts/reveal-check.mjs        (after npm run build; prints "N passed, 0 failed")
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(site, '..', '..');
const outDir = join(site, 'out');
const req = createRequire(join(repo, 'packages', 'checker', 'web', 'package.json'));
const { chromium, webkit } = req('playwright');
const { PNG } = createRequire(join(repo, 'packages', 'checker', 'score', 'package.json'))('pngjs');
const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const file = [join(outDir, path), join(outDir, path + '.html'), join(outDir, path, 'index.html')].find((f) => f.startsWith(outDir) && existsSync(f) && statSync(f).isFile());
  if (!file) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const VIEW = { width: 1440, height: 900 };
const HOLD_MS = 150, FRAME = 17;

let passed = 0, failed = 0, unmeasured = 0, on = '';
const results = [];
const check = (ok, what, detail = '') => { results.push(ok); if (ok) passed++; else failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${on}: ${what}${detail ? `  (${detail})` : ''}`); };

// The deliberately broken page: cards past the first screen forced invisible, in the HTML itself (so with or without
// scripts).
const BROKEN_CSS = '<style>.card-slot:nth-child(n+7) .card.reveal { opacity: 0 !important; }</style>';

// In the page from its start: every frame, each card with any part in the viewport, its computed opacity; the
// longest a card stayed in view at < 0.02, and for cards on the first screen whether one ever went shown then hidden.
const SAMPLER = () => {
  const W = (window.__watch = { hiddenSince: new Map(), worst: 0, worstWho: '', flash: [], peak: new Map(), frames: 0, on: true });
  const look = () => {
    if (!W.on) return;
    W.frames++;
    const now = performance.now();
    for (const e of document.querySelectorAll('.card.reveal')) {
      const r = e.getBoundingClientRect();
      const inView = r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0;
      const op = inView ? parseFloat(getComputedStyle(e).opacity) : 1;
      const name = e.dataset.card;
      if (inView && op < 0.02) {
        if (!W.hiddenSince.has(e)) W.hiddenSince.set(e, now);
        const d = now - W.hiddenSince.get(e);
        if (d > W.worst) { W.worst = d; W.worstWho = name; }
      } else W.hiddenSince.delete(e);
      if (inView && now < 2500) {
        const p = W.peak.get(e) ?? 0;
        if (p > 0.9 && op < 0.5) W.flash.push(`${name} ${p.toFixed(2)}→${op.toFixed(2)} at ${Math.round(now)}ms`);
        W.peak.set(e, Math.max(p, op));
      }
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
const watchResult = (page) => page.evaluate(() => { const W = window.__watch; return { worst: Math.round(W.worst), who: W.worstWho, flash: W.flash, frames: W.frames }; });
const resetWatch = (page) => page.evaluate(() => { window.__watch.worst = 0; window.__watch.worstWho = ''; window.__watch.hiddenSince.clear(); });
const atRest = (page) => page.evaluate(() => [...document.querySelectorAll('.card.reveal')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && r.bottom > 0; }).map((e) => [e.dataset.card, +parseFloat(getComputedStyle(e).opacity).toFixed(3)]).filter((x) => x[1] < 0.98));
const allShown = (page) => page.evaluate(() => [...document.querySelectorAll('.card.reveal')].filter((e) => !e.hidden && parseFloat(getComputedStyle(e).opacity) < 0.98).map((e) => e.dataset.card));
const scrollOver = (page, ms) => page.evaluate((ms) => new Promise((done) => { const max = document.documentElement.scrollHeight - innerHeight, t0 = performance.now(); const f = () => { const t = performance.now() - t0; scrollTo(0, Math.min(max, max * t / ms)); if (t < ms) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }), ms);

const browsers = {
  chromium: () => chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] }),
  webkit: () => webkit.launch(),
};

// Each case: [name, how long hidden in view may last, steps]. Steps run after the page has loaded and settled.
const CASES = [
  ['scrolled top to bottom in 12 s', 450, (p) => scrollOver(p, 12000)],
  ['scrolled top to bottom in 10 s', 450, (p) => scrollOver(p, 10000)],
  ['scrolled top to bottom in 8 s', 450, (p) => scrollOver(p, 8000)],
  ['scrolled top to bottom in 6 s', HOLD_MS + 2 * FRAME, (p) => scrollOver(p, 6000)],
  ['scrolled top to bottom in 4 s', HOLD_MS + 2 * FRAME, (p) => scrollOver(p, 4000)],
  ['a jump to the bottom', HOLD_MS + 2 * FRAME, (p) => p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))],
  // (judged at the bottom as well: the page reaches it, rests 600 ms, and every card in view there must be shown)
  ['the End key, then Home', HOLD_MS + 2 * FRAME, async (p) => { await p.keyboard.press('End'); await p.waitForFunction(() => Math.abs(scrollY + innerHeight - document.documentElement.scrollHeight) < 2, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(600); await p.evaluate((l) => { window.__leftAt = l; }, (await atRest(p)).map((x) => x[0] + '@bottom')); await p.keyboard.press('Home'); }],
  ['Space three times, then Page Down three times', HOLD_MS + 2 * FRAME, async (p) => { for (const k of ['Space', 'Space', 'Space', 'PageDown', 'PageDown', 'PageDown']) { await p.keyboard.press(k); await p.waitForTimeout(250); } }],
  ['a resize, tall then back', HOLD_MS + 2 * FRAME, async (p) => { await p.evaluate(() => scrollTo(0, 2000)); await p.waitForTimeout(600); await p.setViewportSize({ width: 900, height: 1300 }); await p.waitForTimeout(600); await p.setViewportSize(VIEW); }],
  ['a filter change and back to All', HOLD_MS + 2 * FRAME, async (p) => { const chips = p.locator('button, [role="tab"]').filter({ hasText: /^Surfaces/ }); if (await chips.count()) { await chips.first().click(); await p.waitForTimeout(900); const all = p.locator('button, [role="tab"]').filter({ hasText: /^All/ }); await all.first().click(); } }],
];

const open = async (browser, opts = {}, { broken = false, init } = {}) => {
  const ctx = await browser.newContext({ viewport: VIEW, ...opts });
  if (opts.javaScriptEnabled !== false) await ctx.addInitScript(SAMPLER);
  if (broken) await ctx.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') { await route.continue(); return; }
    // (a request still in flight as its context closes is dropped)
    try {
      const resp = await route.fetch();
      await route.fulfill({ response: resp, body: (await resp.text()).replace('</head>', BROKEN_CSS + '</head>') });
    } catch {}
  });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  return { ctx, page };
};

async function visibilityCases(name, browser, broken) {
  const tag = broken ? ' [broken page: must fail]' : '';
  const outcome = [];
  for (const [what, bound, steps] of CASES) {
    const { ctx, page } = await open(browser, {}, { broken });
    await page.goto(base + '/effects', { waitUntil: 'load' });
    await page.waitForTimeout(1200);
    await page.mouse.move(5, 5);
    await resetWatch(page);
    await steps(page);
    await page.waitForTimeout(1000);
    const w = await watchResult(page);
    const left = [...(await atRest(page)), ...(await page.evaluate(() => window.__leftAt ?? []))];
    const ok = w.worst <= bound && left.length === 0;
    outcome.push(ok);
    if (!broken) check(ok, `${what}: no card in view hidden longer than ${bound} ms, all shown at rest`, `longest ${w.worst} ms${w.who ? ` (${w.who})` : ''}, ${w.frames} frames; ${left.length ? `not shown at rest: ${left.slice(0, 3).join(' ')}` : 'all shown at rest'}`);
    else console.log(`     ${on}${tag}: ${what}: ${ok ? 'passed (should not)' : 'failed, as it must'}  (longest ${w.worst} ms, ${left.length} not shown at rest)`);
    await ctx.close();
  }
  // Reload half way down, and back and forward.
  {
    const { ctx, page } = await open(browser, {}, { broken });
    await page.goto(base + '/effects', { waitUntil: 'load' });
    await page.evaluate(() => scrollTo(0, 3000)); await page.waitForTimeout(500);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1500);
    const w = await watchResult(page), left = await atRest(page);
    const y = await page.evaluate(() => scrollY);
    const ok = w.worst <= 900 && left.length === 0;
    outcome.push(ok);
    if (!broken) check(ok, 'reload half way down: the entrance there, then all shown', `at y ${y}, longest hidden ${w.worst} ms (the entrance's own 600 ms + stagger), ${left.length} not shown`);
    else console.log(`     ${on}${tag}: reload: ${ok ? 'passed (should not)' : 'failed, as it must'}`);
    await page.evaluate(() => scrollTo(0, 1800)); await page.waitForTimeout(600);
    await page.locator('.card.reveal').filter({ visible: true }).nth(4).click();
    await page.waitForURL(/\/effects\/./, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(500);
    const away = new URL(page.url()).pathname;
    await page.goBack({ waitUntil: 'load' });
    await page.waitForTimeout(1500);
    const w2 = await watchResult(page), left2 = await atRest(page);
    // (the site's own scroll restore puts the page back about 400 px down, not where it was, in the base build too)
    const y2 = await page.evaluate(() => scrollY);
    const ok2 = away !== '/effects' && w2.worst <= 900 && left2.length === 0;
    outcome.push(ok2);
    if (!broken) check(ok2, 'away to an effect and back: all shown', `away to ${away}, back at y ${y2}, longest hidden ${w2.worst} ms, ${left2.length} not shown`);
    else console.log(`     ${on}${tag}: back: ${ok2 ? 'passed (should not)' : 'failed, as it must'}  (away to ${away}, back at y ${y2})`);
    await ctx.close();
  }
  // No script at all, scripts that fail to load, print, reduced motion: every card shown, the whole page.
  const statics = [
    ['JavaScript off', { javaScriptEnabled: false }, null],
    ['the page\'s scripts fail to load', {}, (page) => page.route('**/_next/static/**/*.js', (r) => r.abort())],
    ['print', {}, null, true],
    ['reduced motion', { reducedMotion: 'reduce' }, null],
  ];
  for (const [what, opts, prep, print] of statics) {
    const { ctx, page } = await open(browser, opts, { broken });
    if (prep) await prep(page);
    await page.goto(base + '/effects', { waitUntil: 'load' });
    if (print) await page.emulateMedia({ media: 'print' });
    await page.waitForTimeout(print ? 50 : 1200);
    const hidden = await allShown(page);
    const ok = hidden.length === 0;
    outcome.push(ok);
    if (!broken) check(ok, `${what}: every card on the page shown`, hidden.length ? `${hidden.length} not shown: ${hidden.slice(0, 4).join(' ')}` : '78 shown');
    else console.log(`     ${on}${tag}: ${what}: ${ok ? 'passed (should not)' : 'failed, as it must'}`);
    await ctx.close();
  }
  return outcome;
}

// The main thread blocked for 1.8 s, 30 ms into a smooth scroll to y 600: the compositor's frames, card by card.
// mode: 'real' (the page as built), 'hidden' (the broken page: cards past the first screen hidden for good) or
// 'finite' (the page as built, every card hidden from 500 to 1800 ms by an animation of the test's own, on the
// compositor like the holds: a blank that ends by itself, which the check must still see whole).
async function frozen(browser, mode = 'real') {
  const { ctx, page } = await open(browser, {}, { broken: mode === 'hidden' });
  await page.goto(base + '/effects', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const layout = await page.evaluate(() => [...document.querySelectorAll('.card.reveal')].map((e) => { const r = e.getBoundingClientRect(); return { name: e.dataset.card, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; }));
  const cdp = await ctx.newCDPSession(page);
  const shots = [];
  cdp.on('Page.screencastFrame', async (e) => { shots.push({ t: e.metadata.timestamp * 1000, y: e.metadata.scrollOffsetY, data: e.data }); await cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
  await page.evaluate((finite) => {
    if (finite) for (const e of document.querySelectorAll('.card.reveal')) e.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.2499 }, { opacity: 0, offset: 0.25 }, { opacity: 0, offset: 0.8999 }, { opacity: 1, offset: 0.9 }, { opacity: 1 }], { duration: 2000, fill: 'forwards' });
    scrollTo({ top: 600, behavior: 'smooth' });
    setTimeout(() => { const t = performance.now(); while (performance.now() - t < 1800) {} }, 30);
  }, mode === 'finite');
  await page.waitForTimeout(3500);
  const stopAt = Date.now(); // the screencast's timestamps are wall-clock times too
  await cdp.send('Page.stopScreencast');
  // Two references at the scroll the frames end on: the page as shown, and the page with every card hidden. Each
  // card's own contrast is how far apart the two are over its box; in a frame, a card counts as shown when its box is
  // more than a third of that contrast away from the hidden page. (A card darker than the page around it still has its
  // border and title; a card with too little contrast to tell is left out and counted.)
  // Both references are forced by a style of their own, so a page that hides cards itself (the negative control) is
  // still judged against what its cards look like when shown.
  await page.waitForTimeout(300);
  const force = (opacity) => page.evaluate((o) => {
    document.getAnimations().forEach((a) => a.cancel());
    let st = document.getElementById('__force');
    if (!st) { st = document.createElement('style'); st.id = '__force'; document.head.append(st); }
    st.textContent = `.card.reveal.card.reveal.card.reveal { opacity: ${o} !important; transform: none !important; animation: none !important; }`;
  }, opacity);
  await force(1);
  await page.waitForTimeout(150);
  const shownRef = PNG.sync.read(await page.screenshot());
  await force(0);
  await page.waitForTimeout(150);
  const hiddenRef = PNG.sync.read(await page.screenshot());
  const endY = await page.evaluate(() => scrollY);
  const k = hiddenRef.width / VIEW.width;
  const box = (png, c, top) => {
    const out = [];
    for (let yy = Math.round(top * k) + 2; yy < (top + c.h) * k - 2; yy += 4) for (let xx = Math.round(c.x * k) + 2; xx < (c.x + c.w) * k - 2; xx += 4) { const i = (yy * png.width + xx) * 4; out.push(png.data[i], png.data[i + 1], png.data[i + 2]); }
    return out;
  };
  const dist = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d / a.length; };
  const refs = new Map();
  let unjudged = 0;
  for (const c of layout) {
    const top = c.y - endY;
    if (top < 0 || top + c.h > VIEW.height) continue;
    const hidden = box(hiddenRef, c, top), contrast = dist(box(shownRef, c, top), hidden);
    if (contrast < 2) { unjudged++; continue; }
    refs.set(c.name, { hidden, contrast });
  }
  // The screencast sends a frame only when the picture changes, and the screen shows each frame until the next. So a
  // card is missing from the first frame that shows it missing until the next frame that shows it again (or shows it
  // gone from the screen), and, if none comes, until the end of the observation.
  const since = new Map();
  let worst = 0, who = '';
  const close = (name, at) => { const d = at - since.get(name); if (d > worst) { worst = d; who = name; } since.delete(name); };
  for (const s of shots) {
    const png = PNG.sync.read(Buffer.from(s.data, 'base64'));
    if (png.width !== hiddenRef.width) continue; // a frame of another size cannot be judged; the previous one stands
    for (const c of layout) {
      const top = c.y - s.y, ref = refs.get(c.name);
      if (!ref) continue;
      if (top < 0 || top + c.h > VIEW.height) { if (since.has(c.name)) close(c.name, s.t); continue; }
      const shown = dist(box(png, c, top), ref.hidden) > ref.contrast / 3;
      if (shown) { if (since.has(c.name)) close(c.name, s.t); }
      else if (!since.has(c.name)) since.set(c.name, s.t);
    }
  }
  for (const name of [...since.keys()]) close(name, stopAt);
  await ctx.close();
  return { worst: Math.round(worst), who, frames: shots.length, judged: refs.size, unjudged };
}

// The reveal's curve at a reading pace.
const CURVE = (x) => { const bx = (t) => 3 * t * (1 - t) * (1 - t) * 0.2 + 3 * t * t * (1 - t) * 0.2 + t ** 3; const by = (t) => 3 * t * (1 - t) * (1 - t) * 0.8 + 3 * t * t * (1 - t) + t ** 3; let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (bx(m) < x) lo = m; else hi = m; } return by((lo + hi) / 2); };
const INVERSE = (y) => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (CURVE(m) < y) lo = m; else hi = m; } return (lo + hi) / 2; };
async function readingPace(browser, ms) {
  const { ctx, page } = await open(browser, {}, { init: () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; } });
  await page.goto(base + '/effects', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const frames = await page.evaluate((ms) => new Promise((done) => {
    const out = [], max = document.documentElement.scrollHeight - innerHeight, t0 = performance.now();
    const f = () => {
      const t = performance.now() - t0;
      scrollTo(0, Math.min(max, max * t / ms));
      const cards = [];
      for (const e of document.querySelectorAll('.card.reveal')) { const r = e.getBoundingClientRect(); if (r.top < innerHeight + 40 && r.bottom > 0) { const s = getComputedStyle(e); cards.push([e.dataset.card, r.top, +s.opacity, s.transform === 'none' ? 0 : new DOMMatrix(s.transform).m42, +s.getPropertyValue('--i') || 0]); } }
      out.push([t, cards]);
      if (t < ms) requestAnimationFrame(f); else done(out);
    };
    requestAnimationFrame(f);
  }), ms);
  await ctx.close();
  const line = VIEW.height * 0.92, cards = {};
  for (let k = 1; k < frames.length; k++) for (const [n, top, op, ty, i] of frames[k][1]) {
    const prev = frames[k - 1][1].find((c) => c[0] === n);
    const c = cards[n] ??= { n, i, starts: [], rise: [] };
    if (c.cross === undefined && prev && prev[1] >= line && top < line) c.stall = frames[k][0] - frames[k - 1][0] > 2 * FRAME;
    if (c.cross === undefined && prev && prev[1] >= line && top < line) c.cross = frames[k - 1][0] + (frames[k][0] - frames[k - 1][0]) * (prev[1] - line) / (prev[1] - top);
    if (op > 0.05 && op < 0.95) { c.starts.push(frames[k][0] - INVERSE(op) * 600); c.rise.push(Math.abs(ty - 14 * (1 - op))); }
  }
  const measured = Object.values(cards).filter((c) => c.cross !== undefined && c.starts.length >= 3);
  let shape = 0, trigger = [], riseErr = 0;
  for (const c of measured) {
    shape = Math.max(shape, Math.max(...c.starts) - Math.min(...c.starts));
    const start = c.starts.reduce((a, b) => a + b, 0) / c.starts.length;
    // A crossing inside a stalled frame (the browser drew nothing for over two frames) cannot be timed to the frame:
    // its card is counted, its trigger not judged.
    if (!c.stall) trigger.push([start - c.cross - c.i * 45, c.n]);
    riseErr = Math.max(riseErr, ...c.rise);
  }
  trigger.sort((a, b) => a[0] - b[0]);
  const gaps = frames.slice(1).map((f, k) => f[0] - frames[k][0]).sort((a, b) => a - b), gap = gaps[gaps.length >> 1], p90 = gaps[Math.floor(gaps.length * 0.9)];
  // (none measured, or every crossing inside a stalled frame: nothing to judge the timing by)
  if (!measured.length || !trigger.length) return { cards: 0, stalledAll: measured.length, gap, p90 };
  return { gap, p90, cards: measured.length, shape: Math.round(shape), triggerLo: Math.round(trigger[0][0]), triggerHi: Math.round(trigger.at(-1)[0]), latest: trigger.at(-1)[1], riseErr: +riseErr.toFixed(2), stalled: measured.filter((c) => c.stall).length };
}

for (const name of ['chromium', 'webkit']) {
  on = name;
  const browser = await browsers[name]();
  // ONLY=pace runs the reading-pace part alone (for looking into it)
  const only = process.env.ONLY;
  if (!only) await visibilityCases(name, browser, false);
  if (only === 'frozen' && name === 'chromium') { const f = await frozen(browser, 'real'), fb = await frozen(browser, 'hidden'), ff = await frozen(browser, 'finite'); console.log(JSON.stringify({ f, fb, ff })); }
  // the first screen: no flash from the server's HTML
  if (!only) {
    const { ctx, page } = await open(browser);
    await page.goto(base + '/effects', { waitUntil: 'load' });
    await page.waitForTimeout(2000);
    const w = await watchResult(page);
    check(w.flash.length === 0, 'the first screen: no card goes from shown to hidden as the page loads and its scripts start', w.flash.slice(0, 3).join('; ') || `${w.frames} frames`);
    await ctx.close();
  }
  if (only !== 'frozen') for (const ms of [12000, 10000]) {
    const r = await readingPace(browser, ms);
    // The rise is read from the page's own frames. A browser drawing slower than 30 frames a second gives too few
    // frames inside each rise to read its curve; one that often misses frames (one in ten over 50 ms: WebKit on a
    // software renderer) lets the holds run out, so its cards are simply shown instead of rising, as designed. Both
    // are reported with their numbers, not judged.
    if (r.stalledAll) { unmeasured++; console.log(`SKIP ${on}: reading pace (${ms / 1000} s): not measurable here, every one of the ${r.stalledAll} crossings fell inside a stalled frame`); continue; }
    if (r.gap > 2 * FRAME || (r.cards < 20 && r.p90 > 3 * FRAME)) { unmeasured++; console.log(`SKIP ${on}: reading pace (${ms / 1000} s): not measurable here, the page drew a frame every ${Math.round(r.gap)} ms, one in ten over ${Math.round(r.p90)} ms (${r.cards} cards readable)`); continue; }
    check(r.cards >= 20 && r.shape <= 2 * FRAME && r.triggerLo >= -FRAME && r.triggerHi <= 3 * FRAME && r.riseErr <= 1.5, `reading pace (${ms / 1000} s): rise, 600 ms, easing and stagger as designed`, `${r.cards} cards; each card's start agrees to ${r.shape} ms; start minus (line + 45 ms a column) ${r.triggerLo} to ${r.triggerHi} ms (latest ${r.latest}${r.stalled ? `; ${r.stalled} crossing${r.stalled > 1 ? 's' : ''} inside a stalled frame not timed` : ''}); rise off the curve by at most ${r.riseErr} px`);
  }
  if (name === 'chromium' && !only) {
    const f = await frozen(browser, 'real');
    check(f.worst <= HOLD_MS + 4 * FRAME, 'main thread blocked 1.8 s in a smooth scroll: on the compositor\'s frames no card in view is missing longer than a hold', `longest missing ${f.worst} ms${f.who ? ` (${f.who})` : ''}, ${f.judged} cards judged (${f.unjudged} too faint to tell) over ${f.frames} frames`);
    const fb = await frozen(browser, 'hidden');
    check(fb.worst > HOLD_MS + 4 * FRAME, 'negative control: the same frozen scroll on the broken page is caught', `longest missing ${fb.worst} ms`);
    const ff = await frozen(browser, 'finite');
    check(ff.worst > 1000, 'negative control: every card blank from 500 to 1800 ms in the same frozen scroll is caught, and timed to its next visible frame', `longest missing ${ff.worst} ms (blank for 1300 ms)`);
  }
  // the negative control: every visibility case above must fail on the broken page
  const broken = only ? [false] : await visibilityCases(name, browser, true);
  if (!only) check(broken.every((ok) => !ok), 'negative control: every visibility case fails on the broken page (cards past the first screen forced invisible)', `${broken.filter((ok) => !ok).length} of ${broken.length} failed`);
  await browser.close();
}
server.closeAllConnections?.(); server.close();
console.log(`${passed} passed, ${failed} failed${unmeasured ? `, ${unmeasured} not measurable on this machine` : ""}`);
process.exitCode = failed ? 1 : 0;
