// After a build: the effect page's stage, as a visitor sees it. In Chromium (graphics card) and WebKit (Playwright build):
//   Swing plays as one: the browser frame and the phone frame share one playback (the phone copies the browser frame's
//   scene; each keeps its own layout). Sampling every rotation in Swing's rig in both frames:
//     playing: both frames move, and show the same pose at every sample;
//     Still frame on: both stand still, the same pose; off again: both move again within one attract cycle (5.8 s);
//     Replay: both restart together;
//     a flick on the browser frame's sign: the letters swing harder, in both frames, the same pose.
//   Swing is seen, in both frames, at 1440x1100 and 390x844: each frame's live layer is what is on screen (taking it
//     away for one shot changes the picture), and its sign fits its frame (every letter inside the sign, which clips).
//   The phone's island covers no text: on every effect page, at 1440x900, 1920x1080 and 390x844, no line of visible text in the
//     phone frame's page lies under the island.
//   Still frame shows what the controls say: on Ember's page with Still frame on, moving a slider and picking a preset
//     each change the picture on screen, in the browser frame and the phone frame, and the live layer is what is on
//     screen.
// Controls (each must fail): every view's live layer covered for good (poster on top, live layer at opacity 0); Swing's
// phone sign at the browser frame's fitting scale (its old clipping); the phone's page starting at the top of the screen
// (under the island); Still frame drawing new knobs under its poster (the poster's knobs following the controls).
// The switches are clicked without scrolling: an iframe scrolled out of view gets no animation frames in WebKit.
//   node scripts/stage-check.mjs   ONLY=swing|island|still|control   BROWSERS=webkit
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(site, '..', '..');
const OUT = join(site, 'out');
const { chromium, webkit } = createRequire(join(repo, 'packages', 'checker', 'web', 'package.json'))('playwright');
const { PNG } = createRequire(join(repo, 'packages', 'checker', 'score', 'package.json'))('pngjs');
const names = JSON.parse(readFileSync(join(site, 'src', 'generated', 'site.json'), 'utf8')).effects.map((e) => e.name);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };
const server = createServer((rq, res) => { const p = normalize(decodeURIComponent(new URL(rq.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, ''); const f = [join(OUT, p), join(OUT, p + '.html'), join(OUT, p, 'index.html')].find((x) => x.startsWith(OUT) && existsSync(x) && statSync(x).isFile()); if (!f) { res.writeHead(404); res.end(); return; } res.setHeader('content-type', types[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f)); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}`;
let pass = 0, fail = 0;
const ok = (c, what, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${d ? `  (${d})` : ''}`); return c; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const only = process.env.ONLY;
const frames2 = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
// pixels that differ by more than 24 levels in a channel
const differ = (a, b) => { const A = PNG.sync.read(a), B = PNG.sync.read(b); if (A.width !== B.width || A.height !== B.height) return Infinity; let n = 0; for (let i = 0; i < A.data.length; i += 4) if (Math.abs(A.data[i] - B.data[i]) > 24 || Math.abs(A.data[i + 1] - B.data[i + 1]) > 24 || Math.abs(A.data[i + 2] - B.data[i + 2]) > 24) n++; return n; };
// what is on the screen over an element (composited as the visitor sees it)
const screenOf = async (p, el) => { const b = await el.boundingBox(); return p.screenshot({ clip: { x: Math.max(0, b.x), y: Math.max(0, b.y), width: Math.min(b.width, p.viewportSize().width - Math.max(0, b.x)), height: Math.min(b.height, p.viewportSize().height - Math.max(0, b.y)) } }); };
// the live layer is what is on screen: taking it away for one shot changes at least 200 pixels
const onScreen = async (p, el) => {
  const a = await screenOf(p, el);
  await el.evaluate((e) => e.querySelector(':scope > .fxv-live').style.setProperty('visibility', 'hidden', 'important'));
  await frames2(p);
  const b = await screenOf(p, el);
  await el.evaluate((e) => e.querySelector(':scope > .fxv-live').style.removeProperty('visibility'));
  const n = differ(a, b);
  return { ok: n >= 200, n };
};
const shown = (p, sel, ms = 15000) => p.waitForFunction((sel) => document.querySelector(sel)?.hasAttribute('data-live'), sel, { timeout: ms }).then(() => true, () => false);

// ---- Swing plays as one
async function swingPlays(b, name) {
  const p = await b.newPage({ viewport: { width: 1440, height: 1100 } });
  await p.goto(url + '/effects/swing');
  await p.locator('[data-stage]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await wait(3000);
  // the first three letters' rotations, browser frame then phone frame
  const pose = () => p.evaluate(() => {
    const vs = IsomerFx.views.filter((v) => v.effect === 'swing' && !v.parent);
    const web = vs.find((v) => !v.mirror), phone = vs.find((v) => v.mirror);
    // every element's transform under the rig (letters, chains, hooks): the whole pose
    const rot = (v) => [...v.win.document.querySelectorAll('.sw-rig [style]')].map((e) => e.style.transform).filter(Boolean).join(' ');
    return { web: rot(web), phone: rot(phone) };
  });
  const run = async (n, gap) => { const out = []; for (let i = 0; i < n; i++) { out.push(await pose()); await wait(gap); } return out; };
  const same = (xs) => xs.every((x) => x.web === x.phone && x.web);
  const moving = (xs) => new Set(xs.map((x) => x.web)).size > 1;
  const first = (t) => t.match(/rotate\([^)]*\)/g)?.slice(-1)[0] ?? t.split(' ')[0];
  const show = (xs) => xs.map((x) => x.web === x.phone ? first(x.web) : `${first(x.web)} / ${first(x.phone)} DIFFER`).join(', ');
  let xs = await run(6, 200);
  ok(moving(xs) && same(xs), `${name} Swing playing: both frames move, same pose`, show(xs));
  await p.locator('[data-still]').evaluate((e) => e.click());
  await wait(800);
  xs = await run(6, 250);
  ok(!moving(xs) && same(xs), `${name} Swing Still frame on: both stand still, same pose`, show(xs));
  await p.locator('[data-still]').evaluate((e) => e.click());
  await wait(300);
  // (a sign at rest swings again at its next attract cycle, every 5.8 s)
  xs = await run(32, 200);
  ok(moving(xs) && same(xs), `${name} Swing Still frame off: both move again within one attract cycle, same pose`, show(xs.filter((x, i) => i % 4 === 0)));
  await p.locator('[data-replay]').evaluate((e) => e.click());
  await wait(400);
  xs = await run(6, 150);
  ok(moving(xs) && same(xs), `${name} Swing Replay: both restart together, same pose`, show(xs));
  // a flick across the browser frame's sign (the stage in view; the switches above are clicked without scrolling)
  await p.locator('[data-stage]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await wait(2500);
  const before = await run(4, 150);
  const sign = await p.evaluate(() => { const web = IsomerFx.views.find((v) => v.effect === 'swing' && !v.parent && !v.mirror); const f = document.querySelector('.browser-view iframe').getBoundingClientRect(); const l = web.win.document.querySelector('.sw-sign').getBoundingClientRect(); const s = f.width / web.win.innerWidth; return { x: f.left + (l.left + l.width * 0.3) * s, y: f.top + (l.top + l.height * 0.4) * s }; });
  await p.mouse.move(sign.x, sign.y); await p.mouse.down(); await p.mouse.move(sign.x + 150, sign.y, { steps: 3 }); await p.mouse.up();
  await wait(120);
  xs = await run(6, 120);
  const amp = (ys) => Math.max(...ys.flatMap((x) => [...x.web.matchAll(/rotate\((-?[\d.]+)deg/g)].map((m) => Math.abs(parseFloat(m[1])))));
  ok(amp(xs) > amp(before) + 1 && same(xs), `${name} Swing flick on the browser frame: the letters swing harder in both frames, same pose`, `largest angle ${amp(before).toFixed(1)} before, ${amp(xs).toFixed(1)} after; ${show(xs)}`);
  await p.close();
}

// ---- Swing is seen: each frame's live layer on screen, its sign fitting its frame
async function swingSeen(b, name, route = null) {
  const bad = [];
  for (const [W, H] of [[1440, 1100], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H } });
    if (route) await route(ctx);
    const p = await ctx.newPage();
    await p.goto(url + '/effects/swing');
    for (const [slot, sel] of [['browser frame', '.browser-view .fxv'], ['phone frame', '.phone-screen .fxv']]) {
      const el = p.locator(sel).first();
      await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      if (!(await shown(p, sel))) { bad.push(`${slot} ${W}: not shown`); continue; }
      await wait(1500);
      const s = await onScreen(p, el);
      if (!s.ok) bad.push(`${slot} ${W}: its live layer is not what is on screen (taking it away changed ${s.n} pixels)`);
      // every letter of the rig ("Open late", each a face and its shadow) inside the sign (the sign clips: a letter
      // outside it is cut off; the rig's lamp glow, far bigger than the sign, is meant to be clipped)
      const fit = await el.evaluate((e) => {
        const v = window.IsomerFx.views.find((x) => x.id === e.dataset.fxView);
        const d = v?.win?.document, sign = d?.querySelector('.sw-sign')?.getBoundingClientRect();
        if (!sign) return { out: -1 };
        let out = 0, n = 0;
        for (const l of [...d.querySelectorAll('.sw-rig *')].filter((e) => e.children.length === 0 && e.textContent.trim())) { const r = l.getBoundingClientRect(); if (r.width < 1) continue; n++; if (r.left < sign.left - 1 || r.right > sign.right + 1 || r.top < sign.top - 1 || r.bottom > sign.bottom + 1) out++; }
        return { out, n, fit: d.querySelector('.sw-rig').style.getPropertyValue('--fit') };
      });
      if (fit.out !== 0 || !fit.n) bad.push(`${slot} ${W}: ${fit.out < 0 ? 'no sign' : !fit.n ? 'no letters' : `${fit.out} of ${fit.n} letters outside the sign (fit ${fit.fit})`}`);
    }
    await ctx.close();
  }
  if (route) return bad;
  ok(bad.length === 0, `${name} Swing is seen in both frames at 1440 and 390 wide: its live layer on screen, its sign fitting its frame`, bad.join('; '));
  return bad;
}

// ---- The island covers no text in the phone frame's page
async function island(b, name, list = names, route = null) {
  const hits = [];
  for (const [W, H] of [[1440, 900], [1920, 1080], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
    if (route) await route(ctx);
    const p = await ctx.newPage();
    for (const fx of list) {
      await p.goto(`${url}/effects/${fx}`);
      const ph = p.locator('.phone-screen');
      await ph.scrollIntoViewIfNeeded();
      await p.waitForFunction(() => { const f = document.querySelector('.phone-screen iframe'); return !f || f.contentDocument?.body?.childElementCount > 0; }, null, { timeout: 10000 }).catch(() => {});
      await wait(600);
      const o = await p.evaluate(() => {
        const f = document.querySelector('.phone-screen iframe'), isl = document.querySelector('.phone-screen .island');
        if (!f || !isl) return [];
        const island = isl.getBoundingClientRect(), frame = f.getBoundingClientRect(), w = f.contentWindow, s = frame.width / w.innerWidth;
        const walker = w.document.createTreeWalker(w.document.body, NodeFilter.SHOW_TEXT), out = [];
        for (let n; (n = walker.nextNode()); ) {
          if (!n.textContent.trim()) continue;
          let hidden = false;
          for (let e = n.parentElement; e; e = e.parentElement) { const st = w.getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) < 0.05) { hidden = true; break; } }
          if (hidden) continue;
          const r = w.document.createRange(); r.selectNodeContents(n);
          for (const bx of r.getClientRects()) { const L = frame.left + bx.left * s, T = frame.top + bx.top * s, R = frame.left + bx.right * s, B = frame.top + bx.bottom * s; if (R > island.left && L < island.right && B > island.top && T < island.bottom) { out.push(n.textContent.trim().slice(0, 32)); break; } }
        }
        return [...new Set(out)];
      });
      if (o.length) hits.push(`${fx} ${W}: "${o.join('", "')}"`);
    }
    await ctx.close();
  }
  if (route) return hits;
  ok(hits.length === 0, `${name} the phone's island covers no text on any effect page (${list.length} pages, 1440, 1920 and 390 wide)`, hits.join('; '));
  return hits;
}

// ---- Still frame shows what the controls say
async function stillKnobs(b, name, route = null, effects = ['ember', 'swing']) {
  const bad = [];
  for (const fx of effects) for (const [W, H] of [[1440, 1000], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H } });
    if (route) await route(ctx);
    const p = await ctx.newPage();
    await p.goto(url + '/effects/' + fx);
    await p.waitForFunction(() => document.querySelector('.browser-view .fxv')?.hasAttribute('data-live'), null, { timeout: 15000 }).catch(() => {});
    await p.locator('[data-still]').click();
    await wait(600);
    const web = p.locator('.browser-view .fxv'), phone = p.locator('.phone-screen .fxv');
    const look = async () => { await p.addStyleTag({ content: 'header.nav{opacity:0!important}' }); await web.evaluate((e) => e.scrollIntoView({ block: 'center' })); await p.mouse.move(0, 0); await wait(900); const a = await screenOf(p, web); await phone.evaluate((e) => e.scrollIntoView({ block: 'center' })); await wait(600); const c = await screenOf(p, phone); return { web: a, phone: c }; };
    const before = await look();
    const slider = p.locator('input[type=range][data-knob]').first();
    const knob = await slider.getAttribute('data-knob');
    await slider.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await slider.fill(await slider.getAttribute('max'));
    const after = await look();
    const preset = p.locator('[data-presets] button').nth(1), presetName = await preset.getAttribute('data-preset');
    await preset.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await preset.click();
    const picked = await look();
    await web.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await wait(300);
    const on = await onScreen(p, web);
    const total = (x) => PNG.sync.read(x).width * PNG.sync.read(x).height;
    const big = (a, c) => differ(a, c) >= total(a) * 0.01;
    if (!big(before.web, after.web)) bad.push(`${fx} ${W}: ${knob} to its max changed ${differ(before.web, after.web)} pixels of the browser frame`);
    if (!big(before.phone, after.phone)) bad.push(`${fx} ${W}: ${knob} to its max changed ${differ(before.phone, after.phone)} pixels of the phone frame`);
    if (!big(after.web, picked.web)) bad.push(`${fx} ${W}: the ${presetName} preset changed ${differ(after.web, picked.web)} pixels of the browser frame`);
    if (!big(after.phone, picked.phone)) bad.push(`${fx} ${W}: the ${presetName} preset changed ${differ(after.phone, picked.phone)} pixels of the phone frame`);
    if (!on.ok) bad.push(`${fx} ${W}: the live layer is not what is on screen (taking it away changed ${on.n} pixels)`);
    await ctx.close();
  }
  if (route) return bad;
  ok(bad.length === 0, `${name} Still frame shows what the controls say: on Ember's and Swing's (a DOM scene) pages a slider and a preset each change the picture on screen, in both frames, at 1440 and 390 wide`, bad.join('; '));
  return bad;
}

for (const name of (process.env.BROWSERS ?? 'chromium,webkit').split(',')) {
  const b = await (name === 'chromium' ? chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] }) : webkit.launch());
  if (!only || only === 'swing') { await swingPlays(b, name); await swingSeen(b, name); }
  if (!only || only === 'island') await island(b, name);
  if (!only || only === 'still') await stillKnobs(b, name);
  if (!only || only === 'control') {
    const css = (rule, inFrames = false) => (ctx) => ctx.addInitScript(([rule, inFrames]) => addEventListener('DOMContentLoaded', () => { if ((window.top === window) === inFrames) return; if (inFrames && !window.frameElement?.closest('.phone-screen')) return; const s = document.createElement('style'); s.textContent = rule; document.head.append(s); }), [rule, inFrames]);
    const covered = await swingSeen(b, name, css('.fxv .fxv-poster{opacity:1!important;transition:none!important}.fxv .fxv-live{opacity:0!important}'));
    ok(covered.filter((x) => /not what is on screen/.test(x)).length === 4, `${name} control: every live layer covered for good (poster on top, live layer at opacity 0) fails in both frames at both widths`, covered.join('; ') || 'passed');
    const clipped = await swingSeen(b, name, css('.sw-rig{--fit:1.45!important}', true));
    ok(clipped.some((x) => /phone frame.*outside/.test(x)) && !clipped.some((x) => /browser frame/.test(x)), `${name} control: Swing's phone sign at the browser frame's fitting scale (its old clipping) fails in the phone frame only`, clipped.join('; ') || 'passed');
    const under = await island(b, name, ['swing', 'breath', 'halftone', 'rainpane'], css('.phone-page{top:0!important}'));
    const got = [...new Set(under.map((x) => x.split(' ')[0]))].sort().join();
    ok(got === 'breath,halftone,swing', `${name} control: the phone's page starting at the top of the screen (under the island) fails on exactly Breath, Halftone and Swing, not Rainpane`, under.join('; ') || 'passed');
    // the fault: the poster's knobs follow the controls, so the engine takes the poster to be the picture
    const under2 = await stillKnobs(b, name, (ctx) => ctx.addInitScript(() => { if (window.top !== window) return; let fx; Object.defineProperty(window, 'IsomerFx', { configurable: true, get: () => fx, set: (v) => { const s = v.setKnobs.bind(v); v.setKnobs = (view, k) => { view.posterKnobs = JSON.stringify(k); return s(view, k); }; fx = v; } }); }));
    ok(under2.length > 0, `${name} control: Still frame drawing new knobs under its poster fails`, under2.join('; ') || 'passed');
  }
  await b.close();
}
server.close();
console.log(`${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
