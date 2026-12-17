// Off screen and hidden tab: what an effect draws when nobody can see it, and where its clock is when it comes back.
//
//   node test/offscreen.mjs                       the fast subset npm test runs: four components (a plain shader, an
//                                                 image and live one, a one-shot, the DOM scene), the plain player
//                                                 once and the hidden tab; asserts
//   node test/offscreen.mjs --all                 every catalog component and all three plain effects (the stress run)
//   node test/offscreen.mjs ember aurora          only these components
//   node test/offscreen.mjs --report out.json     also write the raw numbers
//   node test/offscreen.mjs --hook <file>         measure with another useIsomerCanvas.ts (an older one) and assert
//                                                 nothing: the "before" column of a before and after
//
// Each component is mounted at the top of a tall page. Draw calls (WebGL drawArrays; style changes for the one DOM
// scene) are counted for 1.5 s on screen, then for 1.5 s after the page has scrolled it far away, then again once
// it is back. The value of the shader's `t` uniform once the canvas is away, and on the first frame after it
// returns, shows whether the clock held: a held clock moves by a frame, a free-running one by the time away.
// The plain player (packages/runtime-web/play.js) gets the same test next to a bare requestAnimationFrame loop, the
// way a page would drive a runtime by hand. The hidden tab is a real background tab: Playwright keeps every page it
// manages "visible", so that part drives Chromium over the DevTools protocol directly.
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import assert from 'node:assert/strict';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const reportFile = flag('--report');
const hookFile = flag('--hook');
const before = hookFile !== null;
const all = argv.includes('--all');
const only = argv.filter((a) => a !== '--all');
// The pause lives in the shared hook, so a few components cover it: a plain shader, one with an image and live
// inputs, a one-shot and the one DOM scene.
const SAMPLE = ['ember', 'gilt', 'waxseal', 'swing'];
// How far a clock may move while its effect is away or its tab hidden. The clock starts again on the first frame it
// draws, so that frame shows the moment it stopped on: the difference is 0, and one animation frame (0.017 s) for a
// reading taken a frame late. Nothing slower than that passes.
const CLOCK_SLACK_S = 0.02;
const CHROMIUM_ARGS = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'];
const WINDOW_MS = 1500, AWAY_PX = 3000;
const typeName = (n) => n[0].toUpperCase() + n.slice(1);

const catalog = JSON.parse(readFileSync(here('../../../catalog.json'), 'utf8')).effects;
const effects = catalog.map((e) => e.name).filter((n) => (only.length ? only.includes(n) : all || SAMPLE.includes(n)));
const PLAIN = (all ? ['dotgrid', 'contour', 'aurora'] : ['aurora']).filter((n) => !only.length || only.includes(n));

const tmp = mkdtempSync(join(tmpdir(), 'isomer-offscreen-'));
writeFileSync(join(tmp, 'entry.tsx'), `
import { createRoot } from 'react-dom/client';
import * as All from ${JSON.stringify(here('../src/index.ts'))};
const q = new URLSearchParams(location.search);
const C = (All as any)[q.get('c')!];
createRoot(document.getElementById('root')!).render(<div style={{ height: 300 }}><C /></div>);
`);
writeFileSync(join(tmp, 'plain.js'), `
import { play } from '/packages/runtime-web/play.js';
const q = new URLSearchParams(location.search);
const name = q.get('c');
const { mount } = await import('/effects/' + name + '/web/' + name + '.js');
const canvas = document.querySelector('canvas');
if (q.get('host') === 'play') window.player = play(canvas, mount);
else {
  // What a page writes by hand around mount(): size once, then draw every animation frame.
  const dpr = Math.min(window.devicePixelRatio || 1, 3), r = canvas.getBoundingClientRect();
  canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
  const render = mount(canvas), t0 = performance.now();
  (function loop() { render((performance.now() - t0) / 1000, {}); requestAnimationFrame(loop); })();
}
`);
const PAGE = (body, script) => `<!doctype html><html lang="en"><head><style>html,body{margin:0;background:#000}</style><script>(${COUNT})()</script></head><body>${body}<div style="height:6000px"></div><script type="module" src="./${script}"></script></body></html>`;
// Counts draw calls and remembers every value the shader's t uniform is given. Style writes count for a DOM scene.
const COUNT = () => {
  const P = WebGL2RenderingContext.prototype, draw = P.drawArrays, get = P.getUniformLocation, set = P.uniform1f;
  const names = new WeakMap();
  window.__draws = 0; window.__dom = 0; window.__t = null; window.__ts = [];
  P.drawArrays = function (...a) { window.__draws++; return draw.apply(this, a); };
  P.getUniformLocation = function (pr, n) { const l = get.call(this, pr, n); if (l) names.set(l, n); return l; };
  P.uniform1f = function (l, x) { if (l && names.get(l) === 't') { window.__t = x; window.__ts.push(x); } return set.call(this, l, x); };
  new MutationObserver((records) => { window.__dom += records.length; }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['style'] });
};
writeFileSync(join(tmp, 'react.html'), PAGE('<div id="root"></div>', 'entry.js'));
writeFileSync(join(tmp, 'plain.html'), PAGE('<div style="height:300px"><canvas style="display:block;width:100%;height:100%"></canvas></div>', 'plain.js'));

// --hook swaps the shared hook for another file, so the same components can be measured as they were.
const swapHook = hookFile && {
  name: 'swap-hook',
  setup(b) { b.onResolve({ filter: /useIsomerCanvas(\.js)?$/ }, () => ({ path: resolve(hookFile) })); },
};
await build({
  entryPoints: [join(tmp, 'entry.tsx')], outfile: join(tmp, 'entry.js'), bundle: true, format: 'esm', jsx: 'automatic', logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' }, plugins: swapHook ? [swapHook] : [],
  nodePaths: [here('../node_modules'), here('../../../node_modules')],
});

const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png' };
const repo = here('../../../');
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  const f = path.startsWith('/effects/') || path.startsWith('/packages/') ? join(repo, path) : join(tmp, path);
  let body;
  try { body = readFileSync(f); } catch { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' });
  res.end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// One visit: on screen, far away, back. `read` evaluates an expression in the page.
async function visit(read, scrollTo) {
  const counts = () => read('JSON.stringify({ draws: window.__draws, dom: window.__dom, t: window.__t })').then(JSON.parse);
  const window_ = async () => { const a = await counts(); await wait(WINDOW_MS); const b = await counts(); return { draws: b.draws - a.draws, dom: b.dom - a.dom }; };
  await wait(600);
  const on = await window_();
  await scrollTo(AWAY_PX);
  await wait(400);
  // The clock as the off-screen window starts. If nothing is drawn in the window, this is the frame it stopped on.
  const left = (await counts()).t;
  const leftAt = Date.now();
  const off = await window_();
  await read('window.__ts.length = 0');
  const backAt = Date.now();
  await scrollTo(0);
  await wait(400);
  const firstBack = await read('window.__ts[0] ?? null');
  const awayS = (backAt - leftAt) / 1000;
  const back = await window_();
  return { onScreen: on, offScreen: off, back, clockLeftAt: left, clockBackAt: firstBack, awaySeconds: +awayS.toFixed(2),
    clockMovedWhileAway: left === null || firstBack === null ? null : +(firstBack - left).toFixed(3) };
}

const browser = await chromium.launch({ args: CHROMIUM_ARGS });
console.log(`offscreen: Chromium ${browser.version()} (Playwright's pinned build, ${chromium.executablePath()})`);
const ctx = await browser.newContext({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
async function measure(url) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await page.goto(url);
    await page.waitForFunction(() => { const c = document.querySelector('canvas'); return (c && c.width > 300) || document.querySelector('#root > div > div'); }, null, { timeout: 30000 })
      .catch((e) => { throw new Error(`${url} never showed an effect: ${errors.join('; ') || e.message}`); });
    const r = await visit((expr) => page.evaluate(expr), (y) => page.evaluate((y) => window.scrollTo(0, y), y));
    return { ...r, errors };
  } finally { await page.close(); }
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let next = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]); } }));
  return out;
}

const report = { hook: hookFile ?? 'packages/react/src/useIsomerCanvas.ts', windowMs: WINDOW_MS, react: [], plain: [], hiddenTab: [] };
// Two pages at a time: the software renderer is slow, and more would starve each other's frames.
report.react = await pool(effects, 2, async (name) => ({ name, ...(await measure(`${base}/react.html?c=${typeName(name)}`)) }));
for (const name of PLAIN) for (const host of ['loop', 'play']) report.plain.push({ name, host, ...(await measure(`${base}/plain.html?c=${name}&host=${host}`)) });
await browser.close();

// ---------------------------------------------------------------- a real hidden tab, over the DevTools protocol
async function rawChromium() {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-raw-'));
  // --use-mock-keychain: without it, Chromium 159 on macOS waits for the macOS keychain before its first network
  // request, a prompt nobody can answer on a locked or unattended machine, and the page never loads (Playwright's
  // own launcher passes the same switches). ISOMER_CHROMIUM runs this part on another Chromium build.
  const proc = spawn(process.env.ISOMER_CHROMIUM ?? chromium.executablePath(), [`--user-data-dir=${dir}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
    '--use-mock-keychain', '--password-store=basic',
    '--no-sandbox', '--headless=new', '--window-size=800,600', ...CHROMIUM_ARGS, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((ok, no) => {
    let buf = '';
    proc.stderr.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) ok(m[1]); });
    proc.on('exit', (c) => no(new Error(`chromium exited ${c}\n${buf}`)));
    setTimeout(() => no(new Error(`no DevTools address\n${buf}`)), 20000);
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); const p = m.id && pending.get(m.id); if (!p) return; pending.delete(m.id); if (m.error) p.no(new Error(m.error.message)); else p.ok(m.result); };
  // every command answers within 15 s, or fails saying which one did not
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    const i = ++id;
    const timer = setTimeout(() => { pending.delete(i); no(new Error(`hidden tab: ${method} got no answer from Chromium in 15 s`)); }, 15000);
    pending.set(i, { ok: (v) => { clearTimeout(timer); ok(v); }, no: (e) => { clearTimeout(timer); no(e); } });
    ws.send(JSON.stringify({ id: i, method, params, sessionId }));
  });
  const { product } = await send('Browser.getVersion');
  console.log(`hidden tab: real ${product} over the DevTools protocol (${process.env.ISOMER_CHROMIUM ?? chromium.executablePath()})`);
  // A tab that has reached `url`, with the page's own readiness signal (`ready`, an expression) true. Some Chromium
  // builds leave a target made with a URL on about:blank, so the tab is made blank and navigated, and a page that
  // never arrives fails here, by name, instead of later on an undefined counter.
  const tab = async (url, ready = 'true') => {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
    await send('Page.enable', {}, sessionId);
    await send('Target.activateTarget', { targetId }); // in front, so it draws
    // one deadline for the whole wait: a stuck navigation can hold back every later command on the tab
    let at = '';
    const deadline = Date.now() + 30000;
    const before = (ms) => Math.max(1, Math.min(ms, deadline - Date.now()));
    const within = (promise, fallback) => Promise.race([promise.catch(() => fallback), new Promise((r) => setTimeout(() => r(fallback), before(3000)))]);
    send('Page.navigate', { url }, sessionId).catch(() => {}); // answered or not, the page's own state decides below
    while (Date.now() < deadline) {
      at = await within(evaluate('location.href'), at);
      if (at === url && await within(evaluate(`document.readyState === 'complete' && Boolean(${ready})`), false)) return { evaluate, activate: () => send('Target.activateTarget', { targetId }) };
      await wait(100);
    }
    throw new Error(`hidden tab: ${product} never got to ${url} with the page ready (still at ${at || 'nothing'})`);
  };
  return { tab, close: async () => { try { await send('Browser.close'); } catch { /* already closing */ } proc.kill(); await wait(300); rmSync(dir, { recursive: true, force: true }); } };
}

const HIDDEN = [
  ...(effects.includes('ember') ? [{ what: 'React Ember', url: `${base}/react.html?c=Ember` }] : []),
  ...(PLAIN.includes('aurora') ? [{ what: 'plain Aurora, hand-written loop', url: `${base}/plain.html?c=aurora&host=loop` }, { what: 'plain Aurora, player', url: `${base}/plain.html?c=aurora&host=play` }] : []),
];
if (HIDDEN.length) {
  const raw = await rawChromium();
  try {
    for (const h of HIDDEN) {
      // ready: the counters exist and the effect has drawn a few frames
      const tab = await raw.tab(h.url, "Array.isArray(window.__ts) && window.__draws > 5");
      await tab.activate();
      const counts = () => tab.evaluate('JSON.stringify({ draws: window.__draws, t: window.__t, hidden: document.hidden })').then(JSON.parse);
      await wait(500);
      const a = await counts();
      const other = await raw.tab('about:blank');
      await other.activate();
      await wait(300);
      const b = await counts();
      await wait(WINDOW_MS);
      const c = await counts();
      await tab.evaluate('window.__ts.length = 0');
      await tab.activate();
      await wait(400);
      const firstBack = await tab.evaluate('window.__ts[0] ?? null');
      report.hiddenTab.push({ what: h.what, reportedHidden: b.hidden, drawsWhileHidden: c.draws - b.draws, hiddenSeconds: WINDOW_MS / 1000,
        clockMovedWhileHidden: +(firstBack - b.t).toFixed(3) });
    }
  } finally { await raw.close(); }
}
server.close();
rmSync(tmp, { recursive: true, force: true });

// ---------------------------------------------------------------- the table, and the verdict
const row = (label, r) => `${label.padEnd(34)} on ${String(r.onScreen.draws || r.onScreen.dom).padStart(4)}   off ${String(r.offScreen.draws || r.offScreen.dom).padStart(4)}   back ${String(r.back.draws || r.back.dom).padStart(4)}   clock moved ${r.clockMovedWhileAway ?? '-'} s in ${r.awaySeconds} s away`;
for (const r of report.react) console.log(row(`react ${r.name}`, r));
for (const r of report.plain) console.log(row(`plain ${r.name} (${r.host})`, r));
for (const h of report.hiddenTab) console.log(`hidden tab: ${h.what.padEnd(34)} hidden=${h.reportedHidden}  draws ${h.drawsWhileHidden} in ${WINDOW_MS / 1000} s  clock moved ${h.clockMovedWhileHidden} s in ${h.hiddenSeconds} s`);
const animating = report.react.filter((r) => r.onScreen.draws + r.onScreen.dom > 0);
const stillDrawing = animating.filter((r) => r.offScreen.draws + r.offScreen.dom > 0);
console.log(`\n${report.react.length} components; ${animating.length} were drawing while on screen; ${stillDrawing.length} of those kept drawing off screen`);
if (reportFile) writeFileSync(reportFile, JSON.stringify(report, null, 1) + '\n');
if (before) { console.log('(--hook: measured only, nothing asserted)'); process.exit(0); }

const failures = [];
const check = (name, fn) => { try { fn(); } catch (e) { failures.push(`${name}: ${e.message}`); } };
for (const r of report.react) {
  check(`react ${r.name}`, () => {
    assert.deepEqual(r.errors, [], 'page errors');
    assert.equal(r.offScreen.draws + r.offScreen.dom, 0, 'drew while off screen');
    if (r.onScreen.draws + r.onScreen.dom > 0 && r.clockMovedWhileAway !== null && r.back.draws > 0) {
      assert.ok(Math.abs(r.clockMovedWhileAway) <= CLOCK_SLACK_S, `the clock moved ${r.clockMovedWhileAway} s while away: it should carry on from where it stopped (limit ${CLOCK_SLACK_S} s)`);
    }
    if (r.onScreen.draws > 10) assert.ok(r.back.draws > 0 || r.clockBackAt !== null, 'did not resume');
  });
}
for (const r of report.plain.filter((x) => x.host === 'play')) {
  check(`plain ${r.name} (player)`, () => {
    assert.deepEqual(r.errors, [], 'page errors');
    assert.ok(r.onScreen.draws > 10, 'did not run on screen');
    assert.equal(r.offScreen.draws, 0, 'drew while off screen');
    assert.ok(r.back.draws > 10, 'did not resume');
    assert.ok(Math.abs(r.clockMovedWhileAway) <= CLOCK_SLACK_S, `the clock moved ${r.clockMovedWhileAway} s while away (limit ${CLOCK_SLACK_S} s)`);
  });
}
for (const h of report.hiddenTab.filter((x) => !/hand-written/.test(x.what))) {
  check(`hidden tab, ${h.what}`, () => {
    assert.equal(h.reportedHidden, true, 'the tab never became hidden, so this measured nothing');
    assert.equal(h.drawsWhileHidden, 0, 'drew while hidden');
    assert.ok(Math.abs(h.clockMovedWhileHidden) <= CLOCK_SLACK_S, `the clock moved ${h.clockMovedWhileHidden} s while hidden (limit ${CLOCK_SLACK_S} s)`);
  });
}
if (failures.length) { console.error(`\nFAIL\n${failures.join('\n')}`); process.exit(1); }
const moved = [...report.react.map((r) => r.clockMovedWhileAway), ...report.plain.filter((x) => x.host === 'play').map((r) => r.clockMovedWhileAway), ...report.hiddenTab.filter((x) => !/hand-written/.test(x.what)).map((h) => h.clockMovedWhileHidden)].filter((x) => x !== null).map(Math.abs);
console.log(`ok   nothing draws off screen or in a hidden tab; the clocks moved ${Math.max(0, ...moved)} s at most while away (limit ${CLOCK_SLACK_S} s)`);
