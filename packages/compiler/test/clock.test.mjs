// The installed host's clock fields (poster, settleAt, redraw), the mount options (preserveDrawingBuffer, dpr) and
// the page's language.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { validateSpec } from '../src/spec.mjs';
import { build } from '../src/build.mjs';
import { emitSwiftView } from '../src/emit-swift.mjs';
import { emitRuntime, emitIndexHtml } from '../src/emit-web.mjs';
import { emitDomIndexHtml } from '../src/emit-dom.mjs';
import { emitRegistryItem } from '../src/emit-registry.mjs';
import { component } from '../../react/scripts/gen-components.mjs';

const fixture = new URL('./fixtures/springSurface.yaml', import.meta.url);
const raw = () => parse(readFileSync(fixture, 'utf8'));
const spec = extra => validateSpec({ ...raw(), ...extra });
const knobs = s => Object.fromEntries(s.knobs.map(k => [k.name, k.default]));
const facts = s => ({ poster: s.poster, settleAt: s.settleAt, redraw: s.redraw });

test('clock fields: defaults, poster defaults to settleAt, and every malformed value is refused with its name', () => {
  const plain = spec({});
  assert.deepEqual(facts(plain), { poster: { t: 0 }, settleAt: undefined, redraw: { mode: 'clock' } });
  assert.deepEqual(facts(spec({ settleAt: 3 })), { poster: { t: 3 }, settleAt: 3, redraw: { mode: 'clock' } });
  assert.deepEqual(facts(spec({ settleAt: 3, poster: { t: 1.5 } })).poster, { t: 1.5 });
  assert.deepEqual(spec({ redraw: 'inputs' }).redraw, { mode: 'inputs' });
  assert.deepEqual(spec({ redraw: 'clock' }).redraw, { mode: 'clock' });
  assert.deepEqual(spec({ redraw: { clockWhile: 'stiffness' } }).redraw, { mode: 'clockWhile', name: 'stiffness' });
  for (const [bad, message] of [
    [{ poster: 2 }, /poster must be \{ t/],
    [{ poster: { t: -1 } }, /poster\.t must be a number of seconds, 0 or more/],
    [{ poster: { t: 1, at: 2 } }, /poster: unknown field "at"/],
    [{ settleAt: 0 }, /settleAt must be a number of seconds above 0/],
    [{ settleAt: '3' }, /settleAt must be a number/],
    [{ settleAt: 2, poster: { t: 3 } }, /poster\.t is after settleAt/],
    [{ redraw: 'never' }, /redraw must be clock, inputs or \{ clockWhile/],
    [{ redraw: { clockWhile: 'nope' } }, /redraw\.clockWhile must name a float knob or input/],
    [{ redraw: { clockWhile: 'tint' } }, /redraw\.clockWhile must name a float knob or input/],
    [{ redraw: { when: 'weight' } }, /redraw: unknown field "when"/],
    [{ redraw: 'inputs', settleAt: 2 }, /settleAt stops a clock; redraw: inputs has none/],
  ]) assert.throws(() => spec(bad), message, JSON.stringify(bad));
  const scene = parse(readFileSync(new URL('../../../specs/press.yaml', import.meta.url), 'utf8'));
  assert.deepEqual(validateSpec({ ...scene, poster: { t: 1 } }).poster, { t: 1 });
  for (const key of ['settleAt', 'redraw']) {
    assert.throws(() => validateSpec({ ...scene, [key]: key === 'settleAt' ? 1 : 'inputs' }), new RegExp(`${key} belongs to the shader kinds`));
  }
});

test('Swift: reduced motion draws the poster, settleAt holds the last frame and stops the clock, redraw: inputs has no clock', () => {
  const view = s => emitSwiftView(s, s.knobs);
  const plain = view(spec({}));
  assert.match(plain, /@Environment\(\\\.accessibilityReduceMotion\) private var reduceMotion\n/);
  assert.match(plain, /if let t \{\n\s+render\(t\)\n\s+\} else if reduceMotion \{\n\s+render\(0\.0\)\n\s+\} else \{\n\s+TimelineView\(\.animation\) \{ context in\n\s+render\(Float\(context\.date\.timeIntervalSince\(start\)\)\)/);
  assert.match(plain, /With Reduce Motion on it draws t = 0 once\./);
  assert.doesNotMatch(plain, /settled/);

  const oneShot = view(spec({ settleAt: 3 }));
  assert.match(oneShot, /@State private var settled = false\n/);
  assert.match(oneShot, /\} else if reduceMotion \{\n\s+render\(3\.0\)\n\s+\} else if settled \{\n\s+render\(3\.0\)\n/);
  assert.match(oneShot, /render\(min\(Float\(context\.date\.timeIntervalSince\(start\)\), 3\.0\)\)/);
  assert.match(oneShot, /\.task \{\n.*\n\s+let left = 3\.0 - Date\(\)\.timeIntervalSince\(start\)\n\s+if left > 0 \{ try\? await Task\.sleep\(nanoseconds: UInt64\(left \* 1_000_000_000\)\) \}\n\s+if !Task\.isCancelled \{ settled = true \}/);
  assert.match(oneShot, /It stops at t = 3 and holds that frame\. With Reduce Motion on it draws t = 3 once\./);
  assert.match(view(spec({ settleAt: 3, poster: { t: 1.25 } })), /\} else if reduceMotion \{\n\s+render\(1\.25\)/);

  const still = view(spec({ redraw: 'inputs', poster: { t: 2 } }));
  assert.match(still, /var body: some View \{\n\s+render\(t \?\? 2\.0\)\n\s+\}/);
  assert.doesNotMatch(still, /TimelineView|reduceMotion|@State private var start/);

  const drift = view(spec({ redraw: { clockWhile: 'stiffness' } }));
  assert.match(drift, /\} else if reduceMotion \|\| stiffness == 0 \{\n\s+render\(0\.0\)/);
  assert.match(drift, /TimelineView\(\.animation\)/);
});

test('Swift live view: reduced motion draws the poster with the init values; settleAt holds t but the springs keep running', () => {
  const live = validateSpec(parse(readFileSync(new URL('./fixtures/liveCard.yaml', import.meta.url), 'utf8')));
  const params = [...live.extraInputs, ...live.knobs];
  const plain = emitSwiftView(live, params);
  assert.match(plain, /\} else if reduceMotion \{\n\s+render\(0\.0, tiltX, tiltY, px, py, pressure, on, onFrom\)/);
  const held = emitSwiftView({ ...live, settleAt: 2, poster: { t: 2 } }, params);
  assert.match(held, /render\(min\(Float\(context\.date\.timeIntervalSince\(live\.since \?\? start\)\), 2\.0\), v\[0\]/);
  assert.match(held, /render\(min\(Float\(context\.date\.timeIntervalSince\(start\)\), 2\.0\), tiltX/);
  // with liveInputs off the one-shot stops its clock at settleAt like a non-live view
  assert.match(held, /\} else if !liveInputs && settled \{\n\s+render\(2\.0, tiltX, tiltY, px, py, pressure, on, onFrom\)\n\s+\} else if !liveInputs \{\n\s+TimelineView[^\n]*\n[^\n]*\n\s+\}\n\s+\.task \{\n.*\n\s+let left = 2\.0 - Date\(\)\.timeIntervalSince\(start\)\n\s+if left > 0 \{ try\? await Task\.sleep\(nanoseconds: UInt64\(left \* 1_000_000_000\)\) \}\n\s+if !Task\.isCancelled \{ settled = true \}\n\s+\}\n\s+\} else \{/);
  assert.match(held, /@State private var settled = false/);
  assert.doesNotMatch(plain, /settled/, 'no settleAt, no stop');
  // the carried sample is the held frame's position
  assert.match(held, /time: min\(date\.timeIntervalSince\(live\.since \?\? start\), 2\.0\)\)/);
  assert.match(plain, /time: date\.timeIntervalSince\(live\.since \?\? start\)\)/);
  // Reduce Motion draws plain inputs and the press and hover are off there too
  for (const v of [plain, held]) {
    assert.match(v, /private var liveOn: Bool \{ t == nil && liveInputs && !reduceMotion \}/);
    assert.match(v, /, including: liveOn \? \.all : \.none\)/);
    assert.match(v, /if case \.active\(let location\) = phase, liveOn \{ live\.hover/);
    assert.doesNotMatch(v, /self\.t == nil && self\.liveInputs/);
  }
  assert.throws(() => validateSpec({ ...parse(readFileSync(new URL('./fixtures/liveCard.yaml', import.meta.url), 'utf8')), redraw: 'inputs' }), /a live spec follows its sensors every frame/);
});

test('React: the spec clock becomes hook options; a live one-shot holds t in LIVE instead', () => {
  const opts = s => /useIsomerCanvas\(\{ (.*) \}\);/.exec(component(s.name, knobs(s), facts(s)))[1];
  assert.equal(opts(spec({})), 'mount, knobs, time, paused, respectReducedMotion, preserveDrawingBuffer');
  assert.equal(opts(spec({ settleAt: 3 })), 'mount, knobs, time, paused, respectReducedMotion, preserveDrawingBuffer, posterTime: 3.0, settleAt: 3.0');
  assert.equal(opts(spec({ redraw: 'inputs', poster: { t: 1 } })), 'mount, knobs, time, paused, respectReducedMotion, preserveDrawingBuffer, posterTime: 1.0, clock: false');
  assert.equal(opts(spec({ redraw: { clockWhile: 'stiffness' } })), 'mount, knobs, time, paused, respectReducedMotion, preserveDrawingBuffer, clock: knobs.stiffness !== 0');
  assert.match(component('springSurface', knobs(spec({})), facts(spec({ settleAt: 3 }))), /The clock stops at t = 3 and holds that frame\. Draw t = 3 once when the user prefers reduced motion\./);
  const live = validateSpec(parse(readFileSync(new URL('./fixtures/liveCard.yaml', import.meta.url), 'utf8')));
  const tsx = component('liveCard', { ...knobs(live), ...Object.fromEntries(live.extraInputs.map(i => [i.name, i.default])) }, { live: live.live, poster: { t: 2 }, settleAt: 2, redraw: { mode: 'clock' } });
  assert.match(tsx, /  settleAt: 2\.0,\n\};/);
  // live off stops the clock at settleAt; live on keeps it running for the springs
  assert.match(tsx, /useIsomerCanvas\(\{ mount: inputs\.mount, knobs, time, paused, respectReducedMotion, preserveDrawingBuffer, posterTime: 2\.0, settleAt: inputs\.enabled \? undefined : 2\.0 \}\)/);
  // reduced motion turns the live inputs off, like a fixed time
  assert.match(tsx, /const reduced = usePrefersReducedMotion\(\) && respectReducedMotion !== false;\n\s+const inputs = useLive\(LIVE, mount, knobs, time === undefined && live !== false && !reduced\);/);
  // the old call shape, a bare live block, still builds the live component
  assert.equal(component('liveCard', knobs(live), live.live), component('liveCard', knobs(live), { live: live.live }));
});

test('React: the component imports its runtime from inside the package, never from effects/', () => {
  const tsx = component('springSurface', knobs(spec({})), facts(spec({})));
  assert.match(tsx, /import \* as runtime from '\.\/runtimes\/springSurface\/springSurface\.js';/);
  assert.doesNotMatch(tsx, /\.\.\//);
});

test('React: an image spec gets an image prop; a text spec defaults it to its baked atlas module', () => {
  const text = component('isomerText', { fill: '#F2F2F7' }, { ...facts(spec({})), image: { text: 'Isomer' } });
  assert.match(text, /import atlas from '\.\/runtimes\/isomerText\/isomerText\.image\.js';/);
  assert.match(text, /const \{ DEFAULTS, mount, loadImage \} = runtime as \{ DEFAULTS: IsomerTextKnobs; mount: Mount; loadImage: \(url: string\) => Promise<ImageSource> \};/);
  assert.match(text, /The image the shader reads\. Default: the baked glyph atlas of "Isomer"\./);
  assert.match(text, /useIsomerCanvas\(\{ mount, knobs, time, paused, respectReducedMotion, preserveDrawingBuffer, image: image \?\? atlas, loadImage \}\)/);
  const host = component('picture', {}, { ...facts(spec({})), image: { size: '4 x 3' } });
  assert.match(host, /The picture the shader reads, exactly 4 x 3 pixels/);
  assert.match(host, /image: image, loadImage \}\)/);
  assert.doesNotMatch(host, /atlas/);
  assert.doesNotMatch(component('springSurface', knobs(spec({})), facts(spec({}))), /image/);
});

test('runtime: preserveDrawingBuffer is false unless asked; point geometry takes the host ratio through mount', () => {
  const plain = spec({});
  const js = emitRuntime(plain, plain.knobs);
  assert.match(js, /export function mount\(canvas, \{ preserveDrawingBuffer = false \} = \{\}\) \{\n  const gl = canvas\.getContext\('webgl2', \{ preserveDrawingBuffer, antialias: false/);
  assert.doesNotMatch(js, /preserveDrawingBuffer: true|devicePixelRatio/);
  const { files } = build(new URL('../../../specs/glassglow.yaml', import.meta.url).pathname);
  const glow = files.find(f => f.path === 'effects/glassglow/web/glassglow.js').content;
  assert.match(glow, /export function mount\(canvas, \{ preserveDrawingBuffer = false, dpr = \(\) => window\.devicePixelRatio \|\| 1 \} = \{\}\) \{/);
  assert.match(glow, /gl\.uniform1f\(u\.dpr, \(d => \(d > 0 \? Math\.min\(16, Math\.max\(1 \/ 16, d\)\) : 1\)\)\(Number\(dpr\(\)\)\)\);/);
});

test('pages: lang="en"; a frozen frame or ?capture keeps the drawing buffer, the live page does not', () => {
  const s = spec({});
  for (const html of [emitIndexHtml(s), emitIndexHtml({ ...s, demo: 'demo.js' })]) {
    assert.match(html, /^<!doctype html>\n.*\n<html lang="en"><head>/);
    assert.match(html, /const q = new URLSearchParams\(location\.search\);\n.*\nconst render = mount\(c, \{ preserveDrawingBuffer: q\.has\('t'\) \|\| q\.has\('capture'\) \}\);/);
  }
  const press = build(new URL('../../../specs/press.yaml', import.meta.url).pathname).spec;
  assert.match(emitDomIndexHtml(press), /<html lang="en"><head>/);
});

test('registry item: the clock facts for the site; scenes carry none', () => {
  const { spec: built, files } = build(fixture.pathname);
  const item = JSON.parse(files.find(f => f.path.endsWith('registry-item.json')).content);
  assert.deepEqual(item.isomer.poster, { t: 0 });
  assert.equal(item.isomer.settleAt, undefined);
  assert.equal(item.isomer.redraw, undefined);
  const set = JSON.parse(emitRegistryItem({ ...built, poster: { t: 3 }, settleAt: 3, redraw: { mode: 'clockWhile', name: 'stiffness' } }, files));
  assert.deepEqual([set.isomer.poster, set.isomer.settleAt, set.isomer.redraw], [{ t: 3 }, 3, { clockWhile: 'stiffness' }]);
  assert.equal(JSON.parse(emitRegistryItem({ ...built, redraw: { mode: 'inputs' } }, files)).isomer.redraw, 'inputs');
  const scene = JSON.parse(build(new URL('../../../specs/press.yaml', import.meta.url).pathname).files.find(f => f.path.endsWith('registry-item.json')).content);
  assert.equal(scene.isomer.poster, undefined);
});
