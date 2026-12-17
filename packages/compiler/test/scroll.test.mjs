// Scroll input (live.inputs scroll.y and scroll.overscroll): validation, the SwiftUI view and React component of
// test/fixtures/pullDrop.yaml, the target arithmetic in live.ts, and the component in Chromium: a custom scroll
// container, the page, the `scroll` prop, live={false} and a fixed time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { build, REPO_ROOT } from '../src/build.mjs';
import { main } from '../bin/isomer.mjs';
import { validateSpec, LIVE_SOURCES } from '../src/spec.mjs';
import { component, liveModule } from '../../react/scripts/gen-components.mjs';
import { closeAtEnd } from './teardown.mjs';

const FIXTURE = fileURLToPath(new URL('./fixtures/pullDrop.yaml', import.meta.url));
const GOLDEN = fileURLToPath(new URL('./fixtures/pullDrop/', import.meta.url));
const raw = () => parse(readFileSync(FIXTURE, 'utf8'));
const defaultsOf = spec => Object.fromEntries([...spec.knobs, ...spec.extraInputs].map(p => [p.name, p.default]));
const factsOf = spec => ({ live: spec.live, poster: spec.poster, settleAt: spec.settleAt, redraw: spec.redraw });

// ---------------------------------------------------------------- validation

test('scroll: the fixture maps pull and scrolled to the two scroll sources', () => {
  const spec = validateSpec(raw());
  assert.deepEqual(spec.live.inputs, [{ name: 'pull', source: 'scroll.overscroll' }, { name: 'scrolled', source: 'scroll.y' }]);
  assert.deepEqual(spec.live.follow, { stiffness: 1200, dampingRatio: 1 });
  assert.ok(LIVE_SOURCES.includes('scroll.y') && LIVE_SOURCES.includes('scroll.overscroll'));
  assert.equal(spec.live.trail, undefined);
});

test('scroll: a source is used once, and anything else is refused with the list', () => {
  const r = raw();
  const bad = (inputs, re) => assert.throws(() => validateSpec({ ...r, live: { inputs } }), re, JSON.stringify(inputs));
  bad({ pull: 'scroll.overscroll', scrolled: 'scroll.overscroll' }, /live.inputs: source scroll.overscroll is used twice/);
  bad({ pull: 'scroll' }, /live.inputs.pull: source must be one of tilt.x, tilt.y, pointer.x, pointer.y, press, scroll.y, scroll.overscroll, got "scroll"/);
  bad({ pull: 'scroll.x' }, /source must be one of/);
  bad({ pull: 'scroll.y', scrolled: 'scroll.y' }, /source scroll.y is used twice/);
  // scroll mixes with the other sources, and with the trail
  const mixed = validateSpec({ ...r, inputs: [...r.inputs, { name: 'px' }], fixture: { times: [0] }, live: { inputs: { pull: 'scroll.overscroll', px: 'pointer.x', trail: { samples: 8 } } } });
  assert.deepEqual(mixed.live.inputs.map(i => i.source), ['scroll.overscroll', 'pointer.x']);
  assert.deepEqual(mixed.live.trail, { samples: 8 });
});

// ---------------------------------------------------------------- the emitted text

function golden(name, actual) {
  const path = join(GOLDEN, name);
  if (process.env.UPDATE_GOLDEN) { mkdirSync(GOLDEN, { recursive: true }); writeFileSync(path, actual); }
  assert.equal(actual, readFileSync(path, 'utf8'), `${name} differs from test/fixtures/pullDrop/${name} (UPDATE_GOLDEN=1 to accept)`);
}

test('pullDrop: emitted SwiftUI view, shim and React component match the expected text', () => {
  const { spec, files } = build(FIXTURE);
  const get = suffix => files.find(f => f.path.endsWith(suffix)).content;
  golden('PullDropView.swift', get('/PullDropView.swift'));
  golden('PullDropView+TestMode.swift', get('/PullDropView+TestMode.swift'));
  golden('PullDrop.tsx', component(spec.name, defaultsOf(spec), factsOf(spec)));
});

test('pullDrop: the SwiftUI view takes the offset as a plain scroll: Float the host feeds, and is frozen in test mode', () => {
  const { files } = build(FIXTURE);
  const swift = files.find(f => f.path.endsWith('/PullDropView.swift')).content;
  assert.match(swift, /    var scroll: Float\n    var liveInputs: Bool\n/);
  assert.match(swift, /scroll: Float = 0,\n\s+liveInputs: Bool = true\) \{/);
  // each source adds to the input's own value (its rest): the offset, and how far the top is pulled past rest
  assert.match(swift, /self\.pull \+ max\(0, -scroll\),\n\s+self\.scrolled \+ scroll,/);
  assert.match(swift, /if let t \{\n            render\(t, pull, scrolled\)\n/, 'a fixed t renders the init values: scroll is ignored');
  assert.match(swift, /else if !liveInputs \{\n[^}]*render\(Float\(context\.date\.timeIntervalSince\(start\)\), pull, scrolled\)/, 'liveInputs: false feeds the floats by hand');
  assert.match(swift.replace(/\n\/\/\/ /g, ' '), /scrolled adds the scroll offset the host passes in scroll; pull adds how far the host's scroll view is pulled past its top/);
  // no gesture or hover for a scroll-only spec; no extra file; the plain shim is unchanged
  assert.doesNotMatch(swift, /DragGesture|onContinuousHover|IsomerTrail|liveOn/);
  const shim = files.find(f => f.path.endsWith('/PullDropView+TestMode.swift')).content;
  assert.doesNotMatch(shim, /\bscroll\b|trail/);
  const item = JSON.parse(files.find(f => f.path.endsWith('registry-item.json')).content);
  assert.deepEqual(item.isomer.live.inputs, { pull: 'scroll.overscroll', scrolled: 'scroll.y' });
  assert.deepEqual(item.isomer.platforms.ios.files.map(f => f.path.split('/').pop()), ['PullDropView.swift', 'pullDrop.metal', 'IsomerMotion.swift']);
});

test('pullDrop: builds in a scratch root and --check matches; the web runtime and page are the plain shader ones', () => {
  const root = mkdtempSync(join(tmpdir(), 'isomer-scroll-'));
  try {
    const quiet = console.log, warn = console.error;
    console.log = console.error = () => {};
    try {
      assert.equal(main(['build', FIXTURE], { root }), 0);
      assert.equal(main(['build', '--check', FIXTURE], { root }), 0);
    } finally { console.log = quiet; console.error = warn; }
  } finally { rmSync(root, { recursive: true, force: true }); }
  const { files } = build(FIXTURE);
  // The shared skill table also contains other effects' rules, including native scene scroll kicks.
  for (const f of files) if (typeof f.content === 'string' && !/registry-item|PullDropView\.swift$|skill\/EFFECTS.md/.test(f.path)) assert.doesNotMatch(f.content, /scroll\.|isomer_trail|IsomerTrail/, `${f.path}: a scroll source changes only the view and the registry`);
  const row = files.find(f => f.path === 'skill/EFFECTS.md').content.split('\n').find(line => line.startsWith('- **pullDrop**'));
  assert.doesNotMatch(row, /scroll\.|isomer_trail|IsomerTrail/);
  assert.ok(!files.some(f => f.path.endsWith('trail.js')));
});

test('pullDrop: the React component takes a scroll prop and reads the scroller; types check with the React package tsc', { timeout: 120000 }, () => {
  const spec = validateSpec(raw());
  const text = component(spec.name, defaultsOf(spec), factsOf(spec));
  assert.match(text, /scroll\?: number;/);
  assert.match(text, /import \{ useLive, usePointer, useScroll, type LiveSpec \} from '\.\/live\.js';/);
  assert.match(text, /\.\.\.props \}: PullDropProps\) \{/);
  assert.match(text, /  usePointer\(ref, inputs\);\n  useScroll\(ref, inputs, scroll\);\n/);
  assert.match(text, /inputs: \[\{ name: 'pull', source: 'scroll\.overscroll' \}, \{ name: 'scrolled', source: 'scroll\.y' \}\],/);
  assert.doesNotMatch(text, /touchAction/, 'only a trail component keeps the page from scrolling under the finger');
  // a spec without a scroll source gets neither
  const live = validateSpec(parse(readFileSync(join(REPO_ROOT, 'packages/compiler/test/fixtures/liveCard.yaml'), 'utf8')));
  assert.doesNotMatch(component('liveCard', defaultsOf(live), factsOf(live)), /scroll|useScroll/);

  // both new components, with the generated live.ts, through the React package's tsc
  const REACT = join(REPO_ROOT, 'packages/react');
  const dir = mkdtempSync(join(tmpdir(), 'isomer-scroll-tsc-'));
  try {
    const w = (p, c) => { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), c); };
    const fog = validateSpec(parse(readFileSync(join(REPO_ROOT, 'packages/compiler/test/fixtures/fogGlass.yaml'), 'utf8')));
    w('packages/react/src/runtimes/pullDrop/pullDrop.js', `export const DEFAULTS = ${JSON.stringify(defaultsOf(spec))}; export function mount() { return () => {}; }`);
    w('packages/react/src/runtimes/fogGlass/fogGlass.js', `export const DEFAULTS = ${JSON.stringify(defaultsOf(fog))}; export function mount() { return () => {}; }`);
    w('packages/react/src/PullDrop.tsx', text);
    w('packages/react/src/FogGlass.tsx', component('fogGlass', defaultsOf(fog), factsOf(fog)));
    w('packages/react/src/live.ts', liveModule());
    w('packages/react/src/useIsomerCanvas.ts', readFileSync(join(REACT, 'src/useIsomerCanvas.ts'), 'utf8'));
    w('packages/react/tsconfig.json', readFileSync(join(REACT, 'tsconfig.json'), 'utf8').replace('"outDir": "dist"', '"outDir": "dist", "noEmit": true'));
    const requireReact = createRequire(join(REACT, 'package.json'));
    // The React package's dependencies sit in its own node_modules or, under the root workspace, in the hoisted one.
    symlinkSync(dirname(dirname(requireReact.resolve('react/package.json'))), join(dir, 'packages/react/node_modules'));
    const r = spawnSync(process.execPath, [requireReact.resolve('typescript/bin/tsc'), '-p', join(dir, 'packages/react/tsconfig.json')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ---------------------------------------------------------------- the target arithmetic, in live.ts

async function liveTs() {
  const { transformSync } = createRequire(new URL('../../react/package.json', import.meta.url))('esbuild');
  const { code } = transformSync(liveModule(), { loader: 'ts', format: 'esm' });
  const js = code.replace(/^import \{[^}]*\} from "react";$/m, 'const useEffect = () => {}, useRef = () => ({}), useState = () => [];');
  return import(`data:text/javascript,${encodeURIComponent(js)}`);
}

test('live.ts: scroll.y adds the offset and scroll.overscroll the pull past the top, to the input\'s own value; a fed offset wins', async () => {
  const { newLiveState, liveFrame, followStep } = await liveTs();
  const spec = validateSpec(raw());
  const LIVE = { inputs: spec.live.inputs, follow: spec.live.follow };
  const knobs = { ...defaultsOf(spec), pull: 5, scrolled: 10 };
  const first = (scroll, fed) => {
    const s = newLiveState(LIVE, knobs);
    s.enabled = true;
    s.scroll = scroll;
    s.scrollFed = fed;
    return liveFrame(s, 0, knobs, 1000)[1];
  };
  let k = first(0);
  assert.deepEqual([k.pull, k.scrolled], [5, 10], 'at rest the inputs are their own values');
  k = first(120);
  assert.deepEqual([k.pull, k.scrolled], [5, 130], 'scrolled down 120: y adds it, no pull');
  k = first(-40);
  assert.deepEqual([k.pull, k.scrolled], [45, -30], 'pulled 40 past the top: overscroll adds 40, y adds the negative offset');
  k = first(300, -90);
  assert.deepEqual([k.pull, k.scrolled], [95, -80], 'a fed offset replaces what the scroller reported');
  k = first(-300, 0);
  assert.deepEqual([k.pull, k.scrolled], [5, 10], 'a fed 0 is a reading too');
  // disabled (a fixed time, live={false}, reduced motion): the very same knobs, whatever the scroller says
  const s = newLiveState(LIVE, knobs);
  s.scroll = 99;
  assert.equal(liveFrame(s, 0.5, knobs, 1000)[1], knobs);
  // later frames follow through the shared spring, exactly one step from the previous value
  s.enabled = true;
  s.scroll = 0;
  liveFrame(s, 0, knobs, 2000);
  s.scroll = -60;
  // one step of the clock: the springs follow the clock time between frames, not real time
  const dt = 1 / 60 - 0;
  k = liveFrame(s, 1 / 60, knobs, 2000 + 1000 / 60)[1];
  assert.equal(k.pull, followStep(LIVE.follow, 5, 65, 0, dt).value);
  assert.equal(k.scrolled, followStep(LIVE.follow, 10, -50, 0, dt).value);
});

// ---------------------------------------------------------------- Chromium

const requireReact = createRequire(new URL('../../react/package.json', import.meta.url));
const { chromium } = requireReact('playwright');
const { build: bundle } = requireReact('esbuild');

const STUB = defaults => `export const DEFAULTS = ${JSON.stringify(defaults)};
export function mount() {
  window.__frames = 0;
  const render = (t, k) => { window.__last = { t, k: { ...k } }; window.__frames++; };
  render.dispose = () => {};
  return render;
}`;

// The pullDrop component with a stub runtime, in one of four pages: a custom scroll container, the page itself, the
// scroll prop (?scroll=N) and plain.
async function open(t) {
  const spec = validateSpec(raw());
  const defaults = defaultsOf(spec);
  const bundled = await bundle({
    stdin: {
      contents: `${component('pullDrop', defaults, factsOf(spec))}
import { createRoot } from 'react-dom/client';
const q = new URLSearchParams(location.search);
const props = {};
if (q.has('t')) props.time = Number(q.get('t'));
if (q.has('off')) props.live = false;
if (q.has('scroll')) props.scroll = Number(q.get('scroll'));
const page = q.get('page');
const root = createRoot(document.getElementById('root'));
if (page === 'scroller') root.render(
  <div id="scroller" style={{ height: 500, width: 300, overflow: 'auto' }}>
    <div style={{ height: 3000 }}><div style={{ position: 'sticky', top: 0, height: 400 }}><PullDrop {...props} /></div></div>
  </div>);
else if (page === 'window') root.render(<div style={{ height: 4000 }}><div style={{ position: 'sticky', top: 0, height: 400 }}><PullDrop {...props} /></div></div>);
else root.render(<div style={{ position: 'fixed', inset: 0 }}><PullDrop {...props} /></div>);
`,
      resolveDir: join(REPO_ROOT, 'packages/react/src'), loader: 'tsx',
    },
    bundle: true, write: false, format: 'esm', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [{
      name: 'stub-runtime',
      setup(b) {
        b.onResolve({ filter: /runtimes\/pullDrop\/pullDrop\.js$/ }, () => ({ path: '/runtime.js', namespace: 'stub' }));
        b.onLoad({ filter: /^\/runtime\.js$/, namespace: 'stub' }, () => ({ contents: STUB(defaults), loader: 'js' }));
      },
    }],
  });
  const js = bundled.outputFiles[0].text;
  const server = createServer((req, res) => {
    if (new URL(req.url, 'http://x').pathname === '/app.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(js); }
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<body style="margin:0"><div id="root"></div><script type="module" src="/app.js"></script></body>');
  });
  closeAtEnd.server(t, server);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch();
  closeAtEnd.browser(t, browser);
  const page = await browser.newPage({ viewport: { width: 400, height: 500 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const go = async query => { await page.goto(`http://127.0.0.1:${server.address().port}/?${query}`); await page.waitForFunction(() => window.__last); };
  const last = () => page.evaluate(() => window.__last);
  // wait for the follow spring to land on its target (about 0.17 s), then read
  const settled = async () => { await page.waitForTimeout(600); return last(); };
  return { page, errors, go, last, settled, defaults };
}
const near = (a, b, what, eps = 1e-3) => assert.ok(Math.abs(a - b) < eps, `${what}: ${a}, want ${b}`);

test('browser: a custom scroll container drives scroll.y; the page does when nothing else scrolls', { timeout: 60000 }, async t => {
  const { page, errors, go, settled } = await open(t);
  await go('page=scroller');
  let r = await settled();
  near(r.k.scrolled, 0, 'at the top');
  near(r.k.pull, 0, 'no pull');
  await page.evaluate(() => { document.getElementById('scroller').scrollTop = 300; });
  r = await settled();
  near(r.k.scrolled, 300, 'the container scrolled 300 px');
  near(r.k.pull, 0, 'scrolling down is no pull');
  // the page scrolling does not move a component inside a scroller that is not scrolling
  await page.evaluate(() => { window.scrollTo(0, 100); });
  r = await settled();
  near(r.k.scrolled, 300, 'only the nearest scroller counts');
  await page.evaluate(() => { document.getElementById('scroller').scrollTop = 0; });
  r = await settled();
  near(r.k.scrolled, 0, 'back to the top');

  await go('page=window');
  r = await settled();
  near(r.k.scrolled, 0, 'the page at the top');
  await page.evaluate(() => window.scrollTo(0, 250));
  r = await settled();
  near(r.k.scrolled, 250, 'no scrolling ancestor: the page offset');
  assert.deepEqual(errors, []);
});

test('browser: the scroll prop replaces the reading: negative is a pull; a fixed time and live={false} ignore it', { timeout: 60000 }, async t => {
  const { go, last, settled, errors, defaults } = await open(t);
  await go('page=plain&scroll=-90');
  let r = await settled();
  near(r.k.pull, 90, 'scroll -90 pulls 90 past the top');
  near(r.k.scrolled, -90, 'and y is the negative offset');
  await go('page=plain&scroll=200');
  r = await settled();
  near(r.k.pull, 0, 'scrolled down 200: no pull');
  near(r.k.scrolled, 200, 'y is 200');
  // both ways of switching live off render exactly the knobs
  for (const query of ['page=plain&scroll=-90&off', 'page=plain&scroll=-90&t=1']) {
    await go(query);
    r = await settled();
    assert.deepEqual(r.k, defaults, query);
  }
  assert.deepEqual(errors, []);
  void last;
});
