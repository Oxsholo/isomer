#!/usr/bin/env node
// Checks Sources/Showcase/EffectCatalog.swift against the effects it describes. No Mac needed.
//   1. Shader effects: the catalog's knob order and types must equal the .metal stitchable signature after
//      `float t` (plus `float displayScale` when the catalog says displayScale: true). float -> float, color -> float3.
//   2. Every effect: knob names, order and defaults must equal effects/<name>/knobs.json (or spec.yaml defaults).
//   3. Every float knob: min < max and min <= default <= max.
//   4. Catalog has 20 effects and ParityData.swift has an entry for each.
//   5. Spring effects (press, togglespring, sliderrubber, shimmerloader, counterroll): the factory call in
//      `springFrame` labels `t:` then every catalog knob, in catalog order, each fed from the knob of the same name
//      with the right accessor (value for float, rgb for colour).
//   6. The four generated spring views: the Swift `init(t:...)` parameters equal the catalog knob names in order,
//      with Double for floats and SIMD3<Float> for colours, and the init defaults equal specs/<name>.yaml.
// Prints one line per effect and every mismatch; exits 1 if there are any.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const catalogSrc = readFileSync(join(here, '../Sources/Showcase/EffectCatalog.swift'), 'utf8');
const paritySrc = readFileSync(join(here, '../Sources/Showcase/ParityData.swift'), 'utf8');

// Only the `all` list, so doc comments and the example above it are not parsed.
const listStart = catalogSrc.indexOf('static let all: [EffectDef] = [');
const blocks = catalogSrc.slice(listStart).split('EffectDef(name: "').slice(1);

const problems = [];
const report = (name, msg) => problems.push(`${name}: ${msg}`);
const names = [];
const catalog = {};

for (const block of blocks) {
  const name = block.slice(0, block.indexOf('"'));
  names.push(name);
  const spring = /engine:\s*\.spring/.test(block);
  const displayScale = /displayScale:\s*true/.test(block);
  const knobs = [];
  for (const m of block.matchAll(/\.(f|c)\("(\w+)",\s*([^)]*)\)/g)) {
    const [, kind, kname, rest] = m;
    if (kind === 'f') {
      const [def, lo, hi] = rest.split(',').map((s) => Number(s.trim()));
      knobs.push({ name: kname, type: 'float', def, lo, hi });
    } else {
      knobs.push({ name: kname, type: 'color', def: rest.trim().replace(/^"|"$/g, '') });
    }
  }

  catalog[name] = knobs;

  // 3. ranges
  for (const k of knobs) {
    if (k.type !== 'float') continue;
    if (![k.def, k.lo, k.hi].every(Number.isFinite)) report(name, `${k.name}: unparseable float knob`);
    else if (!(k.lo < k.hi) || k.def < k.lo || k.def > k.hi) report(name, `${k.name}: default ${k.def} outside ${k.lo}..${k.hi}`);
  }

  // 2. names, order, defaults vs knobs.json (or spec.yaml)
  const dir = join(root, 'effects', name);
  let truth = null;
  if (existsSync(join(dir, 'knobs.json'))) {
    truth = Object.entries(JSON.parse(readFileSync(join(dir, 'knobs.json'), 'utf8'))).map(([n, v]) => [n, v]);
  } else if (existsSync(join(dir, 'spec.yaml'))) {
    truth = [...readFileSync(join(dir, 'spec.yaml'), 'utf8').matchAll(/^\s{2}(\w+):\s*\{\s*type:\s*(?:float|color),\s*default:\s*"?([^",}\s]+)"?/gm)]
      .map((m) => [m[1], /^-?[\d.]+$/.test(m[2]) ? Number(m[2]) : m[2]]);
  }
  if (!truth) report(name, 'no knobs.json or spec.yaml to compare defaults with');
  else {
    const got = knobs.map((k) => k.name).join(',');
    const want = truth.map(([n]) => n).join(',');
    if (got !== want) report(name, `knob names/order differ\n    catalog: ${got}\n    truth:   ${want}`);
    else {
      truth.forEach(([n, v], i) => {
        const k = knobs[i];
        const same = k.type === 'color' ? String(v).toLowerCase() === k.def.toLowerCase() : Math.abs(Number(v) - k.def) < 1e-9;
        if (!same) report(name, `${n}: default ${k.def} but source says ${v}`);
      });
    }
  }

  // 1. metal signature order
  if (spring) { console.log(`${name.padEnd(14)} spring  ${knobs.length} knobs (not a shader; names/defaults checked only)`); continue; }
  const metalFile = join(dir, `${name}.metal`);
  if (!existsSync(metalFile)) { report(name, `missing ${metalFile}`); continue; }
  const metal = readFileSync(metalFile, 'utf8');
  const sig = metal.match(new RegExp(`\\[\\[\\s*stitchable\\s*\\]\\]\\s*half4\\s+${name}\\s*\\(([^)]*)\\)`));
  if (!sig) { report(name, 'no stitchable signature found'); continue; }
  const params = sig[1].split(',').map((s) => s.trim().replace(/\s+/g, ' ')).map((s) => { const p = s.split(' '); return { type: p.slice(0, -1).join(' '), name: p[p.length - 1] }; });
  const fixed = params.slice(0, 4).map((p) => p.type).join(' | ');
  if (fixed !== 'float2 | half4 | float2 | float') report(name, `unexpected leading params: ${fixed}`);
  const rest = params.slice(4);
  const expected = [];
  if (displayScale) expected.push({ name: 'displayScale', type: 'float' });
  for (const k of knobs) expected.push({ name: k.name, type: k.type === 'color' ? 'float3' : 'float' });
  const fmt = (xs) => xs.map((x) => `${x.type} ${x.name}`).join(', ');
  if (fmt(rest) !== fmt(expected)) report(name, `argument order differs\n    metal:   ${fmt(rest)}\n    catalog: ${fmt(expected)}`);
  else console.log(`${name.padEnd(14)} shader  ok  (${fmt(rest)})`);
}

// 5 + 6. spring factory calls and generated inits
const GENERATED = { press: 'PressView', togglespring: 'ToggleSpringView', sliderrubber: 'SliderRubberView', shimmerloader: 'ShimmerLoaderView' };
const SPRINGS = [...Object.keys(GENERATED), 'counterroll'];
const hexToTriple = (h) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const PARAM = /(\w+):\s*(Double|SIMD3<Float>)\s*=\s*(SIMD3<Float>\(([^)]*)\)\s*\/\s*255|-?[\d.]+)/g;

for (const name of SPRINGS) {
  const knobs = catalog[name] ?? [];
  if (!knobs.length) { report(name, 'not in the catalog'); continue; }
  const want = knobs.map((k) => `${k.name}:${k.type === 'color' ? 'rgb' : 'value'}`).join(',');

  // 5. factory call in springFrame
  const at = catalogSrc.indexOf(`case "${name}":`, catalogSrc.indexOf('private static func springFrame'));
  if (at < 0) { report(name, 'no case in springFrame'); continue; }
  const rest = catalogSrc.slice(at + 1);
  const end = Math.min(...['case "', 'default:'].map((m) => { const i = rest.indexOf(m); return i < 0 ? Infinity : i; }));
  const call = rest.slice(0, end);
  const view = call.match(/AnyView\((\w+)\(/)?.[1];
  if (!call.includes('t: t,')) report(name, 'factory call must start with `t: t,`');
  const args = [...call.matchAll(/(\w+):\s*def\.(value|rgb)\("(\w+)",\s*in:\s*k\)/g)];
  const got = args.map((m) => `${m[1]}:${m[2]}`).join(',');
  const crossed = args.filter((m) => m[1] !== m[3]);
  if (crossed.length) report(name, `factory label differs from the knob it reads: ${crossed.map((m) => `${m[1]} <- ${m[3]}`).join(', ')}`);
  if (got !== want) { report(name, `factory call differs from catalog\n    call:    ${got}\n    catalog: ${want}`); continue; }

  if (!GENERATED[name]) { console.log(`${name.padEnd(14)} spring  factory ok (hand-written ${view}; ${knobs.length} knobs)`); continue; }
  if (view !== GENERATED[name]) report(name, `factory builds ${view}, expected ${GENERATED[name]}`);

  // 6. generated init vs catalog and spec
  const swiftFile = join(here, '../Sources/Generated', `${GENERATED[name]}.swift`);
  if (!existsSync(swiftFile)) { report(name, `missing ${swiftFile}`); continue; }
  const swift = readFileSync(swiftFile, 'utf8');
  const open = swift.indexOf('init(t: Double? = nil');
  if (open < 0) { report(name, 'no `init(t: Double? = nil, ...)` in the generated view'); continue; }
  const sig = swift.slice(open + 'init('.length, swift.indexOf(') {', open));
  const params = [...sig.matchAll(PARAM)]
    .map((m) => ({ name: m[1], type: m[2] === 'Double' ? 'float' : 'color', def: m[4] !== undefined ? m[4].split(',').map((x) => Number(x.trim())) : Number(m[3]) }));
  const leftover = sig.replace(/t:\s*Double\?\s*=\s*nil/, '').replace(PARAM, '').replace(/[,\s]/g, '');
  if (leftover) report(name, `could not parse init parameters: ${leftover}`);
  const swiftNames = params.map((p) => `${p.name}:${p.type}`).join(',');
  const catNames = knobs.map((k) => `${k.name}:${k.type}`).join(',');
  if (swiftNames !== catNames) { report(name, `init parameters differ from catalog\n    swift:   ${swiftNames}\n    catalog: ${catNames}`); continue; }

  const specSrc = readFileSync(join(root, 'specs', `${name}.yaml`), 'utf8');
  const knobsBlock = specSrc.split(/^knobs:\s*$/m)[1]?.split(/^\S/m)[0] ?? '';
  const spec = [...knobsBlock.matchAll(/^\s{2}(\w+):\s*\{\s*type:\s*(float|color),\s*default:\s*"?([^",}\s]+)"?/gm)]
    .map((m) => ({ name: m[1], type: m[2], def: m[2] === 'float' ? Number(m[3]) : m[3] }));
  if (spec.map((k) => k.name).join(',') !== knobs.map((k) => k.name).join(',')) { report(name, `spec knob names/order differ from catalog: ${spec.map((k) => k.name).join(',')}`); continue; }
  params.forEach((p, i) => {
    const k = knobs[i], sp = spec[i];
    const same = (want) => (p.type === 'float' ? Math.abs(p.def - want) < 1e-9 : hexToTriple(want).join(',') === p.def.join(','));
    if (!same(sp.def)) report(name, `${p.name}: Swift init default ${p.def} but specs/${name}.yaml says ${sp.def}`);
    if (!same(k.def)) report(name, `${p.name}: Swift init default ${p.def} but catalog says ${k.def}`);
  });
  console.log(`${name.padEnd(14)} spring  init ok  (labels, factory call and defaults agree: ${knobs.map((k) => k.name).join(', ')})`);
}

// 4. counts
if (names.length !== 20) report('catalog', `expected 20 effects, found ${names.length}`);
if (new Set(names).size !== names.length) report('catalog', 'duplicate effect names');
for (const n of names) if (!paritySrc.includes(`"${n}": Entry(`)) report(n, 'missing from ParityData.swift (rerun gen-parity.mjs)');

console.log(`\n${names.length} effects checked.`);
if (problems.length) {
  console.log(`\n${problems.length} MISMATCH(ES):`);
  for (const p of problems) console.log(`- ${p}`);
  process.exit(1);
}
console.log('no mismatches');
