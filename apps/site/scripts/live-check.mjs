// After a build: every view a visitor looks at on the effect pages and the home page shows its own moving effect, not a
// still picture of it. (The catalogue's cards, which have no live view until played, are judged by screen-check.mjs:
// at rest, played and left, against their still pictures and the effect drawn alone.) In Chromium (graphics card) and
// WebKit (Playwright build), each at 1440x900 and in a phone-sized window, 390x844:
//   /effects/<name>   every view on every effect page (the browser frame and the phone frame)
//   /                 every view on the home page
// What is judged is what is on screen, from a watcher in the page installed before the page's own scripts (its first
// frame on, not from DOMContentLoaded: a view on screen while the scripts are held is on screen), not the engine's word:
//   - on screen: more than 15% of the view (src/fx/policy.ts: what the site plays), or of the screen's height;
//   - shown: the live layer at full opacity, visible and of real size, and the poster gone, within LIVE_MS of first being
//     on screen. One not shown says why: still waiting, correctly (its program has not finished compiling: the engine
//     never asks before it has), or stuck (and on what), or drawn but not shown;
//   - its live layer is what is on screen: taking it away for one shot must change the picture;
//   - it stays shown until the check moves on; a poster that comes back, even half, or a live layer that leaves, fails.
//     (A home card that leaves the site's play policy gives its view up: when it comes back it starts again.)
//   - it is live: its pixels on screen change (20 of them by more than 24 levels) within MOVE_MS. One that stands still is
//     poked as a visitor would (the pointer, a stroke, a tap, a press, its own controls) and must change within POKE_MS.
//     A home card (a link) is poked with the pointer only, and one that still stands still must pass on its own page.
//   - its layers are not empty, nor hidden: every canvas the demo shows has something on it (in one of several reads over
//     EMPTY_MS), and every canvas drawn on reaches the screen, itself or copied onto one that does.
// No page may log an `isomer:` error or a page error. Then the controls, on effect pages, each of which must fail on
// exactly the view it breaks: a demo that throws, a runtime that is missing, a demo that never draws; a view whose
// program never finishes compiling (it must read as waiting, correctly) against one whose demo never draws (stuck); a
// poster on top from the start; a poster at half opacity from the start; a poster brought back to half opacity after the
// view went live; a live picture replaced by a still image (Bulbs, Frost, Waxseal, Breath, Local Sky, Eulercoin,
// Shimmer, Filament); a view covered for good (Bulbs); every canvas in the demo pages hidden (Shimmer, Matchstrike,
// Thunderhead); a live layer kept hidden for 9 s after it first appeared while the page's load event is held 12 s; the
// page's DOMContentLoaded held 1.5 s with every live layer off for 9 s from the start (Bulbs); Washi's sheets left empty.
//   node scripts/live-check.mjs   ONLY=pages|home|control   BROWSERS=webkit   NAMES=a,b   DIAG=1
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIVE_MS = 8000;
// A view that showed is judged no sooner than this after it first showed: it must still be showing then.
const STAY_MS = 1500;
const STALL_MS = 10000; // src/fx/engine.ts
const MOVE_MS = 4000;
const POKE_MS = 2500;
const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(site, '..', '..');
const outDir = join(site, 'out');
const { chromium, webkit } = createRequire(join(repo, 'packages', 'checker', 'web', 'package.json'))('playwright');
const { PNG } = createRequire(join(repo, 'packages', 'checker', 'score', 'package.json'))('pngjs');
const generated = JSON.parse(readFileSync(join(site, 'src', 'generated', 'site.json'), 'utf8'));
const effects = (generated.effects ?? generated).map((e) => e.name).filter((n) => !process.env.NAMES || process.env.NAMES.split(',').includes(n));
const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
const holdImage = { on: false };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  // (the load-event control: one image held 12 s)
  // (the DOMContentLoaded control: a deferred script that takes 1.5 s)
  if (path === '/__late.js') { setTimeout(() => { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end('/* late */'); }, 1500); return; }
  if (path === '/__held.png') { setTimeout(() => { res.writeHead(200, { 'content-type': 'image/png' }); res.end(readFileSync(join(site, 'public', 'og.png'))); }, 12000); return; }
  const file = [join(outDir, path), join(outDir, path + '.html'), join(outDir, path, 'index.html')].find((f) => f.startsWith(outDir) && existsSync(f) && statSync(f).isFile());
  if (!file) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

let passed = 0, failed = 0, on = '';
const check = (ok, what, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${on}: ${what}${detail ? `  (${detail})` : ''}`); return ok; };
const named = (list) => list.map((x) => `${x.name}: ${x.why}`).join('; ');
const browsers = { chromium: () => chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] }), webkit: () => webkit.launch() };

// The watcher, in the page before its scripts: per view (.fxv[data-fx]), the moment it first appeared on screen, the
// moment it was first shown (live layer on, poster gone), and every later frame it was not.
const WATCH = () => {
  if (window.top !== window) {
    // in a demo's frame: what kind of drawing each canvas has (a WebGL one cannot be read back once shown)
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...a) { const c = get.call(this, type, ...a); if (c && !this.__kind) this.__kind = type; return c; };
    // and whether what is drawn on it reaches the screen: the canvas itself seen (laid out, of real size, visible, not
    // transparent all the way up), or copied onto a canvas that is
    const seenNow = (c) => {
      const r = c.getBoundingClientRect();
      if (r.width < 8 || r.height < 8 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
      let o = 1;
      for (let e = c; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none') return false; o *= Number(cs.opacity); }
      return getComputedStyle(c).visibility === 'visible' && o >= 0.05;
    };
    const d = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (src, ...a) { if (src instanceof HTMLCanvasElement && this.canvas instanceof HTMLCanvasElement) (this.canvas.__from ??= new Set()).add(src); return d.call(this, src, ...a); };
    const look = (c) => { if (!c.__seen && seenNow(c)) { c.__seen = true; for (const f of c.__from ?? []) f.__reached = true; } };
    // drawn on: something painted (a context obtained and never used, Swing's canvas under its DOM scene, is not a layer).
    // Looked at again just after each drawing, as well as at the frame's own animation frames: WebKit stops those in a
    // frame mostly below the screen while the site's engine goes on drawing it, so a short layer (Stencil's 320 ms
    // restart fade, drawn about a second after a view goes live) could come and go between two of them.
    const mark = (P, names) => { for (const n of names) { const f = P?.[n]; if (typeof f === 'function') P[n] = function (...a) { const c = this.canvas; if (c) { c.__drawn = true; if (!c.__seen && !c.__look) { c.__look = true; setTimeout(() => { c.__look = false; look(c); }, 0); } } return f.apply(this, a); }; } };
    mark(CanvasRenderingContext2D.prototype, ['drawImage', 'fillRect', 'strokeRect', 'putImageData', 'fill', 'stroke', 'fillText', 'strokeText']);
    for (const G of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) mark(G?.prototype, ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'clear']);
    mark(window.ImageBitmapRenderingContext?.prototype, ['transferFromImageBitmap']);
    const tick = () => { for (const c of document.querySelectorAll('canvas')) look(c); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    return;
  }
  const state = new Map();
  window.__views = state;
  // On screen, as the site plays a view: more than 15% of it (src/fx/policy.ts), or of the screen's height for a view
  // taller than that allows. Judged every frame from the document's first frame on, before its scripts run or
  // DOMContentLoaded comes: a view already on screen while the page's scripts are held is on screen.
  const onScreen = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const h = Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top)), w = Math.max(0, Math.min(innerWidth, r.right) - Math.max(0, r.left)); return (h * w) / (r.width * r.height) > 0.15 || (w > 0 && h > innerHeight * 0.15); };
  window.__onScreen = onScreen;
  const track = (e) => { if (state.has(e)) return; state.set(e, { seen: null, shown: null, lost: [], played: null }); };
  const shownNow = (e) => {
    const l = e.querySelector(':scope > .fxv-live'), p = e.querySelector(':scope > .fxv-poster');
    if (!l) return { ok: false, live: null, poster: null };
    const cl = getComputedStyle(l), lr = l.getBoundingClientRect();
    const liveOn = Number(cl.opacity) >= 0.99 && cl.visibility === 'visible' && cl.display !== 'none' && lr.width > 1 && lr.height > 1;
    const cp = p && getComputedStyle(p);
    const posterOff = !p || Number(cp.opacity) <= 0.01 || cp.visibility === 'hidden' || cp.display === 'none';
    return { ok: liveOn && posterOff, live: Number(cl.opacity), poster: cp ? Number(cp.opacity) : null };
  };
  window.__shownNow = shownNow;
  const f = (now) => {
    for (const e of document.querySelectorAll('.fxv[data-fx]')) track(e);
    for (const [e, s] of state) {
      if (!e.isConnected) continue;
      // released (a card that leaves the site's play policy gives its view up): a new start when it comes back
      // (a view not mounted yet, before the page's scripts have run, is judged from the moment it is on screen all the same)
      const id = e.getAttribute('data-fx-view');
      if (id) s.view = id;
      else if (s.view) { Object.assign(s, { view: null, seen: null, shown: null, played: null, lost: [], released: (s.released ?? 0) + 1 }); continue; }
      if (s.seen === null && onScreen(e)) s.seen = now;
      const r = shownNow(e);
      if (r.ok && s.shown === null) s.shown = now;
      // (not while the check itself takes the live layer away for one shot: onScreenLive)
      else if (!r.ok && s.shown !== null && s.lost.length < 3 && !e.dataset.reloading && !e.hasAttribute('data-probe')) s.lost.push({ t: Math.round(now - s.shown), live: r.live, poster: r.poster });
    }
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};
const open = async (browser, view, control = null) => {
  const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: 2 });
  await ctx.addInitScript(WATCH);
  if (control) await control(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() !== 'error' || !m.text().startsWith('isomer:')) return;
    errors.push(m.text());
    // (DIAG=1: every view the engine has at that moment, and where the page is)
    if (process.env.DIAG) page.evaluate(() => `${location.pathname} y ${scrollY}: ` + window.IsomerFx.views.map((v) => `${v.id} ${v.effect}${v.mirror ? ' (mirror)' : ''}${v.parent ? ' (child)' : ''} box ${v.box?.isConnected ? 'in page' : 'gone'} vis ${v.visible} ready ${v.ready} canvas ${v.canvas?.width}x${v.canvas?.height} demoT ${v.demoT} draws ${v.draws}`).join(' | ')).then((d) => console.log('DIAG', d)).catch(() => {});
  });
  page.on('pageerror', (e) => { if (!/access control checks/.test(e.message) || /\/fx\//.test(e.message)) errors.push(`page error: ${e.message}`); });
  return { ctx, page, errors };
};
const stateOf = (el) => el.evaluate((e) => { const s = window.__views.get(e); return s ? { seen: s.seen, shown: s.shown, lost: s.lost, played: s.played, now: performance.now(), failed: e.getAttribute('data-fx-failed'), waiting: e.getAttribute('data-fx-waiting') } : null; });
// Wait until the view is shown or its deadline passes, then judge the time: from `from` (first on screen, or played).
const waitShown = async (el, from) => {
  const t0w = Date.now();
  for (;;) {
    const s = await stateOf(el);
    // (the watcher picks a view up on its next frame: give it 2 s)
    if (!s) { if (Date.now() - t0w > 2000) return { ok: false, why: 'not tracked' }; await new Promise((r) => setTimeout(r, 100)); continue; }
    const t0 = from === 'played' ? s.played : s.seen;
    if (s.failed) return { ok: false, why: s.failed };
    if (t0 !== null && s.shown !== null) return s.shown - t0 <= LIVE_MS ? { ok: true, ms: Math.round(Math.max(0, s.shown - t0)) } : { ok: false, why: `shown only ${Math.round(s.shown - t0)} ms after it was ${from === 'played' ? 'played' : 'first on screen'}` };
    if (t0 !== null && s.now - t0 > LIVE_MS + 500) {
      const l = await el.evaluate((e) => window.__shownNow(e));
      // still waiting, correctly (its program has not finished compiling: the engine never asks before it has, and the
      // view stays on its poster), told apart from stuck (the engine waits on nothing it can name: data-fx-failed)
      const wait = await el.evaluate((e) => { const v = window.IsomerFx?.views.find((x) => x.id === e.dataset.fxView); return v && !v.ready ? window.IsomerFx.waitingOn(v) : null; });
      const state = wait ? (wait.gpu ? `waiting, correctly: on ${wait.on}` : `stuck: waiting on ${wait.on}`) : 'drawn, but not shown';
      return { ok: false, why: e => e, detail: `not shown ${LIVE_MS / 1000} s after it was ${from === 'played' ? 'played' : 'first on screen'} (${state}; live layer ${l.live}, poster ${l.poster})` };
    }
    await new Promise((r) => setTimeout(r, 100));
  }
};
const shot = (el) => el.screenshot({ scale: 'css' }).catch(() => null);
// Its layers are not empty, and not hidden. Empty: a canvas the demo shows (laid out, visible, of real size) with nothing
// drawn on it, not one pixel that is not transparent, read at full size (a layer may be sparse: Taffy's strand covers a
// quarter of a percent of its canvas), in every one of several reads over EMPTY_MS (a particle layer between bursts,
// Paperfall's and Embers', is empty for a moment and then is not). Read through a scratch canvas of the frame's own (the
// demo host defers a copy from a canvas the effect has not drawn yet, so a page's drawImage is not used). Washi's two
// paper sheets were canvases copied from the effect before it had drawn: present, laid out, and empty. Hidden: a canvas
// something was drawn on whose drawing never reached the screen while the view was shown, neither the canvas itself
// seen (laid out, visible, not transparent all the way up) nor copied onto one that was: a stylesheet hiding the demo's
// canvases left Shimmer and Matchstrike passing, since other parts of their pages moved.
const EMPTY_MS = 3000;
const blankLayers = async (el) => {
  const h = await el.locator('iframe').first().elementHandle().catch(() => null);
  const f = h && await h.contentFrame();
  if (!f) return [];
  const read = () => f.evaluate(() => {
    const empty = [], hidden = [];
    const label = (c) => `${c.id ? '#' + c.id : c.className ? '.' + String(c.className).split(' ')[0] : 'canvas'}`;
    for (const c of document.querySelectorAll('canvas')) {
      const cs = getComputedStyle(c), r = c.getBoundingClientRect();
      if (c.__drawn && c.width >= 2 && c.height >= 2 && !c.__seen && !c.__reached) hidden.push(`${label(c)} ${c.width}x${c.height}`);
      if (cs.display === 'none' || cs.visibility !== 'visible' || Number(cs.opacity) < 0.05 || r.width < 8 || r.height < 8 || c.width < 2 || c.height < 2) continue;
      if (c.__kind && c.__kind !== '2d' && c.__kind !== 'bitmaprenderer') continue;
      const o = new OffscreenCanvas(c.width, c.height).getContext('2d');
      o.drawImage(c, 0, 0);
      const d = o.getImageData(0, 0, c.width, c.height).data;
      let any = false;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 8) { any = true; break; }
      if (!any) empty.push(`${label(c)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return { empty, hidden };
  }).catch(() => ({ empty: [], hidden: [] }));
  let r = await read();
  // empty only if empty every time; hidden only if never seen by the end
  for (const end = Date.now() + EMPTY_MS; (r.empty.length || r.hidden.length) && Date.now() < end; ) {
    await new Promise((x) => setTimeout(x, 250));
    const n = await read();
    r = { empty: r.empty.filter((x) => n.empty.includes(x)), hidden: n.hidden };
  }
  return [...r.empty.map((x) => `empty: ${x}`), ...r.hidden.map((x) => `hidden: ${x} (drawn on, never on screen)`)];
};
// The live layer is what is on screen: the view shot as it is, then with its live layer taken away (visibility hidden,
// for one shot). Its live picture on screen, that changes what is seen; under a cover (a poster kept on top, a frozen
// picture laid over it, the live layer at opacity 0) it changes nothing. At least COVER_PX pixels must change by more
// than 24 levels.
const COVER_PX = 200;
const onScreenLive = async (page, el) => {
  const a = await shot(el);
  await el.evaluate((e) => { e.setAttribute('data-probe', ''); const l = e.querySelector(':scope > .fxv-live'); l.style.setProperty('visibility', 'hidden', 'important'); l.style.setProperty('transition', 'none', 'important'); });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const b = await shot(el);
  await el.evaluate((e) => { const l = e.querySelector(':scope > .fxv-live'); l.style.removeProperty('visibility'); l.style.removeProperty('transition'); });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await el.evaluate((e) => e.removeAttribute('data-probe'));
  const n = countChanged(a, b);
  return { ok: n >= COVER_PX, n };
};
// At least 20 pixels changed, each by more than 24 levels in a channel: the soft edge of a rounded clip (the phone
// screen's corners) shifts by a few levels when what is under it is redrawn, and is not the view moving.
const countChanged = (a, b, stop = Infinity) => {
  if (!a || !b) return 0;
  const A = PNG.sync.read(a), B = PNG.sync.read(b);
  if (A.width !== B.width || A.height !== B.height) return Infinity;
  let many = 0;
  for (let i = 0; i < A.data.length; i += 4) if (Math.abs(A.data[i] - B.data[i]) > 24 || Math.abs(A.data[i + 1] - B.data[i + 1]) > 24 || Math.abs(A.data[i + 2] - B.data[i + 2]) > 24) if (++many >= stop) return many;
  return many;
};
const changed = (a, b) => countChanged(a, b, 20) >= 20;
// Whether a view's pixels change within `ms` (wall clock), shots taken as fast as they come.
const changesWithin = async (el, ms, first) => {
  const a = first ?? await shot(el);
  const end = Date.now() + ms;
  while (Date.now() < end) { await new Promise((r) => setTimeout(r, 150)); if (changed(a, await shot(el))) return true; }
  return false;
};
// Pokes, as a visitor would: the pointer across, a stroke across (down, move, up), a tap in the middle.
const pokes = (link) => [
  ['the pointer across it', async (page, b) => { await page.mouse.move(b.x + b.width * 0.25, b.y + b.height * 0.4); await page.mouse.move(b.x + b.width * 0.75, b.y + b.height * 0.6, { steps: 12 }); }],
  ...(link ? [] : [
    ['a stroke across it', async (page, b) => { await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.3); await page.mouse.down(); await page.mouse.move(b.x + b.width * 0.8, b.y + b.height * 0.7, { steps: 16 }); await page.mouse.up(); }],
    ['a tap in the middle', async (page, b) => { await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }],
    ['a press and hold', async (page, b) => { await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(900); await page.mouse.up(); }],
    // a one-shot at rest starts again only from its own controls (Frost's and Waxseal's Replay, a toggle, a slider)
    ['a press on its controls', async (page, b, target) => {
      const h = await target.locator('iframe').first().elementHandle().catch(() => null);
      const f = h && await h.contentFrame();
      if (!f) return;
      const controls = await f.$$('button, [role=button], [role=switch], input, select, [tabindex]:not([tabindex="-1"])');
      for (const c of controls.slice(0, 8)) {
        const cb = await c.boundingBox().catch(() => null);
        if (!cb || cb.width < 2 || cb.height < 2 || cb.y < b.y || cb.y + cb.height > b.y + b.height) continue;
        await page.mouse.click(cb.x + cb.width / 2, cb.y + cb.height / 2);
        await page.waitForTimeout(150);
      }
    }],
  ]),
];
// Is it live: it moves by itself, or responds to a poke. `target` is where the poke goes (the browser frame for the
// phone frame), `link`: the view is a link (pokes that click would navigate).
const isLive = async (page, el, target, link) => {
  const a = await shot(el);
  if (await changesWithin(el, MOVE_MS, a)) return { live: true, how: 'moves by itself' };
  for (const [what, poke] of pokes(link)) {
    const before = await shot(el);
    // the poke where the visitor would make it: on the target, on screen (the phone frame's browser frame may be above
    // it, off screen, in a phone-sized window)
    if (target !== el) await target.scrollIntoViewIfNeeded().catch(() => {});
    const b = await target.boundingBox();
    if (!b) continue;
    await poke(page, b, target);
    if (await changesWithin(el, POKE_MS, before)) { await page.mouse.move(0, 0); return { live: true, how: `responds to ${what}` }; }
  }
  await page.mouse.move(0, 0);
  return { live: false, how: link ? 'stood still and did not respond to the pointer' : 'stood still and did not respond to the pointer, a stroke, a tap, a press or its controls' };
};
// Every view on a page, a screen at a time; each judged from the moment it first appeared on screen.
async function pageViews(page, path, wantLive = true) {
  await page.goto(base + path, { waitUntil: 'commit' });
  await page.waitForSelector('.fxv[data-fx]', { timeout: 15000 }).catch(() => {});
  const dead = [], seen = new Set(), still = [], how = new Map();
  const h = page.viewportSize().height;
  for (let y = 0; ; ) {
    await page.evaluate((y) => scrollTo(0, y), y);
    const views = page.locator('.fxv[data-fx]');
    const k = await views.count();
    for (let i = 0; i < k; i++) {
      if (seen.has(i)) continue;
      const el = views.nth(i);
      // on screen as the site plays it (the watcher's own rule: more than 15% of it)
      const inView = await el.evaluate((e) => window.__onScreen(e));
      if (!inView) continue;
      seen.add(i);
      const name = await el.getAttribute('data-fx');
      const r = await waitShown(el, 'seen');
      if (!r.ok) { dead.push({ name: `${name}#${i}`, why: r.detail ?? r.why }); continue; }
      const cover = await onScreenLive(page, el);
      if (!cover.ok) dead.push({ name: `${name}#${i}`, why: `its live layer is not what is on screen: taking it away changed ${cover.n} pixels (a cover over it)` });
      if (wantLive) {
        const phone = await el.evaluate((e) => !!e.closest('.phone-screen'));
        const target = phone ? page.locator('.browser-view .fxv').first() : el;
        // (a view inside a link, a home catalogue card, is poked with the pointer only: a tap would open its page)
        const inLink = await el.evaluate((e) => !!e.closest('a[href]'));
        const l = await isLive(page, el, target, inLink);
        // a card (a link) at rest that the pointer does not wake is judged on its own effect page, as on /effects
        if (!l.live && inLink) still.push(name);
        else if (!l.live) dead.push({ name: `${name}#${i}`, why: `not live: ${l.how}` });
        else if (!phone && !inLink) how.set(name, l.how);
      }
      const blank = await blankLayers(el);
      if (blank.length) dead.push({ name: `${name}#${i}`, why: `layers: ${blank.join(', ')}` });
      await el.evaluate((e, ms) => new Promise((d) => { const s = window.__views.get(e); setTimeout(d, s?.shown != null ? Math.max(0, ms - (performance.now() - s.shown)) : 0); }), STAY_MS);
      const s = await stateOf(el);
      if (s.lost.length) dead.push({ name: `${name}#${i}`, why: `stopped showing its live view after ${s.lost[0].t} ms (live layer ${s.lost[0].live}, poster ${s.lost[0].poster})` });
    }
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    if (y >= max) break;
    y = Math.min(max, y + Math.round(h * 0.8));
  }
  return { total: seen.size, dead, still, how };
}

// The controls.
const BROKEN = { demo: 'bulbs', runtime: 'ember', stall: 'aurora' };
const broken = (ctx) => Promise.all([
  ctx.route(`**/fx/${BROKEN.demo}/demo.js`, (r) => r.fulfill({ contentType: 'text/javascript', body: "export default function demo() { throw new Error('broken on purpose'); }" })),
  ctx.route(`**/fx/${BROKEN.runtime}/${BROKEN.runtime}.js`, (r) => r.fulfill({ status: 404, body: '' })),
  ctx.route(`**/fx/${BROKEN.stall}/demo.js`, (r) => r.fulfill({ contentType: 'text/javascript', body: 'export default function demo() {}' })),
]);
const css = (rule) => (ctx) => ctx.addInitScript((rule) => { if (window.top === window) addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = rule; document.head.append(s); }); }, rule);
// After the view first shows: its poster back at half opacity, 600 ms later.
const lateHalf = (name) => (ctx) => ctx.addInitScript((name) => { if (window.top !== window) return; const f = () => { const e = document.querySelector(`.fxv[data-fx=${name}]`); if (e?.hasAttribute('data-live')) setTimeout(() => { const p = e.querySelector('.fxv-poster'); p.style.setProperty('opacity', '0.5', 'important'); p.style.setProperty('transition', 'none', 'important'); }, 600); else requestAnimationFrame(f); }; addEventListener('DOMContentLoaded', () => requestAnimationFrame(f)); }, name);
// The live picture replaced by a still image of itself, once shown: over the whole view, to past its edges (inside the
// live layer, Frost's Replay showed its poster fading over it, and a fraction of a pixel of live at the edge).
const STILL_NAMES = ['bulbs', 'frost', 'waxseal', 'breath', 'localsky', 'eulercoin', 'shimmer', 'filament'];
const frozen = (ctx) => ctx.addInitScript((names) => {
  if (window.top !== window) return;
  const f = () => { for (const e of document.querySelectorAll('.fxv[data-fx]')) { if (!names.includes(e.dataset.fx) || !e.hasAttribute('data-live')) continue; const l = e.querySelector('.fxv-live'), p = e.querySelector('.fxv-poster'); if (!l || e.querySelector(':scope > [data-frozen]')) continue; const img = document.createElement('div'); img.dataset.frozen = ''; const ps = getComputedStyle(p); img.style.cssText = `position:absolute;inset:-2px;z-index:50;pointer-events:none;background:${ps.backgroundImage.split(/,(?![^(]*\))/)[0]} calc(${ps.backgroundPositionX.split(',')[0]} + 2px) calc(${ps.backgroundPositionY.split(',')[0]} + 2px) / ${ps.backgroundSize.split(',')[0]} no-repeat, #000`; e.append(img); } requestAnimationFrame(f); };
  addEventListener('DOMContentLoaded', () => requestAnimationFrame(f));
}, STILL_NAMES);
// The load event held 12 s (an image that never finishes), and Bulbs' live layer kept hidden for 9 s after the view
// first appears on screen.
const lateLoad = (ctx) => ctx.addInitScript(() => {
  if (window.top !== window) return;
  addEventListener('DOMContentLoaded', () => {
    const img = new Image(); img.src = '/__held.png'; img.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0'; document.body.append(img);
    const s = document.createElement('style'); s.textContent = '.fxv[data-fx=bulbs][data-hide] .fxv-live{opacity:0!important}.fxv[data-fx=bulbs][data-hide] .fxv-poster{opacity:1!important}'; document.head.append(s);
    const io = new IntersectionObserver((es) => { for (const en of es) if (en.isIntersecting && !en.target.__hid) { en.target.__hid = true; en.target.setAttribute('data-hide', ''); setTimeout(() => en.target.removeAttribute('data-hide'), 9000); } });
    const f = () => { for (const e of document.querySelectorAll('.fxv[data-fx=bulbs]')) io.observe(e); requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
});

// Every canvas in the demo pages hidden (visibility), the rest of each page as it is.
// (a stylesheet in the demo page's own HTML, as a page's own would be: there before anything is drawn or seen)
const hiddenCanvases = (ctx) => ctx.route('**/fx/*/frame.html*', async (r) => { const res = await r.fetch(); const body = (await res.text()).replace('</head>', '<style>canvas{visibility:hidden!important}</style></head>'); await r.fulfill({ response: res, body }); });
// The page's DOMContentLoaded held 1.5 s (a deferred script), and every live layer kept off for 9 s from the start
// (a style in the page's head, removed by a timer): the view is on screen before its scripts run.
const lateDom = (ctx) => ctx.route(/\/effects\/bulbs(\.html)?(\?.*)?$/, async (route) => {
  const r = await route.fetch();
  const body = (await r.text()).replace('</head>', '<script defer src="/__late.js"></script><style id="late-hide">.fxv .fxv-live{opacity:0!important}.fxv .fxv-poster{opacity:1!important;transition:none!important}</style><script>setTimeout(()=>document.getElementById("late-hide").remove(),9000)</script></head>');
  await route.fulfill({ response: r, body, headers: { ...r.headers(), 'content-type': 'text/html' } });
});

const blankCopy = (ctx) => ctx.addInitScript(() => {
  if (window.top === window) return;
  const d = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (src, ...a) { if (src instanceof HTMLCanvasElement && src.id === 'c') return; return d.call(this, src, ...a); };
});

const only = process.env.ONLY;
const VIEWS = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
for (const name of (process.env.BROWSERS ?? 'chromium,webkit').split(',')) {
  on = name;
  const browser = await browsers[name]();
  // effects whose own page passed (every view shown, stays shown, live), in this browser
  const pagesLive = new Set(), pagesDead = new Set(), pageHow = new Map();
  if (!only || only === 'pages') {
    for (const view of VIEWS) {
      const { ctx, page, errors } = await open(browser, view);
      const dead = [];
      let views = 0;
      for (const e of effects) { const r = await pageViews(page, `/effects/${e}`); views += r.total; dead.push(...r.dead.map((d) => ({ ...d, name: `/effects/${e} ${d.name}` }))); if (!r.dead.length) pagesLive.add(e); else pagesDead.add(e); if (r.how.has(e) && !pageHow.has(e)) pageHow.set(e, r.how.get(e)); }
      check(dead.length === 0, `every effect page at ${view.width}x${view.height}: every view shown within ${LIVE_MS / 1000} s of first being on screen, stays shown, and is live`, dead.length ? named(dead) : `${effects.length} pages, ${views} views`);
      check(errors.length === 0, `every effect page at ${view.width}x${view.height}: no isomer errors`, [...new Set(errors)].slice(0, 3).join(' | '));
      await ctx.close();
    }
  }
  if (!only || only === 'home') {
    for (const view of VIEWS) {
      const { ctx, page, errors } = await open(browser, view);
      const r = await pageViews(page, '/');
      // a home card that stood still under the pointer: live on its own page (judged above, or now if it was not)
      for (const n of new Set(r.still)) {
        if (!pagesLive.has(n) && !pagesDead.has(n)) { const pr = await pageViews(page, `/effects/${n}`); (pr.dead.length ? pagesDead : pagesLive).add(n); }
        if (!pagesLive.has(n)) r.dead.push({ name: n, why: 'stood still under the pointer, and its own page did not pass' });
      }
      if (r.still.length) console.log(`note ${name}: home cards that stood still under the pointer, live on their own pages: ${[...new Set(r.still)].join(', ')}`);
      check(r.dead.length === 0, `/ at ${view.width}x${view.height}: every view shown within ${LIVE_MS / 1000} s of first being on screen, stays shown, and is live`, r.dead.length ? named(r.dead) : `${r.total} views`);
      check(errors.length === 0, `/ at ${view.width}x${view.height}: no isomer errors`, [...new Set(errors)].slice(0, 3).join(' | '));
      await ctx.close();
    }
  }
  if (!only || only === 'control') {
    const V = VIEWS[0];
    // (on effect pages: the catalogue's cards are judged by screen-check.mjs, against the effect drawn alone)
    const ctl = async (what, control, names, expect) => {
      const { ctx, page } = await open(browser, V, control);
      const dead = []; for (const n of names) dead.push(...(await pageViews(page, `/effects/${n}`)).dead.map((d) => ({ ...d, name: n })));
      await ctx.close();
      const got = [...new Set(dead.map((d) => d.name))].sort();
      check(got.join() === [...expect].sort().join(), `control: ${what} fails on exactly ${expect.join(', ')}`, `failed: ${named(dead) || 'none'}`);
    };
    await ctl('a demo that throws, a runtime missing, a demo that never draws', broken, ['bulbs', 'ember', 'aurora', 'glasscast'], ['aurora', 'bulbs', 'ember']);
    // Waiting, correctly, told apart from stuck: every program's completion never reported (the GPU still compiling, for
    // ever: the engine asks nothing, the card stays on its poster) against a demo that never draws (the engine waits
    // on nothing the GPU owes it).
    {
      const neverDone = (ctx) => ctx.addInitScript(() => { const g = WebGL2RenderingContext.prototype.getProgramParameter; WebGL2RenderingContext.prototype.getProgramParameter = function (p, n) { return n === 0x91b1 ? false : g.call(this, p, n); }; });
      const onPage = async (control, n) => { const { ctx, page } = await open(browser, V, control); const r = await pageViews(page, `/effects/${n}`, false); await ctx.close(); return r.dead.slice(0, 1).map((d) => ({ ...d, name: n })); };
      const w = await onPage(neverDone, 'ember');
      const k = await onPage((ctx) => ctx.route('**/fx/aurora/demo.js', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export default function demo() {}' })), 'aurora');
      check(w.length === 1 && /waiting, correctly/.test(w[0].why) && k.length === 1 && /stuck/.test(k[0].why), 'control: a view whose program never finishes compiling reads as waiting, correctly; a view whose demo never draws reads as stuck', `${named(w)}; ${named(k)}`);
    }
    await ctl('a poster on top from the start (CSS only; the engine says live)', css('.fxv[data-fx=bulbs] .fxv-poster{opacity:1!important;transition:none!important}'), ['bulbs', 'glasscast'], ['bulbs']);
    await ctl('a poster at half opacity from the start', css('.fxv[data-fx=bulbs] .fxv-poster{opacity:0.5!important;transition:none!important}'), ['bulbs', 'glasscast'], ['bulbs']);
    await ctl('a poster back at half opacity 600 ms after the view went live', lateHalf('bulbs'), ['bulbs', 'glasscast'], ['bulbs']);
    await ctl('live pictures replaced by still images, on their effect pages', frozen, [...STILL_NAMES, 'glasscast'], STILL_NAMES);
    await ctl('the load event held 12 s and a live layer hidden 9 s after first appearing', lateLoad, ['bulbs', 'glasscast'], ['bulbs']);
    // (on an effect page the effect has compiled by the time Washi copies, so the old fault does not show there: its
    // sheets are blanked instead, each copy from the effect's canvas dropped)
    await ctl("Washi's sheets left empty (every copy from the effect's canvas dropped), on its effect page", blankCopy, ['washi', 'glasscast'], ['washi']);
    await ctl('a view whose live layer is covered for good: poster on top, live layer at opacity 0', css('.fxv[data-fx=bulbs] .fxv-poster{opacity:1!important;transition:none!important}.fxv[data-fx=bulbs] .fxv-live{opacity:0!important}'), ['bulbs', 'glasscast'], ['bulbs']);
    await ctl("every canvas in the demo pages hidden (Shimmer and Matchstrike once passed this)", hiddenCanvases, ['shimmer', 'matchstrike', 'thunderhead'], ['matchstrike', 'shimmer', 'thunderhead']);
    await ctl('DOMContentLoaded held 1.5 s and the live layer off for 9 s from the start (on screen before the scripts run)', lateDom, ['bulbs', 'glasscast'], ['bulbs']);
  }
  await browser.close();
}
server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
