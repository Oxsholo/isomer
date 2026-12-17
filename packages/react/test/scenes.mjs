// The native scene host: clocks, scroll impulses, font loading, StrictMode and disposal.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = p => fileURLToPath(new URL(p, import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'isomer-scenes-'));
const component = here('../src/Swing.tsx');
// One DOM node per spec shape: count them from the spec, so a design change to the scene never strands this test.
const SHAPES = (readFileSync(here('../../../specs/swing.yaml'), 'utf8').match(/^\s+- (rect|circle|text|ellipse|line):/gm) || []).length;
const runtime = here('../src/runtimes/swing/swing.js');
writeFileSync(join(tmp, 'entry.tsx'), `
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Swing, swingDefaults } from ${JSON.stringify(component)};
import { swingAngle0 } from ${JSON.stringify(runtime)};
const w = window as any;
const q = new URLSearchParams(location.search);
let props = JSON.parse(q.get('props') ?? '{}');
if (q.has('nested')) {
  const host = document.createElement('div');
  host.style.cssText = 'overflow-y:auto;height:500px';
  document.body.prepend(host);
  host.append(document.getElementById('root')!, document.getElementById('spacer')!);
  w.scrollHost = host;
}
const root = createRoot(document.getElementById('root')!);
w.defaults = swingDefaults;
w.sample = (t: number, k: any, initial?: any) => swingAngle0(t, k, initial);
w.show = (next: any = {}) => {
  props = { ...props, ...next };
  const scene = <Swing {...props} className="scene" style={{ width: 402, height: 874 }} />;
  flushSync(() => root.render(q.has('strict') ? <StrictMode>{scene}</StrictMode> : scene));
};
w.hide = () => flushSync(() => root.render(null));
w.show();
w.firstBackground = getComputedStyle(document.querySelector('.scene')!).backgroundColor;
`);
writeFileSync(join(tmp, 'page.html'), '<!doctype html><style>html,body{margin:0;background:white}#root{height:874px}#spacer{height:2000px}</style><div id="root"></div><div id="spacer"></div><script type="module" src="/entry.js"></script>');
await build({
  entryPoints: [join(tmp, 'entry.tsx')], outfile: join(tmp, 'entry.js'), bundle: true, format: 'esm', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"' }, nodePaths: [here('../node_modules'), here('../../../node_modules')], logLevel: 'error',
  plugins: [{ name: 'watch-scene', setup(b) {
    b.onResolve({ filter: /runtimes\/swing\/swing\.js$/ }, args => args.importer === component ? { path: 'scene', namespace: 'watch' } : undefined);
    b.onLoad({ filter: /.*/, namespace: 'watch' }, () => ({ resolveDir: tmp, contents: `
import * as raw from ${JSON.stringify(runtime)};
export const DEFAULTS = raw.DEFAULTS;
export function mount(root) {
  const s = window.stats ??= { mounts: 0, disposals: 0, frames: [], impulses: [] };
  s.mounts++;
  const actual = raw.mount(root);
  const render = (t, knobs, initial) => { s.frames.push({ t, knobs: { ...knobs }, initial: structuredClone(initial) }); actual(t, knobs, initial); };
  render.ready = actual.ready;
  render.sample = (t, knobs, initial) => {
    if (initial === undefined) s.impulses.push(knobs.kick);
    return actual.sample(t, knobs, initial);
  };
  render.dispose = () => { s.disposals++; actual.dispose(); };
  return render;
}
` }));
  } }],
});
const server = createServer((req, res) => {
  if (req.url === '/favicon.ico') { res.writeHead(204); return res.end(); }
  const name = req.url.split('?')[0] === '/entry.js' ? 'entry.js' : 'page.html';
  res.writeHead(200, { 'content-type': name.endsWith('.js') ? 'text/javascript' : 'text/html' });
  res.end(readFileSync(join(tmp, name)));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
const results = [];
const run = async (name, options, fn) => {
  const context = await browser.newContext({ viewport: { width: 402, height: 874 }, ...options });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' || /Too many active WebGL/.test(m.text())) errors.push(m.text()); });
  page.on('requestfailed', r => errors.push(r.url()));
  await page.clock.install({ time: new Date('2026-10-14T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-10-14T12:00:01Z'));
  await page.addInitScript(() => {
    window.scrollListeners = new Set();
    const add = window.addEventListener, remove = window.removeEventListener;
    window.addEventListener = function(type, fn, opts) { if (type === 'scroll') window.scrollListeners.add(fn); return add.call(this, type, fn, opts); };
    window.removeEventListener = function(type, fn, opts) { if (type === 'scroll') window.scrollListeners.delete(fn); return remove.call(this, type, fn, opts); };
  });
  try { await fn(page); assert.deepEqual(errors, [], 'browser errors'); results.push(true); console.log(`ok   scene ${name}`); }
  catch (e) { results.push(false); console.error(`FAIL scene ${name}\n${e.stack ?? e}`); }
  finally { await context.close(); }
};
const open = async (page, props = {}, extra = '') => {
  await page.goto(`${base}/?props=${encodeURIComponent(JSON.stringify(props))}${extra}`);
  await page.waitForFunction(() => window.stats?.frames.length > 0);
};
const stats = page => page.evaluate(() => ({ ...window.stats, listeners: window.scrollListeners.size }));
const show = (page, next) => page.evaluate(next => window.show(next), next);
// Inject a reading and its event together so a delayed native scroll event cannot change the frozen clock's burst.
const scroll = (page, y) => page.evaluate(y => {
  Object.defineProperty(document.scrollingElement, 'scrollTop', { configurable: true, value: y });
  window.dispatchEvent(new Event('scroll'));
}, y);
try {
  await run('fixed time, props and first paint', {}, async page => {
    await open(page, { time: 1 });
    assert.equal(await page.evaluate(() => window.firstBackground), 'rgb(17, 24, 21)');
    let s = await stats(page);
    assert.ok(s.frames.every(f => f.t === 1));
    assert.equal(s.listeners, 0);
    await page.clock.runFor(1000);
    await scroll(page, 60);
    assert.equal((await stats(page)).frames.length, s.frames.length, 'fixed frames stay still');
    await show(page, { time: 2, ink: '#ff0000', weight: 1.7, kick: -300 });
    s = await stats(page);
    assert.equal(s.mounts, 1, 'prop changes do not remount');
    assert.equal(s.frames.at(-1).t, 2);
    assert.equal(s.frames.at(-1).knobs.ink, '#ff0000');
    assert.equal(s.frames.at(-1).knobs.weight, 1.7);
    assert.equal(s.impulses.length, 0, 'fixed time ignores live impulses');
    assert.equal(await page.locator('.scene').getAttribute('class'), 'scene');
  });
  await run('host kicks carry position and velocity, and replace page scroll', {}, async page => {
    await open(page, { kick: 0 });
    await page.clock.runFor(400);
    await show(page, { kick: 300 });
    let s = await stats(page);
    assert.deepEqual(s.impulses, [300]);
    assert.equal(s.listeners, 0);
    const carried = s.frames.at(-1).initial.angle0;
    assert.equal(carried.value, 0, 'first kick starts at rest');
    assert.equal(carried.velocity, 75, 'points/second goes through the authored impulse');
    await page.clock.runFor(200);
    const before = (await stats(page)).frames.at(-1);
    await show(page, { kick: -240 });
    s = await stats(page);
    const expected = await page.evaluate(f => window.sample(0.2, f.knobs, f.initial.angle0), before);
    assert.ok(Math.abs(s.frames.at(-1).initial.angle0.value - expected.value) < 1e-8, 'continuous position');
    assert.ok(Math.abs(s.frames.at(-1).initial.angle0.velocity - (expected.velocity - 60)) < 1e-8, 'carried velocity plus impulse');
    await show(page, { kick: -240 });
    assert.deepEqual((await stats(page)).impulses, [300, -240], 'same prop is not another kick');
    await show(page, { kick: 0 });
    await show(page, { kick: -240 });
    assert.deepEqual((await stats(page)).impulses, [300, -240, 0, -240], 'zero rearms an identical kick');
    await scroll(page, 100);
    assert.equal((await stats(page)).impulses.length, 4, 'host-fed kick ignores page scroll');
  });
  await run('one kick per page scroll burst', {}, async page => {
    await open(page);
    assert.equal((await stats(page)).listeners, 1);
    await scroll(page, 20);
    await page.clock.runFor(16);
    await scroll(page, 40);
    await page.clock.runFor(16);
    await scroll(page, 60);
    assert.equal((await stats(page)).impulses.length, 1);
    await page.clock.runFor(140);
    await scroll(page, 80);
    assert.equal((await stats(page)).impulses.length, 2);
    await show(page, { live: false });
    assert.equal((await stats(page)).listeners, 0);
    await page.clock.runFor(200);
    await scroll(page, 100);
    assert.equal((await stats(page)).impulses.length, 2);
  });
  await run('nearest scrolling ancestor supplies kicks', {}, async page => {
    await open(page, {}, '&nested');
    assert.equal((await stats(page)).listeners, 0, 'no page listener');
    await page.evaluate(() => { window.scrollHost.scrollTop = 20; window.scrollHost.dispatchEvent(new Event('scroll')); });
    assert.equal((await stats(page)).impulses.length, 1);
  });
  await run('pause, resume and hidden documents hold the clock', {}, async page => {
    await open(page);
    await page.clock.runFor(250);
    await show(page, { paused: true });
    const held = await stats(page);
    await page.clock.runFor(1000);
    await scroll(page, 40);
    assert.deepEqual((await stats(page)).frames, held.frames);
    assert.equal((await stats(page)).listeners, 0);
    await show(page, { paused: false });
    assert.equal((await stats(page)).frames.at(-1).t, held.frames.at(-1).t);
    await page.clock.runFor(100);
    assert.ok((await stats(page)).frames.at(-1).t < held.frames.at(-1).t + 0.11);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
    const hidden = await stats(page);
    await page.clock.runFor(500);
    assert.equal((await stats(page)).frames.length, hidden.frames.length);
    assert.equal(hidden.listeners, 0);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.clock.runFor(100);
    assert.ok((await stats(page)).frames.at(-1).t < hidden.frames.at(-1).t + 0.11);
  });
  await run('reduced motion uses the poster and can be overridden', { reducedMotion: 'reduce' }, async page => {
    await open(page);
    const first = await stats(page);
    assert.ok(first.frames.every(f => f.t === 0.24));
    assert.equal(first.listeners, 0);
    await page.clock.runFor(1000);
    await scroll(page, 50);
    assert.equal((await stats(page)).frames.length, first.frames.length);
    await show(page, { kick: 300 });
    assert.equal((await stats(page)).impulses.length, 0);
    assert.equal((await stats(page)).frames.at(-1).t, 0.24);
    await show(page, { respectReducedMotion: false });
    await page.clock.runFor(250);
    assert.ok((await stats(page)).frames.at(-1).t > 0.24);
    await show(page, { time: 1, respectReducedMotion: true });
    assert.equal((await stats(page)).frames.at(-1).t, 1, 'explicit time wins over reduced motion');
  });
  await run('StrictMode and unmount remove nodes, listeners and animation', {}, async page => {
    await open(page, {}, '&strict');
    let s = await stats(page);
    assert.equal(s.mounts, 2);
    assert.equal(s.disposals, 1);
    assert.equal(s.listeners, 1);
    assert.equal(await page.locator('.scene > div').count(), SHAPES);
    await page.evaluate(() => window.hide());
    s = await stats(page);
    assert.equal(s.disposals, 2);
    assert.equal(s.listeners, 0);
    assert.equal(await page.locator('#root > *').count(), 0);
    await page.clock.runFor(500);
    assert.equal((await stats(page)).frames.length, s.frames.length);
    await show(page, { time: 1 });
    await page.waitForFunction(() => window.stats.frames.at(-1).t === 1);
    assert.equal(await page.locator('.scene > div').count(), SHAPES, 'remount has one set of shapes');
  });
  await run('unmount before the font arrives cannot restart the scene', {}, async page => {
    await page.addInitScript(() => {
      const load = FontFace.prototype.load;
      FontFace.prototype.load = function() {
        const face = this;
        return new Promise(resolve => { window.finishFont = () => load.call(face).then(resolve); });
      };
    });
    await page.goto(base);
    await page.waitForFunction(() => window.finishFont && window.stats);
    assert.equal(await page.evaluate(() => window.firstBackground), 'rgb(17, 24, 21)');
    await page.evaluate(() => { window.hide(); return window.finishFont(); });
    await page.clock.runFor(500);
    const s = await stats(page);
    assert.equal(s.frames.length, 0);
    assert.equal(s.disposals, 1);
    assert.equal(s.listeners, 0);
  });
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(`scenes: ${results.filter(Boolean).length}/${results.length} checks passed`);
if (results.some(r => !r)) process.exitCode = 1;
