// Smoke test for the static export. Serves out/ on a loopback port and drives it with the Playwright already
// installed for the parity checker. Checks, page by page:
//   /                the hero runs the same effect in a browser frame and a phone frame on one clock (no scrubber, no
//                    captions, no dimming), its badge is the record's, one WebGL context serves every view, views off
//                    screen do not draw, the page settles within 5 s at 1440x900, the home grid is nine featured cards
//                    and runs only the ones on screen (at most 8), the full-bleed bands are live, the live knob changes the effect and the code,
//                    the closing band holds the two install commands and nothing else, badges never move
//   flashes          a card and the hero, shot every 50 ms for the first second: no near-white frame on a dark effect
//   /effects         the filter (kept in ?kind=); 9 or more cards stand still and play on hover, 8 or fewer all run;
//                    a card that went live stops when it leaves the screen; touch: first tap plays, second opens;
//                    every card is a real link to its page
//   /effects/<name>  every catalog effect: the docs page structure, the stage, the badge against the record; on one:
//                    knobs reach the renderer, presets, reset, the props line, the code panel (picker, copy, no inner
//                    scrollbar, Expand), See the proof, no phone handoff, ?t= and reduced motion freeze the frame
//   /method          the scrubber moves both captures, the wrong-knob switch drops the score, the difference map
//   /docs /install /skill /404 /r/ /skill.md /og.png, no app link file, the sidebar, fonts, grain, theme, search, phones
// and that no page logs an error. Fixture effects (not in catalog.json) must not appear anywhere.
// Checks that each failed on an earlier version of the site:
//   the phone's first screen holds the browser frame, the phone frame and the badge (1); Still frame stops
//   a demo and its clock, and release carries on from the held moment (2); the React file shown is the one the
//   registry installs, its imports all resolve (3); the proof sheet fits the screen (4); Lathe's knobs rebuild its
//   demo (5); off-screen views are paused, clocks included (6); a big grid stands still with no input (7); a lost
//   context comes back as the same one (8); badges of a size are the same width whatever they say (9); example
//   pages have no dead buttons and never navigate (10); touch wording (11); the syntax colours (12); the phone's
//   readout matches the browser's (13); demo posters match their views (14); the phone Glasscast section reflows (15).
// Run after `npm run build`: node scripts/smoke.mjs
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(site, '..', '..');
const outDir = join(site, 'out');
const shots = join(site, 'scripts', 'shots');
mkdirSync(shots, { recursive: true });
const { chromium } = createRequire(join(repo, 'packages', 'checker', 'web', 'package.json'))('playwright');
const { PNG } = createRequire(join(repo, 'packages', 'checker', 'score', 'package.json'))('pngjs');

const vercelHeaders = JSON.parse(readFileSync(join(site, 'vercel.json'), 'utf8')).headers ?? [];
const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.md': 'text/markdown' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  // Static hosts with clean URLs (Cloudflare Pages, `serve`) redirect a .html URL to the bare path and drop the
  // query string. The demo frames must survive that, so this server does the same.
  if (path.endsWith('.html') && !path.endsWith('404.html')) { res.writeHead(301, { location: path.slice(0, -5) }); res.end(); return; }
  const file = [join(outDir, path), join(outDir, path + '.html'), join(outDir, path, 'index.html')].find((f) => f.startsWith(outDir) && existsSync(f) && statSync(f).isFile());
  if (!file) { res.writeHead(404, { 'content-type': 'text/html' }); res.end(readFileSync(join(outDir, '404.html'))); return; }
  const configured = Object.fromEntries(vercelHeaders.filter((h) => h.source === path).flatMap((h) => h.headers.map((x) => [x.key.toLowerCase(), x.value])));
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', ...configured });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
console.log(`serving out/ at ${base}`);

const data = JSON.parse(readFileSync(join(site, 'src', 'generated', 'site.json'), 'utf8'));
const catalog = JSON.parse(readFileSync(join(repo, 'catalog.json'), 'utf8'));
const proofSets = JSON.parse(readFileSync(join(site, 'src', 'lib', 'proof.json'), 'utf8')).sets;
const effects = data.effects;
const names = effects.map((e) => e.name);
const hero = effects.find((e) => e.name === data.hero.name);
const LIVE_LIMIT = 8;
// A parity record without a simulator score yet counts as not checked (src/lib/catalog.ts).
for (const e of effects) if (typeof e.parity?.summary?.minHeadline !== 'number') e.parity = null;
// No parity (no current passing record): no badge at all, so no score to read.
const score = (e) => (e.parity ? String(e.parity.summary.minHeadline) : null);
const badgeScore = async (loc) => ((await loc.count()) ? loc.first().getAttribute('data-score') : null);
const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
};

let failed = 0, passed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (ok) passed++; else failed++; };
// Scores show only for the exact code a run covered (packages/checker/lib/proof.mjs). On a branch below the stack's
// records commit there are none for its own code: the checks that need a shown score skip there, saying which run
// covers it (recordsAbove). Anywhere else, including the top with stale records, they run and fail.
const { runState, recordsAbove } = await import(pathToFileURL(join(repo, 'packages', 'checker', 'lib', 'proof.mjs')).href);
const noScores = (() => { if (runState(repo).current) return null; const a = recordsAbove(repo); return a ? `this branch is below its records: the run of ${a.commit.slice(0, 7)} on ${a.ref.replace(/^refs\/(heads|remotes)\//, '')}` : null; })();
let skipped = 0;
const skip = (msg) => { console.log(`skip ${msg} (${noScores})`); skipped++; };
const scored = (ok, msg) => (noScores ? skip(msg) : check(ok, msg));
const errors = [];
const contextWarnings = [];
const watch = (page, tag = '') => {
  page.on('pageerror', (e) => errors.push(`${tag}${page.url()}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${tag}${page.url()}: ${m.text()}`));
  page.on('console', (m) => m.type() === 'warning' && m.text().includes('Too many active WebGL contexts') && contextWarnings.push(page.url()));
};
// Count WebGL contexts created in every frame of the page, iframes included.
const countContexts = `(() => { const g = HTMLCanvasElement.prototype.getContext; window.__gl = 0;
  HTMLCanvasElement.prototype.getContext = function (t, ...a) { if (/webgl/.test(t)) { try { window.top.__gl = (window.top.__gl || 0) + 1; } catch {} } return g.call(this, t, ...a); }; })()`;
// Long tasks, for the settle time.
const watchLong = `(() => { window.__long = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch {} })()`;
function stats(buf) {
  const png = PNG.sync.read(buf);
  let sum = 0, sq = 0, white = 0;
  const n = png.width * png.height;
  for (let i = 0; i < png.data.length; i += 4) {
    const y = 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2];
    sum += y; sq += y * y; if (y > 235) white++;
  }
  const mean = sum / n;
  return { mean, sd: Math.sqrt(Math.max(0, sq / n - mean * mean)), white: white / n };
}
const settle = async (page) => {
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === '1', null, { timeout: 30000 });
  await page.waitForFunction(() => {
    if (!document.querySelector('[data-fx]') || document.documentElement.dataset.fxReady === '1') return true;
    // An idle on-demand catalogue has posters but no engine views. The
    // engine cannot signal readiness until the visitor plays a card.
    const grid = document.querySelector('#catalog-grid[data-dense][data-mode="hover"]');
    return grid && !document.querySelector('[data-fx-view]') && [...document.querySelectorAll('[data-fx]')]
      .every((el) => grid.contains(el) && el.querySelector('.fxv-poster'));
  }, null, { timeout: 30000 }).catch(() => {});
};
// The engine's view behind an element (a .fxv), as plain data.
const viewOf = (page, sel) => page.evaluate((sel) => {
  const el = document.querySelector(sel);
  const fx = el?.matches('[data-fx-view]') ? el : el?.querySelector('[data-fx-view]');
  const v = fx && window.IsomerFx.views.find((x) => x.id === fx.dataset.fxView);
  return v ? { id: v.id, live: v.live, started: v.started, visible: v.visible, draws: v.draws, ready: v.ready, mirror: v.mirror?.id ?? null, gateOpen: v.gateOpen, t: window.IsomerFx.timeOf(v), posterT: v.posterT } : null;
}, sel);
const badgeRects = (page) => page.evaluate(() => [...document.querySelectorAll('[data-badge]')].map((b) => { const r = b.getBoundingClientRect(); return `${b.dataset.badge}:${r.x + scrollX},${r.y + scrollY},${r.width},${r.height}`; }).join('|'));

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
await ctx.addInitScript(countContexts);
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
const page = await ctx.newPage();
watch(page);

// ---------------------------------------------------------------- catalog data
check(effects.length > 0 && effects.every((e) => catalog.effects.some((c) => c.name === e.name)), `site lists only catalog.json effects (${names.length})`);
check(!names.includes('press'), 'fixture effects (press) are not on the site');
check(data.hero.name === catalog.hero || data.hero.fallback, `hero is ${data.hero.name}${data.hero.fallback ? ` (fallback; ${catalog.hero} not built)` : ''}`);
check(effects.every((e) => /^#[0-9a-f]{6}$/.test(e.bg)), 'every effect has a first-paint colour from its poster');
// Check 3: the React file the code panel shows and copies is the one `npx shadcn add` installs, and every file
// it imports is one the registry installs next to it.
{
  const sources = JSON.parse(readFileSync(join(site, 'src', 'generated', 'sources.json'), 'utf8'));
  const bad = [];
  let compared = 0;
  for (const e of effects) {
    const itemPath = join(outDir, 'r', `${e.name}.json`);
    const react = sources[e.name]?.react;
    if (!existsSync(itemPath) || !react) continue;
    const item = JSON.parse(readFileSync(itemPath, 'utf8'));
    const targets = new Set(item.files.map((f) => f.target ?? `components/${f.path}`));
    const tsx = item.files.find((f) => (f.target ?? `components/${f.path}`) === react.file);
    const dir = react.file.replace(/[^/]+$/, '');
    const missing = [...react.content.matchAll(/from\s+['"](\.\/[^'"]+)['"]/g)].map((m) => m[1].slice(2)).filter((f) => ![f, f.replace(/\.js$/, '.ts'), `${f}.ts`, `${f}.tsx`, `${f}.js`].some((c) => targets.has(dir + c)));
    compared++;
    if (!tsx || tsx.content !== react.content || missing.length || !/^\s*['"]use client['"]/.test(react.content)) bad.push(`${e.name}${missing.length ? ` imports ${missing.join(', ')}` : ''}${!tsx || tsx.content !== react.content ? ' differs from the registry' : ''}`);
  }
  check(compared > 0 && !bad.length, `the React file shown is the registry's own, a client component whose imports the registry installs (${compared} effects)${bad.length ? ': ' + bad.slice(0, 6).join('; ') : ''}`);
}
const frameBg = readFileSync(join(outDir, 'fx', hero.name, 'frame.html'), 'utf8');
check(frameBg.includes(`background:${hero.bg}`), `the demo frame document is ${hero.bg} from its first paint, not white`);

// ---------------------------------------------------------------- settle time, 1440x900
{
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await c.addInitScript(watchLong);
  const p = await c.newPage();
  watch(p, 'idle ');
  let inflight = 0, lastNet = Date.now();
  p.on('request', () => { inflight++; lastNet = Date.now(); });
  p.on('requestfinished', () => { inflight--; lastNet = Date.now(); });
  p.on('requestfailed', () => { inflight--; lastNet = Date.now(); });
  const t0 = Date.now();
  await p.goto(base + '/', { waitUntil: 'commit' });
  // Settled: every effect on screen has drawn, no request in flight, no long task; the time is the latest of
  // when the effects were ready, the last request finished and the last long task ended.
  let settledAt = null, readyAt = null, info = '';
  for (let i = 0; i < 60 && settledAt === null; i++) {
    await p.waitForTimeout(100);
    const s = await p.evaluate(() => ({ now: performance.now(), ready: document.documentElement.dataset.fxReady === '1', long: window.__long ?? [], drawing: window.IsomerFx?.views.filter((v) => v.visible).length ?? 0 }));
    if (s.ready && readyAt === null) readyAt = s.now;
    const last = s.long.length ? s.long[s.long.length - 1] : [0, 0];
    const quiet = last[0] + last[1];
    info = `effects ready at ${Math.round(readyAt ?? -1)} ms, last request at ${lastNet - t0} ms, ${s.long.length} long task(s) ending by ${Math.round(quiet)} ms, ${s.drawing} view(s) on screen`;
    if (s.ready && inflight === 0 && s.now - quiet > 1000 && Date.now() - lastNet > 500) settledAt = Math.max(quiet, readyAt, lastNet - t0);
  }
  check(settledAt !== null && settledAt < 5000, `the home page settles within 5 s at 1440x900 (settled at ${settledAt === null ? 'never' : Math.round(settledAt) + ' ms'}: ${info})`);
  // Check 6: every view off screen is paused, whether or not it has drawn yet, and no clock moves.
  const offA = await p.evaluate(() => window.IsomerFx.views.filter((v) => !v.parent && !v.visible).map((v) => [v.id, !!v.gate && v.gateOpen, window.IsomerFx.timeOf(v)]));
  await p.waitForTimeout(1200);
  const offB = await p.evaluate(() => window.IsomerFx.views.filter((v) => !v.parent && !v.visible).map((v) => [v.id, !!v.gate && v.gateOpen, window.IsomerFx.timeOf(v)]));
  const open = offB.filter(([, g]) => g).length, moved = offB.filter(([id, , t]) => offA.some(([a, , ta]) => a === id && ta !== t)).length;
  // (a catalogue card far off screen has no view at all: released, EffectView FAR_SCREENS; the rest are judged here)
  const released = await p.evaluate(() => document.querySelectorAll('.fxv[data-fx]:not([data-fx-view])').length);
  check(offB.length > 0 && open === 0 && moved === 0, `views off screen at the top of the home page are paused, clocks included (${offB.length} off screen, ${open} running, ${moved} clock(s) moved; ${released} far off screen released)`);
  await c.close();
}

// ---------------------------------------------------------------- flashes: the first second, every 50 ms
// The browser's own screencast hands over every painted frame from the moment the page is requested; the
// frame on screen at each 50 ms tick of the first second is checked, cropped to the hero frames or a card.
function regionStats(png, r) {
  const sx = png.width / 1440;
  const x0 = Math.max(0, Math.round(r.x * sx)), y0 = Math.max(0, Math.round(r.y * sx));
  const x1 = Math.min(png.width, Math.round((r.x + r.w) * sx)), y1 = Math.min(png.height, Math.round((r.y + r.h) * sx));
  let sum = 0, white = 0, n = 0;
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
    const i = (y * png.width + x) * 4;
    const l = 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2];
    sum += l; if (l > 235) white++; n++;
  }
  return n ? { mean: sum / n, white: white / n } : null;
}
{
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  watch(p, 'flash ');
  const flashes = [];
  const shoot = async (path, targets) => {
    const cdp = await c.newCDPSession(p);
    const frames = [];
    cdp.on('Page.screencastFrame', (f) => { frames.push({ at: Date.now(), ts: f.metadata.timestamp * 1000, data: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    // Arrive from a dark page, as from another tab of the site; frames painted before this page's own first paint
    // still belong to that page and are skipped.
    await p.setContent('<body style="margin:0;background:#070708"></body>');
    await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
    const t0 = Date.now();
    await p.goto(base + path, { waitUntil: 'commit' });
    const rects = [];
    while (Date.now() - t0 < 1000) {
      const r = await p.evaluate((sels) => sels.map((s) => { const el = document.querySelector(s); if (!el) return null; const b = el.getBoundingClientRect(); return b.width ? { x: b.x, y: b.y, w: b.width, h: b.height } : null; }), targets.map((t) => t.sel)).catch(() => targets.map(() => null));
      rects.push({ at: Date.now(), r });
      await p.waitForTimeout(50);
    }
    await p.waitForTimeout(150);
    const firstPaint = await p.evaluate(() => { const e = performance.getEntriesByType('paint')[0]; return e ? performance.timeOrigin + e.startTime : performance.timeOrigin; });
    await cdp.send('Page.stopScreencast');
    await cdp.detach();
    let checked = 0;
    const decoded = new Map();
    for (let tick = t0 + 50; tick <= t0 + 1000; tick += 50) {
      const f = [...frames].reverse().find((x) => x.at <= tick && x.ts >= firstPaint - 1);
      const rr = [...rects].reverse().find((x) => x.at <= tick);
      if (!f || !rr) continue;
      if (!decoded.has(f)) decoded.set(f, PNG.sync.read(Buffer.from(f.data, 'base64')));
      targets.forEach((t, i) => {
        const r = rr.r[i];
        if (!r) return;
        const st = regionStats(decoded.get(f), r);
        if (!st) return;
        checked++;
        if (t.dark && (st.white > 0.25 || st.mean > 200)) {
          flashes.push(`${t.name} at ${tick - t0} ms (mean ${st.mean.toFixed(0)}, ${(st.white * 100).toFixed(0)}% near-white)`);
          writeFileSync(join(shots, `smoke-flash-${t.name}.png`), PNG.sync.write(decoded.get(f)));
        }
      });
    }
    return { checked, frames: frames.length };
  };
  const dark = (e) => luminance(e.bg) < 0.3;
  const a = await shoot('/', [{ sel: '[data-stage-web]', dark: dark(hero), name: 'hero-web' }, { sel: '[data-stage-ios]', dark: dark(hero), name: 'hero-phone' }]);
  const first = effects.find((e) => dark(e)) ?? effects[0];
  const b = await shoot('/effects', [{ sel: `[data-card-media="${first.name}"]`, dark: dark(first), name: `card-${first.name}` }]);
  check(!flashes.length && a.checked >= 20 && b.checked >= 10, `no near-white frame on a dark effect in the first second, checked every 50 ms (hero: ${a.checked} crops of ${a.frames} painted frames, ${first.name} card: ${b.checked} of ${b.frames})${flashes.length ? ': ' + flashes.join('; ') : ''}`);
  await c.close();
}

// ---------------------------------------------------------------- landing
await page.goto(base + '/', { waitUntil: 'load' });
await settle(page);
await page.waitForTimeout(800);
check((await page.locator('h1').first().textContent()) === 'One effect.SwiftUI and React.', 'landing names both platforms');
const frameLinks = await page.evaluate(() => [...document.querySelectorAll('iframe[data-view]')].map((f) => { try { return !!f.contentWindow.__isomerLink; } catch { return false; } }));
check(frameLinks.length > 0 && frameLinks.every(Boolean), `every demo frame draws through the shared WebGL context (${frameLinks.filter(Boolean).length}/${frameLinks.length})`);
const heroWeb = page.locator('[data-stage-web]');
const heroIos = page.locator('[data-stage-ios]');
check((await heroWeb.locator(`iframe[data-effect="${hero.name}"]`).count()) === 1, `hero browser frame runs ${hero.name} on its demo`);
const phoneLive = hero.iosClip ? (await heroIos.locator('video[data-phone="clip"]').count()) === 1 : (await heroIos.locator(`[data-fx="${hero.name}"]`).count()) === 1;
check(phoneLive, `hero phone frame plays ${hero.iosClip ? 'the simulator recording' : `${hero.name} live, the same effect`}`);
// Read the actual render arguments, never the mirror's source or the document clocks.
// Each sequence must advance, stay linked and agree on every frame, including after Replay.
const clockSequence = async () => {
  await page.waitForFunction(() => document.querySelectorAll('.hero .fxv[data-live]').length === 2);
  return page.evaluate(async () => {
    const E = window.IsomerFx;
    const view = (side) => E.views.find((v) => v.id === document.querySelector(`[data-stage-${side}] .fxv`).dataset.fxView);
    const p = view('ios'), w = view('web');
    const times = [];
    for (let i = 0; i < 120; i++) {
      await new Promise(requestAnimationFrame);
      if (!p || !w || !p.shown || !w.shown || p.mirror !== w || p.demoT === null || w.demoT === null) return { ok: false, count: i };
      times.push([w.demoT, p.demoT]);
    }
    const gap = Math.max(...times.map(([a, b]) => Math.abs(a - b)));
    return { ok: gap < 0.02 && times.at(-1)[0] > times[0][0], count: times.length, gap, first: times[0], last: times.at(-1) };
  });
};
const clocks = [];
if (!hero.iosClip) {
  clocks.push(await clockSequence());
  const old = await heroWeb.locator('iframe').elementHandle();
  await page.locator('.hero [data-replay]').click();
  await old.waitForElementState('hidden');
  clocks.push(await clockSequence());
}
check(hero.iosClip || (clocks.every((r) => r.ok) && clocks[1].first[0] < clocks[0].last[0]), `Home clocks before and after Replay: ${JSON.stringify(clocks)}`);
const heroText = await page.locator('.hero').textContent();
check(!(await page.locator('.hero [role="slider"]').count()) && !/Simulator frame at|Both at|Drag to pick/.test(heroText), 'the hero has no scrubber, no stop points and no captions');
const dim = await heroIos.evaluate((el) => [...el.querySelectorAll('*')].some((n) => { const o = parseFloat(getComputedStyle(n).opacity); return o > 0.05 && o < 0.95; }));
check(!dim, 'nothing in the phone frame is dimmed');
const h1 = await heroWeb.screenshot();
await page.waitForTimeout(1800);
const h2 = await heroWeb.screenshot();
writeFileSync(join(shots, 'smoke-hero-a.png'), h1);
writeFileSync(join(shots, 'smoke-hero-b.png'), h2);
check(!h1.equals(h2) && stats(h1).sd > 6, `hero browser frame animates and is not blank (spread ${stats(h1).sd.toFixed(1)})`);
const p1 = await heroIos.screenshot();
await page.waitForTimeout(900);
const p2 = await heroIos.screenshot();
check(!p1.equals(p2) && stats(p1).sd > 6, 'hero phone frame animates and is not blank');
check((await badgeScore(page.locator('.hero [data-badge]'))) === score(hero), `hero badge reads the record (${score(hero)})`);
// Check 14: a demo view's poster is its own demo page at the poster moment, in the view's shape.
const posterOf = (sel) => page.locator(sel).evaluate((el) => getComputedStyle(el).backgroundImage.split(/,(?![^(]*\))/)[0].replace(/^.*\/posters\//, '').replace(/["')]+$/, '')).catch(() => null);
const shapes = [await posterOf('[data-stage-web] .fxv-poster'), await posterOf('[data-stage-ios] .fxv-poster')];
check(!hero.demoPosters || (new RegExp(`^${hero.name}-r\\d+(-wk)?(-d\\d+)?\\.jpg$`).test(shapes[0] ?? '') && new RegExp(`^${hero.name}-p(-wk)?(-d\\d+)?\\.jpg$`).test(shapes[1] ?? '')), `the hero's posters are its demo page in each frame's shape (${shapes.join(', ')})`);
check(effects.filter((e) => e.demo).every((e) => e.demoPosters), `every demo effect has its shaped posters (${effects.filter((e) => e.demoPosters).length} of ${effects.filter((e) => e.demo).length})${effects.filter((e) => e.demo && !e.demoPosters).map((e) => ' ' + e.name).join(',')}`);
// Check 10: an example page's controls do something, and nothing in it navigates. Every button in the hero's
// demo and the full-bleed Glasscast page changes the page when pressed; no link anywhere in them.
{
  const dead = [], links = [];
  for (const sel of ['[data-stage-web] iframe', '[data-band="glasscast"] iframe']) {
    if (!(await page.locator(sel).count())) continue;
    await page.locator(sel).first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    const frame = await (await page.$(sel)).contentFrame();
    const url0 = frame.url();
    links.push(...(await frame.locator('a[href]').evaluateAll((as) => as.map((a) => a.textContent.trim()))));
    const state = () => frame.evaluate(() => document.body.innerText.replace(/\s+/g, ' ') + [...document.querySelectorAll('[aria-pressed],[aria-expanded],[hidden]')].map((e) => e.outerHTML.slice(0, 120)).join('|'));
    const buttons = [];
    for (const b of await frame.$$('button')) if (await b.isVisible()) buttons.push([b, (await b.textContent()).trim()]);
    for (const [b, label] of buttons) {
      const before = await state();
      await b.click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(250);
      if ((await state()) === before) dead.push(`${sel.includes('stage') ? hero.name : 'glasscast'}: ${label}`);
      await page.keyboard.press('Escape');
    }
    if (frame.url() !== url0) dead.push(`${sel}: navigated to ${frame.url()}`);
  }
  check(!dead.length && !links.length && page.url() === base + '/', `the example pages' buttons all do something and nothing in them navigates${dead.length ? ': dead ' + dead.join(', ') : ''}${links.length ? ': links ' + links.join(', ') : ''}`);
  await page.goto(base + '/', { waitUntil: 'load' });
  await settle(page);
  await page.waitForTimeout(600);
}
check(!contextWarnings.length, `no "too many WebGL contexts" warnings (${contextWarnings.length})`);
const ctxCount = await page.evaluate(() => window.__gl);
check(ctxCount === 1, `the landing page holds one WebGL context for every view (${ctxCount})`);
const grain = await page.evaluate(() => { const s = getComputedStyle(document.body, '::after'); return [s.backgroundImage.includes('feTurbulence'), s.animationName, s.position]; });
check(grain[0] && grain[1] === 'none' && grain[2] === 'fixed', `grain overlay is on and never animated (${grain[1]})`);
const fontsOk = await page.evaluate(async () => { await document.fonts.ready; return [document.fonts.check('16px "Mona Sans"'), [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family)]; });
check(fontsOk[0] && fontsOk[1].includes('Mona Sans'), `Mona Sans is self-hosted and loaded (${[...new Set(fontsOk[1])].join(', ')})`);
check((await page.request.get(base + '/fonts/MonaspaceNeon-Var.woff2')).status() === 200, 'Monaspace Neon is served from /fonts');
check(!(await page.locator('[data-readout], .metrics').count()), 'the stats row and the readout are gone');

// Badges never move: every badge on the page, measured while the effects play.
const b0 = await badgeRects(page);
let moved = 0;
for (let i = 0; i < 8; i++) { await page.waitForTimeout(300); if ((await badgeRects(page)) !== b0) moved++; }
scored(b0.length > 0 && moved === 0, `no badge moves or resizes while the effects play (${b0.split('|').length} badges, 8 samples)`);
// The sheet floats: opening it moves nothing.
const heroBadge = page.locator('.hero [data-badge]');
if (noScores) skip('hovering the badge opens its sheet, moves nothing, and closes');
else {
await heroBadge.scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
const docH = await page.evaluate(() => document.documentElement.scrollHeight);
const bb = await heroBadge.boundingBox();
await page.mouse.move(1, 1);
await heroBadge.hover();
await page.waitForSelector('[data-sheet]', { timeout: 3000 }).catch(() => {});
const sheet = page.locator('[data-sheet]');
const sheetImgs = await sheet.locator('img[data-side]').count();
const sheetNums = await sheet.locator('dd').count();
const bb2 = await heroBadge.boundingBox();
check((await sheet.count()) === 1 && (hero.parity ? sheetImgs === 2 && sheetNums === 3 : true), `hovering the badge opens its sheet: both captures with a seam and the three raw numbers (${sheetImgs} images, ${sheetNums} numbers)`);
check(bb.x === bb2.x && bb.y === bb2.y && bb.width === bb2.width && docH === (await page.evaluate(() => document.documentElement.scrollHeight)), 'opening the sheet moves nothing on the page');
await page.mouse.move(5, 5);
await page.waitForSelector('[data-sheet]', { state: 'detached', timeout: 2000 }).catch(() => {});
check((await sheet.count()) === 0, 'the sheet closes when the pointer leaves');
}

// The full-bleed bands are live.
const band = (name) => page.locator(`[data-band="${name}"]`);
for (const name of ['shallows', 'glasscast', 'lettering', 'closing']) {
  if (!(await band(name).count())) continue;
  await band(name).scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  const sel = `[data-band="${name}"] .fxv`;
  const v1 = await viewOf(page, sel);
  await page.waitForTimeout(700);
  const v2 = await viewOf(page, sel);
  check(v1 && v2 && v2.live && v2.ready && v2.draws > v1.draws, `the ${name} band is live (${v1?.draws} then ${v2?.draws} frames)`);
}
// The lettering is Gilt compiled with the heading.
if (data.lettering?.name) {
  const sign = await page.locator('[data-band="lettering"] .sign').screenshot();
  check(stats(sign).sd > 8, `the lettering heading draws through Gilt (${data.lettering.name}, spread ${stats(sign).sd.toFixed(1)})`);
}
// The live knob moves the effect and the code.
if (await band('shallows').count()) {
  await band('shallows').scrollIntoViewIfNeeded();
  const code0 = await page.locator('[data-live-code]').textContent();
  const knob = page.locator('[data-live-knob]');
  await knob.fill(String(await knob.getAttribute('max')));
  await page.locator('[data-live-preset]').nth(2).click();
  await page.waitForTimeout(300);
  const code1 = await page.locator('[data-live-code]').textContent();
  check(code0 !== code1 && /cellSize=\{\d+\}/.test(code1), `the live knob rewrites the code as it moves ("${code1.trim()}")`);
}
// Check 12: code on the page is the greys plus the one accent (lightened on dark), nothing else.
{
  const allowed = new Set(['rgb(243, 241, 236)', 'rgba(243, 241, 236, 0.62)', 'rgb(255, 176, 138)', 'rgb(166, 162, 155)']);
  const colours = await page.locator('[data-live-code] span, [data-lettering-spec] span').evaluateAll((es) => es.map((e) => getComputedStyle(e).color));
  const off = [...new Set(colours.filter((c) => !allowed.has(c)))];
  check(colours.length > 0 && !off.length, `the home page's code is greys and the accent only (${colours.length} tokens${off.length ? ', off the palette: ' + off.join(', ') : ''})`);
}
// The closing band: two install commands and nothing else.
const closing = band('closing');
const closingCmds = await closing.locator('button[data-copy]').evaluateAll((bs) => bs.map((b) => b.dataset.copy));
const closingText = await closing.locator('h1, h2, h3, p').count();
check(closingCmds.length === 2 && closingCmds.some((c) => c.includes('shadcn')) && closingCmds.some((c) => c.includes('--swift')) && closingText === 0, `the closing band holds the two install commands and nothing else (${closingCmds.length})`);

// The home grid: the cards on screen run, at most 8; the rest stand still.
const grid = page.locator('#catalog-grid');
check((await grid.getAttribute('data-mode')) === 'viewport', 'the home grid runs the cards on screen');
await page.locator('#catalog').scrollIntoViewIfNeeded();
await page.evaluate(() => document.querySelector('#catalog-grid').scrollIntoView({ block: 'start' }));
await page.waitForTimeout(1500);
const homeLive = await page.evaluate(() => [...document.querySelectorAll('#catalog-grid [data-card]')].map((c) => { const r = c.querySelector('.preview').getBoundingClientRect(); return { live: c.dataset.live === 'true', on: r.bottom > 0 && r.top < innerHeight }; }));
const liveN = homeLive.filter((c) => c.live).length;
check(liveN > 0 && liveN <= LIVE_LIMIT && homeLive.every((c) => !c.live || c.on), `${liveN} home cards live, all on screen, at most ${LIVE_LIMIT}`);
check(homeLive.filter((c) => !c.on).every((c) => !c.live), 'home cards off screen stand still');
const cards = page.locator('#catalog-grid [data-card]');
check((await cards.count()) === Math.min(9, effects.length), `the home grid is the featured nine (${await cards.count()})`);
const blurbs = await cards.evaluateAll((cs) => cs.map((c) => c.querySelector('[data-blurb]')?.textContent?.trim() ?? ''));
check(blurbs.every((t) => t.length > 0) && !blurbs.some((t) => t.includes('—')), 'every card has a one-sentence caption, no em dash');
const chips = await cards.evaluateAll((cs) => cs.map((c) => [c.dataset.card, c.querySelector('[data-badge]')?.getAttribute('data-score')]));
check(chips.every(([n, c]) => (c ?? null) === score(effects.find((x) => x.name === n))), 'every card badge reads the record');
await page.screenshot({ path: join(shots, 'smoke-catalog.png') });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check(overflow <= 0, `landing has no sideways overflow (${overflow}px)`);

// Theme: ?theme=light, and the toggle.
await page.goto(base + '/?theme=light', { waitUntil: 'load' });
await settle(page);
const lightBg = await page.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.documentElement).backgroundColor]);
check(lightBg[0] === 'light' && lightBg[1] === 'rgb(243, 241, 236)', `?theme=light paints the paper background (${lightBg.join(', ')})`);
await page.locator('[data-theme-toggle]').click();
check((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'the theme toggle switches back to dark');
await page.evaluate(() => localStorage.removeItem('isomer-theme'));

// Search: Ctrl K opens, typing filters, Enter goes.
await page.goto(base + '/', { waitUntil: 'load' });
await settle(page);
await page.keyboard.press('Control+k');
const last = effects[effects.length - 1];
await page.locator('.palette input').fill(last.title.slice(0, 4));
await page.keyboard.press('Enter');
await page.waitForURL(`**/effects/${last.name}`).catch(() => {});
check(page.url().endsWith(`/effects/${last.name}`), `search palette finds and opens ${last.name}`);

// ---------------------------------------------------------------- /effects
await page.goto(base + '/', { waitUntil: 'load' });
await page.locator('a[data-nav="/effects"]').click();
await page.waitForURL('**/effects').catch(() => {});
check(page.url().endsWith('/effects'), '"Browse effects" in the nav opens the grid');
await page.goto(base + '/effects', { waitUntil: 'load' });
await settle(page);
check((await page.locator('h1').first().textContent()) === 'Effects' && (await page.locator('#catalog-grid [data-card]').count()) === effects.length, '/effects lists every effect');
// Check 9: a badge's size is fixed per variant, whatever its verdict says.
const widths = await page.locator('.badge').evaluateAll((bs) => bs.map((b) => [b.dataset.size, b.dataset.verdict, Math.round(b.getBoundingClientRect().width * 100) / 100]));
const bySize = {};
for (const [size, verdict, w] of widths) (bySize[size] ??= new Set()).add(w);
const verdicts = new Set(widths.map(([, v]) => v));
check(Object.values(bySize).every((ws) => ws.size === 1), `every badge of a size has one width whatever its verdict (${Object.entries(bySize).map(([k, ws]) => `${k}: ${[...ws].join('/')} px`).join(', ')}; verdicts ${[...verdicts].join(', ')})`);
const bigMode = await page.locator('#catalog-grid').getAttribute('data-mode');
check(bigMode === (effects.length > LIVE_LIMIT ? 'hover' : 'all'), `${effects.length} cards: ${bigMode === 'hover' ? 'they stand still and play on hover' : 'all run'}`);
if (bigMode === 'hover') {
  await page.mouse.move(5, 5);
  await page.waitForTimeout(4200);
  const firstCard = page.locator('#catalog-grid [data-card]').first();
  const sel = `[data-card-media="${names[0]}"]`;
  // Check 7: with no input a card is its still picture and nothing else: no view, no demo page.
  const s1 = await viewOf(page, sel);
  const rest = await page.evaluate(() => ({ views: window.IsomerFx?.views.filter((v) => v.box?.closest('[data-card]')).length ?? 0, frames: document.querySelectorAll('#catalog-grid iframe').length }));
  check(!s1 && rest.views === 0 && rest.frames === 0, `with no input every card is its still picture: no view, no demo page (${rest.views} views, ${rest.frames} demo pages)`);
  check((await firstCard.locator('.play').count()) === 1, 'a card at rest shows a play mark');
  await firstCard.locator('.preview').hover();
  await page.waitForTimeout(900);
  const s3 = await viewOf(page, sel);
  await page.waitForTimeout(600);
  const s4 = await viewOf(page, sel);
  check(s3?.live && s4.draws > s3.draws && s3.t >= s3.posterT, `hovering a card plays it from its poster moment (${s3?.draws} then ${s4?.draws} frames, at ${s3?.t?.toFixed(2)} s)`);
  // Left, it shows its still picture again at once, and its view is let go at once (no view is kept).
  await page.mouse.move(5, 5);
  await page.waitForTimeout(250);
  const posterBack = await page.locator(`${sel} .fxv`).evaluate((e) => !e.hasAttribute('data-live'));
  const frames5 = await page.locator(`${sel} iframe`).count();
  check(posterBack && frames5 === 0, `a card left shows its still picture again, and its view is let go at once (${posterBack ? 'poster back' : 'still live'}, ${frames5} demo pages left 250 ms later)`);
  // A quick return: played 2 s, left, back 120 ms later: a new view, from its still picture's moment.
  {
    const bb = await firstCard.locator('.preview').boundingBox();
    await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await page.waitForFunction((s) => document.querySelector(`${s} .fxv`)?.hasAttribute('data-live'), sel, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(2000);
    const id1 = await page.locator(`${sel} .fxv`).getAttribute('data-fx-view');
    await page.mouse.move(5, 5); await page.waitForTimeout(120);
    await page.mouse.move(bb.x + bb.width / 2 + 3, bb.y + bb.height / 2);
    await page.waitForFunction((s) => document.querySelector(`${s} .fxv`)?.hasAttribute('data-live'), sel, { timeout: 8000 }).catch(() => {});
    const back = await viewOf(page, sel);
    const id2 = await page.locator(`${sel} .fxv`).getAttribute('data-fx-view');
    check(id2 && id2 !== id1 && back && back.t - back.posterT < 0.5, `a quick return makes a new view from the still picture's moment (view ${id1} then ${id2}, at ${back?.t?.toFixed(2)} s, poster moment ${back?.posterT})`);
    await page.mouse.move(5, 5); await page.waitForTimeout(300);
  }
  // Keyboard focus plays a card as the pointer does; focus moved on, it stops (its still picture again).
  {
    const second = page.locator('#catalog-grid [data-card]').nth(1);
    const sel2 = `[data-card-media="${names[1]}"]`;
    await second.scrollIntoViewIfNeeded();
    await page.mouse.move(5, 5);
    // (the card before it focused, then Tab: the browser's own keyboard focus, as a visitor tabbing through)
    await page.locator('#catalog-grid [data-card]').first().focus();
    // (Tab until the second card itself has focus: a badge inside the first card may come between)
    for (let k = 0; k < 6; k++) { await page.keyboard.press('Tab'); if (await page.evaluate((n) => document.activeElement?.matches?.(`[data-card="${n}"]`), names[1])) break; }
    const focusedOn = await page.evaluate(() => document.activeElement?.closest('[data-card]')?.dataset.card ?? null);
    const playing = await page.waitForFunction((s) => document.querySelector(`${s} .fxv`)?.hasAttribute('data-live'), sel2, { timeout: 8000 }).then(() => true, () => false);
    // (focus moved on past the card: Tab until it is outside it)
    for (let k = 0; k < 6; k++) { await page.keyboard.press('Tab'); if (!(await page.evaluate((n) => !!document.activeElement?.closest?.(`[data-card="${n}"]`), names[1]))) break; }
    await page.waitForTimeout(250);
    const stopped = await page.locator(`${sel2} .fxv`).evaluate((e) => !e.hasAttribute('data-live'));
    check(focusedOn === names[1] && playing && stopped, `keyboard focus plays a card and moving focus on stops it (focus on ${focusedOn}, ${playing ? 'played' : 'did not play'}, ${stopped ? 'stopped' : 'still playing'} after focus moved on)`);
    await page.locator('body').evaluate((b) => { document.activeElement?.blur?.(); });
  }
  await page.evaluate(() => scrollTo(0, 0));
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  // A filter with 8 or fewer cards runs them all.
  const small = [...new Set(effects.map((e) => e.category))].find((c) => effects.filter((e) => e.category === c).length <= LIVE_LIMIT);
  if (small) {
    await page.locator(`button[data-filter="${small}"]`).click();
    await page.waitForTimeout(1500);
    const m = await page.locator('#catalog-grid').getAttribute('data-mode');
    const lives = await page.locator('#catalog-grid [data-card]:not([hidden])').evaluateAll((cs) => cs.map((c) => c.dataset.live));
    check(m === 'all' && lives.every((l) => l === 'true'), `filtering to ${small} (${lives.length} cards) runs every card`);
    check(page.url().endsWith(`?kind=${encodeURIComponent(small)}`), `/effects keeps the filter in the URL (${page.url().replace(base, '')})`);
  }
}
const cats = [...new Set(effects.map((e) => e.category))];
await page.goto(`${base}/effects?kind=${encodeURIComponent(cats[0])}`, { waitUntil: 'load' });
await settle(page);
await page.waitForTimeout(300);
const opened = await page.locator('#catalog-grid [data-card]:not([hidden])').evaluateAll((cs) => cs.map((c) => c.dataset.category));
check(opened.length > 0 && opened.every((c) => c === cats[0]), `/effects?kind=${cats[0]} opens filtered (${opened.length})`);
const hrefs = await page.locator('#catalog-grid [data-card]').evaluateAll((cs) => cs.map((c) => c.getAttribute('href')));
check(hrefs.every((h, i) => h === `/effects/${names[i]}`), 'every card links to its effect page');
// A live demo in an iframe must never sit on top of the link.
await page.goto(base + '/effects', { waitUntil: 'load' });
await settle(page);
const notLinks = [], noNav = [];
for (const n of names) {
  const card = page.locator(`#catalog-grid [data-card="${n}"]`);
  await card.scrollIntoViewIfNeeded();
  const b = await card.locator('.preview').boundingBox();
  const pts = [[0.5, 0.5], [0.2, 0.8], [0.8, 0.2]].map(([fx, fy]) => [b.x + b.width * fx, b.y + b.height * fy]);
  const ok = await page.evaluate(([n, pts]) => pts.every(([x, y]) => { const el = document.elementFromPoint(x, y); return el && el.tagName !== 'IFRAME' && el.closest('a')?.getAttribute('href') === `/effects/${n}` && getComputedStyle(el).cursor === 'pointer'; }), [n, pts]);
  if (!ok) notLinks.push(n);
}
check(!notLinks.length, `every card preview is the link itself, with a hand cursor${notLinks.length ? ': ' + notLinks.join(', ') : ''}`);
for (const n of names.slice(0, 4)) {
  const card = page.locator(`#catalog-grid [data-card="${n}"]`);
  await card.scrollIntoViewIfNeeded();
  const b = await card.locator('.preview').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForURL(`**/effects/${n}`, { timeout: 5000 }).catch(() => noNav.push(n));
  await page.goBack({ waitUntil: 'load' });
  await settle(page);
}
check(!noNav.length, `clicking a card's preview opens its effect page${noNav.length ? ': ' + noNav.join(', ') : ''}`);
check((await page.request.get(base + '/effects/press')).status() === 404, '/effects/press (a fixture) is not a page');

// ---------------------------------------------------------------- every effect page
for (const e of effects) {
  const res = await page.goto(`${base}/effects/${e.name}`, { waitUntil: 'load' });
  await settle(page);
  const h = await page.locator('h1').first().textContent();
  const live = await page.locator(`[data-stage-web] iframe[data-effect="${e.name}"]`).count();
  const phone = await page.locator(`[data-stage-ios] [data-fx="${e.name}"], [data-stage-ios] video`).count();
  const side = await page.locator(`[data-side] a[aria-current="page"]`).getAttribute('href');
  check(res.status() === 200 && h === e.title && live === 1 && phone === 1 && side === `/effects/${e.name}`, `/effects/${e.name}: "${h}", live in both frames, current in the sidebar`);
  const shown = await badgeScore(page.locator('#parity [data-badge]'));
  const legacy = await page.locator('.crumbs, .tags, [data-tab], .strip, [data-thumb]').count();
  check(shown === score(e) && !legacy && (await page.locator('[data-code]').count()) === 1, `/effects/${e.name}: one parity line with the badge (${shown}), the code panel, no crumbs, tabs or dossier`);
  if (e === hero || e === effects[1]) await page.screenshot({ path: join(shots, `smoke-effect-${e.name}.png`) });
}

// Check 2: Still frame shows what reduced motion shows and stops there, the demo's clock and its own motion
// included; turning it off carries on from that moment. Lathe flicks its knob on its own 700 ms after it loads;
// the hero effect is a demo whose time runs on its own clock.
const stageView = (p) => viewOf(p, '[data-stage-web]');
const stageReady = (p) => p.waitForFunction(() => !!document.querySelector('[data-stage-web] .fxv[data-ready]'), null, { timeout: 15000 }).catch(() => {});
if (names.includes('lathe')) {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  watch(p, 'still ');
  await p.goto(`${base}/effects/lathe`, { waitUntil: 'load' });
  await p.waitForFunction(() => document.documentElement.dataset.hydrated === '1');
  await p.locator('[data-still]').click();
  await p.waitForTimeout(400);
  await stageReady(p);
  await p.waitForTimeout(1200);
  const knob = p.frameLocator('[data-stage-web] iframe').locator('.lt-knob');
  const a = { level: await knob.getAttribute('aria-valuenow'), v: await stageView(p) };
  await p.waitForTimeout(4000);
  const b = { level: await knob.getAttribute('aria-valuenow'), v: await stageView(p) };
  // Check 12: Lathe's level uses Mona Sans' own figures (its tabular ones draw a slashed zero) in a fixed box.
  const fig = await p.frameLocator('[data-stage-web] iframe').locator('.lt-num').evaluate((e) => getComputedStyle(e).fontVariantNumeric);
  check(fig === 'normal', `Lathe's level has no tabular figures (${fig})`);
  check(a.v && b.v && a.level === b.level && a.v.draws === b.v.draws && !b.v.gateOpen && b.v.t === b.v.posterT,
    `Still frame holds Lathe on its poster moment: no flick, no new frames, clock paused (${a.level} then ${b.level} dB, ${a.v?.draws} then ${b.v?.draws} frames, at ${b.v?.t} s)`);
  // Check 5: a knob that sizes the demo's content rebuilds it: the ring and the hit area follow Diameter.
  await p.locator('[data-still]').click();
  const dia = p.locator('input[type="range"][data-knob="diameter"]');
  if (await dia.count()) {
    await dia.fill('210');
    await p.waitForTimeout(800);
    const box = await p.frameLocator('[data-stage-web] iframe').locator('.lt-stage').evaluate((e) => Math.round(e.getBoundingClientRect().width));
    const phoneBox = await p.frameLocator('[data-stage-ios] iframe').locator('.lt-stage').evaluate((e) => Math.round(e.getBoundingClientRect().width)).catch(() => null);
    check(box === Math.round(210 * 1.6) && phoneBox === box, `Diameter 210 rebuilds Lathe's knob in both frames (${box} and ${phoneBox} px wide, want ${Math.round(210 * 1.6)})`);
  }
  // Check 13: the phone's page says what the browser frame's says.
  await p.locator('[data-reset]').click();
  await p.locator('[data-stage]').scrollIntoViewIfNeeded();
  // Reset reconfigures the demo asynchronously. Send End only once both
  // documents have applied the default diameter and are running again.
  const defaultDiameter = effects.find((e) => e.name === 'lathe').knobs.find((k) => k.name === 'diameter').default;
  await p.waitForFunction((diameter) => ['web', 'ios'].every((side) => {
    const host = document.querySelector(`[data-stage-${side}] .fxv[data-live] iframe`);
    const ring = host?.contentDocument?.querySelector('.lt-stage');
    return ring && Math.round(ring.getBoundingClientRect().width) === Math.round(diameter * 1.6);
  }), defaultDiameter, { timeout: 8000 });
  await knob.focus();
  await knob.press('End');
  await p.waitForTimeout(3500);
  const read = async (sel) => p.frameLocator(sel).locator('.lt-num').textContent().catch(() => null);
  const [webDb, phoneDb] = [await read('[data-stage-web] iframe'), await read('[data-stage-ios] iframe')];
  check(webDb !== null && webDb === phoneDb && webDb === '0', `the phone's readout matches the browser frame's after End (${webDb} dB and ${phoneDb} dB)`);
  await c.close();
}
{
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  watch(p, 'still ');
  await p.goto(`${base}/effects/${hero.name}`, { waitUntil: 'load' });
  await p.waitForFunction(() => document.documentElement.dataset.hydrated === '1');
  await stageReady(p);
  await p.waitForTimeout(500);
  await p.locator('[data-still]').click();
  await p.waitForTimeout(400);
  await stageReady(p);
  await p.waitForTimeout(3000);
  const held = await stageView(p);
  await p.locator('[data-still]').click();
  await p.waitForTimeout(150);
  const after = await stageView(p);
  check(held && after && held.t === hero.posterT && after.t >= hero.posterT && after.t < hero.posterT + 0.6,
    `Still frame holds ${hero.name} on ${hero.posterT} s, and turning it off carries on from there (held at ${held?.t} s, ${after?.t?.toFixed(3)} s just after)`);
  await c.close();
}

// Knobs reach the renderer, presets, reset, the props line, the code panel, the proof.
const target = effects.find((e) => e.knobs.some((k) => k.type === 'float') && e.parity) ?? effects[0];
await page.goto(`${base}/effects/${target.name}`, { waitUntil: 'load' });
await settle(page);
await page.locator('[data-still]').click();
await page.waitForTimeout(400);
await stageReady(page);
await page.waitForTimeout(400);
// What the visitor sees: the screen over the browser frame's view (not the element's own rendering, not the whole stage,
// whose slider thumb moves), before and after, and the live layer being what is on screen (taking it away for one
// shot changes the picture: a poster kept on top would leave the picture as it was whatever the knob).
const stageEl = page.locator('[data-stage-web] .fxv');
const screenOver = async (el) => { await el.evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.mouse.move(0, 0); await page.waitForTimeout(300); const b = await el.boundingBox(); return PNG.sync.read(await page.screenshot({ clip: { x: b.x, y: Math.max(0, b.y), width: b.width, height: Math.min(b.height, 900 - Math.max(0, b.y)) } })); };
const pxDiffer = (a, b) => { let n = 0; for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - b.data[i]) > 24 || Math.abs(a.data[i + 1] - b.data[i + 1]) > 24 || Math.abs(a.data[i + 2] - b.data[i + 2]) > 24) n++; return n; };
const k1 = await screenOver(stageEl);
const slider = page.locator('input[type="range"][data-knob]').first();
const knobName = await slider.getAttribute('data-knob');
const max = await slider.getAttribute('max');
await slider.fill(max);
await page.waitForTimeout(700);
const k2 = await screenOver(stageEl);
await stageEl.evaluate((e) => e.querySelector(':scope > .fxv-live').style.setProperty('visibility', 'hidden', 'important'));
await page.waitForTimeout(100);
const k3 = await screenOver(stageEl);
await stageEl.evaluate((e) => e.querySelector(':scope > .fxv-live').style.removeProperty('visibility'));
const knobMoved = pxDiffer(k1, k2), knobSeen = pxDiffer(k2, k3);
check(knobMoved >= (k1.width * k1.height) / 100 && knobSeen >= 200, `moving the ${knobName} slider changes the held frame on screen on /effects/${target.name} (${knobMoved} pixels changed; taking the live layer away changes ${knobSeen})`);
const props = await page.locator('[data-props] button[data-copy]').evaluateAll((bs) => bs.map((b) => b.dataset.copy));
check(props[0]?.includes(`${knobName}={`) && props[1]?.includes(`${knobName}:`), `the props line fills in the changed knob for React and SwiftUI (${props[0]})`);
const presets = page.locator('[data-presets] button');
if ((await presets.count()) > 1) {
  await presets.nth(1).click();
  check((await presets.nth(1).getAttribute('aria-pressed')) === 'true' && (await presets.nth(0).getAttribute('aria-pressed')) === 'false', `a preset applies its knobs (${await presets.nth(1).getAttribute('data-preset')})`);
}
await page.locator('[data-reset]').click();
check((await presets.nth(0).getAttribute('aria-pressed')) === 'true', 'Reset returns to the default knobs');
await page.locator('[data-still]').click();
// The code panel.
const panel = page.locator('[data-code]');
await panel.scrollIntoViewIfNeeded();
const picked = [];
for (const key of ['react', 'swift', 'spec', 'metal']) {
  await page.locator('[data-picker]').click();
  const opt = page.locator(`[data-pick="${key}"]`);
  if (!(await opt.count())) { await page.keyboard.press('Escape'); continue; }
  await opt.click();
  picked.push(`${key}:${await page.locator('[data-code-path]').textContent()}`);
}
check(picked.length >= 3 && picked.some((p) => p.startsWith('spec:specs/')), `the file picker switches files (${picked.join(', ')})`);
await page.locator('[data-picker]').click();
await page.locator('[data-pick="react"]').click();
const scrollers = await panel.evaluate((el) => [el, ...el.querySelectorAll('*')].filter((n) => { const s = getComputedStyle(n); return /(auto|scroll)/.test(s.overflowY + s.overflowX) || n.scrollWidth > n.clientWidth + 1 && s.overflowX !== 'visible' && n.tagName === 'PRE'; }).length);
check(scrollers === 0, `the code panel has no inner scrollbar (${scrollers} scrolling element(s))`);
const before = await panel.evaluate((el) => ({ h: el.getBoundingClientRect().height, body: el.querySelector('.panel-body').scrollHeight - el.querySelector('.panel-body').clientHeight }));
const hasExpand = await panel.locator('[data-expand]').count();
if (hasExpand) {
  await panel.locator('[data-expand]').click();
  await page.waitForTimeout(200);
  const after = await panel.evaluate((el) => ({ h: el.getBoundingClientRect().height, body: el.querySelector('.panel-body').scrollHeight - el.querySelector('.panel-body').clientHeight, collapsed: el.dataset.collapsed }));
  check(before.body > 0 && after.h > before.h && after.body <= 1 && after.collapsed === 'false', `Expand shows the whole file (${Math.round(before.h)} px to ${Math.round(after.h)} px)`);
  await panel.locator('[data-expand]').click();
} else check(false, 'the long React file is collapsed with an Expand button');
await page.locator('[data-code] .copy').click();
const clip = await page.evaluate(() => navigator.clipboard.readText());
check(clip.includes('export function'), 'the code panel copy button copies the file');
// See the proof.
if (noScores) skip('"See the proof" opens the badge sheet with both captures');
else {
  await page.locator('[data-proof]').click();
  await page.waitForSelector('[data-sheet]', { timeout: 3000 }).catch(() => {});
  check((await page.locator('[data-sheet] img[data-side]').count()) === 2, '"See the proof" opens the badge sheet with both captures');
  await page.keyboard.press('Escape');
}
check((await page.locator('a[data-open-in-app], svg.qr').count()) === 0, 'no phone handoff (Continue on iPhone, QR) on the effect page: the app is not distributed');
if (noScores) skip('the parity line names the rig');
else check((await page.locator('#parity [data-rig]').textContent()).includes(target.parity.device), 'the parity line names the rig');

// ?t= freezes the frame; reduced motion freezes it on the poster moment.
await page.goto(`${base}/effects/${hero.name}?t=2`, { waitUntil: 'load' });
await settle(page);
await page.waitForTimeout(500);
const f1 = await page.locator('[data-stage]').screenshot();
await page.waitForTimeout(900);
const f2 = await page.locator('[data-stage]').screenshot();
check(f1.equals(f2), '?t=2 freezes both frames');
const still = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const sp = await still.newPage();
watch(sp, 'reduced ');
await sp.goto(`${base}/effects/${hero.name}`, { waitUntil: 'load' });
await settle(sp);
await sp.waitForTimeout(500);
const r1 = await sp.locator('[data-stage]').screenshot();
await sp.waitForTimeout(900);
const r2 = await sp.locator('[data-stage]').screenshot();
check(r1.equals(r2), `reduced motion renders one still frame (poster ${hero.posterT} s)`);
await still.close();

// ---------------------------------------------------------------- /method
await page.goto(base + '/method', { waitUntil: 'load' });
await settle(page);
const usable = proofSets.filter((s) => effects.find((e) => e.name === s.name)?.captures.variants?.[s.variant]);
if (usable.length && noScores) skip('the scrubber, the wrong knob and the proof sheet on /method');
else if (usable.length) {
  const proof = effects.find((e) => e.name === usable[0].name);
  const web0 = await page.locator('[data-proof-web]').getAttribute('src');
  const scrub = page.locator('[data-proof-scrub]');
  await scrub.scrollIntoViewIfNeeded();
  const sb = await scrub.boundingBox();
  await page.mouse.click(sb.x + 2, sb.y + sb.height / 2);
  await page.waitForTimeout(200);
  const web1 = await page.locator('[data-proof-web]').getAttribute('src');
  const ios1 = await page.locator('[data-proof-ios]').getAttribute('src');
  const t0 = Object.keys(proof.captures.ios).map(Number).sort((a, b) => a - b)[0];
  check(web0 !== web1 && web1.endsWith(`web-t${t0}.png`) && ios1.endsWith(`ios-t${t0}.png`), `the scrubber moves both captures to ${t0} s`);
  await page.waitForFunction(() => document.querySelector('[data-heat]')?.dataset.ready === '1', null, { timeout: 8000 }).catch(() => {});
  const heatA = stats(await page.locator('[data-heat]').screenshot());
  const scoreA = await page.locator('[data-proof-stage] [data-badge]').getAttribute('data-score');
  await page.locator('[data-wrong]').click();
  await page.waitForTimeout(900);
  await page.waitForFunction(() => document.querySelector('[data-heat]')?.dataset.ready === '1', null, { timeout: 8000 }).catch(() => {});
  const heatB = stats(await page.locator('[data-heat]').screenshot());
  const scoreB = await page.locator('[data-proof-stage] [data-badge]').getAttribute('data-score');
  const webW = await page.locator('[data-proof-web]').getAttribute('src');
  const want = proof.parity.frames.find((f) => f.variant === usable[0].variant && f.t === t0)?.headline;
  check(webW.includes(`${usable[0].variant}-t${t0}`) && Number(scoreB) === want && Number(scoreB) < Number(scoreA), `the wrong knob puts ${usable[0].variant} on the browser side and the score drops (${scoreA} to ${scoreB})`);
  check(heatB.mean > heatA.mean + 2, `the difference map lights up with the wrong knob (mean ${heatA.mean.toFixed(1)} to ${heatB.mean.toFixed(1)})`);
  await page.screenshot({ path: join(shots, 'smoke-method.png') });
  // Check 4: the proof sheet fits the screen, numbers, rig and link included, on a desktop and on a phone.
  const fits = [];
  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 664 }]) {
    const c = await browser.newContext({ viewport: vp, ...(vp.width < 500 ? { isMobile: true, hasTouch: true } : {}) });
    const p = await c.newPage();
    watch(p, 'sheet ');
    await p.goto(base + '/method', { waitUntil: 'load' });
    await settle(p);
    await p.locator('[data-proof-stage] [data-badge]').scrollIntoViewIfNeeded();
    await p.locator('[data-wrong]').click();
    await p.waitForTimeout(700);
    await p.locator('[data-proof-stage] [data-badge]').click();
    await p.waitForSelector('[data-sheet]', { timeout: 3000 }).catch(() => {});
    await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const s = document.querySelector('[data-sheet]'); const f = s?.querySelector('.foot'); if (!s || !f) return null; const a = s.getBoundingClientRect(), b = f.getBoundingClientRect(); return { top: a.top, bottom: a.bottom, foot: b.bottom, h: innerHeight }; });
    fits.push(r && r.top >= 0 && r.bottom <= r.h && r.foot <= r.h ? null : `${vp.width}x${vp.height}: ${r ? `${Math.round(r.top)} to ${Math.round(r.bottom)}` : 'no sheet'}`);
    await c.close();
  }
  check(fits.every((f) => f === null), `the proof sheet fits on screen with the wrong knob on, desktop and phone${fits.filter(Boolean).length ? ': ' + fits.filter(Boolean).join('; ') : ''}`);
}
// (the lessons draw once near the screen: brought there, as a reader scrolling down would, whatever ran above)
for (const l of await page.locator('[data-lesson]').all()) { await l.scrollIntoViewIfNeeded(); await page.waitForTimeout(150); }
await page.waitForTimeout(400);
// (the proof lesson, the fourth, shows a run's score: below the records it is not there)
const lessonCanvases = await page.locator('[data-lesson] canvas').count(), lessonsN = await page.locator('[data-lesson]').count();
check(lessonCanvases >= lessonsN && lessonCanvases >= (noScores ? 3 : 4), `the lessons are illustrated (${lessonCanvases} of ${lessonsN})${noScores ? ` (the proof lesson needs a score: ${noScores})` : ''}`);
// Check 12: Monaspace is for code only; the lessons' labels are Mona Sans, their code in a code element.
const lbls = await page.locator('.lesson .pic .lbl').evaluateAll((es) => es.map((e) => [e.textContent, getComputedStyle(e).fontFamily, [...e.querySelectorAll('code')].map((c) => getComputedStyle(c).fontFamily)]));
check(lbls.length > 0 && lbls.every(([, f, codes]) => /Mona Sans/.test(f.split(',')[0]) && codes.every((c) => /Monaspace/.test(c))), `lesson labels are Mona Sans, with Monaspace only for their code (${lbls.map(([t]) => t).join(', ')})`);
const rows = await page.locator('[data-ledger] [data-badge]').evaluateAll((bs) => bs.map((b) => [b.dataset.badge, b.dataset.score]));
scored(rows.length === effects.length && rows.every(([n, s]) => s === score(effects.find((e) => e.name === n))), `/method lists every effect with its badge (${rows.length})`);
check(!(await page.locator('main').textContent()).includes('—'), '/method has no em dash');

// ---------------------------------------------------------------- docs
for (const [path, title] of [['/docs', 'Introduction'], ['/install', 'Installation'], ['/skill', 'Agent skill']]) {
  await page.goto(base + path, { waitUntil: 'load' });
  await settle(page);
  const sideEffects = await page.locator('[data-side] [data-side-effect]').count();
  check((await page.locator('h1').first().textContent()) === title && sideEffects === effects.length, `${path} is a docs page with the one sidebar (${sideEffects} effects)`);
}
await page.goto(base + '/install', { waitUntil: 'load' });
const copyButtons = page.locator('main button[data-copy]');
const webCmd = await copyButtons.first().getAttribute('data-copy');
await copyButtons.first().click();
const clip2 = await page.evaluate(() => navigator.clipboard.readText());
check(clip2 === webCmd && webCmd.includes('shadcn') && webCmd.includes(`/r/${hero.name}.json`), `/install copies the shadcn command ("${clip2}")`);
await page.goto(base + '/skill', { waitUntil: 'load' });
const skillHref = await page.locator('a[data-skill-link]').getAttribute('href');
const skill = await page.request.get(base + '/skill.md');
check(skillHref === 'https://isomer.sh/skill.md' && skill.status() === 200 && (await skill.text()).length > 200, `/skill.md is served and linked (${skill.status()})`);
const regIndex = await (await page.request.get(base + '/r/index.json')).json().catch(() => null);
check(regIndex?.items?.length > 0, `/r/index.json is served as before (${regIndex?.items?.length ?? 0} items)`);
const aasaRes = await page.request.get(base + '/.well-known/apple-app-site-association');
check(aasaRes.status() === 404 && !existsSync(join(outDir, '.well-known')), `no app link file ships while the app is not distributed (${aasaRes.status()})`);
{
  // nothing in the built site invites a visitor to an app they cannot get
  const found = [];
  const walkOut = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) { if (!/^(captures|posters|clips)$/.test(f.name)) walkOut(p); } else if (/\.(html|txt|js|json|css|md)$/.test(f.name)) { const t = readFileSync(p, 'utf8'); for (const w of ['TestFlight', '<TEAMID>', 'Continue on iPhone', 'isomer://']) if (t.includes(w)) found.push(`${p.slice(outDir.length + 1)}: ${w}`); } } };
  walkOut(outDir);
  check(found.length === 0, `no phone handoff text in the built site (${found.slice(0, 3).join('; ') || 'none'})`);
}
const og = readFileSync(join(outDir, 'og.png'));
check(og.subarray(1, 4).toString() === 'PNG' && og.readUInt32BE(16) === 1200 && og.readUInt32BE(20) === 630, '/og.png is 1200x630');
check((await page.locator('meta[property="og:image"]').getAttribute('content')) === 'https://isomer.sh/og.png', 'og:image points at the card');
// Each page's share card names that page: its address, title and description, not the home page's.
for (const path of ['/skill', `/effects/${hero.name}`, '/method']) {
  await page.goto(base + path, { waitUntil: 'load' });
  const og = await page.evaluate(() => Object.fromEntries(['og:url', 'og:title', 'og:description'].map((p) => [p, document.querySelector(`meta[property="${p}"]`)?.content])));
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  const description = await page.locator('meta[name="description"]').getAttribute('content');
  check(og['og:url'] === `https://isomer.sh${path}` && canonical === og['og:url'] && og['og:title'] !== 'Isomer' && og['og:description'] === description, `${path} shares its own address, title and description (${og['og:url']}, ${og['og:title']})`);
}
const nf = await page.goto(base + '/no-such-page', { waitUntil: 'load' });
for (let i = errors.length - 1; i >= 0; i--) if (/no-such-page|effects\/press/.test(errors[i]) && errors[i].includes('404')) errors.splice(i, 1);
check(nf.status() === 404 && (await page.locator('h1').first().textContent()) === 'Nothing here.', `404 page renders (status ${nf.status()})`);

// ---------------------------------------------------------------- a lost context
// Check 8: the GPU drops the page's context while a view mounts, then gives it back. The page keeps one context,
// and the effects draw again on it.
{
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await c.addInitScript(() => { window.__gls = []; const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { const x = g.call(this, t, ...a); if (/webgl/.test(t) && x) { try { top.__gls.push(x); } catch {} } return x; }; });
  const p = await c.newPage();
  watch(p, 'context ');
  await p.goto(`${base}/effects/${hero.name}`, { waitUntil: 'load' });
  await settle(p);
  await p.waitForTimeout(600);
  await p.evaluate(() => { window.__loss = window.__gls[0].getExtension('WEBGL_lose_context'); window.__loss.loseContext(); });
  await p.waitForTimeout(150);
  const other = effects.find((e) => e.name !== hero.name)?.name ?? hero.name;
  await p.evaluate((n) => window.IsomerFx.addView({ effect: n }), other);
  await p.waitForTimeout(300);
  await p.evaluate(() => window.__loss.restoreContext());
  await p.waitForTimeout(1500);
  const after = await p.evaluate(() => ({ contexts: window.__gls.length, lost: window.__gls[0].isContextLost(), draws: window.IsomerFx.stats.draws }));
  await p.waitForTimeout(600);
  const draws2 = await p.evaluate(() => window.IsomerFx.stats.draws);
  const img = await p.locator('[data-stage-web]').screenshot();
  check(after.contexts === 1 && !after.lost && draws2 > after.draws && stats(img).sd > 6, `a lost context comes back as the same one and the effects draw on it (${after.contexts} context, spread ${stats(img).sd.toFixed(1)})`);
  await c.close();
}

// ---------------------------------------------------------------- phones, 390x844
const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const mob = await phoneCtx.newPage();
watch(mob, 'mobile ');
// Phone emulation widens the window to fit content, so measure against the layout width, not innerWidth.
const mOverflow = () => mob.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
for (const path of ['/', '/effects', `/effects/${target.name}`, '/method', '/install']) {
  await mob.goto(base + path, { waitUntil: 'load' });
  await settle(mob);
  check((await mOverflow()) <= 0, `mobile ${path} has no sideways overflow (${await mOverflow()}px)`);
}
await mob.goto(base + '/', { waitUntil: 'load' });
await settle(mob);
const order = await mob.evaluate(() => ['h1', '[data-stage-web]', '[data-stage-ios]'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.top, r.left]; }));
check(order[0][0] < order[1][0] && order[0][0] < order[2][0] && order[1][1] < order[2][1], `phone order is claim, then browser frame and phone frame side by side (tops ${order.map((o) => Math.round(o[0])).join(', ')}, lefts ${order.map((o) => Math.round(o[1])).join(', ')})`);
// Check 1: on a phone's first screen, with no scrolling: the live browser frame, the phone frame and the badge.
for (const h of [664, 844]) {
  const c = await browser.newContext({ viewport: { width: 390, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const p = await c.newPage();
  watch(p, `mobile${h} `);
  await p.goto(base + '/', { waitUntil: 'load' });
  await settle(p);
  const r = await p.evaluate(() => ['[data-stage-web]', '[data-stage-ios]', '.hero [data-badge]'].map((s) => Math.round(document.querySelector(s)?.getBoundingClientRect().bottom ?? 1e9)));
  check((noScores ? r.slice(0, 2) : r).every((b) => b <= h), `390x${h}: the browser frame, the phone frame${noScores ? '' : ' and the badge'} are all on the first screen (bottoms ${r.join(', ')})${noScores ? ` (the badge skipped: ${noScores})` : ''}`);
  if (h === 664) await p.screenshot({ path: join(shots, 'smoke-mobile-hero-664.png') });
  await c.close();
}
const mCards = await mob.locator('#catalog-grid [data-card]').evaluateAll((cs) => cs.map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.width)]; }));
check(mCards.every(([x, w]) => x === mCards[0][0] && w === mCards[0][1]) && mCards[0][1] >= 340, `mobile cards stack in one column (${mCards[0]?.[1]}px)`);
await mob.locator('.menu-btn').tap();
check((await mob.locator('.menu-sheet a').count()) >= 4, 'mobile menu opens with the links');
// Check 15: the full-bleed Glasscast page lays out at the phone's width, readable, and the section holds all of it.
await mob.goto(base + '/', { waitUntil: 'load' });
await settle(mob);
if (await mob.locator('[data-band="glasscast"] iframe').count()) {
  await mob.locator('[data-band="glasscast"]').scrollIntoViewIfNeeded();
  await mob.waitForTimeout(1500);
  const g = await mob.locator('[data-band="glasscast"] iframe').evaluate((f) => {
    const s = f.getBoundingClientRect().width / f.offsetWidth, d = f.contentDocument;
    const cut = [...d.querySelectorAll('*')].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2).length;
    const bs = [...d.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0);
    return { scale: s, cut, buttons: bs.length, button: Math.min(...bs.map((b) => b.getBoundingClientRect().height * s)), text: Math.min(...bs.map((b) => parseFloat(getComputedStyle(b).fontSize) * s)) };
  });
  // (usable is the rule, not a scale: a 402-wide page at 390 is shown at 0.97, every part of it readable and pressable)
  check(g.cut === 0 && g.buttons > 0 && g.button >= 32 && g.text >= 13, `on a phone the Glasscast section is its page at the phone's width, all of it shown and usable (scale ${g.scale.toFixed(2)}, smallest of ${g.buttons} buttons ${g.button.toFixed(0)} px tall with ${g.text.toFixed(1)} px text, ${g.cut} cut off)`);
}
// Touch on a grid of 9 or more: the first tap plays, the second opens.
await mob.goto(base + '/effects', { waitUntil: 'load' });
await settle(mob);
// Check 11: a touch screen is told about taps, not hovering (or nothing: on a phone the sticky bar is the filter alone).
const hint = await mob.locator('[data-catalog-mode]').evaluate((el) => (getComputedStyle(el).display === 'none' ? '' : el.innerText));
check(!/hover/i.test(hint) && (/tap/i.test(hint) || !hint.trim()), `the grid's hint speaks to touch ("${hint.trim()}")`);
if ((await mob.locator('#catalog-grid').getAttribute('data-mode')) === 'hover') {
  const n = names[1];
  const card = mob.locator(`#catalog-grid [data-card="${n}"]`);
  await card.scrollIntoViewIfNeeded();
  await mob.waitForTimeout(400);
  const b = await card.locator('.preview').boundingBox();
  await mob.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await mob.waitForTimeout(600);
  const stayed = mob.url().endsWith('/effects');
  const isLive = (await card.getAttribute('data-live')) === 'true';
  await mob.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await mob.waitForURL(`**/effects/${n}`, { timeout: 5000 }).catch(() => {});
  check(stayed && isLive && mob.url().endsWith(`/effects/${n}`), `on touch the first tap plays a card and the second opens it (${stayed ? 'stayed' : 'navigated'}, ${isLive ? 'live' : 'still'})`);
}
await mob.goto(`${base}/effects/${target.name}`, { waitUntil: 'load' });
await settle(mob);
// Check 12: the docs button and the page title have a token's gap between them.
const gapToTitle = await mob.evaluate(() => document.querySelector('.doc h1').getBoundingClientRect().top - document.querySelector('[data-side-toggle]').getBoundingClientRect().bottom);
check(gapToTitle >= 16, `on phones the docs button sits clear of the page title (${Math.round(gapToTitle)} px)`);
await mob.locator('[data-side-toggle]').tap();
check((await mob.locator('[data-side]').getAttribute('data-open')) === 'true' && (await mob.locator('[data-side] a').first().isVisible()), 'on phones the sidebar opens from its button');
await mob.locator('[data-side-toggle]').tap();
const ms = mob.locator('input[type="range"][data-knob]').first();
await ms.scrollIntoViewIfNeeded();
const sb2 = await ms.boundingBox();
const beforeV = await ms.inputValue();
await mob.touchscreen.tap(sb2.x + sb2.width - 4, sb2.y + sb2.height / 2);
await mob.waitForTimeout(150);
const afterV = await ms.inputValue();
check(sb2.width >= 280 && Number(afterV) > Number(beforeV), `mobile knob slider is ${Math.round(sb2.width)}px wide and a tap moves it (${beforeV} -> ${afterV})`);
await phoneCtx.close();

check(errors.length === 0, `no page errors${errors.length ? ':\n  ' + errors.join('\n  ') : ''}`);
await browser.close();
server.close();
console.log(`${passed} passed, ${failed} failed${skipped ? `, ${skipped} skipped (${noScores})` : ''}. Screenshots in ${shots}`);
process.exit(failed ? 1 : 0);
