// Live inputs (spec field `live`): validation, the emitted SwiftUI and React text for test/fixtures/liveCard.yaml,
// the shared follow spring against packages/runtime-web/spring.js, and the event (G2) semantics of live.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from 'yaml';
import { build, REPO_ROOT, LIVE_SWIFT } from '../src/build.mjs';
import { validateSpec, FOLLOW_DEFAULT } from '../src/spec.mjs';
import { emitSwiftView, emitSwiftShim } from '../src/emit-swift.mjs';
import { component, liveModule, springSource } from '../../react/scripts/gen-components.mjs';
import { springValue } from '../../runtime-web/spring.js';

const FIXTURE = fileURLToPath(new URL('./fixtures/liveCard.yaml', import.meta.url));
const GOLDEN = fileURLToPath(new URL('./fixtures/liveCard/', import.meta.url));
const raw = () => parse(readFileSync(FIXTURE, 'utf8'));
const defaultsOf = spec => Object.fromEntries([...spec.extraInputs, ...spec.knobs].map(p => [p.name, p.default]));

// ---------------------------------------------------------------- validation

test('live: the fixture validates to inputs, the default follow spring and the press event', () => {
  const spec = validateSpec(raw());
  assert.deepEqual(spec.live.inputs, [
    { name: 'tiltX', source: 'tilt.x' }, { name: 'tiltY', source: 'tilt.y' },
    { name: 'px', source: 'pointer.x' }, { name: 'py', source: 'pointer.y' }, { name: 'pressure', source: 'press' },
  ]);
  assert.deepEqual(spec.live.follow, { stiffness: 1200, dampingRatio: 1 });
  assert.equal(spec.live.event.trigger, 'press');
  assert.equal(spec.live.event.state, 'on');
  assert.equal(spec.live.event.from, 'onFrom');
  assert.deepEqual(spec.live.event.spring.stiffness, { op: '/', a: { num: 320 }, b: { knob: 'weight' } });
  const { live, ...plain } = raw();
  assert.equal('live' in validateSpec(plain), false, 'a spec without live gets no live field');
});

test('live: the default follow spring is critically damped and settles to 2% in about 170 ms', () => {
  assert.deepEqual(FOLLOW_DEFAULT, { stiffness: 1200, dampingRatio: 1 });
  const gap = t => Math.abs(1 - springValue(FOLLOW_DEFAULT, 0, 1, 0, t).value);
  assert.ok(gap(0.17) < 0.02, `${gap(0.17)} at 170 ms`);
  assert.ok(gap(0.12) > 0.05, `${gap(0.12)} at 120 ms: too fast to be the documented spring`);
  for (let t = 0; t < 1; t += 0.01) assert.ok(springValue(FOLLOW_DEFAULT, 0, 1, 0, t).value <= 1, 'no overshoot');
});

test('live: every malformed field is refused with its name', () => {
  const r = raw();
  const bad = (live, re, extra = {}) => assert.throws(() => validateSpec({ ...r, ...extra, live }), re, JSON.stringify(live));
  bad(null, /live must be \{ inputs, follow, event \}/);
  bad({}, /live needs inputs, event or both/);
  bad({ inputs: { tiltX: 'tilt.x' }, extra: 1 }, /live: unknown field "extra"/);
  bad({ inputs: {} }, /live.inputs must map extra inputs to sources/);
  bad({ inputs: ['tiltX'] }, /live.inputs must map extra inputs to sources/);
  bad({ inputs: { weight: 'tilt.x' } }, /live: "weight" is not an extra input/);
  bad({ inputs: { nope: 'tilt.x' } }, /live: "nope" is not an extra input/);
  bad({ inputs: { tiltX: 'gyro' } }, /live.inputs.tiltX: source must be one of tilt.x, tilt.y, pointer.x, pointer.y, press/);
  bad({ inputs: { tiltX: 'tilt.x', tiltY: 'tilt.x' } }, /source tilt.x is used twice/);
  bad({ inputs: { tiltX: 'tilt.x' }, follow: { stiffness: 0 } }, /live.follow.stiffness must be a number above 0/);
  bad({ inputs: { tiltX: 'tilt.x' }, follow: { stiffness: 'weight' } }, /live.follow.stiffness must be a number above 0/);
  bad({ inputs: { tiltX: 'tilt.x' }, follow: { dampingRatio: -1 } }, /live.follow.dampingRatio must be a number, 0 or more/);
  bad({ inputs: { tiltX: 'tilt.x' }, follow: { stiffness: 100, mass: 2 } }, /live.follow: unknown field "mass"/);
  bad({ event: { trigger: 'press' }, follow: { stiffness: 100 } }, /live.follow smooths live.inputs; there are none/);
  bad({ event: { trigger: 'release' } }, /live.event.trigger must be press/);
  bad({ event: { trigger: 'press', when: 1 } }, /live.event: unknown field "when"/);
  bad({ event: { trigger: 'press', state: 'weight' } }, /live: "weight" is not an extra input/);
  bad({ event: { trigger: 'press', from: 'onFrom', spring: { stiffness: 1, dampingRatio: 1 } } }, /live.event.from carries the position toward state; give live.event.state too/);
  bad({ event: { trigger: 'press', state: 'on', from: 'onFrom' } }, /live.event.from needs live.event.spring/);
  bad({ event: { trigger: 'press', state: 'on', spring: { stiffness: 1, dampingRatio: 1 } } }, /live.event.spring is only used to carry the position into live.event.from/);
  bad({ event: { trigger: 'press', state: 'on', from: 'on', spring: { stiffness: 1, dampingRatio: 1 } } }, /state and live.event.from must be two different inputs/);
  bad({ inputs: { on: 'press' }, event: { trigger: 'press', state: 'on' } }, /live.event: "on" is already a live input/);
  bad({ event: { trigger: 'press', state: 'on', from: 'onFrom', spring: { stiffness: '320 / mass', dampingRatio: 1 } } }, /live.event.spring.stiffness: "mass" is not a float knob/);
  bad({ event: { trigger: 'press', state: 'on', from: 'onFrom', spring: { stiffness: 'tint', dampingRatio: 1 } } }, /"tint" is a colour knob/);
  bad({ event: { trigger: 'press', state: 'on', from: 'onFrom', spring: { stiffness: 1, dampingRatio: 1, mass: 1 } } }, /live.event.spring: unknown field "mass"/);
  // Shader press events stay separate from scene velocity impulses.
  const press = parse(readFileSync(join(REPO_ROOT, 'specs/press.yaml'), 'utf8'));
  assert.throws(() => validateSpec({ ...press, live: { event: { trigger: 'press' } } }, 'press.yaml', 'press'), /scene live must be.*impulses do not use follow or event/);
  // the generated live code owns these names
  for (const name of ['live', 'liveInputs', 'fire', 'touching']) {
    assert.throws(() => validateSpec({ ...r, knobs: { ...r.knobs, [name]: { type: 'float', default: 1 } } }), /must be a lowerCamelCase identifier and not a reserved word/);
  }
});

// ---------------------------------------------------------------- emitted text

// UPDATE_GOLDEN=1 rewrites the expected files after a deliberate template change.
function golden(name, actual) {
  const path = join(GOLDEN, name);
  if (process.env.UPDATE_GOLDEN) { mkdirSync(GOLDEN, { recursive: true }); writeFileSync(path, actual); }
  assert.equal(actual, readFileSync(path, 'utf8'), `${name} differs from test/fixtures/liveCard/${name} (UPDATE_GOLDEN=1 to accept)`);
}

test('live: emitted SwiftUI view and React component match the expected text', () => {
  const { spec, files } = build(FIXTURE);
  const get = suffix => files.find(f => f.path.endsWith(suffix)).content;
  golden('LiveCardView.swift', get('/LiveCardView.swift'));
  golden('LiveCardView+TestMode.swift', get('/LiveCardView+TestMode.swift'));
  golden('LiveCard.tsx', component(spec.name, defaultsOf(spec), spec.live));
});

test('live: the SwiftUI view keeps test mode frozen and drives everything else from one TimelineView', () => {
  const { files } = build(FIXTURE);
  const swift = files.find(f => f.path.endsWith('/LiveCardView.swift')).content;
  // a fixed t renders the init values; no sensor starts, no gesture is live
  assert.match(swift, /if let t \{\n            render\(t, tiltX, tiltY, px, py, pressure, on, onFrom\)\n/);
  assert.match(swift, /including: liveOn \? \.all : \.none/);
  assert.match(swift, /if case \.active\(let location\) = phase, liveOn/);
  assert.match(swift, /private var liveOn: Bool \{ t == nil && liveInputs && !reduceMotion \}/);
  assert.equal(swift.match(/TimelineView\(\.animation\)/g).length, 2, 'the live clock is the existing TimelineView');
  assert.doesNotMatch(swift, /Timer|DispatchQueue|TestMode/);
  assert.match(swift, /@StateObject private var live = IsomerLive\(stiffness: 1200\.0, dampingRatio: 1\.0\)/);
  assert.match(swift, /let carried = IsomerSpring\.value\(stiffness: 320 \/ Double\(self\.weight\), dampingRatio: Double\(self\.dampingRatio\),/);
  // the shim is the one the same spec without live builds: test mode is unchanged
  const plain = validateSpec((({ live, ...rest }) => rest)(raw()));
  const spec = validateSpec(raw());
  assert.equal(emitSwiftShim(spec, [...spec.extraInputs, ...spec.knobs]), emitSwiftShim(plain, [...plain.extraInputs, ...plain.knobs]));
  assert.doesNotMatch(emitSwiftView(plain, [...plain.extraInputs, ...plain.knobs]), /IsomerLive|liveInputs/);
});

test('live: only the view and the registry item change; shader, web runtime, page, fixture and shim do not', () => {
  const { files } = build(FIXTURE);
  const dir = mkdtempSync(join(tmpdir(), 'isomer-live-'));
  let plain;
  try {
    const path = join(dir, 'liveCard.yaml');
    writeFileSync(path, stringify((({ live, ...rest }) => rest)(raw())));
    // the banner names the spec's path; put the fixture's back so only the content is compared
    plain = build(path).files.map(f => ({ ...f, content: f.content.split(path).join('packages/compiler/test/fixtures/liveCard.yaml') }));
  } finally { rmSync(dir, { recursive: true, force: true }); }
  for (const f of files) {
    const same = plain.find(g => g.path === f.path).content === f.content;
    assert.equal(same, !/LiveCardView\.swift$|registry-item\.json$/.test(f.path), `${f.path}: ${same ? 'unchanged' : 'changed'}`);
  }
  const item = JSON.parse(files.find(f => f.path.endsWith('registry-item.json')).content);
  assert.deepEqual(item.isomer.platforms.ios.files.map(f => f.path), [
    'apps/showcase-ios/Sources/Generated/LiveCardView.swift', 'effects/liveCard/liveCard.metal', LIVE_SWIFT,
  ]);
  assert.equal(item.isomer.platforms.ios.files[2].content, readFileSync(join(REPO_ROOT, LIVE_SWIFT), 'utf8'));
  assert.doesNotMatch(item.isomer.platforms.ios.files[2].content, /\bTestMode\b/, 'registry/build.mjs refuses a shipped Swift file naming TestMode');
  assert.deepEqual(item.isomer.live, {
    inputs: { tiltX: 'tilt.x', tiltY: 'tilt.y', px: 'pointer.x', py: 'pointer.y', pressure: 'press' },
    follow: { stiffness: 1200, dampingRatio: 1 },
    event: { trigger: 'press', state: 'on', from: 'onFrom' },
  });
});

test('live: a React component without live is the template it always was', () => {
  const knobs = { c0: '#2BD9FF', speed: 1 };
  assert.equal(component('aurora', knobs), component('aurora', knobs, undefined));
  assert.doesNotMatch(component('aurora', knobs), /live/);
});

// ---------------------------------------------------------------- the shared follow spring against spring.js

const CASES = [];
for (const dampingRatio of [0, 0.3, 0.55, 1, 1 + 1e-12, 1.4, 30]) {
  for (const stiffness of [60, 300, 1200]) {
    for (const [from, to, v0] of [[0, 1, 0], [1, 0, 0], [0.2, 0.8, -3.5], [0.5, 0.5, 12], [-1, 1, 40]]) {
      for (const t of [-1, 0, 1e-6, 0.004, 1 / 60, 0.08, 0.25, 1, 7, 1e6, Infinity]) CASES.push({ stiffness, dampingRatio, from, to, v0, t });
    }
  }
}

// live.ts, compiled by the React package's esbuild, with React stubbed out (only the pure functions are called)
async function liveTs() {
  const { transformSync } = createRequire(new URL('../../react/package.json', import.meta.url))('esbuild');
  const { code } = transformSync(liveModule(), { loader: 'ts', format: 'esm' });
  const js = code.replace(/^import \{[^}]*\} from "react";$/m, 'const useEffect = () => {}, useRef = () => ({}), useState = () => [];');
  assert.notEqual(js, code, 'the React import was stubbed');
  return import(`data:text/javascript,${encodeURIComponent(js)}`);
}

test('follow spring (web): live.ts carries spring.js verbatim, and followStep is springValue exactly', async () => {
  const spring = readFileSync(join(REPO_ROOT, 'packages/runtime-web/spring.js'), 'utf8');
  const body = spring.slice(spring.indexOf('export function springValue('));
  assert.ok(springSource().includes(body.slice('export '.length).trimEnd()), 'springValue copied byte for byte');
  assert.ok(liveModule().includes(springSource()));
  const { followStep } = await liveTs();
  for (const c of CASES) {
    assert.deepEqual(followStep(c, c.from, c.to, c.v0, c.t), springValue(c, c.from, c.to, c.v0, c.t), JSON.stringify(c));
  }
  // a spring spring.js refuses lands on the target at rest, as in IsomerSpring.swift
  for (const s of [{ stiffness: 0, dampingRatio: 1 }, { stiffness: 100, dampingRatio: -0.1 }, { stiffness: NaN, dampingRatio: 1 }]) {
    assert.deepEqual(followStep(s, 0, 1, 0, 0.1), { value: 1, velocity: 0 });
  }
});

test('follow spring (web): stepping frame by frame toward a held target is the one closed-form run', async () => {
  const { followStep } = await liveTs();
  for (const s of [FOLLOW_DEFAULT, { stiffness: 300, dampingRatio: 0.4 }, { stiffness: 60, dampingRatio: 2.5 }]) {
    let x = { value: 0.2, velocity: 3 };
    let t = 0;
    for (const dt of [1 / 60, 1 / 120, 0.03, 1 / 60, 0.001, 0.05, 1 / 60]) {
      x = followStep(s, x.value, 1, x.velocity, dt);
      t += dt;
      const want = springValue(s, 0.2, 1, 3, t);
      assert.ok(Math.abs(x.value - want.value) < 1e-12 && Math.abs(x.velocity - want.velocity) < 1e-9, `${JSON.stringify(s)} at ${t}: ${x.value} vs ${want.value}`);
    }
  }
});

// IsomerSpring.value from IsomerMotion.swift, turned into JS token by token (as scene.test.mjs does for the
// scene velocity): it must give spring.js's value and velocity exactly.
function swiftSpringAsJs() {
  const swift = readFileSync(join(REPO_ROOT, LIVE_SWIFT), 'utf8');
  const start = swift.indexOf('    static func value(stiffness: Double');
  const end = swift.indexOf('\n    }\n', start);
  const fn = swift.slice(swift.indexOf('{', start) + 1, end)
    .replace(/\blet (\w+): Double\n/g, 'let $1;\n')
    .replace(/(\([^()]*\)|\w+)\.squareRoot\(\)/g, 'Math.sqrt($1)')
    .replace(/\b(exp|cos|sin|abs)\(/g, 'Math.$1(')
    .replace(/== \.infinity/g, '=== Infinity')
    .replace(/(if|else if) (.+?) \{/g, '$1 ($2) {')
    .replace(/return \(([^,]+), ([^)]+)\)/g, 'return { value: $1, velocity: $2 }');
  return new Function('stiffness', 'dampingRatio', 'from', 'to', 'v0', 't', fn);
}

test('follow spring (SwiftUI): IsomerSpring.value is spring.js line for line, value and velocity exactly', () => {
  const value = swiftSpringAsJs();
  for (const c of CASES) {
    assert.deepEqual(value(c.stiffness, c.dampingRatio, c.from, c.to, c.v0, c.t), springValue(c, c.from, c.to, c.v0, c.t), JSON.stringify(c));
  }
  assert.deepEqual(value(0, 1, 0, 1, 0, 0.1), { value: 1, velocity: 0 });
  assert.deepEqual(value(100, -0.1, 0, 1, 0, 0.1), { value: 1, velocity: 0 });
});

// ---------------------------------------------------------------- the event (G2) and the follow, in live.ts

test('live.ts: test mode passes frames through; live frames follow, restart t and carry the position', async () => {
  const { newLiveState, liveFrame, liveFire, followStep } = await liveTs();
  const spec = validateSpec(raw());
  const event = { trigger: 'press', state: 'on', from: 'onFrom', spring: k => ({ stiffness: 320 / k.weight, dampingRatio: k.dampingRatio }) };
  const LIVE = { inputs: spec.live.inputs, follow: spec.live.follow, event };
  const knobs = defaultsOf(spec);
  const s = newLiveState(LIVE, knobs);

  // disabled (a fixed time, or live={false}): the same t and the very same knobs object
  const frozen = liveFrame(s, 0.5, knobs, 1000);
  assert.equal(frozen[0], 0.5);
  assert.equal(frozen[1], knobs);

  s.enabled = true;
  // first live frame: every value starts on its target; nothing pressed, no pointer, no tilt yet
  let [t, k] = liveFrame(s, 1, knobs, 2000);
  assert.equal(t, 1, 'before the first event t runs from the mount, as before');
  assert.deepEqual([k.tiltX, k.tiltY, k.px, k.py, k.pressure, k.on, k.onFrom], [0.2, -0.1, 0.5, 0.5, 0, 1, 0]);

  // the pointer arrives; one frame later px has moved by exactly one follow step
  s.pointer = { x: 0.25, y: 0.75 };
  s.tiltPointer = { x: -0.5, y: 0.5 };
  // one step of the clock: the springs follow the clock time between frames, not real time
  const dt = 1 + 1 / 60 - 1;
  [t, k] = liveFrame(s, 1 + 1 / 60, knobs, 2000 + 1000 / 60);
  assert.equal(k.px, followStep(LIVE.follow, 0.5, 0.25, 0, dt).value);
  assert.equal(k.tiltX, followStep(LIVE.follow, 0.2, 0.2 + -0.5, 0, dt).value, 'tilt adds to the rest value');
  [t, k] = liveFrame(s, 2, knobs, 3000);
  assert.ok(Math.abs(k.px - 0.25) < 1e-6 && Math.abs(k.py - 0.75) < 1e-6, 'settled on the pointer');

  // a press at clock 2.0: t restarts, on flips, onFrom is where the shader's spring was (0 -> 1 for 2 s)
  const cfg = { stiffness: 320 / knobs.weight, dampingRatio: knobs.dampingRatio };
  s.pressed = true;
  liveFire(s, 3000);
  [t, k] = liveFrame(s, 2.05, knobs, 3050);
  assert.ok(Math.abs(t - 0.05) < 1e-12, `t ${t}`);
  assert.equal(k.on, 0);
  assert.equal(k.onFrom, springValue(cfg, 0, 1, 0, 2).value);
  assert.ok(k.pressure > 0.4, `pressure rises while pressed: ${k.pressure}`);

  // interrupted 60 ms into the 1 -> 0 run: back toward 1, starting where that run was, not from 0 or 1
  const elapsed = 2.05 + (3060 - 3050) / 1000 - 2;
  const at = springValue(cfg, k.onFrom, 0, 0, elapsed).value;
  liveFire(s, 3060);
  [t, k] = liveFrame(s, 2.06, knobs, 3060);
  assert.ok(Math.abs(t) < 1e-12, `t ${t}`);
  assert.equal(k.on, 1);
  assert.equal(k.onFrom, at);
  assert.ok(at > 0.2 && at < 0.9, `mid-run position ${at}`);

  // the host passing a new state value is an event to that value
  s.pressed = false;
  liveFire(s, 4000, 1);
  [t, k] = liveFrame(s, 3, knobs, 4000);
  assert.equal(k.on, 1);
  assert.ok(Math.abs(t) < 1e-12);
});

// ---------------------------------------------------------------- held positions, paused presses, shared motion tracking

test('a press after settleAt carries the held position, not the run evaluated past it', async () => {
  const { newLiveState, liveFrame, liveFire } = await liveTs();
  const spring = { stiffness: 100, dampingRatio: 1 };
  const LIVE = { inputs: [], follow: FOLLOW_DEFAULT, event: { trigger: 'press', state: 'on', from: 'onFrom', spring: () => spring }, settleAt: 0.1 };
  const knobs = { on: 1, onFrom: 0 };
  const s = newLiveState(LIVE, knobs);
  s.enabled = true;
  let clock = 0.5;
  s.hostClock = () => clock;
  const [shown] = liveFrame(s, 0.5, knobs, 500);
  assert.equal(shown, 0.1, 'the frame on screen is held at settleAt');
  liveFire(s, 500);
  assert.equal(s.from, springValue(spring, 0, 1, 0, 0.1).value);
  assert.equal(s.from, 0.26424111765711533, 'the position the held frame showed');
  assert.notEqual(s.from, springValue(spring, 0, 1, 0, 0.5).value, 'not the 0.96 the unclamped run would carry');
  // the next frame starts there: t 0, on flipped
  clock = 0.5;
  const [t, k] = liveFrame(s, 0.5, knobs, 500);
  assert.deepEqual([t, k.on, k.onFrom], [0, 0, 0.26424111765711533]);
});

test('events are timed on the host clock, so a press while paused never makes t negative', async () => {
  const { newLiveState, liveFrame, liveFire } = await liveTs();
  const LIVE = { inputs: [], follow: FOLLOW_DEFAULT, event: { trigger: 'press', state: 'on' } };
  const knobs = { on: 1 };
  const s = newLiveState(LIVE, knobs);
  s.enabled = true;
  // paused at t = 1: the host clock stands still while real time runs on for ten seconds
  s.hostClock = () => 1;
  liveFrame(s, 1, knobs, 1000);
  liveFire(s, 11000);
  assert.equal(s.t0, 1, 'the event lands on the paused clock, not ten real seconds later');
  const [t] = liveFrame(s, 1.016, knobs, 11016);
  assert.ok(Math.abs(t - 0.016) < 1e-12, `t ${t}`);
  // without a host clock (a hand-written host) the old estimate stands, and t still never goes below 0
  const bare = newLiveState(LIVE, knobs);
  bare.enabled = true;
  liveFrame(bare, 1, knobs, 1000);
  liveFire(bare, 11000);
  assert.equal(bare.t0, 11);
  assert.equal(liveFrame(bare, 1.016, knobs, 11016)[0], 0);
});

test('IsomerMotion tracks running apart from users, so a failure recovers while views remain', () => {
  const swift = readFileSync(join(REPO_ROOT, LIVE_SWIFT), 'utf8');
  const fn = name => swift.slice(swift.indexOf(`func ${name}(`), swift.indexOf('\n    }\n', swift.indexOf(`func ${name}(`)));
  assert.match(fn('retain'), /users \+= 1\n\s+guard !running, manager\.isDeviceMotionAvailable else \{ return \}\n\s+running = true/);
  assert.doesNotMatch(swift, /users == 1/);
  assert.match(fn('halt'), /running = false\n\s+manager\.stopDeviceMotionUpdates\(\)/);
  assert.doesNotMatch(fn('halt'), /users/, 'a failure keeps the count of views still using tilt');
  assert.match(fn('receive'), /if failed \{ halt\(\); return \}/);
  // the transitions, as a state machine: failure with a view mounted, then a second view appears
  const motion = { users: 0, running: false, starts: 0 };
  const retain = () => { motion.users += 1; if (!motion.running) { motion.running = true; motion.starts++; } };
  const halt = () => { motion.running = false; };
  retain(); halt(); retain();
  assert.deepEqual(motion, { users: 2, running: true, starts: 2 });
});

// ---------------------------------------------------------------- a held host clock

test('with the host clock held, the follow springs do not step and the trail does not age', async () => {
  const { newLiveState, liveFrame, liveClock, followStep } = await liveTs();
  const follow = { stiffness: 120, dampingRatio: 1 };
  const LIVE = { inputs: [{ name: 'px', source: 'pointer.x' }], follow, trail: { samples: 4 } };
  const knobs = { px: 0 };
  const s = newLiveState(LIVE, knobs);
  s.enabled = true;
  let clock = 1;
  s.hostClock = () => clock;
  liveFrame(s, 1, knobs, 1000);
  // the pointer moves and one frame runs: the spring has taken exactly one step
  s.pointer = { x: 1, y: 0.5 };
  clock = 1 + 1 / 60;
  let [, k] = liveFrame(s, clock, knobs, 1000 + 1000 / 60);
  const oneStep = followStep(follow, 0, 1, 0, clock - 1).value;
  assert.equal(k.px, oneStep);
  assert.ok(oneStep > 0 && oneStep < 0.2, `one step leaves the spring near its start: ${oneStep}`);
  // a trail sample is stamped on the host clock
  s.trail.unshift({ x: 0.5, y: 0.5, at: liveClock(s, 1000 + 1000 / 60) });
  assert.equal(s.trail[0].at, clock);

  // the host holds its clock for ten real seconds (paused, hidden or off screen) and redraws the held frame twice
  for (const now of [6000, 11000]) {
    [, k] = liveFrame(s, clock, knobs, now);
    assert.equal(k.px, oneStep, 'the spring has not moved while the clock stood still');
    assert.equal(s.frameTrail.age[0], 0, 'the trail has not aged while the clock stood still');
  }
  // a sample recorded while held lands on the held clock, not ten seconds on
  assert.equal(liveClock(s, 11000), clock);

  // the clock runs again: the next frame is one more step from where the spring was, and the trail is one frame older
  const before = clock;
  clock += 1 / 60;
  [, k] = liveFrame(s, clock, knobs, 11000 + 1000 / 60);
  const twoSteps = followStep(follow, oneStep, 1, followStep(follow, 0, 1, 0, before - 1).velocity, clock - before).value;
  assert.equal(k.px, twoSteps);
  assert.ok(k.px < 0.5, `still mid-flight, not snapped to the pointer: ${k.px}`);
  assert.ok(Math.abs(s.frameTrail.age[0] - 1 / 60) < 1e-6, `the trail is one frame old: ${s.frameTrail.age[0]}`);
});
