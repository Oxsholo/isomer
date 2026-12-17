// Windows lane, on the Windows machine: one headless Edge run of the site (ANGLE on Direct3D 11, the real graphics card),
// measuring the page's frames: the longest gap between two frames, and how long the page went without answering at
// all. Copied to and run from a temporary folder by scripts/windows/lane.mjs; never touches the user's own Edge.
//   node edge-run.cjs --url U --step idle|slow|fast|updown|wheel|single --out result.json
// The browser is started with its own fresh profile and killed by its own pid, at the latest by the 55 s watchdog.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const zlib = require('zlib');
// A screenshot's pixels (PNG, 8 bits, RGB or RGBA, not interlaced: what the browser gives), decoded with Node's zlib.
const pixels = (buf) => {
  let i = 8, w = 0, h = 0, ch = 4; const idat = [];
  while (i < buf.length) { const len = buf.readUInt32BE(i), type = buf.toString('ascii', i + 4, i + 8), d = buf.subarray(i + 8, i + 8 + len); if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = d[9] === 6 ? 4 : 3; } else if (type === 'IDAT') idat.push(d); i += 12 + len; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), out = Buffer.alloc(w * h * ch), stride = w * ch;
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? out[y * stride + x - ch] : 0, b = y ? out[(y - 1) * stride + x] : 0, c = x >= ch && y ? out[(y - 1) * stride + x - ch] : 0;
      let v = row[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[y * stride + x] = v & 255;
    }
  }
  return { w, h, ch, data: out };
};
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const URL = opt('url'), STEP = opt('step', 'idle'), OUT = opt('out');
const FLAGS = (opt('flags', '') || '').split(' ').filter(Boolean);
const DIR = __dirname;
const PROFILE = path.join(DIR, 'profiles', STEP + '-' + Date.now()); fs.mkdirSync(PROFILE, { recursive: true });
// --browser edge (the default) or chrome: the installed browser, always headless with its own fresh profile here.
const EDGE = { edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', chrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' }[opt('browser', 'edge')];
if (!EDGE) { console.error('--browser must be edge or chrome'); process.exit(2); }
const t0 = Date.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const race = (p, ms) => Promise.race([p, sleep(ms).then(() => '__timeout')]);
const result = { url: URL, step: STEP, frames: [], unanswered: [], renderer: null, trace: [] };
const trace = (what) => result.trace.push([Date.now() - t0, what]);
let child, killed = false;
const save = () => {
  const f = [...new Set(result.frames)].sort((a, b) => a - b);
  let maxGap = 0, at = null;
  for (let i = 1; i < f.length; i++) if (f[i] - f[i - 1] > maxGap) { maxGap = f[i] - f[i - 1]; at = f[i - 1]; }
  // a page that stopped answering: from its last frame to the end of the run (it never drew again)
  const lastAnswer = result.lastAnswerPageMs ?? null;
  const silentEnd = result.endPageMs != null && f.length ? result.endPageMs - f[f.length - 1] : 0;
  result.summary = { frames: f.length, longestGapMs: Math.round(Math.max(maxGap, silentEnd)), longestGapAtMs: maxGap >= silentEnd ? at : f[f.length - 1], pageUnansweredMaxMs: Math.max(0, ...result.unanswered), runMs: Date.now() - t0 };
  delete result.frames;
  fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
};
const end = (code) => {
  if (!killed && child) { killed = true; try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); } catch {} }
  save(); setTimeout(() => process.exit(code), 500);
};
setTimeout(() => { result.watchdog = true; end(3); }, 55000);
const INIT = () => {
  if (window !== window.top) return;
  const R = (window.__lane = { frames: [] });
  const f = (ts) => { R.frames.push(Math.round(ts)); requestAnimationFrame(f); };
  requestAnimationFrame(f);
  R.drain = () => { const x = R.frames; R.frames = []; return { now: Math.round(performance.now()), frames: x, views: document.querySelectorAll('.fxv-live iframe').length, ready: document.querySelectorAll('.fxv[data-ready]').length, failed: document.querySelectorAll('.fxv[data-fx-failed]').length, lost: !!(window.IsomerFx && window.IsomerFx.lost) }; };
};
(async () => {
  child = spawn(EDGE, ['--headless=new', `--user-data-dir=${PROFILE}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', ...FLAGS, '--window-size=1440,900', 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  result.browserPid = child.pid;
  // the wrapper (run.ps1) stops this id, and only this id, if it outlives the script
  fs.writeFileSync(path.join(__dirname, 'browser.pid'), String(child.pid));
  let port;
  for (let i = 0; i < 150 && !port; i++) { try { port = fs.readFileSync(path.join(PROFILE, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch { await sleep(100); } }
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 15000 });
  const ctx = browser.contexts()[0];
  const page = ctx.pages()[0];
  await page.setViewportSize({ width: 1440, height: 900 });
  result.renderer = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const d = g && g.getExtension('WEBGL_debug_renderer_info'); return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : null; });
  await page.addInitScript(INIT);
  // Every 300 ms: the page's frames so far, or how long it has gone without answering.
  let polling = true, pending = false, waitingSince = null;
  const views = [];
  const poll = (async () => {
    while (polling) {
      if (!pending) {
        pending = true;
        const p = page.evaluate(() => window.__lane ? window.__lane.drain() : 'no lane').catch((e) => { trace('evaluate error ' + String(e).slice(0, 120)); return null; });
        const r = await race(p, 1000);
        if (r === 'no lane') { trace('no __lane in the page'); }
        else if (r === '__timeout') { trace('evaluate waiting'); waitingSince = waitingSince ?? Date.now(); p.then((v) => { pending = false; if (v && v !== 'no lane') take(v); }); }
        if (r !== '__timeout') { pending = false; if (r && r !== 'no lane') take(r); }
      } else if (waitingSince) result.unanswered.push(Date.now() - waitingSince);
      await sleep(300);
    }
  })();
  const take = (v) => { result.frames.push(...v.frames); result.endPageMs = v.now; views.push(v.views); result.readyMax = Math.max(result.readyMax ?? 0, v.ready); result.failedMax = Math.max(result.failedMax ?? 0, v.failed); if (v.lost) result.lostContext = true; if (waitingSince) { result.unanswered.push(Date.now() - waitingSince); waitingSince = null; } };
  trace('goto');
  const g = await race(page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 20000 }).then(() => 'loaded', (e) => 'error ' + String(e).slice(0, 200)), 21000);
  trace('goto ' + g);
  // (the wheel step: a fresh browser, 1.5 s, then 40 wheel inputs of 180 px, 100 ms apart)
  await sleep(STEP === 'wheel' ? 1500 : 3000);
  // Each action must happen: an error or a timeout is recorded (result.actionErrors), and a scroll must move the page.
  result.actionErrors = [];
  if (g !== 'loaded') result.actionErrors.push(`load: ${g}`);
  const act = async (what, p) => { const r = await race(p.then(() => 'ok', (e) => 'error ' + String(e).slice(0, 160)), 30000); if (r !== 'ok') result.actionErrors.push(`${what}: ${r === '__timeout' ? 'timed out' : r}`); };
  const y0 = await race(page.evaluate(() => scrollY), 3000);
  const scrollBy = (dy, steps, gap) => act(`scroll ${dy} x ${steps}`, page.evaluate(({ dy, steps, gap }) => new Promise((done) => { let i = 0; const f = () => { scrollBy(0, dy); if (++i < steps) setTimeout(f, gap); else done(); }; f(); }), { dy, steps, gap }));
  // pixels (sampled every 7th) that differ by more than 24 levels in a channel, between two screenshots of one region
  const px = (a, b) => { if (!Buffer.isBuffer(a) || !Buffer.isBuffer(b)) return -1; const A = pixels(a), B = pixels(b); if (A.w !== B.w || A.h !== B.h) return -1; let n = 0; for (let i = 0; i < A.w * A.h; i += 7) for (let c = 0; c < 3; c++) if (Math.abs(A.data[i * A.ch + c] - B.data[i * B.ch + c]) > 24) { n++; break; } return n; };
  // hover: the time from the pointer landing on a card to the first change on screen (by screenshots, every 40 ms or as
  // fast as they come), cold (the first card played in this fresh browser) and warm (the same card played again, its
  // view let go when it was left and made again)
  const toMotion = async (sel) => {
    const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); await sleep(600);
    // (the pointer first where it rests, the gutter: a page's first pointer event only tells it where the pointer is)
    await page.mouse.move(2, 2); await sleep(100);
    const still = await el.screenshot(); const b = await el.boundingBox();
    // (where the time goes, on the page's own clock: the pointer's arrival, the view shown (data-live), the change seen)
    await page.evaluate((sel) => { const e = document.querySelector(sel); const h = (window.__hv = { move: null, frame: null, ready: null, live: null }); addEventListener('pointermove', (ev) => { if (h.move === null && e.contains(document.elementFromPoint(ev.clientX, ev.clientY))) h.move = performance.now(); }, { capture: true }); new MutationObserver(() => { if (h.frame === null && e.querySelector('iframe')) h.frame = performance.now(); if (h.ready === null && e.hasAttribute('data-ready')) h.ready = performance.now(); if (h.live === null && e.hasAttribute('data-live')) h.live = performance.now(); }).observe(e, { attributes: true, childList: true, subtree: true }); }, sel);
    const t0 = Date.now(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    while (Date.now() - t0 < 8000) { const s2 = await el.screenshot(); if (px(still, s2) > 20) { const ms = Date.now() - t0; const h = await race(page.evaluate(() => { const h = window.__hv; const f = document.querySelector('.card .fxv[data-live] iframe'); const res = [...performance.getEntriesByType('resource'), ...(f?.contentWindow?.performance.getEntriesByType('resource') ?? []).map((r) => ({ name: r.name, startTime: r.startTime + (f.contentWindow.performance.timeOrigin - performance.timeOrigin), duration: r.duration }))].filter((r) => h.move !== null && r.startTime >= h.move - 5).map((r) => `${r.name.split('/').slice(-1)[0].slice(0, 28)}@${Math.round(r.startTime - h.move)}+${Math.round(r.duration)}`); const L = window.IsomerFx?.log ?? {}; const lg = (k) => (L[k] ?? []).filter((x) => x[0] === 'ember' && h.move !== null && x[1] >= h.move - 5).map((x) => Math.round(x[1] - h.move)); const early = (L.issued ?? []).filter((x) => h.move !== null && x[1] < h.move - 5).map((x) => x[0]); return { ...h, seen: performance.now(), res, issued: lg('issued'), mounted: lg('mounted'), logLive: lg('live'), early: early.length ? `${early.length} (${early.slice(0, 6).join(' ')})` : '0' }; }), 2000); const rel = (x) => (h.move !== null && x !== null ? Math.round(x - h.move) : null); if (h && h !== '__timeout') (result.hoverPhases ??= []).push({ ms, toLive: rel(h.live), liveToSeen: h.live !== null ? Math.round(h.seen - h.live) : null, frame: rel(h.frame), ready: rel(h.ready), res: h.res, issued: h.issued, mounted: h.mounted, logLive: h.logLive, early: h.early }); return ms; } }
    return null;
  };
  if (STEP === 'hover') {
    const sel = '#catalog-grid [data-card="ember"] .fxv';
    const cold = await race(toMotion(sel), 15000);
    await page.mouse.move(2, 2); await sleep(2000);
    const warm = await race(toMotion(sel), 15000);
    result.hover = { cold: cold === '__timeout' ? null : cold, warm: warm === '__timeout' ? null : warm };
    if (result.hover.cold === null || result.hover.warm === null) (result.actionErrors ??= []).push('a played card showed no change within 8 s');
  }
  if (STEP === 'idle' || STEP === 'single') await sleep(15000);
  else if (STEP === 'slow') { await scrollBy(80, 150, 80); await sleep(8000); }
  else if (STEP === 'fast') { await scrollBy(400, 30, 130); await sleep(8000); }
  else if (STEP === 'wheel') { await act('wheel 180 x 40', (async () => { await page.mouse.move(720, 450); for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 180); await sleep(100); } })()); await sleep(8000); }
  else if (STEP === 'updown') { for (let k = 0; k < 2; k++) { await scrollBy(600, 18, 60); await scrollBy(-600, 18, 60); } await sleep(8000); }
  if (['slow', 'fast', 'wheel'].includes(STEP)) { const y1 = await race(page.evaluate(() => scrollY), 3000); if (!(typeof y1 === 'number' && typeof y0 === 'number' && y1 > y0 + 1000)) result.actionErrors.push(`the page did not scroll (from ${y0} to ${y1})`); }
  // An effect drew and moves, judged by screenshots: on the catalogue a card in the middle of the screen is played (the
  // pointer on it) and must show (data-live), differ from its still picture, and change between two shots 0.6 s apart;
  // on an effect page, its browser frame must change between two shots.
  try {
    const card = /\/effects$/.test(URL.replace(/[?#].*$/, ''));
    const sel = card ? await race(page.evaluate(() => { const cs = [...document.querySelectorAll('#catalog-grid .card')].filter((c) => { const r = c.getBoundingClientRect(); return r.top > 80 && r.bottom < innerHeight - 20; }); return cs[0] ? `#catalog-grid [data-card="${cs[0].dataset.card}"] .fxv` : null; }), 3000) : '.browser-view .fxv';
    const el = sel && sel !== '__timeout' ? page.locator(sel).first() : null;
    if (!el || !(await el.count())) result.actionErrors.push('no view to judge by screenshot');
    else {
      await race(el.scrollIntoViewIfNeeded(), 5000);
      const still = await race(el.screenshot(), 8000);
      if (card) { const b = await el.boundingBox(); await page.mouse.move(2, 2); await sleep(50); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); }
      const shown = await race(page.waitForFunction((sel) => document.querySelector(sel)?.hasAttribute('data-live'), sel, { timeout: 10000 }).then(() => true, () => false), 11000);
      await sleep(800);
      const a = await race(el.screenshot(), 8000); await sleep(600); const b2 = await race(el.screenshot(), 8000);
      // the live layer is what is on screen: taken away for one shot, the picture changes (more than 20 sampled pixels)
      await race(el.evaluate((e) => e.querySelector(':scope > .fxv-live').style.setProperty('visibility', 'hidden', 'important')), 3000);
      await sleep(100);
      const away = await race(el.screenshot(), 8000);
      await race(el.evaluate((e) => e.querySelector(':scope > .fxv-live').style.removeProperty('visibility')), 3000);
      result.drew = { what: sel, shown: shown === true, fromStill: card ? px(still, a) : null, moving: px(a, b2), live: px(b2, away) };
      if (STEP === 'hover') result.drew.hover = result.hover;
      if (shown !== true) result.actionErrors.push(`${sel} did not show`);
      else if (!(result.drew.live > 20)) result.actionErrors.push(`${sel}: its live layer is not on screen (taking it away changed ${result.drew.live} sampled pixels)`);
    }
  } catch (e) { result.actionErrors.push('screenshot judgement: ' + String(e).slice(0, 160)); }
  polling = false;
  await poll;
  // A page still not answering at the end: its silence counts to the end of the run.
  const last = await race(page.evaluate(() => window.__lane ? window.__lane.drain() : null).catch(() => null), 2000);
  if (last && last !== '__timeout') take(last); else { result.pageStuckAtEnd = true; result.unanswered.push(waitingSince ? Date.now() - waitingSince : 0); }
  result.liveViewsMax = Math.max(0, ...views);
  end(0);
})().catch((e) => { result.error = String(e.stack || e); end(1); });
