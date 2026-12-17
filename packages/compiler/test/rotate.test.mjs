// Scene rotation (G10): `rotate` per shape with an `anchor`, and the fixed transform order (translate, then rotate
// about the anchor, then scale about the same anchor) that CSS and SwiftUI both follow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../src/build.mjs';
import { main } from '../bin/isomer.mjs';
import { springValue } from '../../runtime-web/spring.js';
import { closeAtEnd } from './teardown.mjs';

const FIXTURE = fileURLToPath(new URL('./fixtures/pendulumCard.yaml', import.meta.url));
const GOLDEN = fileURLToPath(new URL('./fixtures/pendulumCard/', import.meta.url));

function tempSpec(name, yaml) {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-rotate-'));
  const path = join(dir, `${name}.yaml`);
  writeFileSync(path, yaml);
  return { path, dir, done: () => rmSync(dir, { recursive: true, force: true }) };
}
const SCENE = (shape, extra = '') => `name: rot
kind: micro
knobs:
  a: { type: float, default: 20, min: -90, max: 90 }
  w: { type: float, default: 100, min: 10, max: 300 }
  tint: { type: color, default: "#336699" }
inputs: [time]
${extra || `motion:
  m: { stiffness: 40, dampingRatio: 0.2 }
animations:
  swing:
    - { spring: m, from: a, to: 0 }
`}scene:
  - ${shape}
platforms:
  ios: {}
  web: { mount: dom }
`;
const built = (shape, extra) => {
  const t = tempSpec('rot', SCENE(shape, extra));
  try { return build(t.path); } finally { t.done(); }
};
const file = (b, suffix) => b.files.find(f => f.path.endsWith(suffix)).content;

// ---------------------------------------------------------------- validation

test('rotate: an expression like offset; anchor is "center" or two expressions, and only means something with rotate or scale', () => {
  const bad = (shape, re) => assert.throws(() => built(shape), re, shape);
  bad('rect: { w: 10, h: 10, fill: tint, anchor: [1, 2] }', /scene\[0\]\.rect: anchor is the pivot of rotate and scale; this shape has neither/);
  bad('rect: { w: 10, h: 10, fill: tint, rotate: 5, anchor: 3 }', /anchor must be "center" or \[x, y\], points from the shape's top-left corner/);
  bad('rect: { w: 10, h: 10, fill: tint, rotate: 5, anchor: [1] }', /anchor must be "center" or \[x, y\]/);
  bad('rect: { w: 10, h: 10, fill: tint, rotate: 5, anchor: [1, nope] }', /anchor\[1\]: "nope" is not a float knob or an animation/);
  bad('rect: { w: 10, h: 10, fill: tint, rotate: nope }', /rotate: "nope" is not a float knob or an animation/);
  bad('rect: { w: 10, h: 10, fill: tint, rotate: "a b" }', /rotate: /);
  bad('rect: { w: 10, h: 10, fill: tint, rotate: tint }', /"tint" is a colour knob/);
  // ids may not collide with the locals the generated code names
  assert.throws(() => {
    const t = tempSpec('rot', SCENE('rect: { id: card, w: 10, h: 10, fill: tint, rotate: 5 }').replace('  a: {', '  cardRotate: { type: float, default: 1 }\n  a: {'));
    try { build(t.path); } finally { t.done(); }
  }, /shape id "card" would name a local cardRotate, which is also a knob or animation/);
  // fine: every combination
  for (const ok of [
    'rect: { w: 10, h: 10, fill: tint, rotate: 5 }',
    'rect: { w: 10, h: 10, fill: tint, rotate: "-a / 2", anchor: center }',
    'rect: { w: 10, h: 10, fill: tint, rotate: swing, anchor: [w / 2, 0] }',
    'rect: { w: 10, h: 10, fill: tint, scale: 2, anchor: [0, 0] }',
    'circle: { d: 20, fill: tint, scaleX: 2, rotate: 10, anchor: [10, -4] }',
  ]) assert.ok(built(ok).files.length > 4, ok);
});

// ---------------------------------------------------------------- the emitted text

test('rotate: CSS is translate, rotate, scale about one transform-origin; SwiftUI is scale, rotation, offset with the same anchor', () => {
  const b = built('rect: { id: card, w: w, h: 80, fill: tint, x: 10, y: -20, offsetX: 4, offsetY: "a / 2", rotate: swing, scale: 1.5, anchor: [w / 2, -6] }');
  const js = file(b, '/web/rot.js');
  assert.match(js, /card\.style\.transformOrigin = `\$\{k\.w \/ 2\}px \$\{-6\}px`;/);
  assert.match(js, /card\.style\.transform = `translate\(\$\{4\}px, \$\{k\.a \/ 2\}px\) rotate\(\$\{swing\.value\}deg\) scale\(\$\{1\.5\}\)`;/);
  assert.ok(js.indexOf('transformOrigin') < js.indexOf('.style.transform ='), 'the origin is set before the transform');
  assert.match(js, /position:absolute;left:50%;top:50%'/);
  const swift = file(b, '/RotView.swift');
  assert.match(swift, /let cardAnchorX: Double = w \/ 2/);
  assert.match(swift, /let cardAnchor = UnitPoint\(x: CGFloat\(cardAnchorX\) \/ CGFloat\(w\), y: CGFloat\(-6\) \/ CGFloat\(80\)\)/);
  const mods = swift.split('\n').filter(l => /^\s+\.(frame|scaleEffect|rotationEffect|offset)\(/.test(l)).map(l => l.trim().replace(/\(.*/, ''));
  assert.deepEqual(mods, ['.frame', '.scaleEffect', '.rotationEffect', '.offset'], 'scale first (innermost), then rotation, then offset');
  assert.match(swift, /\.scaleEffect\(1\.5, anchor: cardAnchor\)/);
  assert.match(swift, /\.rotationEffect\(\.degrees\(swing\.value\), anchor: cardAnchor\)/);
  // the same pivot on both sides: web px from the top-left corner, Swift the fraction of the frame
});

test('rotate: no anchor leaves the transform origin and the SwiftUI anchors alone (CSS and SwiftUI both default to the centre)', () => {
  const b = built('rect: { id: card, w: 100, h: 80, fill: tint, rotate: a }');
  assert.doesNotMatch(file(b, '/web/rot.js'), /transformOrigin/);
  const swift = file(b, '/RotView.swift');
  assert.match(swift, /\.rotationEffect\(\.degrees\(a\)\)/);
  assert.doesNotMatch(swift, /anchor|UnitPoint/);
  // a literal angle stays a literal
  assert.match(file(built('rect: { w: 10, h: 10, fill: tint, rotate: 15 }'), '/RotView.swift'), /\.rotationEffect\(\.degrees\(15\)\)/);
  assert.match(file(built('rect: { w: 10, h: 10, fill: tint, rotate: 15 }'), '/web/rot.js'), /rotate\(\$\{15\}deg\)/);
  // a scale with an anchor and no rotate scales about the anchor on both sides
  const s = built('rect: { id: card, w: 100, h: 80, fill: tint, scaleX: 2, anchor: [0, 0] }');
  assert.match(file(s, '/web/rot.js'), /transformOrigin = `\$\{0\}px \$\{0\}px`/);
  assert.match(file(s, '/RotView.swift'), /\.scaleEffect\(x: 2, y: 1, anchor: cardAnchor\)/);
});

test('rotate: a spec without rotate builds exactly the text it always did (the shipped scenes are checked by --check)', () => {
  const b = built('rect: { id: card, w: 100, h: 80, fill: tint, scale: 1.2, offsetX: 5 }');
  assert.doesNotMatch(file(b, '/web/rot.js'), /rotate\(|transformOrigin/);
  assert.doesNotMatch(file(b, '/RotView.swift'), /rotationEffect|UnitPoint/);
});

function golden(name, actual) {
  const path = join(GOLDEN, name);
  if (process.env.UPDATE_GOLDEN) { mkdirSync(GOLDEN, { recursive: true }); writeFileSync(path, actual); }
  assert.equal(actual, readFileSync(path, 'utf8'), `${name} differs from test/fixtures/pendulumCard/${name} (UPDATE_GOLDEN=1 to accept)`);
}

test('pendulumCard: builds to web and Swift in a scratch root, --check matches, and the output is the expected text', () => {
  const root = mkdtempSync(join(tmpdir(), 'isomer-pendulum-'));
  try {
    const quiet = console.log, warn = console.error;
    console.log = console.error = () => {};
    try {
      assert.equal(main(['build', FIXTURE], { root }), 0);
      assert.equal(main(['build', '--check', FIXTURE], { root }), 0);
    } finally { console.log = quiet; console.error = warn; }
  } finally { rmSync(root, { recursive: true, force: true }); }
  const b = build(FIXTURE);
  golden('pendulumCard.web.txt', file(b, '/web/pendulumCard.js'));
  golden('PendulumCardView.swift', file(b, '/PendulumCardView.swift'));
  assert.deepEqual(JSON.parse(file(b, 'registry-item.json')).files.map(f => f.path), ['effects/pendulumCard/web/pendulumCard.js', 'effects/pendulumCard/web/spring.js']);
});

// ---------------------------------------------------------------- Chromium: the maths of the order

const { chromium } = createRequire(new URL('../../react/package.json', import.meta.url))('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };

async function openScene(t, path) {
  const root = mkdtempSync(join(tmpdir(), 'isomer-rotate-web-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const quiet = console.log, warn = console.error;
  console.log = console.error = () => {};
  try { assert.equal(main(['build', path], { root }), 0); } finally { console.log = quiet; console.error = warn; }
  const base = join(root, 'effects');
  const server = createServer((req, res) => {
    const f = join(base, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!f.startsWith(base) || !existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'text/plain' });
    res.end(readFileSync(f));
  });
  closeAtEnd.server(t, server);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch();
  closeAtEnd.browser(t, browser);
  const page = await browser.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/${path.split('/').pop().replace('.yaml', '')}/web/index.html?t=0`);
  await page.waitForFunction(() => document.title === 'ready');
  return { page, errors };
}

// the centre of an element's box on the page: for a rotated or scaled rectangle the bounding box is centred on the
// image of the rectangle's centre, so this is where the transform put it
const centreOf = (page, id) => page.evaluate(i => {
  const els = [...document.body.querySelectorAll('div')];
  const r = els[i].getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}, id);

test('browser: every piece of the pendulum card turns rigidly about the pin, by the spring angle', { timeout: 60000 }, async t => {
  const { page, errors } = await openScene(t, FIXTURE);
  const pin = [201, 437 - 112];                       // screen centre of the 402 x 874 viewport, then the pin 112 above it
  // piece centres at rest, from the spec: board (0, 0), bar (0, -70), stem (0, 25), from the screen centre
  const rest = [[0, 0], [0, -70], [0, 25]].map(([x, y]) => [x, y - -112]);   // relative to the pin
  const knobs = { startAngle: 28, stiffness: 34, damping: 0.12 };
  for (const time of [0, 0.15, 0.4, 0.9, 1.6]) {
    await page.evaluate(time => window.__isomer.render(time), time);
    const angle = springValue({ stiffness: knobs.stiffness, dampingRatio: knobs.damping }, knobs.startAngle, 0, 0, time).value * Math.PI / 180;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    for (const [i, [x, y]] of rest.entries()) {
      // clockwise on screen (y down): x' = x cos - y sin, y' = x sin + y cos
      const want = [pin[0] + x * c - y * s, pin[1] + x * s + y * c];
      const got = await centreOf(page, i);
      assert.ok(Math.hypot(got[0] - want[0], got[1] - want[1]) < 0.02, `t = ${time}, piece ${i}: ${got.map(v => v.toFixed(3))} vs ${want.map(v => v.toFixed(3))}`);
    }
    // the pin head itself never moves
    const head = await centreOf(page, 3);
    assert.ok(Math.hypot(head[0] - pin[0], head[1] - pin[1]) < 0.02, `t = ${time}: the pin stays put`);
  }
  assert.deepEqual(errors, []);
});

test('browser: translate, then rotate about the anchor, then scale about the same anchor, as documented', { timeout: 60000 }, async t => {
  const spec = tempSpec('order', `name: order
kind: micro
knobs:
  tint: { type: color, default: "#336699" }
  angle: { type: float, default: 35, min: -180, max: 180 }
  kx: { type: float, default: 1.6, min: 0.2, max: 4 }
  ky: { type: float, default: 0.7, min: 0.2, max: 4 }
inputs: [time]
scene:
  - rect: { id: probe, w: 120, h: 60, fill: tint, x: 30, y: -40, offsetX: 17, offsetY: -9, rotate: angle, scaleX: kx, scaleY: ky, anchor: [20, 50] }
platforms:
  ios: {}
  web: { mount: dom }
`);
  t.after(spec.done);
  const { page, errors } = await openScene(t, spec.path);
  // the box: centre (30, -40) from the screen centre, size 120 x 60, so its top-left is (-30, -70); the anchor is
  // 20 right and 50 down from that corner: the point (-10, -20) from the screen centre
  const centre = [201, 437];
  const anchor = [centre[0] - 10, centre[1] - 20];
  const box = [centre[0] + 30, centre[1] - 40];
  const seen = new Set();
  for (const [angle, kx, ky] of [[35, 1.6, 0.7], [-70, 0.5, 2], [180, 2, 0.5], [0, 3, 3], [90, 2, 1]]) {
    await page.evaluate(([a, kx, ky]) => window.__isomer.render(0, { angle: a, kx, ky }), [angle, kx, ky]);
    const th = angle * Math.PI / 180;
    // p' = offset + anchor + R(S(p - anchor)): scale first (innermost), then rotate, then the translation. A
    // non-uniform scale does not commute with the rotation, so this tells the order apart.
    const v = [(box[0] - anchor[0]) * kx, (box[1] - anchor[1]) * ky];
    const want = [anchor[0] + 17 + v[0] * Math.cos(th) - v[1] * Math.sin(th), anchor[1] - 9 + v[0] * Math.sin(th) + v[1] * Math.cos(th)];
    const got = await centreOf(page, 0);
    assert.ok(Math.hypot(got[0] - want[0], got[1] - want[1]) < 0.02, `angle ${angle}, scale ${kx} x ${ky}: ${got.map(x => x.toFixed(3))} vs ${want.map(x => x.toFixed(3))}`);
    // the wrong order (rotate, then scale) lands somewhere else
    const u = [box[0] - anchor[0], box[1] - anchor[1]];
    const wrong = [anchor[0] + 17 + kx * (u[0] * Math.cos(th) - u[1] * Math.sin(th)), anchor[1] - 9 + ky * (u[0] * Math.sin(th) + u[1] * Math.cos(th))];
    seen.add(Math.hypot(got[0] - wrong[0], got[1] - wrong[1]) > 1);
  }
  assert.ok(seen.has(true), 'at least one case separates the documented order from rotate-then-scale');
  assert.deepEqual(errors, []);
});
