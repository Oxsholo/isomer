// What `isomer add` installs from the real registry built by registry/build.mjs: every catalog effect is a compiler item,
// copied as standalone SwiftUI (no TestMode, no IsomerSupport.swift), web files land in the layout TypeScript accepts.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { add } from '../src/add.mjs';
import { runState, shownScore } from '../../checker/lib/proof.mjs';

const REPO = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
// its own registry build, so tests running at the same time never share an output folder
const REG = join(mkdtempSync(join(tmpdir(), 'isomer-registry-items-')), 'registry');
const collect = () => { const lines = []; return { lines, log: l => lines.push(l) }; };
const item = name => JSON.parse(readFileSync(join(REG, `${name}.json`), 'utf8'));

before(() => { execFileSync('node', ['registry/build.mjs', '--out', REG], { cwd: REPO, stdio: 'pipe' }); });
after(() => rmSync(dirname(REG), { recursive: true, force: true }));

test('ember installs standalone Swift: no TestMode, no IsomerSupport, usage names EmberView', async () => {
  const out = mkdtempSync(join(tmpdir(), 'isomer-ember-'));
  try {
    const { lines, log } = collect();
    assert.equal(await add(['add', 'ember', '--registry', REG, '--swift', out], { log }), 0);
    const dir = join(out, 'Isomer');
    const files = readdirSync(dir).sort();
    assert.deepEqual(files, ['EmberView.swift', 'ember.metal']);
    for (const f of files) assert.doesNotMatch(readFileSync(join(dir, f), 'utf8'), /TestMode/, `${f} references TestMode`);
    const text = lines.join('\n');
    assert.match(text, /EmberView\(\)/);
    assert.match(text, /EmberView\(t: 1\.0\)/);
    assert.doesNotMatch(text, /TimelineView/);
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('the registry is exactly the catalog; a parity score appears only where shownScore gives one', () => {
  const index = JSON.parse(readFileSync(join(REG, 'index.json'), 'utf8'));
  const catalog = JSON.parse(readFileSync(join(REPO, 'catalog.json'), 'utf8')).effects.map(e => e.name);
  const names = index.items.map(i => i.name);
  assert.ok(names.every(n => catalog.includes(n)), 'the registry ships something not in catalog.json');
  assert.deepEqual(names, catalog);
  const state = runState(REPO);
  for (const i of index.items) {
    assert.deepEqual(i.isomer.platforms, ['web', 'ios']);
    const shown = shownScore(REPO, i.name, state);
    assert.deepEqual(i.isomer.parity ?? null, shown && { headline: shown.headline, url: `https://isomer.sh/effects/${i.name}` }, i.name);
    assert.deepEqual(item(i.name).isomer.parity ?? null, i.isomer.parity ?? null, i.name);
  }
});

test('web files land where TypeScript resolves them: React files flat, the runtime under runtimes/<name>/', async () => {
  const e = item('ember');
  assert.deepEqual(e.files.map(f => f.target), [
    'components/isomer/ember.tsx', 'components/isomer/useIsomerCanvas.ts',
    'components/isomer/runtimes/ember/ember.js', 'components/isomer/runtimes/ember/ember.glsl.js',
  ]);
  const tsx = e.files[0].content;
  assert.match(tsx, /from '\.\/runtimes\/ember\/ember\.js'/);
  assert.match(tsx, /from '\.\/useIsomerCanvas'/);
  const out = mkdtempSync(join(tmpdir(), 'isomer-ember-web-'));
  try {
    assert.equal(await add(['add', 'ember', '--registry', REG, '--web', out], collect()), 0);
    assert.deepEqual(readdirSync(join(out, 'components/isomer')).sort(), ['ember.tsx', 'runtimes', 'useIsomerCanvas.ts']);
    assert.deepEqual(readdirSync(join(out, 'components/isomer/runtimes/ember')).sort(), ['ember.glsl.js', 'ember.js']);
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('a shader item installs its view and .metal, usage names AuroraView', async () => {
  const a = item('aurora');
  assert.deepEqual(a.isomer.platforms.ios.files.map(f => f.path), ['Isomer/AuroraView.swift', 'Isomer/aurora.metal']);
  assert.equal(a.isomer.platforms.ios.view, 'AuroraView');
  assert.deepEqual(a.isomer.usage.ios.map(l => l.split('  //')[0]), ['AuroraView()', 'AuroraView(t: 1.0)']);
  assert.equal(a.isomer.platforms.web.component, 'Aurora');
  assert.ok(a.files.every(f => f.target.startsWith('components/isomer/')));
});

test('no compiler item ships IsomerSupport.swift or a TestMode reference', () => {
  const index = JSON.parse(readFileSync(join(REG, 'index.json'), 'utf8'));
  const compiled = index.items;
  assert.ok(compiled.length >= 70, `only ${compiled.length} compiler items`);
  for (const { name } of compiled) {
    for (const f of item(name).isomer.platforms.ios.files) {
      assert.notEqual(f.path, 'Isomer/IsomerSupport.swift', `${name} ships IsomerSupport.swift`);
      assert.doesNotMatch(f.content, /TestMode/, `${name}: ${f.path} references TestMode`);
    }
  }
});

test('a text effect (gilt) installs its glyph atlas PNG for iOS, byte for byte, and an edited PNG blocks the run', async () => {
  const g = item('gilt');
  assert.equal(g.isomer.image.file, 'gilt-atlas.png');
  const out = mkdtempSync(join(tmpdir(), 'isomer-gilt-'));
  try {
    const { lines, log } = collect();
    assert.equal(await add(['add', 'gilt', '--registry', REG, '--swift', out], { log }), 0);
    const dir = join(out, 'Isomer');
    assert.deepEqual(readdirSync(dir).sort(), ['GiltView.swift', 'IsomerMotion.swift', 'gilt-atlas.png', 'gilt.metal']);
    const png = readFileSync(join(dir, 'gilt-atlas.png'));
    assert.ok(png.equals(readFileSync(join(REPO, 'effects/gilt/gilt-atlas.png'))), 'installed PNG differs from the compiled atlas');
    assert.match(lines.join('\n'), /gilt-atlas\.png must be in the target's Copy Bundle Resources/);
    // the view loads it by that name and draws a note, not fatalError, when it is missing
    const view = readFileSync(join(dir, 'GiltView.swift'), 'utf8');
    assert.match(view, /image: CGImage\? = GiltView\.bundleImage\("gilt-atlas\.png"\)/);
    assert.doesNotMatch(view, /fatalError/);
    assert.match(view, /missingImage/);
    // a second run is unchanged; a different PNG on disk is an edit the overwrite check refuses
    const again = collect();
    assert.equal(await add(['add', 'gilt', '--registry', REG, '--swift', out], again), 0);
    assert.match(again.lines.join('\n'), /unchanged .*gilt-atlas\.png/);
    writeFileSync(join(dir, 'gilt-atlas.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    await assert.rejects(add(['add', 'gilt', '--registry', REG, '--swift', out], collect()), /gilt-atlas\.png[\s\S]*--overwrite/);
    assert.equal(await add(['add', 'gilt', '--registry', REG, '--swift', out, '--overwrite'], collect()), 0);
    assert.ok(readFileSync(join(dir, 'gilt-atlas.png')).equals(png));
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('--web alone writes no PNG: the web side carries the atlas in gilt.image.js', async () => {
  const out = mkdtempSync(join(tmpdir(), 'isomer-gilt-web-'));
  try {
    assert.equal(await add(['add', 'gilt', '--registry', REG, '--web', out], collect()), 0);
    const files = readdirSync(join(out, 'components/isomer/runtimes/gilt'));
    assert.ok(files.includes('gilt.image.js'));
    assert.ok(!files.some(f => f.endsWith('.png')));
  } finally { rmSync(out, { recursive: true, force: true }); }
});
