import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, readdirSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, REPO_ROOT } from '../src/build.mjs';
import { tokenize } from '../src/glsl-to-msl.mjs';

// Build the Phase 1 aurora spec (kept under test/oracle) and return one of its outputs by file suffix.
const oracle = suffix => build(new URL('./oracle/oracleaurora.yaml', import.meta.url).pathname).files.find(f => f.path.endsWith(suffix)).content;
import { shiftHue } from '../src/emit-fixture.mjs';
import { onPath } from '../src/validate.mjs';

const CLI = join(REPO_ROOT, 'packages/compiler/bin/isomer.mjs');
const isomer = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });

// a spec in a temp folder (never written into the repo)
function tempSpec(name, yaml) {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-spec-'));
  const path = join(dir, `${name}.yaml`);
  writeFileSync(path, yaml);
  return { path, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test('acceptance: isomer build --check specs/aurora.yaml matches the files on disk', () => {
  const r = isomer('build', '--check', 'specs/aurora.yaml');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /all 12 files match/);
});

// Every migrated hand pair: the files on disk are exactly what the spec builds (the web captures were
// proven byte-identical to the hand versions with packages/checker/web/capture.mjs when each was migrated).
for (const file of readdirSync(join(REPO_ROOT, 'specs')).filter(f => f.endsWith('.yaml')).sort()) {
  test(`acceptance: isomer build --check specs/${file}`, () => {
    const r = isomer('build', '--check', `specs/${file}`);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /all \d+ files match/);
  });
}

test('no migrated effect keeps a hand build script or a hand SwiftUI view next to its generated one', () => {
  const sources = readdirSync(join(REPO_ROOT, 'apps/showcase-ios/Sources'));
  for (const file of readdirSync(join(REPO_ROOT, 'specs')).filter(f => f.endsWith('.yaml'))) {
    const { spec } = build(join(REPO_ROOT, 'specs', file));
    assert.ok(!readdirSync(join(REPO_ROOT, 'effects', spec.name, 'web')).includes('build-glsl.mjs'), `${spec.name}: web/build-glsl.mjs is still there`);
    assert.ok(!sources.includes(`${spec.view}.swift`), `${spec.name}: Sources/${spec.view}.swift duplicates the generated view`);
    assert.ok(!readdirSync(join(REPO_ROOT, 'effects', spec.name)).includes('spec.yaml'), `${spec.name}: effects/${spec.name}/spec.yaml duplicates specs/${file}`);
  }
});

test('the generated Metal is the hand port from Phase 1, token for token, apart from names and the return', () => {
  // The catalog aurora was redesigned on 2026-10-14; the Phase 1 spec lives on as test/oracle/oracleaurora.yaml.
  const hand = readFileSync(new URL('./oracle/aurora.hand.metal', import.meta.url), 'utf8');
  const built = oracle('oracleaurora.metal');
  const rename = { ah: 'oracleaurora_hash', avnoise: 'oracleaurora_vnoise', afbm: 'oracleaurora_fbm', aurora: 'oracleaurora' };
  const code = (src, map = {}) => tokenize(src).filter(t => t.type !== 'ws' && t.type !== 'comment').map(t => map[t.text] ?? t.text).join(' ');
  const handReturn = 'return half4 ( half3 ( col * a ) , half ( a ) ) ;';
  const builtReturn = 'return half4 ( float4 ( col * a , a ) ) ;';
  // float mix goes through the isomer_mix helper; the hand port called Metal mix
  const helper = code(built.slice(built.indexOf('template'), built.indexOf('\n', built.indexOf('template'))));
  const h = code(hand, { ...rename, mix: 'isomer_mix' }), b = code(built).replace(`${helper} `, '');
  assert.ok(h.includes(handReturn) && b.includes(builtReturn));
  // half4(float4(x, y)) and half4(half3(x), half(y)) convert the same float components to half
  assert.equal(b.replace(builtReturn, handReturn), h);
});

test('fixture: the control variant turns the first colour 30 degrees round the hue wheel', () => {
  assert.equal(shiftHue('#2BD9FF', 30), '#2B6FFF');
  assert.equal(shiftHue('#FF0000', 120), '#00FF00');
  assert.equal(shiftHue('#2BD9FF', 360), '#2BD9FF');
  assert.equal(shiftHue('#808080', 30), '#808080');
  const fixture = JSON.parse(oracle('fixture.json'));
  assert.deepEqual(fixture, { times: [0, 0.5, 1, 2, 4, 8], knobs: {}, variants: [{ name: 'c0-hue30', knobs: { c0: '#2B6FFF' } }] });
});

test('extra float inputs (tiltX, tiltY) become float arguments on every side; a knob may be called color', () => {
  const s = tempSpec('tilty', `name: tilty
kind: surface
knobs:
  color: { type: color, default: "#336699" }
  gain: { type: float, default: 2 }
inputs: [time, size, tiltX, { name: tiltY, default: -0.1 }]
shader:
  lang: glsl
  source: |
    vec4 tilty(vec2 uv, float t, float tiltX, float tiltY, vec3 color, float gain) {
        float a = clamp(0.5 + 0.5 * (uv.x * tiltX + uv.y * tiltY) * gain, 0.0, 1.0);
        return vec4(color * a, a);
    }
platforms:
  ios: { effect: colorEffect }
  web: { mount: canvas }
`);
  try {
    const { files } = build(s.path);
    const get = p => files.find(f => f.path === p).content;
    const metal = get('effects/tilty/tilty.metal');
    assert.match(metal, /half4 tilty\(float2 position, half4 sourceColor, float2 size, float t,\n {29}float tiltX, float tiltY, float3 color, float gain\) \{/);
    assert.match(metal, /return half4\(float4\(color \* a, a\)\);/);
    const swift = get('apps/showcase-ios/Sources/Generated/TiltyView.swift');
    assert.match(swift, /init\(t: Float\? = nil,\n {9}tiltX: Float = 0\.0,\n {9}tiltY: Float = -0\.1,\n {9}color: SIMD3<Float> = SIMD3<Float>\(0x33, 0x66, 0x99\) \/ 255,\n {9}gain: Float = 2\.0\) \{/);
    assert.match(swift, /\.float2\(geo\.size\), \.float\(t\),\n {24}\.float\(tiltX\), \.float\(tiltY\),\n {24}\.float3\(color\.x, color\.y, color\.z\),\n {24}\.float\(gain\)\)\)/);
    assert.ok(!swift.includes('TestMode'), 'the installable view must not need TestMode');
    const shim = get('apps/showcase-ios/Sources/Generated/TiltyView+TestMode.swift');
    assert.match(shim, /extension TiltyView \{\n    init\(t: Float\) \{\n        self\.init\(t: Optional\(t\),\n {18}tiltX: TestMode\.f\("tiltX", 0\.0\),\n {18}tiltY: TestMode\.f\("tiltY", -0\.1\),\n {18}color: TestMode\.hex\("color", "#336699"\),\n {18}gain: TestMode\.f\("gain", 2\.0\)\)/);
    const js = get('effects/tilty/web/tilty.js');
    assert.match(js, /uniform float tiltX, tiltY; uniform vec3 color; uniform float gain;/);
    assert.match(js, /o = tilty\(uv, t, tiltX, tiltY, color, gain\);/);
    assert.match(js, /DEFAULTS = \{ tiltX: 0\.0, tiltY: -0\.1, color: '#336699', gain: 2\.0 \}/);
    assert.match(get('skill/EFFECTS.md'), /- \*\*tilty\*\* \(surface\)\. Knobs: color = #336699, gain = 2\.0\. Inputs: time, size, tiltX, tiltY\./);
    assert.match(get('skill/EFFECTS.md'), /- \*\*aurora\*\* \(background\)/);
  } finally { s.done(); }
});

test('the entry signature must match the spec', () => {
  const s = tempSpec('mismatch', `name: mismatch
kind: background
knobs:
  a: { type: float, default: 1 }
  b: { type: color, default: "#000000" }
inputs: [time, size]
shader:
  lang: glsl
  source: |
    vec4 mismatch(vec2 uv, float t, vec3 b, float a) { return vec4(b * a, a); }
platforms:
  ios: { effect: colorEffect }
  web: { mount: canvas }
`);
  try {
    assert.throws(() => build(s.path), /knobs must appear in the entry signature in declared order; expected vec4 mismatch\(vec2 uv, float t, float a, vec3 b\)/);
  } finally { s.done(); }
});

test('translation errors point at the line in the spec file', () => {
  const s = tempSpec('bad', `name: bad
kind: background
inputs: [time, size]
shader:
  lang: glsl
  source: |
    vec4 bad(vec2 uv, float t) {
        float h = fract(sin(uv.x) * 9.0);
        return vec4(h);
    }
platforms:
  ios: { effect: colorEffect }
  web: { mount: canvas }
`);
  try {
    assert.throws(() => build(s.path), e => /bad\.yaml:8\) fract\(sin\(\.\.\.\)\) hash: integer hashes only, see AGENTS\.md/.test(e.message));
  } finally { s.done(); }
});

test('glslangValidator rejects a body that does not compile, at its spec line', { skip: !onPath('glslangValidator') && 'glslangValidator not on PATH' }, () => {
  const s = tempSpec('broken', `name: broken
kind: background
inputs: [time, size]
shader:
  lang: glsl
  source: |
    vec4 broken(vec2 uv, float t) {
        float h = uv.x + undefinedThing;
        return vec4(h);
    }
platforms:
  ios: { effect: colorEffect }
  web: { mount: canvas }
`);
  try {
    assert.throws(() => build(s.path), e => /glslangValidator rejected the shader/.test(e.message) && /broken\.yaml:8:.*undefinedThing/.test(e.message));
  } finally { s.done(); }
});

test('--check exits 1 and names the files when the build would change them', () => {
  const s = tempSpec('fresh', `name: fresh
kind: background
inputs: [time, size]
shader:
  lang: glsl
  source: |
    vec4 fresh(vec2 uv, float t) { return vec4(uv, 0.0, 1.0); }
platforms:
  ios: { effect: colorEffect }
  web: { mount: canvas }
`);
  try {
    const r = isomer('build', '--check', s.path);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /missing {2}effects\/fresh\/fresh\.metal/);
    assert.match(r.stderr, /differs {2}skill\/EFFECTS\.md/);
  } finally { s.done(); }
});

test('platforms.web.demo hands the live page to a demo module and leaves test mode alone', () => {
  const spec = demo => `name: demoed
kind: background
inputs: [time, size]
shader:
  lang: glsl
  source: |
    vec4 demoed(vec2 uv, float t) { return vec4(uv, 0.0, 1.0); }
platforms:
  ios: { effect: colorEffect }
  web: { mount: canvas${demo ? `, demo: ${demo}` : ''} }
`;
  const page = r => r.files.find(f => f.path === 'effects/demoed/web/index.html').content;
  const plain = tempSpec('demoed', spec()), withDemo = tempSpec('demoed', spec('demo.js')), bad = tempSpec('demoed', spec('demoed.js'));
  try {
    const a = build(plain.path), b = build(withDemo.path);
    assert.doesNotMatch(page(a), /import\(|q\.has\('demo'\)/);
    assert.match(page(b), /if \(q\.has\('t'\) && !q\.has\('demo'\)\) \{ render\(parseFloat\(q\.get\('t'\)\), knobs\); document\.title = 'ready'; \}/);
    assert.match(page(b), /import\('\.\/demo\.js'\)\.then\(m => m\.default\(\{ canvas: c, render, knobs, t: /);
    // the demo is a page concern only: the registry item and the other files do not change
    const same = (x, spec) => x.split(spec.path).join('<spec>');
    for (const f of a.files.filter(f => !f.path.endsWith('index.html') && f.path !== 'skill/EFFECTS.md')) {
      assert.equal(same(b.files.find(g => g.path === f.path).content, withDemo), same(f.content, plain), f.path);
    }
    assert.throws(() => build(bad.path), /platforms\.web\.demo must be the file name of a module next to index\.html/);
  } finally { plain.done(); withDemo.done(); bad.done(); }
});

test('spec errors exit 2 with a message', () => {
  const s = tempSpec('nope', 'name: nope\nkind: text\n');
  try {
    const r = isomer('build', s.path);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /nope\.yaml: kind "text" is not supported by compiler v0/);
  } finally { s.done(); }
});

const SHADER = (name, entry, extra = '') => `name: ${name}
kind: background
knobs:
  a: { type: float, default: 1 }
inputs: [time, size]
${extra}shader:
  lang: glsl
  source: |
    ${entry}
platforms:
  ios: { effect: colorEffect }
  web: { mount: canvas }
`;

test('sizePts: the web passes r / dpr and sets a dpr uniform; Swift and Metal use the size in points', () => {
  const s = tempSpec('pts', SHADER('pts', 'vec4 pts(vec2 uv, vec2 sizePts, float t, float a) { return vec4(uv * sizePts * a, 0.0, 1.0); }'));
  try {
    const { files } = build(s.path);
    const js = files.find(f => f.path === 'effects/pts/web/pts.js').content;
    assert.match(js, /uniform float a; uniform float dpr;\\n\$\{glslBody\}/);
    assert.match(js, /o = pts\(uv, r \/ dpr, t, a\);/);
    assert.match(js, /for \(const n of \['r', 't', 'a', 'dpr'\]\)/);
    assert.match(js, /gl\.uniform2f\(u\.r, canvas\.width, canvas\.height\); gl\.uniform1f\(u\.t, t\);\n    gl\.uniform1f\(u\.dpr, \(d => \(d > 0 \? Math\.min\(16, Math\.max\(1 \/ 16, d\)\) : 1\)\)\(Number\(dpr\(\)\)\)\);/);
    // the host's ratio comes in through mount (React passes the capped one it sized the canvas with)
    assert.match(js, /export function mount\(canvas, \{ preserveDrawingBuffer = false, dpr = \(\) => window\.devicePixelRatio \|\| 1 \} = \{\}\) \{/);
    assert.match(files.find(f => f.path === 'effects/pts/pts.metal').content, /float2 sizePts = size;/);
  } finally { s.done(); }
});

test('pixel: the web passes gl_FragCoord.xy; Swift passes the display scale after t', () => {
  const s = tempSpec('px', SHADER('px', 'vec4 px(vec2 uv, vec2 pixel, float t, float a) { return vec4(fract(pixel * a), 0.0, 1.0); }'));
  try {
    const { files } = build(s.path);
    assert.match(files.find(f => f.path === 'effects/px/web/px.js').content, /o = px\(uv, gl_FragCoord\.xy, t, a\);/);
    const swift = files.find(f => f.path === 'apps/showcase-ios/Sources/Generated/PxView.swift').content;
    assert.match(swift, /@Environment\(\\\.displayScale\) private var displayScale/);
    assert.match(swift, /\.float2\(geo\.size\), \.float\(t\), \.float\(Float\(displayScale\)\),\n {24}\.float\(a\)/);
  } finally { s.done(); }
});

test('fixture: the spec gives times and variants; a variant may only set knobs and inputs', () => {
  const s = tempSpec('fx', SHADER('fx', 'vec4 fx(vec2 uv, float t, float a) { return vec4(a); }', 'fixture:\n  times: [0, 0.5, 2]\n  variants:\n    - { name: double-a, knobs: { a: 2.0 } }\n'));
  try {
    const { files } = build(s.path);
    assert.deepEqual(JSON.parse(files.find(f => f.path === 'effects/fx/fixture.json').content), { times: [0, 0.5, 2], knobs: {}, variants: [{ name: 'double-a', knobs: { a: 2 } }] });
  } finally { s.done(); }
  const bad = tempSpec('fx', SHADER('fx', 'vec4 fx(vec2 uv, float t, float a) { return vec4(a); }', 'fixture:\n  times: [0]\n  variants:\n    - { name: nope, knobs: { b: 2.0 } }\n'));
  try { assert.throws(() => build(bad.path), /fixture variant nope: "b" is not a knob or input/); } finally { bad.done(); }
});

test('platforms.ios.view names the Swift type and the files; it must spell the effect name', () => {
  const s = tempSpec('glassy', SHADER('glassy', 'vec4 glassy(vec2 uv, float t, float a) { return vec4(a); }').replace('{ effect: colorEffect }', '{ effect: colorEffect, view: GlasSyView }'));
  try {
    const { files } = build(s.path);
    const paths = files.map(f => f.path);
    assert.ok(paths.includes('apps/showcase-ios/Sources/Generated/GlasSyView.swift'));
    assert.ok(paths.includes('apps/showcase-ios/Sources/Generated/GlasSyView+TestMode.swift'));
    assert.match(files.find(f => f.path.endsWith('GlasSyView.swift')).content, /struct GlasSyView: View \{/);
    const item = JSON.parse(files.find(f => f.path === 'effects/glassy/registry-item.json').content);
    assert.equal(item.title, 'GlasSy');
  } finally { s.done(); }
  const bad = tempSpec('glassy', SHADER('glassy', 'vec4 glassy(vec2 uv, float t, float a) { return vec4(a); }').replace('{ effect: colorEffect }', '{ effect: colorEffect, view: OtherView }'));
  try { assert.throws(() => build(bad.path), /platforms\.ios\.view OtherView must spell the effect name glassy/); } finally { bad.done(); }
});

test('the registry item inlines the standalone view and the Metal file, never the TestMode shim', () => {
  const item = JSON.parse(readFileSync(join(REPO_ROOT, 'effects/holo/registry-item.json'), 'utf8'));
  assert.deepEqual(item.isomer.platforms.ios.files.map(f => f.path), ['apps/showcase-ios/Sources/Generated/HoloView.swift', 'effects/holo/holo.metal']);
  for (const f of item.isomer.platforms.ios.files) assert.ok(!f.content.includes('TestMode'), `${f.path} mentions TestMode`);
});

test('a shader with no knobs: init(t: Float? = nil), and the shim cannot call itself', () => {
  const s = tempSpec('bare', `name: bare
kind: background
inputs: [time, size]
shader:
  lang: glsl
  source: |
    vec4 bare(vec2 uv, float t) { return vec4(uv, 0.0, 1.0); }
platforms:
  ios: { effect: colorEffect }
  web: { mount: canvas }
`);
  try {
    const { files } = build(s.path);
    assert.match(files.find(f => f.path.endsWith('BareView.swift')).content, /init\(t: Float\? = nil\) \{\n        self\.t = t\n    \}/);
    // Optional(t) is a Float?, which init(t: Float) does not take, so this calls the standalone init
    assert.match(files.find(f => f.path.endsWith('BareView+TestMode.swift')).content, /init\(t: Float\) \{\n        self\.init\(t: Optional\(t\)\)\n    \}/);
  } finally { s.done(); }
});

// ---------------------------------------------------------------- tool warnings

test('warnings from a successful glslang or Metal run are printed as build warnings', { skip: process.platform === 'win32' && 'fake tools are shell scripts' }, () => {
  const bin = mkdtempSync(join(tmpdir(), 'isomer-fake-tools-'));
  const tool = (name, out) => { const p = join(bin, name); writeFileSync(p, `#!/bin/sh\n${out}\nexit 0\n`); chmodSync(p, 0o755); };
  tool('glslangValidator', `echo "$1"\necho "WARNING: 0:3: 'q' : variable is never used"`);
  tool('xcrun', `echo "shader.metal:12:5: warning: unused variable 'q' [-Wunused-variable]" >&2`);
  try {
    const r = spawnSync(process.execPath, [CLI, 'build', '--check', 'specs/aurora.yaml'], { cwd: REPO_ROOT, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stderr, /^warning: glslangValidator: WARNING: (specs\/aurora\.yaml:\d+|fragment shader line 3): 'q' : variable is never used$/m);
    assert.match(r.stderr, /^warning: metal: shader\.metal:12:5: warning: unused variable 'q' \[-Wunused-variable\]$/m);
  } finally { rmSync(bin, { recursive: true, force: true }); }
});
