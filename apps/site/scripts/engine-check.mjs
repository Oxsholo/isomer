// After a build: the rules by which the site engine brings effects up (src/fx/engine.ts, "Bringing effects up"),
// checked from the WebGL calls themselves on the home page (its hero, bands and featured cards are views) and the
// catalogue, in Chromium on the graphics card (ANGLE on Metal, where the parallel-compile extension exists; software
// rendering has none) and in WebKit.
//   0. The catalogue: at rest and through a full scroll down and back it compiles nothing and makes no view (a card is
//      its still picture until played); playing one card compiles that card's effect and nothing else.
//   1. Nothing compiles before the first screen is drawn (the document interactive, then two frames). The load
//      event is not waited for: with one of the page's own fonts left pending for ever (so load never comes), the
//      views in view still go live.
//   2. THE RULE (engine.ts): nothing is asked about a program, and nothing uses it, before the parallel-compile
//      extension says it is done: no link or compile status read, no info log, no location lookup, no useProgram, no
//      draw. Checked by wrapping the context's own methods, in every run below.
//   3. The first screen: what is issued first is exactly the effects in view.
//   4. During a fast scroll nothing new compiles and no view goes live.
//   6. Effects more than a screen away compile only once the page has been still for 400 ms.
//   7. Every effect is compiled once, from the same sources its runtime gives at mount; nothing waits on a compile.
//   8. Views in view at the end of a scroll go live (those whose demo page runs).
//   9. A parallel-compile query that never says done (forced here): nothing is ever asked of any program, the views
//      stay on their posters, and the page keeps drawing (no frame gap over 1 s). An earlier engine read the
//      link status after 3 s, which on Windows froze the whole browser behind a 40 s compile: it fails this.
//  10. One program that says done only after 6 s (forced; Vapour takes 35 to 45 s on Direct3D): nothing is asked of
//      it before then, the other views in view go live meanwhile, and it goes live once done.
//  11. Without the extension (forced: both browsers here have it): programs are compiled one at a time, each status
//      read waiting for its own compile only (THE RULE's one accepted wait), and the views in view still go live.
//  12. An effect whose runtime throws before its shader sources are read (the control: a status query on a
//      fresh program first) is not mounted to compile on its own: with completion never reported, nothing is asked of
//      any program and that view never shows.
//   node scripts/engine-check.mjs        (after npm run build; prints "N passed, 0 failed")
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(site, '..', '..');
const outDir = process.env.OUT ?? join(site, 'out'); // OUT=dir: another build (the check's control runs it on the old one)
const { chromium, webkit } = createRequire(join(repo, 'packages', 'checker', 'web', 'package.json'))('playwright');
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
const browsers = { chromium: await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] }), webkit: await webkit.launch() };
let passed = 0, failed = 0, on = '';
const extOn = {};
const check = (ok, what, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${on}: ${what}${detail ? `  (${detail})` : ''}`); };

// Page side: every program's life, from the WebGL calls (main document only: the engine's one context lives there).
const RECORD = () => {
  const P = WebGL2RenderingContext.prototype;
  const R = (window.__rec = { loadAt: null, interactiveAt: null, firstFrameAfterInteractive: null, programs: [], bad: [], waits: [], scrolls: [], ext: false, slow: null, gap: 0 });
  // Whether the extension exists: asked once, of a context made and released at once (one per frame would push the
  // engine's own context out: browsers keep about 16).
  if (window.top === window) { const g = document.createElement('canvas').getContext('webgl2'); R.ext = !!g?.getExtension('KHR_parallel_shader_compile'); g?.getExtension('WEBGL_lose_context')?.loseContext(); }
  addEventListener('load', () => { R.loadAt = performance.now(); });
  document.addEventListener('readystatechange', () => {
    if (document.readyState !== 'interactive' || R.interactiveAt !== null) return;
    R.interactiveAt = performance.now();
    requestAnimationFrame(() => requestAnimationFrame(() => { R.firstFrameAfterInteractive = performance.now(); }));
  });
  // Check 9: the parallel-compile query never says done. Check 10: the first program asked about says done only
  // __slowMs after it was first asked (the others as the driver says).
  if (window.__neverDone || window.__slowMs) {
    const g = P.getProgramParameter, first = new Map();
    P.getProgramParameter = function (pr, pname) {
      if (pname !== 0x91b1) return g.call(this, pr, pname);
      if (window.__neverDone) return false;
      if (R.slow === null) R.slow = { program: pr, at: performance.now(), index: R.programs.indexOf(info.get(pr)) };
      if (R.slow.program === pr && performance.now() - R.slow.at < window.__slowMs) return false;
      return g.call(this, pr, pname);
    };
  }
  // Frames of the page itself: the longest gap between two, from the first screen on.
  { let last = null; const f = (t) => { if (last !== null && R.firstFrameAfterInteractive !== null) R.gap = Math.max(R.gap, t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); }
  addEventListener('scroll', () => R.scrolls.push([performance.now(), scrollY]), { passive: true });
  const info = new Map(), owner = new Map();
  let current = null;
  const wrap = (name, fn) => { const f = P[name]; P[name] = function (...a) { return fn.call(this, f, a); }; };
  wrap('attachShader', function (f, a) { owner.set(a[1], a[0]); return f.apply(this, a); });
  wrap('linkProgram', function (f, a) { const p = { issued: performance.now(), done: null, first: null }; info.set(a[0], p); R.programs.push(p); return f.apply(this, a); });
  // (without the extension a status read waits by necessity: THE RULE then asks one program at a time, checked below)
  const touch = (pr, what) => { const p = info.get(pr); if (p && R.ext && p.done === null) R.bad.push([what, Math.round(performance.now())]); if (p && p.first === null) p.first = performance.now(); if (p && !R.ext && p.done === null) p.done = performance.now(); };
  wrap('getProgramParameter', function (f, a) {
    const r = f.apply(this, a);
    if (a[1] === 0x91b1) { const p = info.get(a[0]); if (p && r && p.done === null) p.done = performance.now(); }
    else touch(a[0], 'getProgramParameter');
    return r;
  });
  wrap('getShaderParameter', function (f, a) { if (a[1] !== 0x91b1) touch(owner.get(a[0]), 'getShaderParameter'); return f.apply(this, a); });
  wrap('getShaderInfoLog', function (f, a) { touch(owner.get(a[0]), 'getShaderInfoLog'); return f.apply(this, a); });
  for (const n of ['getUniformLocation', 'getAttribLocation', 'getProgramInfoLog', 'getUniformBlockIndex', 'getActiveUniform', 'getActiveAttrib']) wrap(n, function (f, a) { touch(a[0], n); return f.apply(this, a); });
  wrap('useProgram', function (f, a) { touch(a[0], 'useProgram'); current = a[0]; return f.apply(this, a); });
  for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) wrap(n, function (f, a) { touch(current, n); return f.apply(this, a); });
  // A waiting call that took long (software rendering: the bar is generous, the point is that none waits on a compile).
  for (const n of ['getProgramParameter', 'getShaderParameter', 'getUniformLocation', 'useProgram']) {
    const f = P[n]; P[n] = function (...a) { const t = performance.now(); const r = f.apply(this, a); const d = performance.now() - t; if (d > 30) R.waits.push([n, Math.round(d)]); return r; };
  }
};

const open = async (name, path = '/', opts = {}, { pending = false, neverDone = false, slowMs = 0, noExt = false, route = null } = {}) => {
  const ctx = await browsers[name].newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  // The page's own fonts, requested and never answered: the load event never comes.
  if (pending) await ctx.route((u) => u.pathname.startsWith('/fonts/'), () => {});
  const page = await ctx.newPage();
  const warns = [];
  page.on('console', (m) => { if (m.type() === 'warning' && /different shader sources|did not link|could not start/.test(m.text())) warns.push(m.text()); });
  if (route) await route(ctx);
  if (neverDone) await page.addInitScript(() => { window.__neverDone = true; });
  if (slowMs) await page.addInitScript((ms) => { window.__slowMs = ms; }, slowMs);
  if (noExt) await page.addInitScript(() => { const g = WebGL2RenderingContext.prototype.getExtension; WebGL2RenderingContext.prototype.getExtension = function (n) { return /parallel_shader_compile/i.test(n) ? null : g.call(this, n); }; });
  await page.addInitScript(RECORD);
  await page.goto(base + path, { waitUntil: pending ? 'domcontentloaded' : 'load' });
  return { page, warns, close: () => ctx.close() };
};
const scroll = (page, ms) => page.evaluate((ms) => new Promise((done) => { const max = document.documentElement.scrollHeight - innerHeight, t0 = performance.now(); const f = () => { const t = performance.now() - t0; scrollTo(0, Math.min(max, max * t / ms)); if (t < ms) requestAnimationFrame(f); else done(t0); }; requestAnimationFrame(f); }), ms);
const state = (page) => page.evaluate(() => ({ rec: window.__rec, log: window.IsomerFx.log }));

for (const name of ['chromium', 'webkit']) {
on = name;
// The first screen, at rest.
{
  const { page, warns, close } = await open(name);
  await page.waitForTimeout(4000);
  const inView = await page.evaluate(() => [...new Set(window.IsomerFx.views.filter((v) => !v.parent && v.visible).map((v) => v.effect))]);
  const { rec, log } = await state(page);
  const first = rec.programs.length ? Math.min(...rec.programs.map((p) => p.issued)) : null;
  console.log(`${name}: ${rec.ext ? 'parallel-compile extension present' : 'no parallel-compile extension'}`);
  extOn[name] = rec.ext;
  check(first !== null && rec.firstFrameAfterInteractive !== null && first >= rec.firstFrameAfterInteractive - 1, 'nothing compiles before the first screen is drawn', `interactive ${Math.round(rec.interactiveAt)} ms, two frames later ${Math.round(rec.firstFrameAfterInteractive)} ms, first compile ${Math.round(first)} ms, load ${Math.round(rec.loadAt)} ms`);
  check(rec.bad.length === 0, `${rec.ext ? 'with the parallel-compile extension' : 'without the parallel-compile extension (each first status read waits for its own compile)'}: nothing reads, looks up or uses a program before it is done`, rec.bad.length ? JSON.stringify(rec.bad.slice(0, 4)) : `${rec.programs.length} programs`);
  const firstIssued = log.issued.slice(0, inView.length).map((x) => x[0]).sort();
  check(JSON.stringify(firstIssued) === JSON.stringify([...inView].sort()), 'the first screen: what is issued first is exactly the effects in view', `${inView.length} in view: ${inView.join(', ')}`);
  check(new Set(log.issued.map((x) => x[0])).size === log.issued.length && warns.length === 0, 'each effect is compiled once, from the sources its runtime gives', warns[0] ?? `${log.issued.length} compiled`);
  check(rec.waits.length === 0, 'no waiting call on a program takes longer than 30 ms', JSON.stringify(rec.waits.slice(0, 4)));
  await close();
}
// Without the extension (hidden from the page): one program at a time, none used before 240 ms, the first screen live.
{
  const { page, close } = await open(name, '/', {}, { noExt: true });
  await page.waitForTimeout(9000);
  const { rec } = await state(page);
  const ps = [...rec.programs].sort((a, b) => a.issued - b.issued);
  const overlap = ps.slice(1).filter((p, i) => ps[i].first === null || p.issued < ps[i].first);
  const st = await page.evaluate(() => window.IsomerFx.views.filter((v) => !v.parent && v.visible && !v.dom && (!v.inFrame || v.demoT !== null)).map((v) => [v.effect, v.ready]));
  // (B4: without the extension the engine has no answer that never waits: the first status read of each program waits
  // for that program's own compile, synchronously. That is the one wait it accepts; what this measures is that it is
  // never for more than one program, and how long the reads waited.)
  check(!rec.ext && ps.length > 0 && overlap.length === 0, `without the parallel-compile extension: one program at a time; each first status read waits for its own compile and no other (longest wait ${Math.max(0, ...rec.waits.map((w) => w[1]))} ms)`, `${ps.length} programs, ${overlap.length} issued while another was compiling${rec.bad.length ? `, used early: ${JSON.stringify(rec.bad.slice(0, 3))}` : ''}`);
  check(st.length > 0 && st.every((x) => x[1]), 'without the parallel-compile extension: the views in view go live', `${st.filter((x) => x[1]).length} of ${st.length} live at 9 s`);
  await close();
}

// A fling (3000 px/s whatever the page's length: well over the engine's FAST_PX_S, 1200), and a slow scroll (12 s).
for (const kind of ['fast', 'slow']) {
  const { page, warns, close } = await open(name);
  await page.waitForTimeout(1500);
  const ms = kind === 'fast' ? Math.max(800, Math.round(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight) / 3)) : 12000;
  const t0 = await scroll(page, ms);
  await page.waitForTimeout(3000);
  const { rec, log } = await state(page);
  const t1 = t0 + ms;
  if (kind === 'fast') {
    // The scroll's speed is known after a few of its events; from then on nothing new.
    const during = log.issued.filter((x) => x[1] > t0 + 250 && x[1] < t1 - 50);
    const live = log.live.filter((x) => x[1] > t0 + 250 && x[1] < t1 - 50);
    check(during.length === 0 && live.length === 0, `during a fast scroll (${ms} ms, 3000 px/s) nothing new compiles and no view goes live`, `${during.length} compiled, ${live.length} went live while it moved${live.length ? `: ${live.map((x) => x[0]).join(', ')}` : ''}`);
  }
  const far = log.issued.filter((x) => x[2] === 'far').map((x) => [x[0], x[1], x[1] - Math.max(-1e9, ...rec.scrolls.map((s) => s[0]).filter((s) => s <= x[1]))]);
  check(far.every((x) => x[2] >= 400), 'effects more than a screen away compile only once the page has been still for 400 ms', `${far.length} far, least stillness ${far.length ? Math.round(Math.min(...far.map((x) => x[2]))) : '-'} ms`);
  check(rec.bad.length === 0 && warns.length === 0, `scrolled in ${ms / 1000} s, ${rec.ext ? 'with the parallel-compile extension' : 'without it'}: nothing reads, looks up or uses a program before it is done`, rec.bad.length ? JSON.stringify(rec.bad.slice(0, 4)) : warns[0] ?? '');
  // Cards in view at rest after the scroll whose demo page runs (a demo that failed never draws its first frame).
  const end = await page.evaluate(() => window.IsomerFx.views.filter((v) => !v.parent && v.visible && (!v.inFrame || v.demoT !== null)).map((v) => [v.effect, v.ready]));
  check(end.length > 0 && end.every((x) => x[1]), `scrolled in ${ms / 1000} s: the cards in view at the end have gone live`, end.filter((x) => !x[1]).map((x) => x[0]).join(', ') || `${end.length} cards`);
  await close();
}

// A pending resource: the load event never comes, and the first screen goes live anyway.
{
  const { page, close } = await open(name, '/', {}, { pending: true });
  await page.waitForTimeout(6000);
  const st = await page.evaluate(() => ({ readyState: document.readyState, views: window.IsomerFx.views.filter((v) => !v.parent && v.visible && (!v.inFrame || v.demoT !== null)).map((v) => [v.effect, v.ready]) }));
  check(st.readyState !== 'complete' && st.views.length > 0 && st.views.every((x) => x[1]), 'one of the page\'s fonts pending for ever (no load event): the cards in view go live anyway', `document ${st.readyState}; ${st.views.filter((x) => x[1]).length} of ${st.views.length} live`);
  await close();
}
// 0. The catalogue compiles nothing and makes no view, at rest or scrolled; a played card compiles its own effect only.
{
  const { page, close } = await open(name, '/effects');
  await page.waitForTimeout(2500);
  await page.evaluate(() => new Promise((d) => { const m = document.documentElement.scrollHeight; let y = 0, dir = 1; const f = () => { y += dir * 120; if (y > m) dir = -1; scrollTo(0, y); if (dir < 0 && y <= 0) d(); else setTimeout(f, 30); }; f(); }));
  await page.waitForTimeout(1500);
  const a = await page.evaluate(() => ({ programs: window.__rec.programs.length, views: window.IsomerFx?.views.length ?? 0, iframes: document.querySelectorAll('#catalog-grid iframe').length }));
  check(a.programs === 0 && a.views === 0 && a.iframes === 0, 'the catalogue at rest and through a full scroll: nothing compiled, no view, no demo page', JSON.stringify(a));
  const card = page.locator('#catalog-grid [data-card="ember"] .preview');
  await card.scrollIntoViewIfNeeded(); const bx = await card.boundingBox();
  // (the pointer travelling onto it, as a mouse does: from the gutter; a page's first pointer event only tells it where
  // the pointer is, src/lib/pointer.ts)
  await page.mouse.move(2, 2);
  await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2);
  await page.waitForFunction(() => document.querySelector('#catalog-grid [data-card="ember"] .fxv')?.hasAttribute('data-live'), null, { timeout: 10000 }).catch(() => {});
  const { log } = await state(page);
  check(log.issued.map((x) => x[0]).join() === 'ember', 'playing one card compiles that card\'s effect and nothing else', log.issued.map((x) => x[0]).join(', ') || 'nothing');
  await close();
}
// 0b. A wheel scroll (40 steps of 180 px, 100 ms apart) with the pointer held still over the grid: the
// cards the page carries under the pointer are not played (the browser reports them entered, at the same place).
// (twice: the pointer moved onto the grid once the page has loaded, and as it loads, before its scripts run, as a
// scroll from a fresh browser does: there the pointer's last place is not known to the page)
for (const early of [false, true]) {
  const { page, close } = early ? await (async () => { const ctx = await browsers[name].newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage(); await page.addInitScript(RECORD); await page.goto(base + '/effects', { waitUntil: 'commit' }); await page.mouse.move(720, 500); await page.waitForLoadState('load'); return { page, close: () => ctx.close() }; })() : await open(name, '/effects');
  await page.waitForTimeout(1500);
  if (!early) { await page.mouse.move(2, 2); await page.mouse.move(720, 500); }
  await page.waitForTimeout(1200);
  const first = await page.evaluate(() => [...new Set([...document.querySelectorAll('#catalog-grid iframe')].map((f) => f.closest('[data-fx]')?.dataset.fx))]);
  await page.evaluate(() => { window.__made = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.tagName === 'IFRAME' || n.querySelector?.('iframe'))) window.__made.push(n.closest?.('[data-fx]')?.dataset.fx ?? '?'); }).observe(document.getElementById('catalog-grid'), { childList: true, subtree: true }); });
  for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 180); await page.waitForTimeout(100); }
  await page.waitForTimeout(1000);
  const r = await page.evaluate(() => ({ made: window.__made.slice(), y: Math.round(scrollY), programs: window.__rec.programs.length }));
  const made = r.made.filter((n) => !first.includes(n));
  check(made.length === 0 && r.y > 3000, `a wheel scroll with the pointer held still over the grid plays none of the cards carried under it (the pointer moved ${early ? 'as the page loads' : 'once it has loaded'})`, `${made.length} demo pages made${made.length ? `: ${made.slice(0, 6).join(', ')}` : ''}; the card the pointer was moved onto: ${first.join(', ') || 'none'}; scrolled to ${r.y}`);
  await close();
}
// 0d. A card below the screen scrolled into view by script, then the pointer travelling onto it (from where it last was,
// as a test tool's hover does): it plays. Only a pointer event at the same place as the one before is not travel; a
// scroll of any kind is not in the rule.
{
  const { page, close } = await open(name, '/effects');
  await page.waitForTimeout(1500);
  await page.mouse.move(2, 2);
  const card = page.locator('#catalog-grid [data-card]').nth(12);
  const n = await card.getAttribute('data-card');
  await card.locator('.preview').hover();
  const plays = await page.waitForFunction((n) => document.querySelector(`#catalog-grid [data-card="${n}"] .fxv`)?.hasAttribute('data-live'), n, { timeout: 8000 }).then(() => true, () => false);
  check(plays, 'a card below the screen, scrolled into view by script and the pointer moved onto it, plays', `${n}: ${plays ? 'played' : 'NOT played'}`);
  await close();
}
// 0c. Exactly: a card, then a score badge, scrolled right under the pointer held still: the card is not played and the
// badge's sheet does not open (a sheet is fixed and keeps the wheel to itself: open under a still pointer, it stopped the
// page's scroll); the pointer then moved by 1 px: the card plays, the sheet opens.
{
  const { page, close } = await open(name, '/effects');
  await page.waitForTimeout(1500);
  const carry = async (sel) => {
    // the element's centre, in the page; the pointer moved to its column first (while it is off screen), then the page
    // scrolled to bring that centre under it
    const at = await page.evaluate((sel) => { const e = [...document.querySelectorAll(sel)].find((x) => x.getBoundingClientRect().top > innerHeight * 1.5); if (!e) return null; const r = e.getBoundingClientRect(); e.setAttribute('data-carried', ''); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2 + scrollY) }; }, sel);
    if (!at) return null;
    await page.mouse.move(at.x, 450);
    await page.waitForTimeout(1200);
    await page.evaluate((y) => scrollTo(0, y - 450), at.y);
    // (a card off screen sits 14 px low until its reveal has run: measured again once it has, and the scroll corrected)
    await page.waitForTimeout(900);
    await page.evaluate(() => { const r = document.querySelector('[data-carried]').getBoundingClientRect(); scrollBy(0, Math.round(r.top + r.height / 2 - 450)); });
    await page.waitForTimeout(700);
    // (by its box: a sheet it opened may lie over it)
    const under = await page.evaluate(([x]) => { const r = document.querySelector('[data-carried]').getBoundingClientRect(); return x >= r.left && x <= r.right && 450 >= r.top && 450 <= r.bottom; }, [at.x]);
    if (!under) return null;
    return at;
  };
  const card = await carry('#catalog-grid [data-card] .preview');
  if (!card) check(false, 'a card scrolled under the pointer held still is not played; the pointer moved 1 px, it plays', 'could not bring a card under the pointer');
  const cardName = await page.evaluate(() => document.querySelector('[data-carried]')?.closest('[data-card]')?.dataset.card);
  const still = await page.evaluate(() => !document.querySelector('[data-carried]')?.closest('[data-card]')?.querySelector('.fxv iframe'));
  if (card) {
  await page.mouse.move(card.x + 1, 450);
  const plays = await page.waitForFunction(() => !!document.querySelector('[data-carried]')?.closest('[data-card]')?.querySelector('.fxv[data-live]'), null, { timeout: 8000 }).then(() => true, () => false);
  check(still && plays, 'a card scrolled under the pointer held still is not played; the pointer moved 1 px, it plays', `${cardName}: ${still ? 'not played' : 'PLAYED'} while carried, ${plays ? 'played' : 'NOT played'} once the pointer moved`);
  }
  await page.evaluate(() => document.querySelector('[data-carried]')?.removeAttribute('data-carried'));
  const badge = await carry('#catalog-grid [data-badge]');
  if (!badge) check(false, 'a score badge scrolled under the pointer held still opens no sheet; the pointer moved 1 px, it opens', 'could not bring a badge under the pointer');
  const badgeName = await page.evaluate(() => document.querySelector('[data-carried]')?.closest('[data-card]')?.dataset.card);
  const shut = await page.evaluate(() => !document.querySelector('[data-sheet]'));
  if (badge) {
  await page.mouse.move(badge.x + 1, 450);
  const opens = await page.waitForFunction(() => !!document.querySelector('[data-sheet]'), null, { timeout: 3000 }).then(() => true, () => false);
  check(shut && opens, 'a score badge scrolled under the pointer held still opens no sheet; the pointer moved 1 px, it opens', `${badgeName}'s badge: ${shut ? 'no sheet' : 'its sheet OPENED'} while carried, ${opens ? 'opened' : 'did NOT open'} once the pointer moved`);
  }
  await close();
}
// 12. A bypass: Ember's runtime asks a status of a fresh program before making its shaders.
if (extOn[name]) {
  const { page, close } = await open(name, '/', {}, { neverDone: true, route: (ctx) => ctx.route('**/fx/ember/ember.js', async (r) => { const res = await r.fetch(); const body = (await res.text()).replace("if (!gl) throw new Error('no webgl2');", "if (!gl) throw new Error('no webgl2'); gl.getProgramParameter(gl.createProgram(), gl.DELETE_STATUS);"); await r.fulfill({ response: res, body }); }) });
  await page.waitForTimeout(6000);
  const { rec } = await state(page);
  const em = await page.evaluate(() => window.IsomerFx.views.filter((v) => v.effect === 'ember' && !v.parent).map((v) => ({ shown: v.shown, failed: v.failure })));
  check(rec.bad.length === 0 && em.length > 0 && em.every((v) => !v.shown), 'a runtime that throws before its shader sources are read is not mounted to compile on its own', `${rec.bad.length ? `asked early: ${JSON.stringify(rec.bad.slice(0, 3))}; ` : ''}ember: ${JSON.stringify(em)}`);
  await close();
}

// A driver whose completion query never says done, and one whose first program takes 6 s (only where the extension is).
if (extOn[name]) {
  {
    const { page, close } = await open(name, '/', {}, { neverDone: true });
    await page.waitForTimeout(9000);
    const { rec } = await state(page);
    const st = await page.evaluate(() => window.IsomerFx.views.filter((v) => !v.parent && v.visible && !v.dom).map((v) => [v.effect, v.ready]));
    check(rec.bad.length === 0 && rec.programs.length > 0, 'a parallel-compile query that never says done: nothing is ever asked of a program', rec.bad.length ? `first asked: ${JSON.stringify(rec.bad.slice(0, 3))}` : `${rec.programs.length} programs issued, none asked about in 9 s`);
    check(st.length > 0 && st.every((x) => !x[1]) && rec.gap < 1000, 'a parallel-compile query that never says done: the cards stay on their posters and the page keeps drawing', `${st.filter((x) => !x[1]).length} of ${st.length} on posters, longest frame gap ${Math.round(rec.gap)} ms`);
    await close();
  }
  {
    const SLOW = 6000;
    // (from the featured row: the home page's first screen has the hero alone; there several views are in view)
    const { page, close } = await open(name, '/', {}, { slowMs: SLOW, route: (ctx) => ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const g = document.querySelector('#catalog-grid'); if (g) scrollTo(0, g.getBoundingClientRect().top + scrollY - 80); })) });
    await page.waitForTimeout(4500);
    const mid = await state(page);
    const slowName = mid.rec.slow ? mid.log.issued[mid.rec.slow.index]?.[0] : null;
    const midViews = await page.evaluate(() => window.IsomerFx.views.filter((v) => !v.parent && v.visible && !v.dom && (!v.inFrame || v.demoT !== null)).map((v) => [v.effect, v.ready]));
    await page.waitForTimeout(6000);
    // (a view draws only on screen: the slow one brought on screen, wherever the page has settled)
    await page.evaluate((n) => window.IsomerFx.views.find((v) => v.effect === n && !v.parent)?.box?.scrollIntoView({ block: 'center' }), slowName);
    await page.waitForTimeout(1500);
    const { rec } = await state(page);
    const slowLive = await page.evaluate((n) => window.IsomerFx.views.some((v) => v.effect === n && v.ready), slowName);
    const slowState = await page.evaluate((n) => window.IsomerFx.views.filter((v) => v.effect === n && !v.parent).map((v) => ({ visible: v.visible, live: v.live, started: v.started, ready: v.ready, shown: v.shown, failure: v.failure ?? null, waiting: window.IsomerFx.waitingOn(v), y: Math.round(v.box?.getBoundingClientRect().top ?? -1), scrollY: Math.round(scrollY) })), slowName);
    const others = midViews.filter((x) => x[0] !== slowName);
    check(rec.bad.length === 0 && !!rec.slow, `one program done only after ${SLOW / 1000} s (${slowName}): nothing is asked of it, or of any other, before it is done`, rec.bad.length ? `asked early: ${JSON.stringify(rec.bad.slice(0, 3))}` : `${rec.programs.length} programs`);
    check(others.length > 0 && others.every((x) => x[1]) && !midViews.some((x) => x[0] === slowName && x[1]), `one program done only after ${SLOW / 1000} s: the other views in view go live meanwhile, it stays on its poster`, `at 4.5 s: ${others.filter((x) => x[1]).length} of ${others.length} others live; ${slowName} ${midViews.some((x) => x[0] === slowName && x[1]) ? 'live (asked too early)' : 'on its poster'}`);
    check(slowLive && rec.gap < 1000, `one program done only after ${SLOW / 1000} s: it goes live once done, and the page kept drawing`, `${slowName} ${slowLive ? 'live' : `not live: ${JSON.stringify(slowState)}`} at 12 s (brought on screen at 10.5 s), longest frame gap ${Math.round(rec.gap)} ms`);
    await close();
  }
}
}
await Promise.all(Object.values(browsers).map((b) => b.close()));
server.closeAllConnections?.(); server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
