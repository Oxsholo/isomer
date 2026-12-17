// The pointer trail (live.inputs.trail, G2 as a fixed-length history): validation, the shared recorder
// (packages/runtime-web/trail.js) against its SwiftUI port and the copy in live.ts, the Metal rewrite that threads
// the two arrays through the call graph, and the fogGlass fixture built to web, React and Swift.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { build, REPO_ROOT, TRAIL_JS, TRAIL_SWIFT, LIVE_SWIFT } from '../src/build.mjs';
import { main } from '../bin/isomer.mjs';
import { validateSpec } from '../src/spec.mjs';
import { glslToMsl } from '../src/glsl-to-msl.mjs';
import { component, liveModule, trailSource } from '../../react/scripts/gen-components.mjs';
import { trailRecord, trailArrays, trailFrozen, TRAIL_PAD_AGE } from '../../runtime-web/trail.js';
import { closeAtEnd } from './teardown.mjs';

const FIXTURE = fileURLToPath(new URL('./fixtures/fogGlass.yaml', import.meta.url));
const GOLDEN = fileURLToPath(new URL('./fixtures/fogGlass/', import.meta.url));
const raw = () => parse(readFileSync(FIXTURE, 'utf8'));
const defaultsOf = spec => Object.fromEntries([...spec.knobs, ...spec.extraInputs].map(p => [p.name, p.default]));
const swiftSource = path => readFileSync(join(REPO_ROOT, path), 'utf8');

// ---------------------------------------------------------------- validation

test('trail: the fixture validates to a sample count and a fixture trail; the helper is injected', () => {
  const spec = validateSpec(raw());
  assert.deepEqual(spec.live.trail, { samples: 32 });
  assert.deepEqual(spec.live.inputs, [], 'the trail is not a float input');
  assert.equal(spec.fixture.trail.length, 14);
  assert.deepEqual(spec.fixture.trail[0], [0.15, 0.27, 0.1]);
});

test('trail: every malformed field is refused with its name', () => {
  const r = raw();
  const bad = (patch, re) => assert.throws(() => validateSpec({ ...r, ...patch }), re, JSON.stringify(patch).slice(0, 120));
  const withTrail = trail => ({ live: { inputs: { trail } } });
  bad(withTrail(32), /live.inputs.trail must be \{ samples: <whole number, 2 to 64> \}/);
  bad(withTrail([32]), /live.inputs.trail must be \{ samples/);
  bad(withTrail({ samples: 1 }), /live.inputs.trail.samples must be a whole number from 2 to 64, got 1/);
  bad(withTrail({ samples: 65 }), /from 2 to 64, got 65/);
  bad(withTrail({ samples: 3.5 }), /from 2 to 64, got 3.5/);
  bad(withTrail({ samples: 32, radius: 4 }), /live.inputs.trail: unknown field "radius" \(samples\)/);
  bad({ live: { inputs: { trail: { samples: 8 } }, follow: { stiffness: 100 } } }, /live.follow smooths live.inputs; there are none \(the pointer trail is not smoothed/);
  // the fixture's strokes
  const fx = trail => ({ fixture: { ...r.fixture, trail } });
  bad(fx([]), /fixture.trail must be a list of 1 to 256 \[x, y, t\] samples/);
  bad(fx('wipe'), /fixture.trail must be a list/);
  bad(fx([[0.5, 0.5]]), /fixture.trail\[0\] must be \[x, y, t\], three numbers/);
  bad(fx([[0.5, 0.5, 'now']]), /fixture.trail\[0\] must be \[x, y, t\]/);
  bad(fx([[1.5, 0.5, 0]]), /fixture.trail\[0\]: x and y are 0..1 of the view \(y up\), got 1.5, 0.5/);
  bad(fx([[0.5, 0.5, 0.4], [0.5, 0.5, 0.2]]), /fixture.trail\[1\]: t = 0.2 is before the sample above it; list the samples oldest first/);
  bad(fx([[0.5, 0.5, -1]]), /fixture.trail\[0\]: t = -1 is before the sample above it/);
  // a fixture trail without a trail to draw it, and a scene has no trail
  const { live: _live, ...noLive } = r;
  assert.throws(() => validateSpec(noLive), /fixture.trail draws the pointer trail: it needs live.inputs.trail/);
  assert.throws(() => validateSpec({ ...r, live: { inputs: { tiltX: 'tilt.x' } }, inputs: [...r.inputs, { name: 'tiltX' }] }), /fixture.trail draws the pointer trail/);
  const press = parse(readFileSync(join(REPO_ROOT, 'specs/press.yaml'), 'utf8'));
  assert.throws(() => validateSpec({ ...press, fixture: { times: [0], trail: [[0.5, 0.5, 0]] } }, 'press.yaml', 'press'), /fixture.trail is the pointer trail of a shader spec/);
  // the generated code owns these names
  for (const name of ['trail', 'scroll']) {
    assert.throws(() => validateSpec({ ...r, knobs: { ...r.knobs, [name]: { type: 'float', default: 1 } } }), /must be a lowerCamelCase identifier and not a reserved word/);
  }
  // a spec that wants no stroke in test mode just leaves fixture.trail out
  const { trail: _drop, ...fixtureNoTrail } = r.fixture;
  assert.equal(validateSpec({ ...r, fixture: fixtureNoTrail }).fixture.trail, undefined);
});

// ---------------------------------------------------------------- the recorder: trail.js, live.ts, IsomerTrail.swift

test('trailRecord: a sample needs 16 ms and 2 pixels since the last one, and only the newest N are kept', () => {
  const buf = [];
  const rec = (x, y, at) => trailRecord(buf, 4, x, y, at, 400, 800);
  assert.equal(rec(0.5, 0.5, 10), true, 'the first sample is always kept');
  assert.equal(rec(0.6, 0.5, 10.01), false, 'moved 40 px but only 10 ms');
  assert.equal(rec(0.5025, 0.5, 10.1), false, 'a full 90 ms but only 1 px');
  assert.equal(rec(0.5, 0.5, 10.1), false, 'not moved at all');
  assert.equal(rec(0.5051, 0.5, 10.1), true, '2.04 px, 100 ms: kept');
  assert.equal(rec(0.5051, 0.503, 10.2), true, 'a vertical 2.4 px counts in pixels (800 px high)');
  assert.equal(rec(0.5051, 0.5033, 10.2159), false, '15.9 ms');
  assert.equal(rec(0.8, 0.5, 10.2161), true, '16.1 ms');
  assert.equal(rec(0.9, 0.5, 11), true);
  assert.equal(rec(0.95, 0.5, 12), true);
  assert.equal(buf.length, 4, 'capped at samples');
  assert.deepEqual(buf.map(s => s.at), [12, 11, 10.2161, 10.2], 'newest first, the oldest dropped');
});

test('trailArrays: newest first, padded with (-1, -1) and 1e9 seconds, ages measured at now', () => {
  const buf = [{ x: 0.9, y: 0.1, at: 5 }, { x: 0.2, y: 0.7, at: 4.5 }];
  const { xy, age } = trailArrays(buf, 4, 5.25);
  assert.ok(xy instanceof Float32Array && age instanceof Float32Array);
  assert.deepEqual([...xy], [Math.fround(0.9), Math.fround(0.1), Math.fround(0.2), Math.fround(0.7), -1, -1, -1, -1]);
  assert.deepEqual([...age], [0.25, 0.75, TRAIL_PAD_AGE, TRAIL_PAD_AGE]);
  assert.equal(TRAIL_PAD_AGE, 1e9);
  // a sample from the future (a clock that stepped back) is 0 old, never negative
  assert.equal(trailArrays([{ x: 0, y: 0, at: 9 }], 2, 1).age[0], 0);
  // more recorded than the shader reads: the newest N
  assert.deepEqual([...trailArrays([{ x: 1, y: 1, at: 3 }, { x: 0, y: 0, at: 2 }, { x: 0.5, y: 0.5, at: 1 }], 2, 3).age], [0, 1]);
  assert.deepEqual([...trailArrays([], 3, 0).xy], [-1, -1, -1, -1, -1, -1]);
});

test('trailFrozen: a literal trail at time t shows the samples that have happened, each t - stamp old', () => {
  const literal = [[0.1, 0.1, 0.5], [0.2, 0.2, 1], [0.3, 0.3, 1.5], [0.4, 0.4, 2]];
  const at = t => { const { xy, age } = trailFrozen(literal, 3, t); return { xy: [...xy].map(v => Math.round(v * 10) / 10), age: [...age] }; };
  assert.deepEqual(at(0), { xy: [-1, -1, -1, -1, -1, -1], age: [1e9, 1e9, 1e9] }, 'nothing has happened at t = 0');
  assert.deepEqual(at(0.5), { xy: [0.1, 0.1, -1, -1, -1, -1], age: [0, 1e9, 1e9] }, 'a sample is on screen from its stamp');
  assert.deepEqual(at(1.25), { xy: [0.2, 0.2, 0.1, 0.1, -1, -1], age: [0.25, 0.75, 1e9] });
  assert.deepEqual(at(10), { xy: [0.4, 0.4, 0.3, 0.3, 0.2, 0.2], age: [8, 8.5, 9] }, 'only the newest three of four');
  // the same inputs always give the same frame
  assert.deepEqual(trailFrozen(literal, 3, 1.25), trailFrozen(literal, 3, 1.25));
});

test('live.ts carries the recorder verbatim and builds the frame trail from it', async () => {
  const js = readFileSync(join(REPO_ROOT, TRAIL_JS), 'utf8');
  const src = trailSource();
  for (const name of ['trailRecord', 'trailArrays']) {
    const body = js.slice(js.indexOf(`export function ${name}(`), js.indexOf('\n}\n', js.indexOf(`export function ${name}(`)) + 2);
    assert.ok(src.includes(body.slice('export '.length)), `${name} copied byte for byte`);
  }
  for (const c of ['TRAIL_MIN_SECONDS = 0.016', 'TRAIL_MIN_PIXELS = 2', 'TRAIL_PAD_AGE = 1e9']) assert.ok(src.includes(`const ${c};`));
  assert.ok(liveModule().includes(src));
  assert.equal(readFileSync(join(REPO_ROOT, 'packages/react/src/live.ts'), 'utf8'), liveModule(), 'src/live.ts is up to date: run packages/react/scripts/gen-components.mjs');

  const { transformSync } = createRequire(new URL('../../react/package.json', import.meta.url))('esbuild');
  const { code } = transformSync(liveModule(), { loader: 'ts', format: 'esm' });
  const compiled = code.replace(/^import \{[^}]*\} from "react";$/m, 'const useEffect = () => {}, useRef = () => ({}), useState = () => [];');
  const { newLiveState, liveFrame } = await import(`data:text/javascript,${encodeURIComponent(compiled)}`);
  const spec = { inputs: [], follow: { stiffness: 1200, dampingRatio: 1 }, trail: { samples: 3 } };
  const s = newLiveState(spec, { a: 1 });
  s.trail.push({ x: 0.5, y: 0.25, at: 0 });
  // disabled (a fixed time or live={false}): no trail, the very same knobs
  const knobs = { a: 1 };
  assert.equal(liveFrame(s, 0.5, knobs, 10000)[1], knobs);
  assert.equal(s.frameTrail, null);
  s.enabled = true;
  liveFrame(s, 0.5, knobs, 10000);
  assert.deepEqual([...s.frameTrail.xy], [0.5, 0.25, -1, -1, -1, -1]);
  assert.deepEqual([...s.frameTrail.age], [0.5, 1e9, 1e9], 'ages on the clock the frame is drawn at (0.5), not on real time');
  // a spec with no trail never builds one
  const plain = newLiveState({ inputs: [], follow: spec.follow }, {});
  plain.enabled = true;
  liveFrame(plain, 0, {}, 5);
  assert.equal(plain.frameTrail, null);
});

// IsomerTrail.swift, turned into JS function by function (as live.test.mjs does for IsomerSpring): the SwiftUI
// recorder must keep exactly the samples the web recorder keeps and give the same arrays.
function swiftBody(source, signature) {
  const start = source.indexOf(signature);
  assert.ok(start >= 0, signature);
  const open = source.indexOf('{', start);
  let depth = 0, i = open;
  for (; i < source.length; i++) { if (source[i] === '{') depth++; else if (source[i] === '}' && --depth === 0) break; }
  return source.slice(open + 1, i);
}
function swiftTrailAsJs() {
  const swift = swiftSource(TRAIL_SWIFT);
  const num = name => Number(swift.match(new RegExp(`static let ${name}(?:: \\w+)? = ([0-9.e]+)`))[1]);
  const consts = { minSeconds: num('minSeconds'), minPoints: num('minPoints'), padAge: Math.fround(num('padAge')) };
  const common = s => s
    .replace(/\[Float\]\(repeating: ([^,]+), count: ([^)]+)\)/g, 'new Float32Array($2).fill($1)')
    .replace(/\bvar (\w+) = /g, 'let $1 = ')
    .replace(/IsomerTrail\.padAge|\bpadAge\b/g, 'consts.padAge')
    .replace(/\bFloat\(/g, 'Math.fround(')
    .replace(/\bmax\(/g, 'Math.max(')
    .replace(/Double\(([^()]*(?:\([^()]*\))?[^()]*)\)/g, '($1)')
    .replace(/Self\.(\w+)/g, 'consts.$1');
  const frozen = common(swiftBody(swift, 'static func frozen('))
    .replace(/for sample in samples\.reversed\(\) where ([^{]+) \{/, 'for (const sample of [...samples].reverse()) { if (!($1)) continue;')
    .replace(/if slot == count \{ break \}/, 'if (slot === count) break;')
    .replace(/slot \+= 1/, 'slot += 1;')
    .replace(/return IsomerTrail\(xy: xy, age: age\)/, 'return { xy, age };');
  const record = common(swiftBody(swift, 'func record('))
    .replace(/guard (.+), (.+) else \{ return \}/, 'if (!($1 && $2)) return;')
    .replace(/if let last = recorded\.first \{/, 'const last = recorded[0]; if (last) {')
    .replace(/date\.timeIntervalSince\(last\.at\)/, '(date - last.at)')
    .replace(/recorded\.insert\(\(x, y, date\), at: 0\)/, 'recorded.unshift({ x, y, at: date });')
    .replace(/if recorded\.count > samples \{ recorded\.removeLast\(recorded\.count - samples\) \}/, 'if (recorded.length > samples) recorded.length -= recorded.length - samples;')
    .replace(/\blet (\w+) = ([^;\n]+)\n/g, 'const $1 = $2;\n')
    .replace(/\bif (.+?) \{ return \}/, 'if ($1) return;');
  const arrays = common(swiftBody(swift, 'func arrays('))
    .replace(/for \(slot, sample\) in recorded\.prefix\(samples\)\.enumerated\(\) \{/, 'for (const [slot, sample] of recorded.slice(0, samples).entries()) {')
    .replace(/date\.timeIntervalSince\(sample\.at\)/, '(date - sample.at)')
    .replace(/return IsomerTrail\(xy: xy, age: age\)/, 'return { xy, age };');
  return {
    frozen: new Function('consts', 'samples', 't', 'count', frozen).bind(null, consts),
    recorder(samples) {
      const recorded = [];
      const rec = new Function('consts', 'recorded', 'samples', 'location', 'size', 'date', record).bind(null, consts, recorded, samples);
      const arr = new Function('consts', 'recorded', 'samples', 'date', arrays).bind(null, consts, recorded, samples);
      return { record: rec, arrays: arr, recorded };
    },
  };
}

test('IsomerTrail.swift keeps the samples the web recorder keeps and gives the same arrays', () => {
  const swift = swiftTrailAsJs();
  const f = Math.fround;
  // frozen: the same arrays as trailFrozen for float-representable inputs
  const literal = [[0.1, 0.1, 0.5], [0.2, 0.25, 1], [0.3, 0.5, 1.5], [0.4, 0.75, 2], [0.5, 0.9, 2.5]].map(s => s.map(f));
  for (const t of [0, 0.5, 1.25, 2, 2.4, 3, 10]) {
    for (const count of [2, 4, 8]) {
      const a = swift.frozen(literal.map(([x, y, z]) => ({ x, y, z })), f(t), count);
      const b = trailFrozen(literal, count, f(t));
      assert.deepEqual([...a.xy], [...b.xy], `frozen xy at t=${t}, ${count} slots`);
      assert.deepEqual([...a.age], [...b.age], `frozen age at t=${t}, ${count} slots`);
    }
  }
  // record + arrays: a long run of random moves, kept or skipped identically, same arrays at every step
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const samples of [3, 8, 32]) {
    const ios = swift.recorder(samples), web = [];
    let at = 100;
    for (let step = 0; step < 400; step++) {
      at += rand() < 0.3 ? 0.002 : rand() * 0.05;
      const size = { width: 100 + Math.floor(rand() * 400), height: 200 + Math.floor(rand() * 700) };
      const location = rand() < 0.4 && web[0] ? { x: (web[0].x + rand() * 1e-3) * size.width, y: (1 - web[0].y) * size.height } : { x: rand() * size.width, y: rand() * size.height };
      ios.record(location, size, at);
      trailRecord(web, samples, location.x / size.width, 1 - location.y / size.height, at, size.width, size.height);
      assert.equal(ios.recorded.length, web.length, `${samples} samples, step ${step}: same number kept`);
      assert.deepEqual(ios.recorded.map(s => s.at), web.map(s => s.at), `step ${step}: the same samples kept`);
      const now = at + rand() * 0.2;
      const a = ios.arrays(now), b = trailArrays(web, samples, now);
      assert.deepEqual([...a.xy], [...b.xy], `step ${step}: xy`);
      assert.deepEqual([...a.age], [...b.age], `step ${step}: age`);
    }
    assert.ok(web.length > 1, 'the run recorded something');
  }
  assert.equal(swiftSource(TRAIL_SWIFT).match(/static let padAge: Float = 1e9/)?.length, 1);
});

// ---------------------------------------------------------------- the Metal rewrite

const MSL = (source, trail = { samples: 4 }, extra = {}) => glslToMsl(source, { name: 'fx', trail, ...extra });

test('Metal: every function that reads the trail, or calls one that does, gets the two arrays and passes them on', () => {
  const { msl } = MSL(`
float lit(float x) { return x * 2.0; }
float near(vec2 p) { return distance(p, isomer_trail[0]) + isomer_trailT[1]; }
float both(vec2 p) { return lit(near(p)) + near(p + vec2(0.1)); }
float fwd(float a);
float fwd(float a) { return a + both(vec2(a)); }
float none() { return 1.0; }
vec4 fx(vec2 uv, float t, float k) { return vec4(fwd(k) + near(uv) + none() + lit(k) + isomer_trail[2].x + isomer_trailT[3], 0.0, 0.0, 1.0); }
`);
  const arrays = 'thread const float2 (&isomer_trail)[4], thread const float (&isomer_trailT)[4]';
  assert.match(msl, new RegExp(`static float fx_near\\(float2 p, ${arrays.replace(/[()[\]&]/g, '\\$&')}\\)`));
  assert.match(msl, new RegExp(`static float fx_both\\(float2 p, ${arrays.replace(/[()[\]&]/g, '\\$&')}\\)`));
  assert.match(msl, new RegExp(`static float fx_fwd\\(float a, ${arrays.replace(/[()[\]&]/g, '\\$&')}\\);`), 'the prototype too');
  assert.match(msl, new RegExp(`static float fx_fwd\\(float a, ${arrays.replace(/[()[\]&]/g, '\\$&')}\\) \\{`));
  assert.match(msl, /static float fx_lit\(float x\) \{/, 'a function that never reads the trail is left alone');
  assert.match(msl, /static float fx_none\(\) \{/);
  assert.match(msl, /fx_near\(p, isomer_trail, isomer_trailT\) \+ isomer_trailT\[1\]|distance\(p, isomer_trail\[0\]\)/);
  assert.match(msl, /return fx_lit\(fx_near\(p, isomer_trail, isomer_trailT\)\) \+ fx_near\(p \+ float2\(0\.1\), isomer_trail, isomer_trailT\);/);
  assert.match(msl, /fx_fwd\(k, isomer_trail, isomer_trailT\) \+ fx_near\(uv, isomer_trail, isomer_trailT\) \+ fx_none\(\) \+ fx_lit\(k\)/);
  assert.doesNotMatch(msl, /fx_lit\((k|float x), /, 'no arrays handed to a function that does not read them');
  assert.doesNotMatch(msl, /fx_none\([^)]/);
  // the entry receives SwiftUI's two float arrays (a device pointer and a count each) and unpacks them into locals
  assert.match(msl, /\[\[ stitchable \]\] half4 fx\(float2 position, half4 color, float2 size, float t,\n\s+device const float \*isomer_trailXY, int isomer_trailXYCount, device const float \*isomer_trailAge, int isomer_trailAgeCount,\n\s+float k\) \{/);
  assert.match(msl, /float2 isomer_trail\[4\];\n    float isomer_trailT\[4\];\n    for \(int isomer_k = 0; isomer_k < 4; isomer_k\+\+\) \{/);
  assert.match(msl, /bool isomer_have = isomer_k < isomer_trailAgeCount && 2 \* isomer_k \+ 1 < isomer_trailXYCount;/);
  assert.match(msl, /: float2\(-1\.0\);/);
  assert.match(msl, /: 1\.0e9;/);
});

test('Metal: a trail function with array parameters or no parameters keeps its other parameters; without a trail nothing is added', () => {
  const { msl } = MSL(`
const vec2 pts[2] = vec2[2](vec2(0.1), vec2(0.9));
float first(vec2 a[2]) { return a[0].x + isomer_trailT[0]; }
float nothing(void) { return isomer_trailT[0]; }
vec4 fx(vec2 uv, float t, float k) { vec2 loc[2] = vec2[2](uv, uv); return vec4(first(pts) + first(loc) + nothing(), 0.0, 0.0, 1.0); }
`);
  // one overload per address space of the array parameter, each with the trail arrays after it
  assert.match(msl, /static float fx_first\(thread const float2 \(&a\)\[2\], thread const float2 \(&isomer_trail\)\[4\], thread const float \(&isomer_trailT\)\[4\]\)/);
  assert.match(msl, /static float fx_first\(constant float2 \(&a\)\[2\], thread const float2 \(&isomer_trail\)\[4\], thread const float \(&isomer_trailT\)\[4\]\)/);
  assert.match(msl, /static float fx_nothing\(thread const float2 \(&isomer_trail\)\[4\], thread const float \(&isomer_trailT\)\[4\]\)/);
  assert.match(msl, /fx_first\(fx_pts, isomer_trail, isomer_trailT\) \+ fx_first\(loc, isomer_trail, isomer_trailT\) \+ fx_nothing\(isomer_trail, isomer_trailT\)/);
  // no trail option: the same source is the old translation (the names are plain identifiers there)
  const plain = glslToMsl('float f(float x) { return x; }\nvec4 fx(vec2 uv, float t, float k) { return vec4(f(k)); }', { name: 'fx' });
  assert.doesNotMatch(plain.msl, /isomer_trail|device const/);
  assert.equal(plain.trail, null);
});

test('Metal: the compiler checks the trail arrays like any other typed value', () => {
  // vec2[] and float[]: swizzles type, an array comparison is refused as for any array
  assert.throws(() => MSL('vec4 fx(vec2 uv, float t, float k) { return vec4(isomer_trail == isomer_trail); }'), /array comparison is not in the v0 subset/);
  assert.throws(() => MSL('vec4 fx(vec2 uv, float t, float k) { int i = 2147483647; return vec4(float(isomer_trailT[i + 1])); }'), /signed integer arithmetic that can overflow/);
  // an unknown helper is still refused: the threading does not make a call legal
  assert.throws(() => MSL('vec4 fx(vec2 uv, float t, float k) { return vec4(isomer_nothing(isomer_trail[0])); }'), /isomer_nothing\(\) is not in the GLSL subset/);
  // the raw argument names are the stitchable signature's
  assert.throws(() => MSL('vec4 fx(vec2 uv, float t, float k) { float isomer_trailXY = 1.0; return vec4(k); }'), /"isomer_trailXY" clashes with the stitchable signature/);
});

// ---------------------------------------------------------------- the fixture, built

function scratch(fn) {
  const root = mkdtempSync(join(tmpdir(), 'isomer-trail-'));
  try { return fn(root); } finally { rmSync(root, { recursive: true, force: true }); }
}

test('fogGlass: builds to web, Swift and Metal in a scratch root, and --check then matches', () => {
  scratch(root => {
    const quiet = console.log, warn = console.error;
    console.log = console.error = () => {};
    try {
      assert.equal(main(['build', FIXTURE], { root }), 0);
      assert.equal(main(['build', '--check', FIXTURE], { root }), 0);
    } finally { console.log = quiet; console.error = warn; }
    const read = p => readFileSync(join(root, p), 'utf8');
    for (const p of ['effects/fogGlass/fogGlass.metal', 'effects/fogGlass/web/fogGlass.js', 'effects/fogGlass/web/trail.js', 'effects/fogGlass/web/index.html',
      'apps/showcase-ios/Sources/Generated/FogGlassView.swift', 'apps/showcase-ios/Sources/Generated/FogGlassView+TestMode.swift']) assert.ok(existsSync(join(root, p)), p);
    assert.equal(read('effects/fogGlass/web/trail.js'), readFileSync(join(REPO_ROOT, TRAIL_JS), 'utf8'), 'the vendored recorder is the one in packages/runtime-web');
  });
});

test('fogGlass: the web runtime declares the uniform arrays, takes the trail as a third argument and exports the recorder', () => {
  const { files } = build(FIXTURE);
  const get = suffix => files.find(f => f.path.endsWith(suffix)).content;
  const runtime = get('/web/fogGlass.js');
  assert.match(runtime, /uniform vec2 isomer_trail\[32\]; uniform float isomer_trailT\[32\];/);
  assert.match(runtime, /import \{ trailArrays, trailFrozen, trailRecord \} from '\.\/trail\.js';/);
  assert.match(runtime, /export \{ trailArrays, trailFrozen, trailRecord \};/);
  assert.match(runtime, /export const TRAIL = \{ samples: 32, fixture: \[\[0\.15,0\.27,0\.1\],/);
  assert.match(runtime, /function render\(t, knobs = \{\}, trail = noTrail\) \{/);
  assert.match(runtime, /gl\.uniform2fv\(u\.isomer_trail, trail\.xy\); gl\.uniform1fv\(u\.isomer_trailT, trail\.age\);/);
  const page = get('/web/index.html');
  assert.match(page, /render\(parseFloat\(q\.get\('t'\)\), knobs, frozen\(parseFloat\(q\.get\('t'\)\)\)\); document\.title = 'ready';/, 'the test page draws the fixture strokes frozen at t');
  assert.match(page, /window\.__isomer = \{ render: \(t, k = knobs\) => \{ render\(t, k, frozen\(t\)\); return true; \}/);
  assert.match(page, /trailRecord\(buf, TRAIL\.samples,/, 'the live page records the pointer on the canvas');
  assert.match(page, /touchAction = 'none'/);
  // the shader module is the same text the Metal is made from, helper included
  assert.match(get('/web/fogGlass.glsl.js'), /isomer_trailFieldScaled/);
  const item = JSON.parse(get('registry-item.json'));
  assert.deepEqual(item.files.map(f => f.path), ['effects/fogGlass/web/fogGlass.js', 'effects/fogGlass/web/fogGlass.glsl.js', 'effects/fogGlass/web/trail.js']);
  assert.deepEqual(item.isomer.platforms.ios.files.map(f => f.path), [
    'apps/showcase-ios/Sources/Generated/FogGlassView.swift', 'effects/fogGlass/fogGlass.metal', LIVE_SWIFT, TRAIL_SWIFT,
  ]);
  assert.equal(item.isomer.platforms.ios.files[3].content, swiftSource(TRAIL_SWIFT));
  assert.doesNotMatch(swiftSource(TRAIL_SWIFT), /\bTestMode\b/, 'registry/build.mjs refuses a shipped Swift file naming TestMode');
  assert.deepEqual(item.isomer.live, { trail: { samples: 32 } });
});

test('fogGlass: the same fixture trail reaches the page and the iOS shim; without a trail the old files are unchanged', () => {
  const { files, spec } = build(FIXTURE);
  const shim = files.find(f => f.path.endsWith('FogGlassView+TestMode.swift')).content;
  const web = files.find(f => f.path.endsWith('/web/fogGlass.js')).content;
  for (const [x, y, t] of spec.fixture.trail) {
    assert.ok(shim.includes(`SIMD3<Float>(${x}, ${y}, ${t})`), `${x}, ${y}, ${t} in the Swift shim`);
    assert.ok(web.includes(`[${x},${y},${t}]`), `${x}, ${y}, ${t} in the web runtime`);
  }
  // a plain spec has no trail text anywhere
  const live = build(join(REPO_ROOT, 'packages/compiler/test/fixtures/liveCard.yaml'));
  for (const f of live.files) if (typeof f.content === 'string') assert.doesNotMatch(f.content, /isomer_trail|IsomerTrail|trailRecord/, f.path);
});

function golden(name, actual) {
  const path = join(GOLDEN, name);
  if (process.env.UPDATE_GOLDEN) { mkdirSync(GOLDEN, { recursive: true }); writeFileSync(path, actual); }
  assert.equal(actual, readFileSync(path, 'utf8'), `${name} differs from test/fixtures/fogGlass/${name} (UPDATE_GOLDEN=1 to accept)`);
}

test('fogGlass: emitted SwiftUI view, shim, Metal and React component match the expected text', () => {
  const { spec, files } = build(FIXTURE);
  const get = suffix => files.find(f => f.path.endsWith(suffix)).content;
  golden('FogGlassView.swift', get('/FogGlassView.swift'));
  golden('FogGlassView+TestMode.swift', get('/FogGlassView+TestMode.swift'));
  golden('fogGlass.metal', get('/fogGlass.metal'));
  golden('FogGlass.tsx', component(spec.name, defaultsOf(spec), { live: spec.live, poster: spec.poster, redraw: spec.redraw }));
});

test('fogGlass: the SwiftUI view freezes the strokes in test mode and records them only in the live branch', () => {
  const swift = build(FIXTURE).files.find(f => f.path.endsWith('/FogGlassView.swift')).content;
  assert.match(swift, /if let t \{\n            render\(t, IsomerTrail\.frozen\(trail, at: t, count: 32\)\)\n/);
  assert.match(swift, /else if reduceMotion \{\n            render\(0\.0, IsomerTrail\.frozen\(trail, at: 0\.0, count: 32\)\)/);
  assert.match(swift, /render\(Float\(context\.date\.timeIntervalSince\(start\)\), strokes\.arrays\(at: context\.date\)\)/);
  assert.match(swift, /@StateObject private var strokes = IsomerTrailRecorder\(samples: 32\)/);
  assert.match(swift, /\.floatArray\(pointerTrail\.xy\), \.floatArray\(pointerTrail\.age\)/);
  assert.match(swift, /including: liveOn \? \.all : \.none/);
  assert.match(swift, /if case \.active\(let location\) = phase, liveOn \{\n\s+live\.hover\(location, in: geo\.size\)\n\s+strokes\.record\(location, in: geo\.size, at: Date\(\)\)/);
  assert.match(swift, /trail: \[SIMD3<Float>\] = \[\],\n\s+liveInputs: Bool = true\) \{/);
  assert.doesNotMatch(swift, /TestMode|Timer|DispatchQueue/);
});

// ---------------------------------------------------------------- Chromium

const requireReact = createRequire(new URL('../../react/package.json', import.meta.url));
const { chromium } = requireReact('playwright');
const { build: bundle } = requireReact('esbuild');
const GL_FLAGS = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };

// serve a built root's effects/ folder
async function serve(t, root) {
  const base = join(root, 'effects');
  const server = createServer((req, res) => {
    const f = join(base, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!f.startsWith(base) || !existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  closeAtEnd.server(t, server);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

function builtRoot(t) {
  const root = mkdtempSync(join(tmpdir(), 'isomer-trail-web-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const quiet = console.log, warn = console.error;
  console.log = console.error = () => {};
  try { assert.equal(main(['build', FIXTURE], { root }), 0); } finally { console.log = quiet; console.error = warn; }
  return root;
}

test('browser: the test page draws the fixture strokes frozen at t, and the wipe fades and goes', { timeout: 90000 }, async t => {
  const url = await serve(t, builtRoot(t));
  const browser = await chromium.launch({ args: GL_FLAGS });
  closeAtEnd.browser(t, browser);
  const page = await browser.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${url}/fogGlass/web/index.html?t=0`);
  await page.waitForFunction(() => document.title === 'ready');
  // the colour at a point of the view (0..1, y up), read back from the preserved drawing buffer
  const at = (x, y) => page.evaluate(([x, y]) => {
    const c = document.getElementById('c'), gl = c.getContext('webgl2');
    const px = new Uint8Array(4);
    gl.readPixels(Math.round(x * (c.width - 1)), Math.round(y * (c.height - 1)), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return [...px];
  }, [x, y]);
  const frame = async time => { await page.evaluate(time => window.__isomer.render(time), time); };
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const onStroke = [0.5269, 0.4818], sample4 = [0.4192, 0.4713], far = [0.9, 0.1], beyondEnd = [0.85, 0.82], offStroke = [0.5269, 0.6318];
  const oldest = [0.15, 0.27], newest = [0.85, 0.69];
  const probes = [onStroke, sample4, far, beyondEnd, offStroke, oldest, newest];

  // the fog over each probe point (it has a gradient): the frame at t = 0, before any stroke
  await frame(0);
  const fog = new Map();
  for (const p of probes) fog.set(p, await at(...p));
  const fogged = async (p, what) => assert.ok(distance(await at(...p), fog.get(p)) < 4, what);
  const wiped = async (p, what, by = 40) => assert.ok(distance(await at(...p), fog.get(p)) > by, what);
  await fogged(onStroke, 't = 0: no stroke has happened, the glass is fogged everywhere');
  await frame(0.4);
  await wiped(sample4, 't = 0.4: the sample at 0.4 is wiped clean (the sea shows)', 80);
  await fogged(onStroke, 't = 0.4: the stroke has not reached 0.52 yet');
  await frame(1);
  await wiped(onStroke, 't = 1: the stroke has passed');
  const through = await at(...onStroke);
  await fogged(far, 'far from the stroke stays fogged');
  await fogged(beyondEnd, 'and so does the glass beyond the last sample');
  await fogged(offStroke, 'a spot 0.15 of the height (131 pt) off the stroke is fogged: the brush is 30 pt');
  // the oldest sample (0.1 s) has regrown more than the newest (0.88 s) at t = 2.5
  await frame(2.5);
  const gap = async p => distance(await at(...p), fog.get(p));
  const old = await gap(oldest), fresh = await gap(newest);
  assert.ok(fresh > old, `older strokes fade first: newest ${fresh.toFixed(1)}, oldest ${old.toFixed(1)}`);
  await frame(4);
  await fogged(onStroke, 't = 4: every sample is older than regrow (3 s): fogged again');
  // frozen means a pure function of t: the same t gives the same pixels
  await frame(1);
  assert.deepEqual(await at(...onStroke), through);
  assert.deepEqual(errors, []);
});

test('browser: the live page records the pointer on the canvas and wipes where it went, at most 32 positions', { timeout: 90000 }, async t => {
  const url = await serve(t, builtRoot(t));
  const browser = await chromium.launch({ args: GL_FLAGS });
  closeAtEnd.browser(t, browser);
  const page = await browser.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${url}/fogGlass/web/index.html?capture`);
  await page.waitForTimeout(300);
  const at = (x, y) => page.evaluate(([x, y]) => {
    const c = document.getElementById('c'), gl = c.getContext('webgl2');
    const px = new Uint8Array(4);
    gl.readPixels(Math.round(x * (c.width - 1)), Math.round(y * (c.height - 1)), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return [...px];
  }, [x, y]);
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const probes = { along: [140 / 402, 1 - 600 / 874], farRight: [0.9, 0.1], farTop: [0.9, 0.9] };
  const fog = {};
  for (const [name, p] of Object.entries(probes)) fog[name] = await at(...p);
  // a diagonal drag from (80, 700) to (200, 500) in CSS pixels, y down; wait a frame after the last move
  await page.mouse.move(80, 700);
  for (let s = 1; s <= 10; s++) { await page.mouse.move(80 + 12 * s, 700 - 20 * s); await page.waitForTimeout(30); }
  await page.waitForTimeout(100);
  const along = await at(...probes.along);
  assert.ok(distance(along, fog.along) > 40, `wiped where the pointer went: ${along} vs fog ${fog.along}`);
  assert.ok(distance(await at(...probes.farRight), fog.farRight) < 4, 'and nowhere else');
  assert.ok(distance(await at(...probes.farTop), fog.farTop) < 4);
  assert.deepEqual(errors, []);
});

// the generated component with a stub runtime that records what it is handed
const STUB = defaults => `export const DEFAULTS = ${JSON.stringify(defaults)};
export function mount() {
  window.__frames = 0;
  const render = (t, k, trail) => { window.__last = { t, k: { ...k }, trail: trail && { xy: Array.from(trail.xy), age: Array.from(trail.age) } }; window.__frames++; };
  render.dispose = () => {};
  return render;
}`;

async function reactApp(t, name, facts, defaults, body, extraCss = '') {
  const bundled = await bundle({
    stdin: {
      contents: `${component(name, defaults, facts)}
import { createRoot } from 'react-dom/client';
const q = new URLSearchParams(location.search);
const props = {};
if (q.has('t')) props.time = Number(q.get('t'));
if (q.has('off')) props.live = false;
createRoot(document.getElementById('root')).render(${body});
`,
      resolveDir: join(REPO_ROOT, 'packages/react/src'), loader: 'tsx',
    },
    bundle: true, write: false, format: 'esm', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [{
      name: 'stub-runtime',
      setup(b) {
        b.onResolve({ filter: new RegExp(`runtimes/${name}/${name}\\.js$`) }, () => ({ path: '/runtime.js', namespace: 'stub' }));
        b.onLoad({ filter: /^\/runtime\.js$/, namespace: 'stub' }, () => ({ contents: STUB(defaults), loader: 'js' }));
      },
    }],
  });
  const js = bundled.outputFiles[0].text;
  const server = createServer((req, res) => {
    if (new URL(req.url, 'http://x').pathname === '/app.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(js); }
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(`<body style="margin:0"><style>${extraCss}</style><div id="root"></div><script type="module" src="/app.js"></script></body>`);
  });
  closeAtEnd.server(t, server);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

test('browser: the React component records the pointer into the third render argument; test mode and live={false} pass none', { timeout: 90000 }, async t => {
  const spec = validateSpec(raw());
  const url = await reactApp(t, 'fogGlass', { live: spec.live, poster: spec.poster, redraw: spec.redraw }, defaultsOf(spec),
    `<div style={{ position: 'absolute', left: 100, top: 100, width: 400, height: 400 }}><FogGlass {...props} /></div>`);
  const browser = await chromium.launch();
  closeAtEnd.browser(t, browser);
  const page = await browser.newPage({ viewport: { width: 600, height: 600 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const last = () => page.evaluate(() => window.__last);

  await page.goto(`${url}/`);
  await page.waitForFunction(() => window.__last);
  let r = await last();
  assert.equal(r.trail.xy.length, 64);
  assert.equal(r.trail.age.length, 32);
  assert.ok(r.trail.age.every(a => a === 1e9) && r.trail.xy.every(v => v === -1), 'nothing recorded yet: every slot is padding');
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('canvas')).touchAction), 'none', 'a wipe surface keeps the page from scrolling under the finger');

  // a drag across the canvas (CSS px 100..500 x 100..500): positions are 0..1 of the canvas, y up
  await page.mouse.move(150, 450);
  for (let i = 1; i <= 6; i++) { await page.mouse.move(150 + 50 * i, 450 - 50 * i); await page.waitForTimeout(40); }
  await page.waitForTimeout(100);
  r = await last();
  const newest = [r.trail.xy[0], r.trail.xy[1]];
  assert.ok(Math.abs(newest[0] - (450 - 100) / 400) < 1e-6 && Math.abs(newest[1] - (1 - (150 - 100) / 400)) < 1e-6, `newest = the last position: ${newest}`);
  const kept = r.trail.age.filter(a => a < 1e8).length;
  assert.ok(kept >= 5 && kept <= 7, `about one sample per move: ${kept}`);
  assert.ok(r.trail.age[0] < r.trail.age[1] && r.trail.age[1] < r.trail.age[2], 'newest first, ages increasing');
  assert.ok(r.trail.age[0] < 0.5, 'ages are seconds');
  // 100 more moves a millisecond apart: the 16 ms rule keeps a handful, never more than 32 slots
  for (let i = 0; i < 100; i++) await page.mouse.move(200 + (i % 50) * 4, 200 + (i % 7) * 20);
  r = await last();
  assert.equal(r.trail.age.length, 32);
  // outside the canvas nothing is recorded
  await page.mouse.move(20, 20);
  await page.waitForTimeout(60);
  const outside = (await last()).trail.xy.slice(0, 2);
  await page.mouse.move(30, 30); await page.waitForTimeout(60);
  assert.deepEqual((await last()).trail.xy.slice(0, 2), outside, 'moves outside the canvas record nothing');

  // test mode (a fixed time) and live={false}: the runtime gets no trail, the plain knobs
  for (const query of ['?t=1', '?off']) {
    await page.goto(`${url}/${query}`);
    await page.waitForFunction(() => window.__last);
    await page.mouse.move(250, 250); await page.waitForTimeout(60);
    await page.mouse.move(320, 330); await page.waitForTimeout(60);
    r = await last();
    assert.equal(r.trail, undefined, `${query}: no trail`);
    assert.deepEqual(r.k, defaultsOf(spec), `${query}: exactly the knobs`);
  }
  assert.deepEqual(errors, []);
});

// The generated Metal, compiled as C++ against a stand-in header (test/fixtures/metal-shim.h) and run on the CPU:
// it must draw what the web draws. This is not Metal (the Mac compiles that), but it proves the translation is
// well-formed C++ and that the two arrays reach every function that reads them with the right values.
const cxx = () => ['c++', 'g++', 'clang++'].find(bin => spawnSync(bin, ['--version'], { stdio: 'ignore' }).status === 0);

test('browser: the Metal translation, compiled as C++, draws the same frames as the web at several times', { timeout: 180000 }, async t => {
  const bin = cxx();
  if (!bin) return t.skip('no C++ compiler on PATH: this check runs where there is one');
  const { spec, files } = build(FIXTURE);
  const metal = files.find(f => f.path.endsWith('/fogGlass.metal')).content.replace(/^#include .*\n/gm, '').replace('using namespace metal;', '');
  const W = 402, H = 874;
  const probes = [];
  for (let gy = 0; gy < 12; gy++) for (let gx = 0; gx < 8; gx++) probes.push([(gx + 0.5) / 8, (gy + 0.5) / 12]);
  probes.push([0.5269, 0.4818], [0.4192, 0.4713], [0.15, 0.27], [0.85, 0.69]);
  const dir = mkdtempSync(join(tmpdir(), 'isomer-trail-cxx-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const hex = h => [1, 3, 5].map(i => `${parseInt(h.slice(i, i + 2), 16)}.0f / 255`).join(', ');
  const k = Object.fromEntries(spec.knobs.map(x => [x.name, x.default]));
  writeFileSync(join(dir, 'shader.cpp'), `#include "metal-shim.h"
#include <cstdio>
${metal}
int main() {
  float t; float xy[64]; float age[32];
  if (std::scanf("%f", &t) != 1) return 1;
  for (float& v : xy) if (std::scanf("%f", &v) != 1) return 1;
  for (float& v : age) if (std::scanf("%f", &v) != 1) return 1;
  float probes[][2] = {${probes.map(p => `{${p[0]}f, ${p[1]}f}`).join(', ')}};
  for (auto& p : probes) {
    float2 size(${W}.0f, ${H}.0f);
    float2 position(std::floor(p[0] * ${W}.0f) + 0.5f, ${H}.0f - (std::floor(p[1] * ${H}.0f) + 0.5f));
    half4 c = fogGlass(position, half4(), size, t, xy, 64, age, 32, float3(${hex(k.fog)}), float3(${hex(k.sea)}), ${k.brush}.0f, ${k.regrow}.0f);
    std::printf("%.6f %.6f %.6f\\n", c.x, c.y, c.z);
  }
}
`);
  const compiled = spawnSync(bin, ['-std=c++17', '-O1', `-I${join(REPO_ROOT, 'packages/compiler/test/fixtures')}`, join(dir, 'shader.cpp'), '-o', join(dir, 'shader')], { encoding: 'utf8' });
  assert.equal(compiled.status, 0, `the generated Metal is not well-formed C++:\n${compiled.stderr.slice(0, 2000)}`);

  const url = await serve(t, builtRoot(t));
  const browser = await chromium.launch({ args: GL_FLAGS });
  closeAtEnd.browser(t, browser);
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.goto(`${url}/fogGlass/web/index.html?t=0`);
  await page.waitForFunction(() => document.title === 'ready');
  let worst = 0, lit = 0;
  for (const time of [0, 0.4, 1, 2.5, 4]) {
    const { xy, age } = trailFrozen(spec.fixture.trail, spec.live.trail.samples, time);
    const run = spawnSync(join(dir, 'shader'), { input: [time, ...xy, ...age].join(' '), encoding: 'utf8' });
    assert.equal(run.status, 0);
    const cpu = run.stdout.trim().split('\n').map(l => l.split(' ').map(Number));
    const web = await page.evaluate(([time, probes]) => {
      window.__isomer.render(time);
      const c = document.getElementById('c'), gl = c.getContext('webgl2'), px = new Uint8Array(4);
      return probes.map(([x, y]) => { gl.readPixels(Math.floor(x * c.width), Math.floor(y * c.height), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [...px].slice(0, 3).map(v => v / 255); });
    }, [time, probes]);
    probes.forEach((p, i) => {
      for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(web[i][c] - cpu[i][c]) * 255);
      if (Math.hypot(...cpu[i].map((v, c) => v - cpu[0][c])) > 0.2) lit++;
    });
  }
  assert.ok(worst < 1.5, `web and the C++ translation differ by ${worst.toFixed(2)} / 255 at most (8-bit read-back is 0.5)`);
  assert.ok(lit > 10, `the frames are not all fog (${lit} lit probes), so the comparison means something`);
});
