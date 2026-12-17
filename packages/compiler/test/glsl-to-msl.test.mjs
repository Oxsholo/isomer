import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glslToMsl, tokenize, GlslError } from '../src/glsl-to-msl.mjs';

const entry = (body, extra = '') => `${extra}vec4 fx(vec2 uv, float t) {\n${body}\n    return vec4(0.0);\n}\n`;
const msl = (src, name = 'fx') => glslToMsl(src, { name }).msl;
const body = src => msl(entry(src));
const rejects = (src, pattern) => assert.throws(() => glslToMsl(src, { name: 'fx' }), e => e instanceof GlslError && pattern.test(e.message));

test('vector and matrix types map to Metal names', () => {
  const out = body('    vec2 a = vec2(1.0); vec3 b; vec4 c; ivec2 d; ivec3 e; uvec2 f; uvec4 g; bvec2 h; mat2 m; mat3 n; mat4 o; mat2x3 q;');
  assert.match(out, /float2 a = float2\(1\.0\); float3 b; float4 c; int2 d; int3 e; uint2 f; uint4 g; bool2 h; float2x2 m; float3x3 n; float4x4 o; float2x3 q;/);
});

test('mod expands to x - y * floor(x / y), wrapping compound operands', () => {
  assert.match(body('    float a = mod(x, y);'), /float a = \(x - y \* floor\(x \/ y\)\);/);
  assert.match(body('    float a = mod(p.x + 1.0, 2.0);'), /\(\(p\.x \+ 1\.0\) - 2\.0 \* floor\(\(p\.x \+ 1\.0\) \/ 2\.0\)\)/);
  assert.match(body('    float a = mod(mod(x, 3.0), y);'), /\(\(x - 3\.0 \* floor\(x \/ 3\.0\)\) - y \* floor\(\(x - 3\.0 \* floor\(x \/ 3\.0\)\) \/ y\)\)/);
  rejects(entry('    float a = mod(i++, 2.0);'), /evaluated twice/);
});

test('two-argument atan becomes atan2, one-argument atan stays', () => {
  const out = body('    float a = atan(p.y, p.x); float b = atan(x);');
  assert.match(out, /float a = atan2\(p\.y, p\.x\); float b = atan\(x\);/);
});

test('inversesqrt becomes rsqrt', () => {
  assert.match(body('    float a = inversesqrt(x);'), /float a = rsqrt\(x\);/);
});

test('precision lines are dropped with their newline', () => {
  const out = msl('precision highp float;\nprecision highp int;\n' + entry(''));
  assert.ok(!out.includes('precision'));
  assert.ok(out.startsWith('[[ stitchable ]]'), out);
});

test('highp and in qualifiers are dropped', () => {
  const out = msl(`float g(in highp vec2 p) { highp float x = p.x; return x; }\n${entry('')}`);
  assert.match(out, /static float fx_g\(float2 p\) \{ float x = p\.x; return x; \}/);
});

test('uint literals keep their u suffix, hex too', () => {
  assert.match(body('    uint a = 1664525u + 0xFFu;'), /uint a = 1664525u \+ 0xFFu;/);
});

test('helpers become static and prefixed with the effect name, calls included', () => {
  const out = msl(`float hash(vec2 p);\nfloat noise(vec2 p) { return hash(p); }\nfloat hash(vec2 p) { return p.x; }\n${entry('    float n = noise(uv);')}`);
  assert.match(out, /^static float fx_hash\(float2 p\);/);
  assert.match(out, /static float fx_noise\(float2 p\) \{ return fx_hash\(p\); \}/);
  assert.match(out, /float n = fx_noise\(uv\);/);
});

test('const globals become constant and prefixed', () => {
  const out = msl(`const float PI = 3.14159, TAU = 6.28318;\n${entry('    float a = PI * TAU;')}`);
  assert.match(out, /^constant float fx_PI = 3\.14159, fx_TAU = 6\.28318;/);
  assert.match(out, /float a = fx_PI \* fx_TAU;/);
});

test('stpq swizzles map to xyzw', () => {
  assert.match(body('    vec2 a = v.st; float b = v.q; vec3 c = v.rgb;'), /float2 a = v\.xy; float b = v\.w; float3 c = v\.rgb;/);
});

test('entry gets the stitchable signature, the y flip and a half4 return', () => {
  const out = msl('vec4 fx(vec2 st, float time, vec3 tint, float gain) {\n    vec3 c = tint * gain;\n    return vec4(c, 1.0);\n}\n');
  assert.equal(out, [
    '[[ stitchable ]] half4 fx(float2 position, half4 color, float2 size, float time,',
    '                          float3 tint, float gain) {',
    '    float2 st = position / size;',
    '    st.y = 1.0 - st.y;',
    '    float3 c = tint * gain;',
    '    return half4(float4(c, 1.0));',
    '}',
    '',
  ].join('\n'));
  const r = glslToMsl('vec4 fx(vec2 uv, float t, vec3 a, float b) { return vec4(a, b); }', { name: 'fx' });
  assert.deepEqual(r.params, [{ type: 'vec3', name: 'a' }, { type: 'float', name: 'b' }]);
});

test('every return in the entry is converted, helper returns are not', () => {
  const out = msl(`float g(float x) { return x; }\nvec4 fx(vec2 uv, float t) {\n    if (t > 1.0) { return vec4(1.0); }\n    return vec4(g(t));\n}\n`);
  assert.match(out, /static float fx_g\(float x\) \{ return x; \}/);
  assert.match(out, /\{ return half4\(float4\(1\.0\)\); \}/);
  assert.match(out, /return half4\(float4\(fx_g\(t\)\)\);/);
});

test('comments pass through untouched, including words the rules would reject', () => {
  const out = body('    // fract(sin(x)) and texture() and vec2 in a comment\n    /* dFdx */ float a = 1.0;');
  assert.match(out, /\/\/ fract\(sin\(x\)\) and texture\(\) and vec2 in a comment/);
  assert.match(out, /\/\* dFdx \*\/ float a = 1\.0;/);
});

test('rejects: sin hashes', () => {
  rejects(entry('    float h = fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453);'), /integer hashes only, see AGENTS\.md/);
  rejects(entry('    float h = fract( sin (x));'), /integer hashes only, see AGENTS\.md/);
  rejects(entry('    float h = 43758.5453 * x;'), /integer hashes only, see AGENTS\.md/);
});

test('rejects: textures, derivatives, mediump, lowp', () => {
  rejects(entry('    vec4 c = texture(tex, uv);'), /textures are not in the v1 subset/);
  rejects(entry('    float d = dFdx(uv.x);'), /derivatives are not allowed/);
  rejects(entry('    float w = fwidth(uv.x);'), /derivatives are not allowed/);
  rejects(entry('    mediump float m = 1.0;'), /highp only/);
  rejects('precision lowp float;\n' + entry(''), /highp only/);
});

test('rejects: anything else outside the subset', () => {
  rejects(entry('    float r = radians(t);'), /radians\(\) is not in the GLSL subset/);
  rejects(entry('    vec2 p = gl_FragCoord.xy;'), /gl_FragCoord: built-in variables/);
  rejects(entry('    float x = iTime;'), /Shadertoy globals/);
  rejects('#define K 2.0\n' + entry(''), /preprocessor directives/);
  rejects('float g = 1.0;\n' + entry(''), /global variables must be const/);
  rejects(entry('    float half = 0.5;'), /"half" is a reserved word in Metal/);
  rejects(entry('    float size = 0.5;'), /"size" clashes with the stitchable signature/);
  rejects('vec4 fx(vec2 position, float t) { return vec4(0.0); }', /"position" clashes/);
  rejects('vec4 other(vec2 uv, float t) { return vec4(0.0); }', /no entry function "vec4 fx/);
  rejects('vec3 fx(vec2 uv, float t) { return vec3(0.0); }', /must return vec4/);
  rejects('vec4 fx(float t, vec2 uv) { return vec4(0.0); }', /must start with \(vec2 uv, float t/);
  rejects('vec4 fx(vec2 uv, float t, vec2 k) { return vec4(0.0); }', /must be float or vec3/);
  rejects(entry('    bool b = x ^^ y;'), /\^\^ has no Metal equivalent/);
  rejects(entry('    float x = round(t);'), /round\(\) breaks ties/);
});

test('errors carry the line and column in the shader source', () => {
  try { glslToMsl(entry('    float a = 1.0;\n    float d = dFdx(a);'), { name: 'fx' }); assert.fail('no error'); }
  catch (e) { assert.equal(e.line, 3); assert.equal(e.col, 15); assert.match(e.message, /^line 3, col 15: /); }
});

test('tokenizer keeps every character, so untouched code round-trips', () => {
  const src = 'float f(vec2 p) {\n\t// c\n\treturn p.x*.5+1e-3 /* x */ - 2.;\n}\n';
  assert.equal(tokenize(src).map(t => t.text).join(''), src);
});

test('a vec2 between uv and t: size is the stitchable size, sizePts and pixel get a defining line', () => {
  const size = glslToMsl('vec4 fx(vec2 uv, vec2 size, float t, float a) { return vec4(size.x * a); }', { name: 'fx' });
  assert.equal(size.geometry, 'size');
  assert.match(size.msl, /^\[\[ stitchable \]\] half4 fx\(float2 position, half4 color, float2 size, float t,\n {26}float a\) \{\n    float2 uv = position \/ size;\n    uv\.y = 1\.0 - uv\.y; return/);
  assert.deepEqual(size.params, [{ type: 'float', name: 'a' }]);
  const pts = glslToMsl('vec4 fx(vec2 uv, vec2 sizePts, float t) { return vec4(sizePts, 0.0, 1.0); }', { name: 'fx' });
  assert.equal(pts.geometry, 'sizePts');
  assert.match(pts.msl, /uv\.y = 1\.0 - uv\.y;\n    float2 sizePts = size; return/);
  const px = glslToMsl('vec4 fx(vec2 uv, vec2 pixel, float t) { return vec4(pixel, 0.0, 1.0); }', { name: 'fx' });
  assert.equal(px.geometry, 'pixel');
  assert.match(px.msl, /half4 fx\(float2 position, half4 color, float2 size, float t, float displayScale\) \{/);
  assert.match(px.msl, /float2 pixel = max\(uv \* size \* displayScale, float2\(0\.5\)\); return/);
});

test('shader.geometry names the kind when the parameter name does not', () => {
  const r = glslToMsl('vec4 fx(vec2 uv, vec2 size, float t) { return vec4(size, 0.0, 1.0); }', { name: 'fx', geometry: 'sizePts' });
  assert.equal(r.geometry, 'sizePts');
  assert.ok(!r.msl.includes('float2 size ='), 'a points-sized parameter called size is the stitchable size itself');
  const res = glslToMsl('vec4 fx(vec2 uv, vec2 res, float t) { return vec4(res, 0.0, 1.0); }', { name: 'fx', geometry: 'size' });
  assert.match(res.msl, /float2 res = size;/);
  rejects('vec4 fx(vec2 uv, vec2 res, float t) { return vec4(0.0); }', /the vec2 "res" between uv and t needs a kind/);
  assert.throws(() => glslToMsl('vec4 fx(vec2 uv, vec2 size, float t) { return vec4(0.0); }', { name: 'fx', geometry: 'pixel' }), /a pixel parameter cannot be called size/);
  assert.throws(() => glslToMsl('vec4 fx(vec2 uv, float t) { return vec4(0.0); }', { name: 'fx', geometry: 'sizePts' }), /no vec2 between uv and t/);
  rejects('vec4 fx(vec2 uv, vec2 pixel, float t) { float displayScale = 1.0; return vec4(0.0); }', /"displayScale" clashes with the stitchable signature/);
});

test('a helper already named <effect>_x keeps one prefix', () => {
  const out = msl(`float fx_hash(vec2 p) { return p.x; }\nfloat noise(vec2 p) { return fx_hash(p); }\n${entry('    float n = noise(uv) + fx_hash(uv);')}`);
  assert.match(out, /static float fx_hash\(float2 p\)/);
  assert.match(out, /static float fx_noise\(float2 p\) \{ return fx_hash\(p\); \}/);
  assert.match(out, /float n = fx_noise\(uv\) \+ fx_hash\(uv\);/);
});

// ---------------------------------------------------------------- translation edge cases

test('generated names never capture another binding', () => {
  const out = msl('const float A=1.0; vec4 demo(vec2 uv,float t){float demo_A=0.0;return vec4(A);}', 'demo');
  assert.match(out, /^constant float demo_A_2=1\.0;/);
  assert.match(out, /float demo_A=0\.0;return half4\(float4\(demo_A_2\)\);/);
  const helper = msl(`float hash(vec2 p) { return p.x; }\n${entry('    float fx_hash = 2.0; float n = hash(uv) + fx_hash;')}`);
  assert.match(helper, /static float fx_hash_2\(float2 p\)/);
  assert.match(helper, /float fx_hash = 2\.0; float n = fx_hash_2\(uv\) \+ fx_hash;/);
  const mixName = msl(entry('    float isomer_mix = 1.0; float m = mix(0.0, isomer_mix, t);'));
  assert.match(mixName, /static inline T isomer_mix_2\(/);
  assert.match(mixName, /float m = isomer_mix_2\(0\.0, isomer_mix, t\);/);
});

test('unsuffixed integer literals that do not fit in int are emitted as signed bit patterns', () => {
  const out = body('    int a = 0xffffffff >> 1; int b = 0xffffffff / 2; int c = 3000000000 / 2; int d = 0x7fffffff / 2 + 7;');
  assert.match(out, /int a = as_type<int>\(0xffffffffu\) >> 1;/);
  assert.match(out, /int b = as_type<int>\(0xffffffffu\) \/ 2;/);
  assert.match(out, /int c = as_type<int>\(3000000000u\) \/ 2;/);
  assert.match(out, /int d = 0x7fffffff \/ 2 \+ 7;/);
  assert.match(body('    uint u = 0xffffffffu >> 1u;'), /uint u = 0xffffffffu >> 1u;/);
});

test('signed arithmetic that can overflow is rejected with its line; uint and bounded int pass', () => {
  try { glslToMsl(`int f(int x){return (x+1)>x ? 1:0;}\n${entry('')}`, { name: 'fx' }); assert.fail('no error'); }
  catch (e) { assert.ok(e instanceof GlslError); assert.equal(e.line, 1); assert.match(e.message, /signed integer arithmetic that can overflow: "x\+1".*do it in uint/); }
  body('    uint u = uint(t); uint v = (u + 1u) * 1664525u;');
  rejects(entry('    int c = 0; for (int i = 0; i < 10; i++) { c += 1; }'), /can overflow: "c \+= 1"/);
  rejects(entry('    int a = int(t) * 1000000;'), /can overflow/);
  rejects(entry('    int a = -2147483647 - 2;'), /can overflow/);
  rejects(entry('    for (int i = 0; i < 10; i--) { }'), /can overflow: "i--"/);
  rejects(entry('    for (int i = 0; i < 10; i++) { i += 2; }'), /can overflow/);
  rejects(`int g(int a, int b) { return a / b; }\n${entry('')}`, /can overflow: "a \/ b"/);
  // loop counters with literal or const bounds, single-assignment locals, float conversions within 2^24
  body('    for (int y = -1; y <= 1; y++) { for (int x = 3; x > 0; x -= 1) { int k = x * y + 4; } }');
  msl(`const int N = 24;\n${entry('    for (int i = 0; i < N; i++) { int j = i * 2 - N; }')}`);
  body('    int k = 3; int m = k * 1000; ivec2 q = ivec2(uv * 100.0) + ivec2(16384); int s = k << 2; int d = q.x / 4 + 7;');
  // left-shifting a value that may be negative is undefined in Metal (C++14)
  rejects(entry('    ivec2 q = ivec2(vec2(t) * 100.0); int s = q.x << 2;'), /can overflow: "q\.x << 2"/);
  rejects(entry('    int s = -3 << 2;'), /can overflow: "-3 << 2"/);
  // the pcg2d hash from aurora
  msl(`float hash(vec2 p) {\n    uvec2 q = uvec2(ivec2(p) + ivec2(16384));\n    q = q * 1664525u + 1013904223u;\n    q.x += q.y * 1664525u; q.y += q.x * 1664525u;\n    q = q ^ (q >> 16u);\n    return float(q.x) * (1.0 / 4294967296.0);\n}\n${entry('    float h = hash(floor(uv * 64.0));')}`);
});

test('mix with a bool selector is select; float mix is spelled out by a helper', () => {
  const out = body('    vec4 a = vec4(0.0), b = vec4(1.0); vec4 s = mix(a, b, bvec4(true)); float c = mix(1.0, 2.0, t > 0.5); float m = mix(0.2, 0.4, 2.0); vec3 v = mix(vec3(0.0), vec3(1.0), 0.5);');
  assert.match(out, /float4 s = select\(a, b, bool4\(true\)\);/);
  assert.match(out, /float c = select\(1\.0, 2\.0, t > 0\.5\);/);
  assert.match(out, /float m = isomer_mix\(0\.2, 0\.4, 2\.0\);/);
  assert.match(out, /float3 v = isomer_mix\(float3\(0\.0\), float3\(1\.0\), 0\.5\);/);
  assert.match(out, /^\/\/ GLSL mix: .*\ntemplate <typename T, typename U> static inline T isomer_mix\(T a, T b, U t\) \{ return a \* \(1\.0 - t\) \+ b \* t; \}\n\n/);
  assert.ok(!body('    float x = 1.0;').includes('isomer_mix'), 'no helper without a mix');
});

test('vector == is all(...), != is any(...); scalars stay; unknown types are an error', () => {
  const out = body('    bool b = uv == vec2(0.0); bool c = uv.xy != vec2(t) && t > 0.0; bool d = t == 1.0; if (ivec2(uv) == ivec2(0)) { }');
  assert.match(out, /bool b = all\(uv == float2\(0\.0\)\);/);
  assert.match(out, /bool c = any\(uv\.xy != float2\(t\)\) && t > 0\.0;/);
  assert.match(out, /bool d = t == 1\.0;/);
  assert.match(out, /if \(all\(int2\(uv\) == int2\(0\)\)\)/);
  try { glslToMsl(entry('    bool e = q == w;'), { name: 'fx' }); assert.fail('no error'); }
  catch (e) { assert.ok(e instanceof GlslError, e.message); assert.equal(e.line, 2); assert.match(e.message, /cannot tell whether "q == w" compares vectors: the type of "q" is unknown/); }
  rejects(entry('    bool e = t == w;'), /the type of "w" is unknown/);
});

test('a line comment before a closing token keeps its newline', () => {
  const ret = msl('vec4 fx(vec2 uv, float t) {\n    return vec4(1.0) // comment\n;\n}\n');
  assert.match(ret, /return half4\(float4\(1\.0\) \/\/ comment\n\);/);
  assert.match(body('    float a = mod(t // c\n, 2.0);'), /float a = \(t \/\/ c\n - 2\.0 \* floor\(t \/\/ c\n \/ 2\.0\)\);/);
  assert.match(body('    float m = mix(0.0, 1.0, t // c\n);'), /isomer_mix\(0\.0, 1\.0, t \/\/ c\n\);/);
});

test('fract of a float hash is rejected, directly or through locals', () => {
  rejects(entry('    float h = fract(uv.x*123.456);'), /fract\(\) of a float hash .*integer hashes only, see AGENTS\.md/);
  rejects(entry('    float s = sin(uv.x) * 12.0; float h = fract(s);'), /fract\(\) of a float hash/);
  rejects(entry('    float s = cos(uv.x); float k = s * 2.0; float h = fract(k);'), /fract\(\) of a float hash/);
  rejects(entry('    float s = 0.0; s = uv.x * 500.0; float h = fract(s + t);'), /fract\(\) of a float hash/);
  body('    vec2 f = fract(uv * 4.0 + t); float g = fract(uv.x * 99.0);');
  body('    uint u = uint(t) * 1664525u; float h = fract(float(u) * (1.0 / 4294967296.0) + t);');
});

test('names the translation calls cannot be variables', () => {
  rejects(entry('    float all = 1.0;'), /"all" is a built-in the translation calls/);
  rejects(entry('    float select = 1.0;'), /"select" is a reserved word in Metal/);
});

// ---------------------------------------------------------------- value ranges, overloads and array parameters

const accepts = (src, opts = {}) => glslToMsl(src, { name: 'fx', ...opts });
const HASH = `float hash(vec2 p) {
    uvec2 q = uvec2(ivec2(p) + ivec2(16384));
    q = q * 1664525u + 1013904223u;
    q.x += q.y * 1664525u; q.y += q.x * 1664525u;
    q = q ^ (q >> 16u);
    return float(q.x) * (1.0 / 4294967296.0);
}
`;

test('int() of a float takes the float\'s range; unknown floats are unbounded', () => {
  rejects(entry('    int i = int(1073741824.0); int j = i * 2;'), /can overflow: "i \* 2"/);
  rejects(entry('    int i = int(1e10); int j = i + 1;'), /can overflow: "i \+ 1"/);
  rejects(entry('    int i = int(t); int j = i + 1;'), /can overflow: "i \+ 1"/);
  rejects(entry('    ivec2 q = ivec2(vec2(t)) * 2;'), /can overflow/);
  // literals, clamp, uv in 0..1
  body('    int i = int(1073741823.0 / 2.0); int j = i + i;');
  body('    int i = int(clamp(t, -10.0, 10.0)); int j = i * 1000;');
  body('    int i = int(uv.x * 255.0); int j = i * i;');
  // a knob with min and max (the build passes them as bounds)
  const knob = 'vec4 fx(vec2 uv, float t, float n) {\n    int k = int(n); int m = k * k;\n    return vec4(0.0);\n}\n';
  accepts(knob, { bounds: { n: [0, 8] } });
  rejects(knob, /can overflow: "k \* k"/);
  // a helper's return range is the union of its returns: the hash is in [0, 1]
  accepts(`${HASH}${entry('    int c = int(hash(floor(uv * 8.0)) * 16.0); int d = c * c;')}`);
  rejects(`float g(float x) { return x; }\n${entry('    int c = int(g(t)) + 1;')}`, /can overflow/);
});

test('the pcg2d lattice step is the one accepted sum on an unbounded int()', () => {
  accepts(HASH + entry('    float h = hash(vec2(t, 3.0));'));
  accepts(entry('    vec2 p = vec2(t); uvec2 q = uvec2(ivec2(floor(p * 3.0)) - ivec2(7)); uint u = uint(int(p.x) + 16384) + uint((int(p.y) + 1));'));
  rejects(entry('    vec2 p = vec2(t); ivec2 q = ivec2(p) + ivec2(16384);'), /can overflow: "ivec2\(p\) \+ ivec2\(16384\)"/);
  rejects(entry('    vec2 p = vec2(t); uvec2 q = uvec2(ivec2(p) + ivec2(16384)) + uvec2(ivec2(p) * 2);'), /can overflow: "ivec2\(p\) \* 2"/);
  rejects(entry('    vec2 p = vec2(t); uvec2 q = uvec2(ivec2(p) + ivec2(2147483000));'), /can overflow/);
  rejects(entry('    vec2 p = vec2(t); uvec2 q = uvec2(ivec2(p * 3.0) + ivec2(16384));'), /can overflow/);
  rejects(entry('    vec2 p = vec2(t); uvec2 q = uvec2(ivec2(p) + ivec2(16384) + ivec2(1));'), /can overflow/);
});

test('overloaded helpers are rejected; a prototype with the same parameters is fine', () => {
  rejects(`float h(float x) { return x; }\nfloat h(vec2 p) { return p.x; }\n${entry('')}`, /h is declared twice with different parameters; overloaded functions are not in the v1 subset/);
  rejects(`float h(float x) { return x; }\nfloat h(float y) { return y; }\n${entry('')}`, /h is declared twice with the same parameters/);
  rejects(`float h(vec2 p);\nfloat h(float x) { return x; }\n${entry('')}`, /declared twice with different parameters/);
  rejects(`float fx(float x) { return x; }\n${entry('')}`, /fx is declared twice/);
  accepts(`float h(vec2 p);\nfloat g(vec2 p) { return h(p); }\nfloat h(vec2 q) { return q.x; }\n${entry('    float a = g(uv);')}`);
});

test('float mix is the weighted sum GLSL specifies, which keeps b for huge a', () => {
  assert.match(body('    float m = mix(1e20, 1.0, 1.0);'), /static inline T isomer_mix\(T a, T b, U t\) \{ return a \* \(1\.0 - t\) \+ b \* t; \}/);
  // the same two formulas in float32: the old one returned 0 here
  const f = Math.fround;
  const [a, b, t] = [f(1e20), f(1), f(1)];
  assert.equal(f(f(a * f(1 - t)) + f(b * t)), 1);
  assert.equal(f(a + f(f(b - a) * t)), 0);
});

test('array parameters keep their array type; unresolved comparisons are errors', () => {
  const out = msl(`float pick(vec2 a[2]) { return a[0] == a[1] ? 1.0 : 0.0; }\nconst int N = 3;\nfloat last(float b[N], int k) { return b[k] != b[0] ? 1.0 : 0.0; }\n${entry('')}`);
  assert.match(out, /return all\(a\[0\] == a\[1\]\) \? 1\.0 : 0\.0;/);
  assert.match(out, /static float fx_last\(thread const float \(&b\)\[fx_N\], int k\) \{ return b\[k\] != b\[0\] \? 1\.0 : 0\.0; \}/);
  assert.match(out, /static float fx_last\(constant float \(&b\)\[fx_N\], int k\) \{ return b\[k\] != b\[0\] \? 1\.0 : 0\.0; \}/);
  rejects(`float pick(vec2 a[2], vec2 b[2]) { return a == b ? 1.0 : 0.0; }\n${entry('')}`, /array comparison is not in the v0 subset/);
  rejects(entry('    float a = mystery.x; bool b = a == mystery.y;'), /cannot tell whether "a == mystery\.y" compares vectors/);
});

test('ranges follow sequential writes; ifs merge; loops and switches forget what they write', () => {
  body('    int c = 0; c += 1; c *= 1000; c++; --c; c -= 2; int d = c * 1000;');
  rejects(entry('    int c = 0; c = int(t); c += 1;'), /can overflow: "c \+= 1"/);
  body('    int c = 1; if (t > 0.5) c = 1000; else { c = -1000; } int d = c * 1000;');
  body('    int c = 1; if (t > 0.5) { c = 1000; } int d = c * 1000;');
  rejects(entry('    int c = 1; if (t > 0.5) { c = int(t); } int d = c + 1;'), /can overflow: "c \+ 1"/);
  rejects(entry('    int c = 1; int e = t > 0.5 ? (c = int(t)) : 0; int d = c + 1;'), /can overflow: "c \+ 1"/);
  rejects(entry('    int c = 1; bool b = t > 0.5 && (c = int(t)) > 0; int d = c + 1;'), /can overflow: "c \+ 1"/);
  // a counter with literal bounds stays bounded; the step runs after the body (i * K would overflow at i = 11)
  body('    for (int i = 0; i < 10; i++) { int k = i * 214748364; }');
  body('    for (int i = 10; i > 0; i--) { int k = i * 214748364; }');
  rejects(entry('    int c = 0; for (int i = 0; i < 4; i++) { c = 5; } int d = c + 1;'), /can overflow: "c \+ 1"/);
  rejects(entry('    int c = 0; while (t > 1.0) { c = 1; } int d = c + 1;'), /can overflow: "c \+ 1"/);
  rejects(entry('    int c = 0; do { c = 1; } while (t > 1.0); int d = c + 1;'), /can overflow: "c \+ 1"/);
  body('    int c = 0; for (int i = 0; i < 4; i++) { c = 5; int d = c + 1; }');
  rejects(entry('    int c = 0; switch (int(uv.x * 2.0)) { case 0: c = 5; break; case 1: c = c + 1; break; }'), /can overflow: "c \+ 1"/);
  body('    int c = 0; switch (int(uv.x * 2.0)) { case 0: c = 5; c = c + 1; break; default: break; }');
});

test('float ranges pass through casts; clamp, min and max bound their result from their limits', () => {
  body('    int i = int(floor(clamp(uv.x, 0.0, 1.0) * 10.0)); int j = i * i;');
  body('    float y = clamp(t, 0.0, 10.0) * 2.0; int k = int(y) * 100000;');
  body('    int m = int(min(max(t, 0.0), 5.0)) + 1; int n = int(max(-3.0, min(t, 4.0))) * 7;');
  rejects(entry('    int m = int(max(t, 0.0)) + 1;'), /can overflow/);
  body('    int a = clamp(int(t), -5, 5) * 100; int b = max(min(int(t), 3), -3) - 1;');
  rejects(entry('    int b = min(int(t), 3) - 1;'), /can overflow/);
  body('    int s = int(sqrt(clamp(t, 0.0, 100.0))) * 1000; int f = int(fract(t) * 8.0) * 9;');
});

test('an array parameter is a reference with an explicit address space, one overload per space', () => {
  // a const array (constant memory) passed to a helper that takes vec2 a[2]
  const src = `const vec2 OFF[2] = vec2[2](vec2(0.0), vec2(1.0));\nfloat first(vec2 a[2]) { return a[0].x; }\n${entry('    vec2 loc[2] = vec2[2](uv, uv); float a = first(OFF) + first(loc);')}`;
  const out = msl(src);
  assert.match(out, /constant float2 fx_OFF\[2\] = \{float2\(0\.0\), float2\(1\.0\)\};/);
  assert.match(out, /static float fx_first\(thread const float2 \(&a\)\[2\]\) \{ return a\[0\]\.x; \}\nstatic float fx_first\(constant float2 \(&a\)\[2\]\) \{ return a\[0\]\.x; \}/);
  assert.match(out, /float a = fx_first\(fx_OFF\) \+ fx_first\(loc\);/);
  // no array parameter is left without an address space
  assert.doesNotMatch(out, /\((?!thread|constant)[\w ]*\w+ \w+\[/);
  // two array parameters: four overloads, so any mix of constant and local arguments binds; a prototype gets them too
  const two = msl(`float pair(const vec2[2] a, float b[2], int k);\nfloat pair(const vec2[2] a, float b[2], int k) { return a[k].x + b[k]; }\n${entry('')}`);
  for (const [x, y] of [['thread const', 'thread const'], ['constant', 'thread const'], ['thread const', 'constant'], ['constant', 'constant']]) {
    const head = `static float fx_pair(${x} float2 (&a)[2], ${y} float (&b)[2], int k)`;
    assert.ok(two.includes(`${head};`), `prototype ${head}`);
    assert.ok(two.includes(`${head} { return a[k].x + b[k]; }`), `definition ${head}`);
  }
  // the reference shares the caller's array, so a write that GLSL makes to its copy is refused
  for (const w of ['a[0] = vec2(1.0);', 'a[0].x += 1.0;', 'a[1].y++;', '++a[0].x;', 'a = a;']) {
    rejects(`float bad(vec2 a[2]) { ${w} return a[0].x; }\n${entry('')}`, /array parameter "a" is read only here/);
  }
  // reading it, or writing a local copy, is fine
  msl(`float ok(vec2 a[2]) { vec2 c[2] = a; c[0] = vec2(1.0); float s = a[1].x; return c[0].x + s; }\n${entry('')}`);
});
