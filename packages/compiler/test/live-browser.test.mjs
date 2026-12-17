// The generated live React component and live.ts in Chromium: real pointer events in, the values each frame
// hands the runtime out. The runtime is a stub that records its last render, so this checks the wiring, not
// the shader. Also type-checks the component with the React package's tsc.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { REPO_ROOT } from '../src/build.mjs';
import { loadSpec } from '../src/spec.mjs';
import { component, liveModule } from '../../react/scripts/gen-components.mjs';
import { springValue } from '../../runtime-web/spring.js';
import { closeAtEnd } from './teardown.mjs';

const REACT = join(REPO_ROOT, 'packages/react');
const requireReact = createRequire(join(REACT, 'package.json'));
const FIXTURE = fileURLToPath(new URL('./fixtures/liveCard.yaml', import.meta.url));
const spec = loadSpec(FIXTURE);
const DEFAULTS = Object.fromEntries([...spec.extraInputs, ...spec.knobs].map(p => [p.name, p.default]));
const STUB = `export const DEFAULTS = ${JSON.stringify(DEFAULTS)};
export function mount() {
  window.__frames = 0;
  const render = (t, k) => { window.__last = { t, k: { ...k } }; window.__frames++; };
  render.dispose = () => {};
  return render;
}`;

test('live component types check with the React package tsc', { timeout: 120000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-live-tsc-'));
  try {
    const w = (p, c) => { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), c); };
    w('packages/react/src/runtimes/liveCard/liveCard.js', STUB);
    w('packages/react/src/LiveCard.tsx', component('liveCard', DEFAULTS, spec.live));
    w('packages/react/src/live.ts', liveModule());
    w('packages/react/src/useIsomerCanvas.ts', readFileSync(join(REACT, 'src/useIsomerCanvas.ts'), 'utf8'));
    w('packages/react/tsconfig.json', readFileSync(join(REACT, 'tsconfig.json'), 'utf8').replace('"outDir": "dist"', '"outDir": "dist", "noEmit": true'));
    // The React package's dependencies sit in its own node_modules or, under the root workspace, in the hoisted one.
    symlinkSync(dirname(dirname(requireReact.resolve('react/package.json'))), join(dir, 'packages/react/node_modules'));
    const r = spawnSync(process.execPath, [requireReact.resolve('typescript/bin/tsc'), '-p', join(dir, 'packages/react/tsconfig.json')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// The fixture component in a page: query t (fixed time) and off (live={false}); window.setExtra(props) sets more props.
const { chromium } = requireReact('playwright');
const { build: bundle } = requireReact('esbuild');
async function app(facts) {
  const bundled = await bundle({
    stdin: {
      contents: component('liveCard', DEFAULTS, facts) + `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
const q = new URLSearchParams(location.search);
function App() {
  const [extra, setExtra] = useState({});
  window.setExtra = more => setExtra(e => ({ ...e, ...more }));
  return <LiveCard time={q.has('t') ? Number(q.get('t')) : undefined} live={!q.has('off')} {...extra} />;
}
createRoot(document.getElementById('root')).render(
  <div style={{ position: 'absolute', left: 100, top: 100, width: 400, height: 400 }}><App /></div>,
);
`,
      resolveDir: join(REACT, 'src'), loader: 'tsx',
    },
    bundle: true, write: false, format: 'esm', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [{
      name: 'live-fixture',
      setup(build) {
        build.onResolve({ filter: /runtimes\/liveCard\/liveCard\.js$/ }, () => ({ path: '/liveCard.js', namespace: 'fixture' }));
        build.onResolve({ filter: /^\.\/live\.js$/ }, () => ({ path: '/live.ts', namespace: 'fixture' }));
        build.onLoad({ filter: /^\/liveCard\.js$/, namespace: 'fixture' }, () => ({ contents: STUB, loader: 'js' }));
        build.onLoad({ filter: /^\/live\.ts$/, namespace: 'fixture' }, () => ({ contents: liveModule(), loader: 'ts', resolveDir: join(REACT, 'src') }));
      },
    }],
  });
  return bundled.outputFiles[0].text;
}
const html = js => `<body style="margin:0"><div id="root"></div><script type="module" src="${js}"></script></body>`;

// The fixture with a one-shot clock (settleAt 0.4, poster 0.25), and with tilt as its only live source.
const HELD = { live: spec.live, poster: { t: 0.25 }, settleAt: 0.4, redraw: { mode: 'clock' } };
const TILT_ONLY = { ...spec.live, inputs: spec.live.inputs.filter(i => i.source.startsWith('tilt')), event: undefined };

async function open(t, viewport = { width: 600, height: 600 }) {
  const pages = {
    '/app.js': await app(spec.live), '/held.js': await app(HELD), '/tilt.js': await app(TILT_ONLY),
    '/': html('/app.js'), '/held': html('/held.js'), '/tilt': html('/tilt.js'),
  };
  const server = createServer((req, res) => {
    const body = pages[new URL(req.url, 'http://localhost').pathname];
    if (body === undefined) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': req.url.endsWith('.js') ? 'text/javascript' : 'text/html' });
    res.end(body);
  });
  closeAtEnd.server(t, server);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch();
  closeAtEnd.browser(t, browser);
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const url = q => `http://127.0.0.1:${server.address().port}/${q}`;
  const last = () => page.evaluate(() => window.__last);
  return { page, errors, url, last };
}
const settle = page => page.waitForTimeout(500);
const near = (a, b, what, eps = 1e-3) => assert.ok(Math.abs(a - b) < eps, `${what}: ${a}, want ${b}`);

test('browser: pointer, press and tilt fallback drive the inputs; a fixed time and live={false} pass knobs through', { timeout: 60000 }, async t => {
  const { page, errors, url, last } = await open(t);
  const settle = () => page.waitForTimeout(500);

  // live: the values start at rest; nothing is pressed
  await page.goto(url(''));
  await page.waitForFunction(() => window.__last);
  await settle();
  let r = await last();
  assert.deepEqual([r.k.px, r.k.py, r.k.pressure, r.k.on, r.k.onFrom], [0.5, 0.5, 0, 1, 0]);
  near(r.k.tiltX, 0.2, 'tiltX at rest');

  // the pointer over the canvas: 0..1 with y up; tilt falls back to the pointer round the canvas centre
  await page.mouse.move(200, 400);
  await settle();
  r = await last();
  near(r.k.px, 0.25, 'px');
  near(r.k.py, 0.25, 'py');
  near(r.k.tiltX, 0.2 + (200 - 300) / 300, 'tiltX from the pointer');
  near(r.k.tiltY, -0.1 - (400 - 300) / 300, 'tiltY from the pointer');
  const before = r.t;
  assert.ok(before > 0.5, `the clock runs from the mount until the first press: ${before}`);

  // a press: t restarts, on flips to 0, onFrom is the settled 0 -> 1 run, pressure rises to 1
  await page.mouse.down();
  await settle();
  r = await last();
  assert.ok(r.t < 0.7, `t restarted at the press: ${r.t}`);
  assert.equal(r.k.on, 0);
  near(r.k.onFrom, springValue({ stiffness: 320 / 1.25, dampingRatio: 0.5 }, 0, 1, 0, before + 0.5).value, 'carried from the settled run', 2e-3);
  near(r.k.pressure, 1, 'pressure while pressed');
  await page.mouse.up();
  await settle();
  r = await last();
  near(r.k.pressure, 0, 'pressure after release');

  // a quick second toggle interrupts the first: the new run starts where the old one was, not at an end
  await page.mouse.down();
  await page.waitForTimeout(40);
  await page.mouse.up();
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(50);
  r = await last();
  assert.equal(r.k.on, 0, 'two presses flip on twice: 0 -> 1 -> 0');
  assert.ok(r.k.onFrom > 0.02 && r.k.onFrom < 0.98, `interrupted run carried its position: onFrom ${r.k.onFrom}`);

  // a press outside the canvas is not an event
  const onBefore = r.k.on;
  await page.mouse.click(50, 50);
  await settle();
  r = await last();
  assert.equal(r.k.on, onBefore);

  // test mode: a fixed time renders exactly the knobs, whatever the pointer does
  for (const q of ['?t=0.5', '?off']) {
    await page.goto(url(q));
    await page.waitForFunction(() => window.__last);
    await page.mouse.move(150, 150);
    await page.mouse.down();
    await settle();
    await page.mouse.up();
    r = await last();
    assert.deepEqual(r.k, DEFAULTS, `${q}: knobs pass through`);
    if (q === '?t=0.5') assert.equal(r.t, 0.5);
    else assert.ok(r.t > 0.4, `${q}: the clock is not restarted by a press: ${r.t}`);
  }
  assert.deepEqual(errors, []);
});

test('browser: reduced motion draws the poster with plain props, whatever the pointer does', { timeout: 60000 }, async t => {
  const { page, errors, url, last } = await open(t);
  // reduced motion draws the poster with the props; a press and a knob redraw change neither
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url('held'));
  await page.waitForFunction(() => window.__last);
  await settle(page);
  await page.mouse.move(200, 400);
  await page.mouse.down();
  await page.mouse.up();
  await page.evaluate(() => window.setExtra({ weight: 2 }));
  await settle(page);
  let r = await last();
  assert.equal(r.t, 0.25, 'the poster time');
  assert.deepEqual(r.k, { ...DEFAULTS, weight: 2 }, 'plain props: no pointer, no press, no flipped state');
  assert.deepEqual(errors, []);
});

test('browser: a press while paused restarts the run at t >= 0 on resume', { timeout: 60000 }, async t => {
  const { page, errors, url, last } = await open(t);
  let r;
  // a press while paused is timed on the paused clock, so the run resumes at t >= 0
  await page.goto(url(''));
  await page.waitForFunction(() => window.__last && window.__last.t > 0.3);
  await page.evaluate(() => window.setExtra({ paused: true }));
  await page.waitForTimeout(100);
  const pausedAt = (await last()).t;
  await page.waitForTimeout(1000);
  await page.mouse.move(300, 300);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(100);
  await page.evaluate(() => window.setExtra({ paused: false }));
  await page.waitForFunction(() => window.__last.k.on === 0);
  await page.waitForTimeout(50);
  r = await last();
  assert.ok(r.t >= 0 && r.t < 0.3, `t after resuming from a paused press: ${r.t} (paused at ${pausedAt}); one second of real time must not count`);
  assert.deepEqual(errors, []);
});

test('browser: live={false} on a one-shot stops the clock at settleAt', { timeout: 60000 }, async t => {
  const { page, errors, url, last } = await open(t);
  // live={false} still stops at settleAt and draws no more frames
  await page.goto(url('held?off'));
  await page.waitForFunction(() => window.__last && window.__last.t >= 0.4, null, { timeout: 5000 });
  await page.waitForTimeout(100);
  assert.equal((await last()).t, 0.4, 'held at settleAt');
  const frames = await page.evaluate(() => window.__frames);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.__frames), frames, 'the clock stopped at settleAt');
  assert.deepEqual((await last()).k, DEFAULTS);
  assert.deepEqual(errors, []);
});

test('browser: a tilt-only effect returns to rest when a touch lifts', { timeout: 60000 }, async t => {
  const { page, errors, url, last } = await open(t);
  let r;
  // a tilt-only effect returns to rest when a touch lifts
  await page.goto(url('tilt'));
  await page.waitForFunction(() => window.__last);
  const touch = (type, x, y) => page.evaluate(([type, x, y]) => window.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerType: 'touch', bubbles: true })), [type, x, y]);
  await touch('pointermove', 420, 180);
  await settle(page);
  r = await last();
  assert.ok(Math.abs(r.k.tiltX - 0.2) > 0.1, `the touch tilts: ${r.k.tiltX}`);
  await touch('pointerup', 420, 180);
  await settle(page);
  r = await last();
  near(r.k.tiltX, 0.2, 'tiltX back at rest after the lift');
  near(r.k.tiltY, -0.1, 'tiltY back at rest after the lift');
  assert.deepEqual(errors, []);
});
