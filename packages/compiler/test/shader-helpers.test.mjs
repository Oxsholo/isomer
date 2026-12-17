import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { main } from '../bin/isomer.mjs';
import { build } from '../src/build.mjs';
import { validateSpec } from '../src/spec.mjs';
import { SPRING_HELPER } from '../src/shader-helpers.mjs';
import { glslToMsl, tokenize } from '../src/glsl-to-msl.mjs';
import { springValue } from '../../runtime-web/spring.js';

const FIXTURE = fileURLToPath(new URL('./fixtures/springSurface.yaml', import.meta.url));
const rawSpec = () => parse(readFileSync(FIXTURE, 'utf8'));
const tokens = s => tokenize(s).filter(t => t.type !== 'ws' && t.type !== 'comment').map(t => t.text);

// Evaluate the emitted scalar shader body, without a second hand-written spring implementation.
// This checks the formula in double precision; the browser test separately reports actual GLSL math.
function scalarFunction(src) {
  const start = src.indexOf('{'), end = src.lastIndexOf('}');
  const body = src.slice(start + 1, end).replace(/\bhighp\s+/g, '').replace(/\bfloat\b/g, 'let');
  return Function('t', 'stiffness', 'dampingRatio', 'sqrt', 'exp', 'abs', 'sin', 'cos', 'isinf', body);
}
const evaluate = (fn, t, k, z) => fn(t, k, z, Math.sqrt, Math.exp, Math.abs, Math.sin, Math.cos, x => Math.abs(x) === Infinity);

test('shader spring: GLSL and rewritten Metal agree with spring.js at 200 times per regime within 1e-6', () => {
  const metal = glslToMsl(SPRING_HELPER + 'vec4 probe(vec2 uv, float t) { return vec4(isomer_spring(t, 220.0, 0.5)); }', { name: 'probe' }).msl;
  const helper = metal.slice(0, metal.indexOf('[[ stitchable ]]'));
  const functions = [scalarFunction(SPRING_HELPER), scalarFunction(helper)];
  let maxError = 0;
  for (const dampingRatio of [0.5, 1, 2.5]) for (const stiffness of [1, 220, 600]) {
    for (let i = 0; i < 200; i++) {
      const t = i * 4 / 199;
      const expected = springValue({ stiffness, dampingRatio }, 0, 1, 0, t).value;
      for (const fn of functions) {
        const error = Math.abs(evaluate(fn, t, stiffness, dampingRatio) - expected);
        maxError = Math.max(maxError, error);
        assert.ok(error <= 1e-6, `k=${stiffness}, z=${dampingRatio}, t=${t}: error ${error}`);
      }
    }
  }
  console.log(`shader spring scalar parity: 200 times x 3 regimes x 3 stiffnesses, GLSL + Metal, max error ${maxError}`);
});

test('shader spring keeps the runtime critical tolerance, zero-time and rest guards, and stable slow root', () => {
  const fn = scalarFunction(SPRING_HELPER);
  for (const dampingRatio of [0, 0.5, 1 - 5e-10, 1, 1 + 5e-10, 2.5, 1e6]) {
    for (const t of [-1, 0, 0.01, 1, 1000, 1e12, Infinity]) {
      const expected = springValue({ stiffness: 220, dampingRatio }, 0, 1, 0, t).value;
      assert.ok(Math.abs(evaluate(fn, t, 220, dampingRatio) - expected) <= 1e-6, `z=${dampingRatio}, t=${t}`);
    }
  }
});

test('the opted-in helper survives the rewriter: highp GLSL, static prefixed float Metal, same body tokens', () => {
  const { files } = build(FIXTURE);
  const get = suffix => files.find(f => f.path.endsWith(suffix)).content;
  const glsl = get('/springSurface.glsl');
  const metal = get('/springSurface.metal');
  assert.match(glsl, /highp float isomer_spring\(highp float t, highp float stiffness, highp float dampingRatio\)/);
  assert.equal((glsl.match(/float isomer_spring\(/g) ?? []).length, 1);
  assert.match(metal, /static float springSurface_isomer_spring\(float t, float stiffness, float dampingRatio\)/);
  assert.match(metal, /float progress = springSurface_isomer_spring\(t, stiffness, dampingRatio\)/);
  assert.doesNotMatch(metal, /\bhighp\b|\bhalf\b/);
  const mslHelper = metal.slice(metal.indexOf('static float'), metal.indexOf('[[ stitchable ]]'));
  assert.deepEqual(tokens(mslHelper).slice(1).map(t => t === 'springSurface_isomer_spring' ? 'isomer_spring' : t), tokens(SPRING_HELPER).filter(t => t !== 'highp'));
  // The same injected source is in the readable body and the runtime module.
  const moduleBody = JSON.parse(get('/springSurface.glsl.js').split('export default ')[1].slice(0, -2));
  assert.equal(moduleBody, glsl.slice(glsl.indexOf('\n') + 1));
});

test('compiler fixture: build then --check covers injected text in an isolated output root', t => {
  const root = mkdtempSync(join(tmpdir(), 'isomer-helper-check-'));
  const output = [];
  for (const method of ['log', 'error']) t.mock.method(console, method, s => output.push(s));
  try {
    assert.equal(main(['build', FIXTURE], { root }), 0);
    assert.equal(main(['build', '--check', FIXTURE], { root }), 0);
    const glsl = join(root, 'effects/springSurface/springSurface.glsl');
    writeFileSync(glsl, readFileSync(glsl, 'utf8').replace('1e-9', '1e-6'));
    assert.equal(main(['build', '--check', FIXTURE], { root }), 1);
    assert.ok(output.some(s => s.includes('all 12 files match')));
    assert.ok(output.some(s => s.includes('differs  effects/springSurface/springSurface.glsl')));
  } finally { rmSync(root, { recursive: true, force: true }); }
  t.mock.restoreAll();
  console.log('springSurface fixture build --check: all 12 files match; changed helper text detected');
});

test('shader.helpers is opt-in, rejects unsupported and repeated helpers, and prevents duplicate definitions', () => {
  const raw = rawSpec();
  for (const helpers of ['spring', null, ['unknown'], ['spring', 'spring'], [1]]) {
    assert.throws(() => validateSpec({ ...raw, shader: { ...raw.shader, helpers } }), /shader.helpers/);
  }
  const noHelpers = { ...raw, shader: { ...raw.shader, helpers: [] } };
  const spec = validateSpec(noHelpers);
  assert.throws(() => glslToMsl(spec.source, { name: spec.name }), /isomer_spring\(\) is not in the GLSL subset/);
  assert.throws(() => glslToMsl(SPRING_HELPER + SPRING_HELPER + raw.shader.source, { name: raw.name }), /isomer_spring is declared twice/);
});

test('injected helpers preserve error locations in the original YAML source', () => {
  const root = mkdtempSync(join(tmpdir(), 'isomer-helper-error-'));
  try {
    const text = readFileSync(FIXTURE, 'utf8').replace('float progress = isomer_spring(t, stiffness, dampingRatio);', 'float progress = fract(sin(t) * 9.0);');
    const path = join(root, 'springSurface.yaml');
    writeFileSync(path, text);
    const line = text.split('\n').findIndex(l => l.includes('fract(sin')) + 1;
    assert.throws(() => build(path), e => e.message.includes(`springSurface.yaml:${line}) fract(sin(...)) hash`));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
