// The site sync (apps/site/scripts/sync-effects.mjs): one at a time under the outputs lock, in place, with INCOMPLETE
// in every folder it writes until its end checks pass. A sync whose repository changed while it ran (for
// example Ember's shader made black after the scores were read) or whose registry build failed leaves the markers, and
// scripts/verify-output.mjs, run before `next build`, refuses the site. Tried on a scratch copy with two effects;
// posters are skipped there (no Playwright in the copy), everything else is the real script.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MANIFEST } from '../lib/proof.mjs';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const NAMES = ['ember', 'aurora'];
const OUTPUT_DIRS = ['src/generated', 'public/fx', 'public/posters', 'public/captures', 'public/clips', 'public/r', 'public/_shared', 'public'];

function sandbox() {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-site-sync-'));
  const copy = (p) => { if (!existsSync(join(REPO, p))) return; mkdirSync(dirname(join(dir, p)), { recursive: true }); cpSync(join(REPO, p), join(dir, p), { recursive: true }); };
  const tracked = (p) => execFileSync('git', ['ls-files', p], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean);
  for (const p of ['registry/build.mjs', 'registry/.gitignore', 'packages/checker/lib', 'packages/react/src', 'skill/build.mjs', 'skill/SKILL.md',
    'apps/site/scripts', 'apps/site/src/lib', 'apps/site/package.json', 'apps/site/.gitignore', 'apps/showcase-ios/Sources/Generated', 'apps/showcase-ios/continuity', '.gitignore']) copy(p);
  for (const p of [...tracked('effects/_shared'), ...tracked('apps/site/public'), ...NAMES.flatMap((n) => [...tracked(`effects/${n}`), `specs/${n}.yaml`])]) copy(p);
  const catalog = JSON.parse(readFileSync(join(REPO, 'catalog.json'), 'utf8'));
  writeFileSync(join(dir, 'catalog.json'), JSON.stringify({ ...catalog, hero: 'ember', effects: catalog.effects.filter((e) => NAMES.includes(e.name)) }, null, 2));
  // only the YAML parser, so the copy has no Playwright and draws no posters
  mkdirSync(join(dir, 'node_modules'));
  symlinkSync(join(REPO, 'node_modules/yaml'), join(dir, 'node_modules/yaml'));
  const git = (...a) => execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=t', ...a], { cwd: dir, stdio: 'pipe', encoding: 'utf8' }).trim();
  git('init', '-q'); git('add', '.'); git('commit', '-qm', 'one');
  // the outputs of a passing full run of this commit: Ember and Aurora score 99.5
  const run = { id: 'run-1', commit: git('rev-parse', 'HEAD') };
  for (const n of NAMES) writeFileSync(join(dir, `effects/${n}/parity.json`), JSON.stringify({ run, summary: { pass: true, minHeadline: 99.5 }, live: { pass: true }, frames: [] }));
  writeFileSync(join(dir, MANIFEST), JSON.stringify({ ...run, effects: NAMES.map((name) => ({ name, pass: true })) }));
  const node = (script, env = {}) => {
    const r = spawnSync(process.execPath, [script], { cwd: join(dir, 'apps/site'), encoding: 'utf8', env: { ...process.env, ...env }, timeout: 240000 });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };
  const sync = (env) => node('scripts/sync-effects.mjs', env);
  const verify = () => node('scripts/verify-output.mjs');
  const marked = () => OUTPUT_DIRS.filter((d) => existsSync(join(dir, 'apps/site', d, 'INCOMPLETE')));
  const site = () => JSON.parse(readFileSync(join(dir, 'apps/site/src/generated/site.json'), 'utf8'));
  return { dir, git, sync, verify, marked, site };
}

test('a sync that finishes removes every marker, and the site builds from it with the scores it read', { timeout: 300000 }, () => {
  const { dir, sync, verify, marked, site } = sandbox();
  try {
    const r = sync();
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(marked(), []);
    assert.equal(verify().code, 0);
    assert.equal(site().effects.find((e) => e.name === 'ember').parity.summary.minHeadline, 99.5);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('Ember\'s shader turns black after the scores were read; the sync fails and the site will not build', { timeout: 300000 }, () => {
  const { dir, sync, verify, marked } = sandbox();
  try {
    const edit = join(dir, '..', `${dir.split('/').at(-1)}-black.mjs`);
    const module = join(dir, 'effects/ember/web/ember.glsl.js');
    writeFileSync(edit, `import { writeFileSync } from 'node:fs';
writeFileSync(${JSON.stringify(module)}, 'export default "vec4 ember(vec2 uv, float t) { return vec4(0.0, 0.0, 0.0, 1.0); }";\\n');\n`);
    const r = sync({ ISOMER_SYNC_TEST_MIDRUN: edit });
    rmSync(edit);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /the repository changed while the site was being synced.*its folders keep INCOMPLETE/s);
    assert.deepEqual(marked(), OUTPUT_DIRS, 'every folder it wrote is marked');
    const v = verify();
    assert.equal(v.code, 1);
    assert.match(v.out, /src\/generated holds INCOMPLETE: the sync that wrote it did not finish/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a sync whose registry build fails leaves the markers; the next good sync repairs the site', { timeout: 300000 }, () => {
  const { dir, sync, verify, marked } = sandbox();
  try {
    assert.equal(sync().code, 0);
    const failing = join(dir, 'failing-registry.mjs');
    writeFileSync(failing, 'console.error("the registry build failed"); process.exit(1);\n');
    const r = sync({ ISOMER_SYNC_REGISTRY_BUILD: failing });
    assert.notEqual(r.code, 0);
    assert.match(r.out, /the registry build failed/);
    assert.ok(marked().length > 0, 'marked');
    assert.equal(verify().code, 1);
    const again = sync();
    assert.equal(again.code, 0, again.out);
    assert.deepEqual(marked(), []);
    assert.equal(verify().code, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a sync started while another command holds the outputs lock stops at once and names it', { timeout: 300000 }, async () => {
  const { dir, sync, marked } = sandbox();
  try {
    const p = spawn(process.execPath, ['--input-type=module', '-e',
      `import { takeLock } from ${JSON.stringify(join(REPO, 'packages/checker/lib/outputs.mjs'))}; takeLock(${JSON.stringify(dir)}, 'node registry/build.mjs'); process.stdout.write('held'); setInterval(() => {}, 1000);`], { stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((r) => p.stdout.once('data', r));
    const t0 = Date.now();
    const r = sync();
    await new Promise((res) => { p.once('exit', res); p.kill(); });
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, new RegExp(`another command is writing the generated outputs: "node registry/build.mjs" \\(process ${p.pid}`));
    assert.ok(Date.now() - t0 < 10000);
    assert.deepEqual(marked(), [], 'it wrote nothing');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
