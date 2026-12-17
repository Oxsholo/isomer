// The build fails on maths the shading language leaves undefined, unless the analysis proves it safe or a person
// marked the line with a reason. Level's black water on real graphics cards was pow() of a negative base.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glslToMsl } from '../src/glsl-to-msl.mjs';

const fx = (body) => `vec4 eff(vec2 uv, float t, float k) {\n${body}\n  return vec4(0.0);\n}`;
const fatal = (body) => glslToMsl(fx(body), { name: 'eff' }).warnings.filter((w) => w.fatal).map((w) => w.message);

test('pow, sqrt, log, inversesqrt and atan(y, x) of a value that may be out of their domain fail', () => {
  for (const body of ['float a = pow(uv.x - 0.5, 2.0);', 'float a = sqrt(k);', 'float a = log(uv.x);', 'float a = log2(k);',
    'float a = inversesqrt(uv.y);', 'float a = atan(uv.y - 0.5, uv.x - 0.5);']) {
    assert.equal(fatal(body).length, 1, body);
  }
  assert.match(fatal('float a = pow(uv.x - 0.5, 2.0);')[0], /pow\(\) of a base that may be negative is undefined: "pow\(uv\.x - 0\.5, 2\.0\)"/);
});

test('what the analysis can prove passes: squares, clamps, abs, max, exp, a constant offset', () => {
  for (const body of ['float x = uv.x - 0.5; float a = x * x;', 'float a = pow(clamp(k, 0.0, 1.0), 2.2);',
    'float NV = clamp(k, 0.0, 1.0); float a = pow(1.0 - NV, 5.0);', 'float a = pow(abs(k), 1.5);', 'float a = sqrt(max(k, 0.0));',
    'float a = sqrt(k * k + 0.02);', 'vec2 d = uv - 0.5; float a = sqrt(dot(d, d));', 'float a = log(exp(k) + 1.0);',
    'float a = atan(uv.y - 0.5, 1.0);', 'float a = pow(abs(k) / max(k, 0.001), 4.0);']) {
    assert.deepEqual(fatal(body), [], body);
  }
});

test('a person can mark the line of a call, with a reason; the mark covers that one call and nothing else', () => {
  assert.deepEqual(fatal('float a = sqrt(k); // isomer: checked k is a stiffness, always positive'), []);
  // the reason is always required, even where the call needed no mark
  assert.match(fatal('float a = sqrt(k); // isomer: checked').join('\n'), /needs the reason/);
  assert.match(fatal('float a = sqrt(1.0); // isomer: checked').join('\n'), /needs the reason/);
  // the line above is not covered: a mark sits on the line of its call
  const above = fatal('// isomer: checked k is a stiffness, always positive\nfloat a = sqrt(k);');
  assert.equal(above.length, 2, above.join('\n'));
  assert.match(above.join('\n'), /sqrt\(\) of a value that may be negative/);
  assert.match(above.join('\n'), /has no call or division on its line that needs it/);
  // never the next line
  const next = fatal('float a = sqrt(k); // isomer: checked k is positive here\nfloat b = log(-1.0);');
  assert.equal(next.length, 1, next.join('\n'));
  assert.match(next[0], /log\(\) of a value that may be zero or negative is undefined: "log\(-1\.0\)"/);
  // two calls on one marked line: split the line
  const two = fatal('float a = sqrt(k) + log(k); // isomer: checked k is a stiffness, always positive');
  assert.equal(two.length, 1, two.join('\n'));
  assert.match(two[0], /this line has 2 that need it: "sqrt\(k\)", "log\(k\)"\. Split the line/);
  // a mark on a line with nothing needing it is stale
  assert.match(fatal('float a = sqrt(1.0); // isomer: checked one is positive, always').join('\n'), /has no call or division on its line that needs it/);
  // a safe call next to the one marked call is fine
  assert.deepEqual(fatal('float a = sqrt(k) + sqrt(4.0); // isomer: checked k is a stiffness, always positive'), []);
});

test('a mark outside every function is stale too', () => {
  const src = `// isomer: checked nothing on this line needs it\n${fx('float a = 1.0;')}`;
  const w = glslToMsl(src, { name: 'eff' }).warnings.filter((x) => x.fatal).map((x) => x.message);
  assert.match(w.join('\n'), /has no call or division on its line that needs it/);
});

test('a matrix times itself is not a square', () => {
  for (const body of ['mat2 m = mat2(0.0, 1.0, -1.0, 0.0); float bad = sqrt(float(m * m));',
    'mat2 m = mat2(0.0, 1.0, -1.0, 0.0); vec2 bad = sqrt(vec2(m * m));',
    'mat2 m = mat2(0.0, 1.0, -1.0, 0.0); float bad = sqrt((m * m)[0][0]);']) {
    assert.equal(fatal(body).length, 1, body);
  }
  // a float or a float vector times itself still is
  assert.deepEqual(fatal('float x = uv.x - 0.5; float a = sqrt(x * x);'), []);
  assert.deepEqual(fatal('vec2 v = uv - 0.5; vec2 a = sqrt(v * v);'), []);
});

test('ranges hold for 32-bit floats: what underflows may be zero, what overflows is unbounded', () => {
  for (const body of ['float a = log(exp(-200.0));', 'float a = inversesqrt(exp2(-200.0));', 'float a = log(1e-50);',
    'float a = log(1e-30 * 1e-30);', 'float x = 1e-30; float a = log(x * x);', 'float a = atan(exp(-200.0), 0.0);',
    'float a = log(1.0 / 1e39);', 'float a = log(1.0 / exp(100.0));', 'float a = log(exp(-80.0));',
    'float a = log(clamp(k, 1e-35, 1.0));', 'float a = sqrt(1.0 / (1.0 / exp(100.0)) - 1.0);']) {
    // at least the call; a divisor that overflows (1e39, exp(100.0)) is a finding of its own as well
    assert.ok(fatal(body).length >= 1, body);
  }
  assert.match(fatal('float a = log(1.0 / exp(100.0));').join('\n'), /a division by "exp\(100\.0\)", which is not proved non-zero/);
  // values that stay at or above the floor (2^-100) still pass
  for (const body of ['float a = log(max(k, 1e-6));', 'float a = log(exp(-20.0));', 'float a = inversesqrt(max(k, 1e-12));',
    'float a = log(1e-20 * 1e-8);']) {
    assert.deepEqual(fatal(body), [], body);
  }
});

test('an overflow or a division by a range holding zero proves nothing downstream, through min, max, clamp, abs and mix', () => {
  for (const body of ['float x = exp(100.0); float a = log(max(x - x, 1.0));',
    'float x = exp(100.0); float a = sqrt(min(x - x, 0.0) + 1.0);',
    'float x = exp(100.0); float a = sqrt(clamp(x - x, 0.0, 1.0));',
    'float x = exp(100.0); float a = sqrt(abs(x - x));',
    'float x = exp(100.0); float a = sqrt(mix(0.0, 1.0, clamp(x - x, 0.0, 1.0)));',
    'float x = 1e39; float a = log(max(x * 0.0, 1.0));',
    'float y = uv.x - 0.5; float a = sqrt(max(1.0 / y, 0.0));',
    'float y = uv.x; y /= uv.y - 0.5; float a = log(max(y, 1.0));',
    'float x = exp(100.0); float y = 0.0; for (int i = 0; i < 4; i++) { y = x - x; } float a = sqrt(clamp(y, 0.0, 1.0));']) {
    const w = fatal(body);
    assert.ok(w.length >= 1, body);
    assert.match(w.join('\n'), /may be infinite or not-a-number|not proved non-zero/, body);
  }
  // a person can mark the division the value came from; then the result is only unknown
  assert.deepEqual(fatal('float y = uv.x - 0.5; float z = 1.0 / y; // isomer: checked y is never zero at the pixels drawn\nfloat a = sqrt(max(z, 0.0));'), []);
  // a test on the same variable narrows it: the division in the chosen branch is by a value at least 0.001
  assert.deepEqual(fatal('float d = uv.x; float z = d > 0.001 ? 1.0 / d : 0.0; float a = sqrt(max(z, 0.0));'), []);
});

test('a mark reason must be words: at least three with letters, not punctuation', () => {
  for (const mark of ['........', '- - - - -', 'k > 0', '1 2 3 4']) {
    assert.match(fatal(`float a = sqrt(k); // isomer: checked ${mark}`).join('\n'), /needs the reason the value is safe, at least 3 words/, mark);
  }
  assert.deepEqual(fatal('float a = sqrt(k); // isomer: checked k is a positive stiffness'), []);
});

test('a mark must be a // comment on the line of the call; a block comment marks nothing', () => {
  const below = fatal('float a = sqrt(k); /*\n isomer: checked k is a positive stiffness */');
  assert.match(below.join('\n'), /must be a \/\/ comment on the line of the call/);
  assert.match(below.join('\n'), /sqrt\(\) of a value that may be negative/);
  const same = fatal('float a = sqrt(k); /* isomer: checked k is a positive stiffness */');
  assert.match(same.join('\n'), /must be a \/\/ comment/);
  assert.match(same.join('\n'), /sqrt\(\) of a value that may be negative/);
});

test('a condition must not change a variable: =, op=, ++ and -- inside ?:, if, for, while and do are build errors', () => {
  const refuse = (body) => assert.throws(() => fatal(body), /a condition must not change a variable/, body);
  refuse('float d = uv.x; float a = (d > 0.001 && (d = 0.0) == 0.0) ? log(d) : 0.0;');
  refuse('float d = 0.5; float a = (d > 0.001 && --d < 0.0) ? log(d) : 0.0;');
  refuse('float d = uv.x; float a = 0.0; if ((d += 1.0) > 0.5) a = log(d);');
  refuse('float d = uv.x; float a = 0.0; while (d++ < 2.0) a += 1.0;');
  refuse('float d = uv.x; float a = 0.0; for (int i = 0; (d -= 0.1) > 0.0; i++) a += 1.0;');
  refuse('float d = uv.x; float a = 0.0; do { a += 1.0; } while ((d *= 0.5) > 0.1);');
  // a narrowing ends when the branch writes the variable
  assert.match(fatal('float d = uv.x; float a = 0.0; if (d > 0.001) { d = d - 1.0; a = log(d); }').join('\n'), /log\(\) of a value that may be zero or negative/);
  assert.deepEqual(fatal('float d = uv.x; float a = 0.0; if (d > 0.001) { a = log(d); }'), []);
});

test('unsafe values stay unsafe through every built-in and constructor; an unknown divisor is a site', () => {
  for (const body of ['float x = pow(1e20, 2.0); float a = log(max(x - x, 1.0));',
    'float x = length(vec2(3e38)); float a = log(max(x - x, 1.0));',
    'float x = exp(100.0); mat2 m = mat2(x); float y = m[0][0]; float a = log(max(y - y, 1.0));',
    'float x = exp(100.0); vec2 v = vec2(x, 1.0); float a = log(max(v.x - v.x, 1.0));',
    'float x = dot(vec2(3e38), vec2(3e38)); float a = log(max(x - x, 1.0));']) {
    const w = fatal(body);
    assert.ok(w.length >= 1, body);
    assert.match(w.join('\n'), /may be infinite or not-a-number/, body);
  }
  // 1.0 / k with k unknown: a division that is not proved non-zero fails the build on its own
  assert.match(fatal('float x = 1.0 / k;').join('\n'), /a division by "k", which is not proved non-zero/);
  assert.match(fatal('float x = uv.x; x /= k;').join('\n'), /a division by "k", which is not proved non-zero/);
  assert.deepEqual(fatal('float x = 1.0 / max(k, 0.5);'), []);
});

test('normalize of a vector that may be zero is a site; one component away from zero proves it', () => {
  assert.match(fatal('vec2 v = uv - 0.5; vec2 n = normalize(v);').join('\n'), /normalize\(\) of a vector that may be zero is undefined/);
  assert.deepEqual(fatal('vec3 n = normalize(vec3(uv - 0.5, 1.0));'), []);
  assert.deepEqual(fatal('vec2 v = uv - 0.5; vec2 n = dot(v, v) > 0.0 ? normalize(v) : vec2(0.0); // isomer: checked the normalize runs only when v has a positive length'), []);
});

test('a division mark must be on the line of its operator', () => {
  const w = fatal('float a = 1.0 /\n uv.x; // isomer: checked input always positive here');
  assert.match(w.join('\n'), /has no call or division on its line/);
  assert.match(w.join('\n'), /a division by "uv.x", which is not proved non-zero/);
  assert.deepEqual(fatal('float a = 1.0 / // isomer: checked input always positive here\n uv.x;'), []);
});

test('a knob default outside its own min and max is refused', async () => {
  const { validateSpec } = await import('../src/spec.mjs');
  const spec = (gain) => ({ name: 'x', kind: 'background', description: 'x', inputs: ['time', 'size'], knobs: { gain },
    shader: { lang: 'glsl', source: 'vec4 x(vec2 uv, vec2 size, float t, float gain) { return vec4(log(gain)); }' } });
  assert.throws(() => validateSpec(spec({ type: 'float', default: 0, min: 1, max: 2 }), 'x.yaml', 'x'), /knob gain: the default 0 is outside min 1 and max 2/);
  assert.throws(() => validateSpec(spec({ type: 'float', default: 3, max: 2 }), 'x.yaml', 'x'), /the default 3 is outside/);
});

test('one unsafe element makes the whole array unsafe, even beside an element of unknown range', () => {
  const variance = (second) => `float samples[2] = float[2](exp(100.0), ${second});
  float mean = (samples[0] + samples[1]) * 0.5;
  float variance = (samples[0] * samples[0] + samples[1] * samples[1]) * 0.5 - mean * mean;
  float a = sqrt(max(variance, 0.0));`;
  assert.match(fatal(variance('t')).join('\n'), /sqrt\(\) of a value that may be infinite or not-a-number/);
  assert.match(fatal(variance('1.0')).join('\n'), /sqrt\(\) of a value that may be infinite or not-a-number/);
  assert.match(fatal('float s[2] = float[2](exp(100.0), t); float a = sqrt(max(s[1], 0.0));').join('\n'), /may be infinite/, 'any element read is unsafe');
  assert.deepEqual(fatal('float s[2] = float[2](exp(1.0), t); float a = sqrt(max(s[1], 0.0));'), [], 'no unsafe element: fine');
});

test('an int or uint divisor that may be zero is a site, for / and % and their compound forms', () => {
  const sites = [
    'int count = int(clamp(k, 0.0, 16.0)); int n = 8 / count;',
    'int count = int(clamp(k, 0.0, 16.0)); int n = 8 % count;',
    'int count = int(clamp(k, 0.0, 16.0)); int n = 8; n /= count;',
    'int count = int(clamp(k, 0.0, 16.0)); int n = 8; n %= count;',
    'uint u = uint(clamp(k, 0.0, 16.0)); uint n = 8u / u;',
    'uint n = 8u % 0u;',
    'int n = 8 / int(k);',
  ];
  for (const body of sites) assert.match(fatal(body).join('\n'), /(division|remainder) by .* not proved non-zero/, body);
  for (const body of ['int count = int(clamp(k, 1.0, 16.0)); int n = 8 / count;', 'int n = 8 % 3;', 'uint n = 8u / 2u;',
    'int count = int(clamp(k, 0.0, 16.0)); int n = 8 / max(count, 1);']) assert.deepEqual(fatal(body), [], body);
  assert.deepEqual(fatal('int count = int(clamp(k, 0.0, 16.0)); int n = 8 / count; // isomer: checked count is never zero where this runs'), []);
});

test('a helper states what its callers must pass, and the build checks it at every call with the caller\'s line', () => {
  const src = (call) => `float h(float s, float d) {\n  // isomer: requires s > 0, d >= 0\n  return s + d;\n}\nvec4 eff(vec2 uv, float t, float k) {\n  float a = ${call};\n  return vec4(a);\n}`;
  const run = (call) => glslToMsl(src(call), { name: 'eff', bounds: { k: [0, 4] } }).warnings.filter((w) => w.fatal);
  const zero = run('h(k, 0.5)');
  assert.equal(zero.length, 1);
  assert.match(zero[0].message, /h\(\) requires s > 0, and this call's "k" is not proved to be/);
  assert.equal(zero[0].line, 6, 'the caller\'s line');
  assert.match(run('h(1.0, k - 5.0)')[0].message, /requires d >= 0, and this call's "k - 5\.0"/);
  assert.match(run('h(t, 0.0)')[0].message, /requires s > 0/, 'an unknown range is not proved');
  assert.deepEqual(run('h(k + 0.5, k)'), []);
  assert.deepEqual(run('h(max(k, 0.25), 0.0)'), []);
  assert.throws(() => glslToMsl(src('h(1.0, 1.0)').replace('s > 0', 'q > 0'), { name: 'eff' }), /names one of h's parameters/);
});

test('the shared spring helper requires stiffness > 0 and dampingRatio >= 0 at every call', async () => {
  const { SPRING_HELPER } = await import('../src/shader-helpers.mjs');
  const src = (st, dr) => `${SPRING_HELPER}vec4 eff(vec2 uv, float t, float k) {\n  return vec4(isomer_spring(t, ${st}, ${dr}));\n}`;
  const lines = SPRING_HELPER.split('\n').length - 1;
  const run = (st, dr, bounds = { k: [0, 400] }) => glslToMsl(src(st, dr), { name: 'eff', bounds, sharedLines: lines }).warnings.filter((w) => w.fatal).map((w) => w.message).join('\n');
  assert.match(run('k', '0.5'), /isomer_spring\(\) requires stiffness > 0/);
  assert.match(run('k', '0.5', { k: [-1, 400] }), /requires stiffness > 0/);
  assert.match(run('0.0', '2.0'), /requires stiffness > 0/);
  assert.match(run('100.0', '-2.0'), /requires dampingRatio >= 0/);
  assert.equal(run('100.0', '0.5'), '');
  assert.equal(run('k', '2.0', { k: [10, 400] }), '');
  assert.doesNotMatch(SPRING_HELPER, /documented|as documented|documents it/, 'no mark rests on a precondition nothing checks');
});

test('the SwiftUI view draws nothing under one pixel, the Metal entry clamps the pixel position, and the maths is exact', async () => {
  const { emitMetal } = await import('../src/emit-metal.mjs');
  const pixel = glslToMsl('vec4 eff(vec2 uv, vec2 pixel, float t) { return vec4(pixel / 1000.0, 0.0, 1.0); }', { name: 'eff', geometry: 'pixel' }).msl;
  assert.match(pixel, /float2 pixel = max\(uv \* size \* displayScale, float2\(0\.5\)\);/);
  const plain = glslToMsl('vec4 eff(vec2 uv, float t) { return vec4(uv, 0.0, 1.0); }', { name: 'eff' }).msl;
  assert.doesNotMatch(plain, /size\.x >=/, 'no size test in the shader: it changed how Metal laid the shader out');
  assert.match(emitMetal({ name: 'eff', rel: 'specs/eff.yaml' }, { msl: plain }), /^\/\/.*\n#pragma METAL fp math_mode\(safe\)\n#include <metal_stdlib>/);
  const { build, REPO_ROOT } = await import('../src/build.mjs');
  const { join } = await import('node:path');
  for (const name of ['aurora', 'bulbs']) {
    const view = build(join(REPO_ROOT, `specs/${name}.yaml`)).files.find((f) => f.path.endsWith('View.swift')).content;
    assert.match(view, /@Environment\(\\\.displayScale\) private var displayScale/, name);
    assert.match(view, /if geo\.size\.width \* displayScale < 1 \|\| geo\.size\.height \* displayScale < 1 \{\n\s+Color\.clear\n\s+\} else \{/, name);
  }
});

test('a requires comment outside a helper body, a misspelt directive, or a mark leaning on an undeclared requirement fails', () => {
  const run = (helper, call = 'h(0.0)') => glslToMsl(`${helper}\nvec4 eff(vec2 uv, float t) { return vec4(${call}); }`, { name: 'eff' }).warnings.filter((w) => w.fatal).map((w) => `${w.line}: ${w.message}`).join('\n');
  // the requirement just above the helper, the mark relying on it, and h(0.0) built
  assert.match(run('// isomer: requires x > 0\nfloat h(float x) {\n  return 1.0 / x; // isomer: checked callers meet the positive parameter requirement\n}'),
    /^1: "isomer: requires" must stand inside the body of the helper/m);
  assert.match(run('float h(float x) { // isomer: require x > 0\n  return 1.0 / x; // isomer: checked callers meet the positive parameter requirement\n}'), /"isomer: require" is not a directive/);
  assert.match(run('float h(float x) {\n  return 1.0 / x; // isomer: checked callers meet the positive parameter requirement\n}'), /relies on a requirement, and h\(\) declares none/);
  assert.match(run('float h(float x) {\n  // isomer: requires x > 0\n  return 1.0 / x; // isomer: checked callers meet the positive parameter requirement\n}'), /h\(\) requires x > 0, and this call's "0\.0" is not proved/);
  // a helper called from more than one place may name its parameter in a mark only under a requirement
  const twice = 'float h(float x) {\n  return 1.0 / (x - 1.0); // isomer: checked every call passes x above one, never one itself\n}';
  const calls = 'h(uv.x + 1.0) + h(uv.y + 1.0)';
  assert.match(run(twice, calls), /this mark in h\(\), which is called from more than one place, relies on its parameter "x"/);
  assert.equal(run(twice.replace('{\n', '{\n  // isomer: requires x >= 0.5\n'), calls), '', 'with a requirement on x, every call is checked, and the mark may name x');
  assert.equal(run(twice, 'h(uv.x + 1.0)'), '', 'called once: the mark is judged as before');
  // a member of something else is not the parameter (hash.x does not name x)
  assert.equal(run('float h(float x, float s) {\n  return x / (s - 0.5); // isomer: checked the second argument is a hash.x value that is never one half\n}', 'h(1.0, t) + h(2.0, t)'), '');
});

test('a divisor that may be zero is a site even when the dividend may overflow', () => {
  const run = (gainMax) => glslToMsl('vec4 eff(vec2 uv, float t, float gain, float width) { return vec4(exp(gain) / width); }',
    { name: 'eff', bounds: { gain: [0, gainMax], width: [0, 1] } }).warnings.filter((w) => w.fatal).map((w) => w.message).join('\n');
  assert.match(run(10), /a division by "width", which is not proved non-zero/);
  assert.match(run(100), /a division by "width", which is not proved non-zero/, 'exp(100) may overflow: the division is still judged');
});

test('a divisor that may overflow is never proved non-zero: 1 / (width * exp(gain))', () => {
  const run = (src, gainMax) => glslToMsl(`vec4 eff(vec2 uv, float t, float gain, float width) { ${src} }`,
    { name: 'eff', bounds: { gain: [0, gainMax], width: [0, 1] } }).warnings.filter((w) => w.fatal).map((w) => w.message).join('\n');
  for (const gainMax of [10, 100]) {
    assert.match(run('return vec4(1.0 / (width * exp(gain)));', gainMax), /a division by "\(width \* exp\(gain\)\)", which is not proved non-zero/, `gain up to ${gainMax}`);
    assert.match(run('float a = 1.0; a /= width * exp(gain); return vec4(a);', gainMax), /a division by "width \* exp\(gain\)", which is not proved non-zero/, `compound, gain up to ${gainMax}`);
  }
  assert.equal(run('return vec4(1.0 / max(width * exp(gain), 0.0001));', 10), '', 'a guarded divisor whose range is known passes');
});
