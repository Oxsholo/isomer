import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { parse } from 'yaml';
import { build } from '../src/build.mjs';
import { validateSpec } from '../src/spec.mjs';
import { emitDomRuntime, emitDomIndexHtml } from '../src/emit-dom.mjs';
import { emitSceneView } from '../src/emit-swiftui-scene.mjs';
import { springValue } from '../../runtime-web/spring.js';
import { closeAtEnd } from './teardown.mjs';

const fixture = new URL('./fixtures/hangingText.yaml', import.meta.url);
const raw = () => parse(readFileSync(fixture, 'utf8'));
const built = () => build(fixture.pathname);
const pick = (b, name) => b.files.find(f => f.path.endsWith(name)).content;

test('scene text validates its content, typeface, dimensions, weight and ordinary transform properties', () => {
  const s = validateSpec(raw());
  assert.equal(s.shapes[1].string, 'O');
  for (const [key, value, pattern] of [
    ['font', 'Other', /font must be Mona Sans/], ['string', 'line\nbreak', /one line/],
    ['string', '', /one line/], ['string', 'x'.repeat(65), /64 characters/],
    ['sizePts', 0, /sizePts must be/], ['sizePts', 1025, /sizePts must be/],
    ['weight', 100, /weight must be/], ['weight', 901, /weight must be/],
    ['w', -2, /w must be/], ['h', 0, /h must be/], ['rotate', 'missing', /not a float knob/],
  ]) {
    const r = raw(); r.scene[1].text[key] = value;
    assert.throws(() => validateSpec(r), pattern);
  }
  const r = raw(); delete r.scene[1].text.weight;
  assert.deepEqual(validateSpec(r).shapes[1].weight, { num: 400 });
});

test('scene kicks are explicit impulses on a float knob, with deterministic initial velocity', async () => {
  for (const live of [{ inputs: { kick: 'scroll.y' } }, { inputs: { ink: 'scroll.velocity' } }, { inputs: { kick: 'scroll.velocity' }, follow: {} }, { inputs: {} }]) {
    assert.throws(() => validateSpec({ ...raw(), live }), /scene live/);
  }
  const invalid = raw(); invalid.animations.angle[0].initialVelocity = 'angle';
  assert.throws(() => validateSpec(invalid), /only use knobs and numbers/);
  const inert = raw(); delete inert.animations.angle[0].initialVelocity;
  assert.throws(() => validateSpec(inert), /must drive a first segment's initialVelocity/);
  const s = validateSpec(raw());
  let js = emitDomRuntime(s);
  js = js.replace(/^import .*;\n/gm, '');
  js = `const springValue = ${springValue.toString()}; const CRITICAL_EPS = 1e-9;\n` + js;
  const m = await import(`data:text/javascript,${encodeURIComponent(js)}`);
  for (const time of [0, 0.01, 0.2, 0.7, 4]) {
    assert.deepEqual(m.hangingTextAngle(time), springValue({ stiffness: 30, dampingRatio: 0.2 }, 0, 0, 72, time));
    assert.deepEqual(m.hangingTextAngle(time, {}, { value: 7, velocity: -12 }), springValue({ stiffness: 30, dampingRatio: 0.2 }, 7, 0, -12, time));
  }
  const swift = emitSceneView(s);
  assert.match(swift, /v0: initial\?\.velocity \?\? \(kick \* 0.3\)/);
  assert.match(swift, /guard t == nil, !reduceMotion, newValue.isFinite/);
  assert.match(swift, /angleNow.velocity \+ angleKick.velocity/);
});

test('scene text ships its font and live runtime to registry installs and marks geometry parity', () => {
  const b = built(), item = JSON.parse(pick(b, 'registry-item.json'));
  for (const name of ['scene-font.js', 'scene-live.js', 'spring.js']) assert.ok(item.files.some(f => f.path.endsWith(name)));
  assert.match(pick(b, 'scene-font.js'), /data:font\/woff2;base64/);
  assert.match(pick(b, 'scene-font.js'), /SIL OPEN FONT LICENSE/);
  assert.equal(item.isomer.parity, 'geometry');
  assert.equal(JSON.parse(pick(b, 'fixture.json')).parity, 'geometry');
  assert.ok(!item.isomer.platforms.ios.files.some(f => f.path.endsWith('IsomerMotion.swift')));
  const swift = pick(b, '/HangingTextView.swift');
  assert.match(swift, /Text\(verbatim: "O"\)/);
  assert.match(swift, /UIFont.familyNames/);
  assert.match(swift, /return \.system\(size: size, weight: weights\[index\]\)/);
  const r = raw(); r.platforms.web.demo = 'demo.js';
  const index = emitDomIndexHtml(validateSpec(r));
  assert.match(index, /await demo\(\{ mount, knobs, t \}\)/);
  assert.match(index, /await render.ready/);
});

const { chromium } = createRequire(new URL('../../checker/web/package.json', import.meta.url))('playwright');
test('browser: glyph font, geometry, nearest scroller, carried kicks, frozen and reduced-motion frames, disposal', { timeout: 60000 }, async t => {
  const b = built();
  const files = new Map(b.files.filter(f => f.path.includes('/web/')).map(f => [f.path.split('/').pop(), f.content]));
  const html = `<body style="margin:0;height:2400px"><div id="scroller" style="width:320px;height:260px;overflow:auto"><div style="height:1800px"><div id="root" style="position:sticky;top:0;width:320px;height:260px"></div></div></div>
<script type="module">import {mount} from './hangingText.js';
const render=mount(document.querySelector('#root'));await render.ready;
window.render=render;render(0.2);window.kicks=0;window.player=render.play({knobs:{kick:0},onKick:()=>window.kicks++});window.ready=true;</script>`;
  const server = createServer((req, res) => { const name = req.url.slice(1); res.setHeader('content-type', files.has(name) ? 'text/javascript' : 'text/html'); res.end(files.get(name) ?? html); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  closeAtEnd.server(t, server);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
  closeAtEnd.browser(t, browser);
  const page = await browser.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('requestfailed', r => errors.push(r.url()));
  await page.goto(`http://127.0.0.1:${server.address().port}`); await page.waitForFunction(() => window.ready);
  const glyph = '#root > div:last-child';
  assert.equal(await page.locator(glyph).textContent(), 'O');
  assert.equal(await page.evaluate(() => document.fonts.check('600 48px "Mona Sans"')), true);
  assert.equal(await page.locator(glyph).evaluate(el => el.style.transformOrigin), '25px -48px');
  await page.evaluate(() => window.scrollTo(0, 80)); await page.waitForTimeout(120);
  assert.equal(await page.locator(glyph).evaluate(el => el.style.transform), 'rotate(0deg)', 'outer page is not the nearest scroller');
  assert.equal(await page.evaluate(() => window.kicks), 0);
  await page.evaluate(() => {
    const scroller = document.querySelector('#scroller');
    for (const y of [70, 80, 90]) { scroller.scrollTop = y; scroller.dispatchEvent(new Event('scroll')); }
  }); await page.waitForTimeout(140);
  assert.equal(await page.evaluate(() => window.kicks), 1, 'momentum events in a burst do not keep adding impulses');
  assert.notEqual(await page.locator(glyph).evaluate(el => el.style.transform), 'rotate(0deg)');
  // A new impulse starts at the current position, without jumping back to rest.
  const jump = await page.evaluate(() => { const a = document.querySelector('#root > div:last-child').style.transform; player.kick(-200); const b = document.querySelector('#root > div:last-child').style.transform; return [a,b]; });
  assert.equal(jump[0], jump[1]);
  await page.evaluate(() => { player.dispose(); render(0.2, {kick:240}); });
  const frozen = await page.locator(glyph).evaluate(el => el.style.transform);
  await page.evaluate(() => { document.querySelector('#scroller').scrollTop = 190; }); await page.waitForTimeout(100);
  assert.equal(await page.locator(glyph).evaluate(el => el.style.transform), frozen);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => { window.player = render.play(); });
  const still = await page.locator(glyph).evaluate(el => el.style.transform);
  assert.equal(await page.evaluate(() => player.kick(700)), false);
  await page.waitForTimeout(100);
  assert.equal(await page.locator(glyph).evaluate(el => el.style.transform), still);
  await page.evaluate(() => { player.dispose(); render.dispose(); });
  assert.equal(await page.locator('#root > div').count(), 0);
  assert.deepEqual(errors, []);
});
