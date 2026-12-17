import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, REPO_ROOT, SPRING_JS } from '../src/build.mjs';
import { parseExpr, emitExpr } from '../src/scene.mjs';

const KNOBS = [{ name: 'a', type: 'float' }, { name: 'b', type: 'float' }, { name: 'c', type: 'float' }, { name: 'tint', type: 'color' }];
const scope = { knobs: KNOBS, anims: new Set(['p']) };
const JS = { knob: n => `k.${n}`, anim: (n, f) => `${n}.${f}`, call: (fn, a) => (fn === 'clamp' ? `Math.min(${a[2]}, Math.max(${a[1]}, ${a[0]}))` : `Math.${fn}(${a.join(', ')})`) };
const js = src => emitExpr(parseExpr(src, scope, 'test'), JS);

function tempSpec(name, yaml) {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-scene-'));
  const path = join(dir, `${name}.yaml`);
  writeFileSync(path, yaml);
  return { path, dir, done: () => rmSync(dir, { recursive: true, force: true }) };
}

const SCENE = (body, knobs = '  a: { type: float, default: 1 }\n  tint: { type: color, default: "#336699" }\n') => `name: scn
kind: micro
knobs:
${knobs}inputs: [time]
${body}platforms:
  ios: {}
  web: { mount: dom }
`;

test('expressions keep their evaluation order: the right operand keeps its parentheses at equal precedence', () => {
  assert.equal(js('a - b - c'), 'k.a - k.b - k.c');
  assert.equal(js('a - (b - c)'), 'k.a - (k.b - k.c)');
  assert.equal(js('a + (b + c)'), 'k.a + (k.b + k.c)');
  assert.equal(js('(a + b) * c'), '(k.a + k.b) * k.c');
  assert.equal(js('a + b * c'), 'k.a + k.b * k.c');
  assert.equal(js('-a / 2 + 4'), '-k.a / 2 + 4');
  assert.equal(js('-(a + b)'), '-(k.a + k.b)');
  assert.equal(js('1 + 0.6 * abs(p.velocity) / 10'), '1 + 0.6 * Math.abs(p.velocity) / 10');
  assert.equal(js('clamp(p, 0, 1)'), 'Math.min(1, Math.max(0, p.value))');
  assert.equal(js('.5 * a'), '0.5 * k.a');
  assert.equal(emitExpr(parseExpr(280, scope, 't'), JS), '280');
});

test('expressions reject what the two sides cannot both compute', () => {
  const bad = (src, re) => assert.throws(() => parseExpr(src, scope, 'here'), e => re.test(e.message) && /^here: /.test(e.message));
  bad('a + nope', /"nope" is not a float knob or an animation/);
  bad('tint * 2', /"tint" is a colour knob; use it as a fill/);
  bad('sqrt(a)', /unknown function sqrt\(\)/);
  bad('min(a)', /min\(\) takes 2 or more argument\(s\)/);
  bad('clamp(a, 0)', /clamp\(\) takes 3 argument\(s\)/);
  bad('a.velocity', /only animations have fields/);
  bad('p.speed', /an animation has \.value and \.velocity/);
  bad('a +', /expression ends early/);
  bad('(a + b', /missing "\)"/);
  bad('a % 2', /unexpected character "%"/);
  assert.throws(() => parseExpr('p * 2', { knobs: KNOBS, allAnims: new Set(['p']), allowAnims: false }, 'motion.x'), /"p" is an animation; springs, segments and times may only use knobs and numbers/);
});

test('scene validation names the problem', () => {
  const fails = (body, re) => {
    const s = tempSpec('scn', SCENE(body));
    try { assert.throws(() => build(s.path), re); } finally { s.done(); }
  };
  const motion = 'motion:\n  m: { stiffness: 100, dampingRatio: a }\n';
  fails('scene:\n  - rect: { w: 10, h: 10 }\n', /scene\[0\]\.rect needs fill/);
  fails('scene:\n  - rect: { w: 10, h: 10, fill: tint, wobble: 1 }\n', /scene\[0\]\.rect: unknown field "wobble"/);
  fails('scene:\n  - star: { fill: tint }\n', /scene\[0\] must be one of \{ rect/);
  fails('scene:\n  - circle: { d: 4, fill: tint, scale: 2, scaleX: 1 }\n', /use scale or scaleX\/scaleY, not both/);
  fails('scene:\n  - circle: { d: 4, fill: "#12345" }\n', /"#12345" is not a colour knob or "#RRGGBB"/);
  fails(`${motion}animations:\n  q:\n    - { spring: m, to: 1 }\nscene:\n  - circle: { d: 4, fill: tint }\n`, /animations\.q\[0\]: the first segment needs from/);
  fails(`${motion}animations:\n  q:\n    - { spring: m, from: 0, to: 1, carryVelocity: true }\nscene:\n  - circle: { d: 4, fill: tint }\n`, /the first segment starts at rest/);
  fails(`${motion}animations:\n  q:\n    - { spring: other, from: 0, to: 1 }\nscene:\n  - circle: { d: 4, fill: tint }\n`, /spring "other" is not in motion \(m\)/);
  fails(`${motion}animations:\n  q:\n    - { spring: m, from: 0, to: 1 }\n    - { spring: m, to: 2 }\nscene:\n  - circle: { d: 4, fill: tint }\n`, /animations\.q\[1\]: a later segment needs at/);
  fails(`motion:\n  m: { stiffness: 100, dampingRatio: 0.5, mass: 2 }\nscene:\n  - circle: { d: 4, fill: tint }\n`, /"mass" is not part of a canonical spring/);
  fails(`${motion}animations:\n  value:\n    - { spring: m, from: 0, to: 1 }\nscene:\n  - circle: { d: 4, fill: tint }\n`, /animation name "value" must be/);
  fails('scene:\n  - circle: { id: a, d: 4, fill: tint }\n', /id "a" must be a unique lowerCamelCase identifier that is not a reserved word, a knob/);
  fails('shader: { lang: glsl, source: x }\nscene:\n  - circle: { d: 4, fill: tint }\n', /kind micro is a scene: it has scene and animations, not a shader/);
});

test('press: the JS and Swift spring chains are the hand-written ones, segment for segment', () => {
  const js = readFileSync(join(REPO_ROOT, 'effects/press/web/press.js'), 'utf8');
  assert.ok(js.includes([
    'export function pressScale(t, knobs = {}) {',
    '  const k = { ...DEFAULTS, ...knobs };',
    '  if (t < k.pressDuration) return springValue({ stiffness: k.downStiffness, dampingRatio: k.downDamping }, 1, k.pressedScale, 0, t);',
    '  const seg1 = springValue({ stiffness: k.downStiffness, dampingRatio: k.downDamping }, 1, k.pressedScale, 0, k.pressDuration);',
    '  return springValue({ stiffness: k.upStiffness, dampingRatio: k.upDamping }, seg1.value, 1, seg1.velocity, t - k.pressDuration);',
    '}',
  ].join('\n')));
  const swift = readFileSync(join(REPO_ROOT, 'apps/showcase-ios/Sources/Generated/PressView.swift'), 'utf8');
  assert.ok(swift.includes([
    '        if t < pressDuration {',
    '            return Self.segment(downStiffness, downDamping, from: 1, to: pressedScale, v0: 0, time: t)',
    '        }',
    '        let seg1 = Self.segment(downStiffness, downDamping, from: 1, to: pressedScale, v0: 0, time: pressDuration)',
    '        return Self.segment(upStiffness, upDamping, from: seg1.value, to: 1, v0: seg1.velocity, time: t - pressDuration)',
  ].join('\n')));
  assert.match(swift, /Spring\(mass: 1, stiffness: stiffness, damping: 2 \* ratio \* stiffness\.squareRoot\(\), allowOverDamping: true\)/);
  assert.match(swift, /if t <= 0 \{ return v0 \}/);
  assert.ok(!swift.includes('TestMode') && !swift.includes('.velocity(target'), 'standalone, and velocity is the closed form, never Spring.velocity');
});

test('three segments: boundary states chain forward; a segment with its own from and no carry needs none', async () => {
  const s = tempSpec('scn', SCENE(`motion:
  m: { stiffness: 300, dampingRatio: 0.5 }
  n: { stiffness: 90, dampingRatio: 1.4 }
animations:
  q:
    - { spring: m, from: 0, to: 1, at: 0.1 }
    - { spring: n, at: 0.3, to: a, carryVelocity: true }
    - { spring: m, at: a + 0.2, from: 0.5, to: 0 }
scene:
  - circle: { d: 10, offsetX: 50 * q, fill: tint }
`));
  try {
    const { files } = build(s.path);
    const js = files.find(f => f.path === 'effects/scn/web/scn.js').content;
    assert.ok(js.includes([
      '  if (t < 0.3) return springValue({ stiffness: 300, dampingRatio: 0.5 }, 0, 1, 0, t - 0.1);',
      '  const seg1 = springValue({ stiffness: 300, dampingRatio: 0.5 }, 0, 1, 0, 0.3 - 0.1);',
      '  if (t < k.a + 0.2) return springValue({ stiffness: 90, dampingRatio: 1.4 }, seg1.value, k.a, seg1.velocity, t - 0.3);',
      '  return springValue({ stiffness: 300, dampingRatio: 0.5 }, 0.5, 0, 0, t - (k.a + 0.2));',
    ].join('\n')), js);
    // run the generated runtime against a hand chain
    for (const f of files) { const p = join(s.dir, 'out', f.path); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, f.content); }
    const mod = await import(pathToFileURL(join(s.dir, 'out/effects/scn/web/scn.js')).href);
    const { springValue } = await import(pathToFileURL(join(REPO_ROOT, SPRING_JS)).href);
    const m = { stiffness: 300, dampingRatio: 0.5 }, n = { stiffness: 90, dampingRatio: 1.4 };
    const hand = t => {
      if (t < 0.3) return springValue(m, 0, 1, 0, t - 0.1);
      const b = springValue(m, 0, 1, 0, 0.3 - 0.1);
      if (t < 1.2) return springValue(n, b.value, 1, b.velocity, t - 0.3);
      return springValue(m, 0.5, 0, 0, t - 1.2);
    };
    for (const t of [0, 0.05, 0.1, 0.2, 0.3, 0.31, 0.8, 1.2, 1.25, 3]) assert.deepEqual(mod.scnQ(t), hand(t), `t = ${t}`);
    assert.equal(mod.scnQ(0.29).value, springValue(m, 0, 1, 0, 0.29 - 0.1).value);
  } finally { s.done(); }
});

test('DOM output: layout in margins, motion in a composited transform, circles at border-radius 50%', () => {
  const s = tempSpec('scn', SCENE(`motion:
  m: { stiffness: 300, dampingRatio: 0.5 }
animations:
  q:
    - { spring: m, from: 0, to: 1 }
scene:
  - rect: { id: base, w: 100, h: 20, radius: 4, y: -30, fill: "#2A2A33" }
  - circle: { id: dot, d: a * 10, x: -50, offsetX: 100 * q, scaleX: "1 + q.velocity / 100", fill: tint }
  - rect: { id: both, w: 10, h: 10, offsetX: q, offsetY: q, scale: q, fill: "mix(tint, #FFFFFF, clamp(q, 0, 1))" }
`));
  try {
    const { files } = build(s.path);
    const js = files.find(f => f.path === 'effects/scn/web/scn.js').content;
    assert.match(js, /const base = add\('position:absolute;left:50%;top:50%'\);/);
    assert.match(js, /const dot = add\('position:absolute;left:50%;top:50%;border-radius:50%'\);/);
    assert.match(js, /const baseW = 100, baseH = 20, baseX = 0, baseY = -30;/);
    assert.match(js, /base\.style\.margin = `\$\{baseY - baseH \/ 2\}px 0 0 \$\{baseX - baseW \/ 2\}px`;/);
    assert.match(js, /base\.style\.background = '#2A2A33';/);
    assert.match(js, /const dotW = k\.a \* 10, dotH = dotW, dotX = -50, dotY = 0;/);
    assert.match(js, /dot\.style\.transform = `translateX\(\$\{100 \* q\.value\}px\) scaleX\(\$\{1 \+ q\.velocity \/ 100\}\)`;/);
    assert.match(js, /both\.style\.transform = `translate\(\$\{q\.value\}px, \$\{q\.value\}px\) scale\(\$\{q\.value\}\)`;/);
    assert.match(js, /both\.style\.background = mix\(k\.tint, '#FFFFFF', Math\.min\(1, Math\.max\(0, q\.value\)\)\);/);
    assert.ok(!/base\.style\.transform/.test(js), 'a shape that does not move gets no transform');
    assert.equal(files.find(f => f.path === 'effects/scn/web/spring.js').content, readFileSync(join(REPO_ROOT, SPRING_JS), 'utf8'));
    const html = files.find(f => f.path === 'effects/scn/web/index.html').content;
    assert.match(html, /const render = mount\(document\.body\);/);
    assert.match(html, /if \(q\.has\('t'\)\) \{ render\(parseFloat\(q\.get\('t'\)\), knobs\); document\.title = 'ready'; \}/);
    assert.match(html, /parseFloat\(q\.get\('loop'\)\) > 0 \? parseFloat\(q\.get\('loop'\)\) : 0;/);
  } finally { s.done(); }
});

test('SwiftUI output: compound values become typed locals, offsets add layout position and offset', () => {
  const s = tempSpec('scn', SCENE(`motion:
  m: { stiffness: 300, dampingRatio: 0.5 }
animations:
  q:
    - { spring: m, from: 0, to: 1 }
scene:
  - rect: { id: base, w: 100, h: 20, radius: a / 2, y: -30, fill: "#2A2A33" }
  - circle: { id: dot, d: a * 10, x: -50 + a, offsetX: 100 * q, scaleX: "1 + q.velocity / 100", fill: tint }
  - rect: { id: tag, w: 10, h: 10, x: 5, fill: "mix(tint, #FFFFFF, clamp(q, 0, 1))" }
`));
  try {
    const { files } = build(s.path);
    const swift = files.find(f => f.path === 'apps/showcase-ios/Sources/Generated/ScnView.swift').content;
    assert.match(swift, /        let q = qAt\(t\)\n        let baseRadius: Double = a \/ 2\n        let dotD: Double = a \* 10\n        let dotScaleX: Double = 1 \+ q\.velocity \/ 100\n        let dotX: Double = -50 \+ a\n        let dotOffsetX: Double = 100 \* q\.value\n        let tagMix: Double = min\(1, max\(0, q\.value\)\)\n(?:        \/\/.*\n)*        return Color\.black\.overlay \{\n            ZStack \{/);
    assert.match(swift, /RoundedRectangle\(cornerRadius: CGFloat\(baseRadius\), style: \.circular\)[^\n]*\n {20}\.fill\(Color\(\.sRGB, red: 0x2A \/ 255\.0, green: 0x2A \/ 255\.0, blue: 0x33 \/ 255\.0, opacity: 1\)\)\n {20}\.frame\(width: 100, height: 20\)\n {20}\.offset\(y: -30\)/);
    assert.match(swift, /Circle\(\)\n {20}\.fill\(Self\.srgb\(tint\)\)\n {20}\.frame\(width: CGFloat\(dotD\), height: CGFloat\(dotD\)\)\n {20}\.scaleEffect\(x: CGFloat\(dotScaleX\), y: 1\)\n {20}\.offset\(x: CGFloat\(dotX \+ dotOffsetX\)\)/);
    assert.match(swift, /\.fill\(Self\.mix\(tint, SIMD3<Float>\(0xFF, 0xFF, 0xFF\) \/ 255, tagMix\)\)\n {20}\.frame\(width: 10, height: 10\)\n {20}\.offset\(x: 5\)/);
    assert.match(swift, /init\(t: Double\? = nil,\n {9}a: Double = 1\.0,\n {9}tint: SIMD3<Float> = SIMD3<Float>\(0x33, 0x66, 0x99\) \/ 255\) \{/);
    const shim = files.find(f => f.path === 'apps/showcase-ios/Sources/Generated/ScnView+TestMode.swift').content;
    assert.match(shim, /extension ScnView \{\n    init\(\) \{\n        self\.init\(t: TestMode\.tDouble,\n {18}a: TestMode\.d\("a", 1\.0\),\n {18}tint: TestMode\.hex\("tint", "#336699"\)\)\n    \}\n\}/);
    const item = JSON.parse(files.find(f => f.path === 'effects/scn/registry-item.json').content);
    assert.deepEqual(item.files.map(f => f.path), ['effects/scn/web/scn.js', 'effects/scn/web/spring.js']);
    assert.deepEqual(item.isomer.platforms.ios.files.map(f => f.path), ['apps/showcase-ios/Sources/Generated/ScnView.swift']);
  } finally { s.done(); }
});

test('a sweep gradient: same band geometry on both sides, no spring.js when nothing animates', () => {
  const s = tempSpec('scn', SCENE(`scene:
  - rect: { id: bar, w: 280, h: 18, radius: 9, fill: { gradient: { stops: [[tint, 0], ["#FFFFFF", 0.5], [tint, 1]], sweep: { period: a, length: 120, angle: 20 } } } }
`));
  try {
    const { files } = build(s.path);
    assert.ok(!files.some(f => f.path.endsWith('spring.js')));
    const js = files.find(f => f.path === 'effects/scn/web/scn.js').content;
    assert.match(js, /bar\.style\.background = sweep\(\[\[k\.tint, 0\], \['#FFFFFF', 0\.5\], \[k\.tint, 1\]\], barW, barH, k\.a, 120, 20, t\);/);
    assert.match(js, /return `linear-gradient\(\$\{90 \+ angle\}deg, /);
    const swift = files.find(f => f.path.endsWith('ScnView.swift')).content;
    assert.match(swift, /let barFill: LinearGradient = Self\.sweep\(\[\n {12}\.init\(color: Self\.srgb\(tint\), location: 0\),\n {12}\.init\(color: Color\(\.sRGB, red: 0xFF \/ 255\.0, green: 0xFF \/ 255\.0, blue: 0xFF \/ 255\.0, opacity: 1\), location: 0\.5\),\n {12}\.init\(color: Self\.srgb\(tint\), location: 1\),\n {8}\], w: 280, h: 18, period: a, length: 120, angle: 20, t: t\)/);
    assert.match(swift, /let x = max\(t, 0\) \/ period\n        let f = x - x\.rounded\(\.down\)/);
    assert.ok(!swift.includes('static func spring'));
  } finally { s.done(); }
});

// ---------------------------------------------------------------- clock wrapping, spring velocity, emitted numbers

test('the live clock is continuous on both sides unless the spec sets loop, then both wrap', () => {
  const body = `motion:
  m: { stiffness: 300, dampingRatio: 0.5 }
animations:
  q:
    - { spring: m, from: 0, to: 1 }
    - { spring: m, at: 3, to: 0 }
scene:
  - circle: { d: 10, offsetX: 50 * q, fill: tint }
`;
  for (const [loop, html, swift] of [
    ['', /: 0; const t0 = performance\.now\(\); \(function frame\(\) \{ const s = \(performance\.now\(\) - t0\) \/ 1000; render\(loop > 0 \? s % loop : s, knobs\);/, /render\(context\.date\.timeIntervalSince\(start\)\)/],
    ['loop: 3.5\n', /\? parseFloat\(q\.get\('loop'\)\) : 3\.5;/, /render\(context\.date\.timeIntervalSince\(start\)\.truncatingRemainder\(dividingBy: 3\.5\)\)/],
  ]) {
    const s = tempSpec('scn', SCENE(loop + body));
    try {
      const { files } = build(s.path);
      assert.match(files.find(f => f.path.endsWith('index.html')).content, html);
      assert.match(files.find(f => f.path.endsWith('ScnView.swift')).content, swift);
    } finally { s.done(); }
  }
  const bad = tempSpec('scn', SCENE('loop: 0\n' + body));
  try { assert.throws(() => build(bad.path), /loop must be a number of seconds > 0/); } finally { bad.done(); }
});

// The generated Swift velocity, turned into JS token by token, must give spring.js's velocity exactly.
function swiftVelocityAsJs(swift) {
  const start = swift.indexOf('    static func velocity(');
  const end = swift.indexOf('\n    }\n', start);
  const fn = swift.slice(swift.indexOf('{', start) + 1, end)
    .replace(/\blet /g, 'const ')
    .replace(/(\([^()]*\)|\w+)\.squareRoot\(\)/g, 'Math.sqrt($1)')
    .replace(/\b(exp|cos|sin|abs)\(/g, 'Math.$1(')
    .replace(/== \.infinity/g, '=== Infinity')
    .replace(/(if|else if) (.+) \{/g, '$1 ($2) {');
  return new Function('stiffness', 'ratio', 'from', 'to', 'v0', 't', fn);
}

test('Swift velocity is the closed form of spring.js, v0 exactly at t <= 0', async () => {
  const swift = readFileSync(join(REPO_ROOT, 'apps/showcase-ios/Sources/Generated/PressView.swift'), 'utf8');
  const velocity = swiftVelocityAsJs(swift);
  const { springValue } = await import(pathToFileURL(join(REPO_ROOT, SPRING_JS)).href);
  for (const ratio of [0, 0.3, 0.55, 1, 1 + 1e-12, 1.4, 30]) {
    for (const [from, to, v0] of [[1, 0.92, 0], [0.2, 0.8, -3.5], [0, 1, 12]]) {
      for (const t of [-1, 0, 1e-6, 0.08, 0.25, 1, 7, 1e6]) {
        const want = springValue({ stiffness: 220, dampingRatio: ratio }, from, to, v0, t).velocity;
        assert.equal(velocity(220, ratio, from, to, v0, t), want, `ratio ${ratio}, from ${from}, v0 ${v0}, t ${t}`);
      }
    }
  }
  assert.equal(velocity(220, 0.55, 1, 0, 7.25, 0), 7.25);
  assert.equal(velocity(220, 0.55, 1, 0, 7.25, -0.1), 7.25);
});

test('nested negation is parenthesised; numbers must be finite', () => {
  assert.equal(js('-(-a)'), '-(-k.a)');
  assert.equal(js('- -1'), '-(-1)');
  assert.equal(js('a - -b'), 'k.a - -k.b');
  assert.equal(emitExpr({ neg: { num: -2 } }, JS), '-(-2)');
  assert.throws(() => parseExpr('1e309', scope, 'here'), /here: 1e309 is not a finite number/);
  assert.throws(() => parseExpr('a * 1e400', scope, 'here'), /1e400 is not a finite number/);
});
