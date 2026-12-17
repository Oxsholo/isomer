#!/usr/bin/env node
// Writes Sources/Generated/Catalog.swift: the public catalog the showcase app shows, so the app bundles no JSON.
// Reads, from the repo root:
//   catalog.json                          order, hero, categories, one-line demo captions
//   effects/<name>/knobs.json             knob and input names, order and defaults
//   effects/<name>/knob-groups.json       resolved group and core presentation facts
//   specs/<name>.yaml                     which names are knobs (with min/max) and which are live inputs
//   the effect's parity record            score, base frames and caught mistakes, only where shownScore() gives a
//                                         score (packages/checker/lib/proof.mjs), into Sources/Generated/CatalogParity.swift
//   apps/site/src/lib/effect-notes.json   presets, knob notes, poster moments and slider ranges (shared with the site)
// An effect is included only when its generated SwiftUI view exists and Sources/Showcase/EffectRenderer.swift
// draws it; anything else in catalog.json is listed as skipped. Then it checks every EffectRenderer call against
// the generated init: labels in order, k.f for floats and k.c for colours. Exits 1 on a mismatch.
//   node apps/showcase-ios/scripts/gen-catalog.mjs
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runState, shownScore } from '../../../packages/checker/lib/proof.mjs';
import { writeOutputs } from '../../../packages/checker/lib/outputs.mjs';

// --check: compare with the committed file instead of writing it, and exit 1 when it differs (npm test runs this).
const CHECK = process.argv.includes('--check');
const emit = (file, text) => {
  if (!CHECK) return writeFileSync(file, text);
  if (!existsSync(file) || readFileSync(file, 'utf8') !== text) { console.error(`${file} is not what the script would write; rerun it`); process.exit(1); }
};
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const app = resolve(here, '..');
const out = join(app, 'Sources/Generated/Catalog.swift');
// The scores are an output of the parity run, so they live in their own file (lib/proof.mjs lists it as one).
const parityOut = join(app, 'Sources/Generated/CatalogParity.swift');
// writing takes the outputs lock and marks Sources/Generated INCOMPLETE until the proof state is checked again at the end
let session;
try { session = CHECK ? null : writeOutputs(root, 'node apps/showcase-ios/scripts/gen-catalog.mjs', [dirname(out)]); } catch (e) { console.error(`gen-catalog: ${e.message}`); process.exit(1); }
const proofState = session?.state ?? runState(root);
const parityEntries = [];
const rendererFile = join(app, 'Sources/Showcase/EffectRenderer.swift');
// The compiler's own YAML parser, so specs read exactly as `isomer build` reads them.
const YAML = createRequire(join(root, 'packages/compiler/package.json'))('yaml');

const readJSON = (p) => JSON.parse(readFileSync(p, 'utf8'));
const catalog = readJSON(join(root, 'catalog.json'));
const notesFile = join(root, 'apps/site/src/lib/effect-notes.json');
const notes = existsSync(notesFile) ? readJSON(notesFile) : {};
const renderer = existsSync(rendererFile) ? readFileSync(rendererFile, 'utf8') : '';

const capitalised = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const str = (s) => `"${String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
const num = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) throw new Error(`not a finite number: ${n}`);
  return Number.isInteger(v) ? `${v}.0` : String(v);
};
const isHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
const value = (v) => (isHex(v) ? `.color(${str(v.toUpperCase())})` : `.number(${num(v)})`);
const valueMap = (o) => {
  const entries = Object.entries(o ?? {});
  return entries.length ? `[${entries.map(([k, v]) => `${str(k)}: ${value(v)}`).join(', ')}]` : '[:]';
};

// The site's slider rule (apps/site/src/lib/catalog.ts rangeOf), so a knob has the same range on both.
function rangeOf(knob, def, noteRange) {
  const d = Number(def);
  let [min, max] = noteRange ?? (d === 0 ? [-1, 1] : d > 0 ? [0, Math.max(1, d * 2)] : [d * 2, -d * 2]);
  if (typeof knob.min === 'number') min = knob.min;
  if (typeof knob.max === 'number') max = knob.max;
  const span = max - min;
  const step = knob.step ?? (span >= 100 ? 1 : span >= 10 ? 0.1 : 0.01);
  return { min, max, step };
}

const pretty = (id) => id.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase());

const included = [];
const skipped = [];
for (const entry of catalog.effects) {
  const { name } = entry;
  const specPath = join(root, 'specs', `${name}.yaml`);
  const knobsPath = join(root, 'effects', name, 'knobs.json');
  if (!existsSync(specPath) || !existsSync(knobsPath)) { skipped.push([name, 'no spec or knobs.json yet']); continue; }
  const spec = YAML.parse(readFileSync(specPath, 'utf8'));
  const view = spec?.platforms?.ios?.view ?? `${capitalised(name)}View`;
  if (!existsSync(join(app, 'Sources/Generated', `${view}.swift`))) { skipped.push([name, `no Sources/Generated/${view}.swift`]); continue; }
  if (!renderer.includes(`case "${name}":`)) { skipped.push([name, 'EffectRenderer.swift has no case for it']); continue; }

  const note = notes[name] ?? {};
  const inputs = (spec.inputs ?? [])
    .map((i) => (typeof i === 'string' ? { name: i, default: 0 } : { name: i.name, default: i.default ?? 0 }))
    .filter((i) => i.name !== 'time' && i.name !== 'size');
  const order = Object.entries(readJSON(knobsPath));
  const groupsPath = join(root, 'effects', name, 'knob-groups.json');
  const groups = existsSync(groupsPath) ? readJSON(groupsPath) : {};
  const knobs = [];
  const live = [];
  for (const [key, def] of order) {
    const k = spec.knobs?.[key];
    if (k) {
      const presentation = groups[key] ?? k;
      const color = k.type === 'color';
      const r = color ? { min: 0, max: 1, step: 0 } : rangeOf(k, def, note.ranges?.[key]);
      knobs.push(`                CatalogKnob(name: ${str(key)}, kind: .${color ? 'color' : 'float'}, number: ${color ? '0.0' : num(def)}, hex: ${str(color ? String(def).toUpperCase() : '')}, min: ${num(r.min)}, max: ${num(r.max)}, step: ${num(r.step)}, note: ${str(note.knobNotes?.[key] ?? '')}, group: ${presentation.group === undefined ? 'nil' : str(presentation.group)}, core: ${presentation.core === undefined ? 'nil' : String(presentation.core)}),`);
    } else if (inputs.some((i) => i.name === key)) {
      live.push(`CatalogInput(name: ${str(key)}, value: ${num(def)})`);
    } else {
      throw new Error(`${name}: knobs.json has "${key}", which specs/${name}.yaml lists as neither a knob nor an input`);
    }
  }

  const parity = `Catalog.parity[${str(name)}]`;
  const shown = shownScore(root, name, proofState);
  if (shown) {
    const p = shown.record;
    const frames = (p.frames ?? []).filter((f) => (f.variant ?? 'base') === 'base')
      .map((f) => `.init(t: ${num(f.t)}, headline: ${num(f.headline)}, pixelRatio: ${num(f.pixelRatio)}, chanMax: ${num(f.chanMax)}, regionDE: ${num(f.regionDEmax)})`);
    const mistakes = Object.entries(p.variants ?? {})
      .map(([id, v]) => `.init(name: ${str(pretty(id))}, caught: ${!!(v.expectedToFail && v.fails)}, headline: ${num(v.minHeadline ?? 0)})`);
    // Two frames to a line keeps the file short as the catalog grows.
    const rows = [];
    for (let i = 0; i < frames.length; i += 2) rows.push(frames.slice(i, i + 2).join(', '));
    parityEntries.push(`        ${str(name)}: CatalogParity(
                min: ${num(p.summary.minHeadline)}, mean: ${num(p.summary.meanHeadline)}, pass: ${!!p.summary.pass}, passLine: ${num(p.summary.passLine)},
                date: ${str(p.date)}, device: ${str(p.device)}, web: ${str(p.web)},
                frames: [${rows.length ? `\n                    ${rows.join(',\n                    ')},\n                ` : ''}],
                mistakes: [${mistakes.join(', ')}]),`);
  }

  const posterT = typeof spec.poster?.t === 'number' ? spec.poster.t : typeof note.posterT === 'number' ? note.posterT : 2;
  const presets = (note.presets ?? []).map((pr) => `CatalogPreset(name: ${str(pr.name)}, knobs: ${valueMap(pr.knobs)})`);
  included.push(`        CatalogEffect(
            name: ${str(name)}, title: ${str(entry.title ?? capitalised(name))}, category: ${str(entry.category ?? 'Backgrounds')}, kind: ${str(spec.kind ?? 'background')},
            caption: ${str(entry.demo ?? '')},
            summary: ${str(spec.description ?? '')},
            posterT: ${num(posterT)},
            knobs: [
${knobs.join('\n')}
            ],
            inputs: [${live.join(', ')}],
            presets: [${presets.length ? `\n                ${presets.join(',\n                ')},\n            ` : ''}],
            parity: ${parity}),`);
}

const names = new Set(catalog.effects.map((e) => e.name).filter((n) => !skipped.some(([s]) => s === n)));
const categories = (catalog.categories ?? []).filter((c) => catalog.effects.some((e) => names.has(e.name) && (e.category ?? 'Backgrounds') === c));
const hero = names.has(catalog.hero) ? catalog.hero : [...names][0];

emit(parityOut, `// Generated by apps/showcase-ios/scripts/gen-catalog.mjs from the parity records, only where
// packages/checker/lib/proof.mjs shownScore() gives a score. An output of the parity run. Do not edit; rerun the script.
import Foundation

extension Catalog {
    static let parity: [String: CatalogParity] = [${parityEntries.length ? `\n${parityEntries.join('\n')}\n    ` : ':'}]
}
`);
emit(out, `// Generated by apps/showcase-ios/scripts/gen-catalog.mjs from catalog.json, effects/*/knobs.json, specs/*.yaml,
// the parity records and apps/site/src/lib/effect-notes.json. Do not edit; rerun the script.
${skipped.length ? `// Skipped: ${skipped.map(([n, why]) => `${n} (${why})`).join('; ')}.\n` : ''}import Foundation

extension Catalog {
    static let hero = ${str(hero)}
    static let categories: [String] = [${categories.map(str).join(', ')}]

    static let effects: [CatalogEffect] = [
${included.join('\n')}
    ]
}
`);
console.log(`wrote ${out} (${included.length} effects${skipped.length ? `; skipped ${skipped.map(([n, why]) => `${n}: ${why}`).join(', ')}` : ''})`);

// ---------------------------------------------------------------- renderer check
// Every EffectRenderer case must call the generated init with its labels in order, reading floats with k.f, scene
// doubles with k.d and colours with k.c from the knob or input of the same name.
const problems = [];
for (const name of names) {
  const spec = YAML.parse(readFileSync(join(root, 'specs', `${name}.yaml`), 'utf8'));
  const view = spec?.platforms?.ios?.view ?? `${capitalised(name)}View`;
  const swift = readFileSync(join(app, 'Sources/Generated', `${view}.swift`), 'utf8');
  // Shader views take `t: Float?` and Float knobs; scene views (Swing) take `t: Double?` and Double knobs, read with
  // k.d, and their clock is `t: k.sceneClock ? nil : Double(t)` so the detail page can hand them their own.
  const head = swift.match(/init\(t: (Float|Double)\? = nil/);
  if (!head) { problems.push(`${name}: no init(t: Float? = nil, ...) or init(t: Double? = nil, ...) in ${view}.swift`); continue; }
  const open = swift.indexOf(head[0]);
  const sig = swift.slice(open, swift.indexOf(') {', open));
  const want = [...sig.matchAll(/(\w+):\s*(Float|Double|SIMD3<Float>)\s*=/g)]
    .map((m) => `${m[1]}:${m[2] === 'Float' ? 'f' : m[2] === 'Double' ? 'd' : 'c'}`);
  const at = renderer.indexOf(`case "${name}":`);
  const rest = renderer.slice(at + 1);
  const end = Math.min(...['case "', 'default:'].map((m) => { const i = rest.indexOf(m); return i < 0 ? Infinity : i; }));
  const call = rest.slice(0, end);
  if (!call.includes(`${view}(`)) problems.push(`${name}: the renderer case does not build ${view}`);
  const clock = head[1] === 'Float' ? /\(t: t,/ : /\(t: k\.sceneClock \? nil : Double\(t\),/;
  if (!clock.test(call)) problems.push(`${name}: the call must start with \`${head[1] === 'Float' ? 't: t,' : 't: k.sceneClock ? nil : Double(t),'}\``);
  const args = [...call.matchAll(/(\w+):\s*k\.(f|d|c)\("(\w+)"\)/g)];
  const got = args.map((m) => `${m[1]}:${m[2]}`);
  const crossed = args.filter((m) => m[1] !== m[3]).map((m) => `${m[1]} <- ${m[3]}`);
  if (crossed.length) problems.push(`${name}: label reads another knob: ${crossed.join(', ')}`);
  if (got.join(',') !== want.join(',')) problems.push(`${name}: renderer call differs from ${view}.init\n    call: ${got.join(', ')}\n    init: ${want.join(', ')}`);
}
if (problems.length) {
  console.log(`\n${problems.length} MISMATCH(ES):`);
  for (const p of problems) console.log(`- ${p}`);
  process.exit(1);
}
console.log(`renderer calls match ${names.size} generated inits`);
try { session?.done(); } catch (e) { console.error(`gen-catalog: ${e.message}`); process.exit(1); }
