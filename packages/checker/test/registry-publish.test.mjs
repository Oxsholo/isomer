// The registry build: one build at a time under the outputs lock, in place, with INCOMPLETE until it has checked
// itself; readers refuse a marked folder; --out refuses places inside the repository; a score appears only where
// shownScore() gives one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MANIFEST } from '../lib/proof.mjs';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const NAMES = ['ember', 'aurora'];
const T = (n) => n[0].toUpperCase() + n.slice(1);
const GENERATORS = ['docs/launch/parity-table.mjs', 'skill/build.mjs', 'apps/showcase-ios/scripts/gen-parity.mjs', 'apps/showcase-ios/scripts/gen-catalog.mjs', 'swift/build.mjs'];

// A scratch repository with the registry build and two effects, committed.
function sandbox() {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-registry-publish-'));
  const copy = (p) => { mkdirSync(dirname(join(dir, p)), { recursive: true }); cpSync(join(REPO, p), join(dir, p), { recursive: true }); };
  for (const p of ['registry/build.mjs', 'packages/checker/lib', 'packages/react/src/useIsomerCanvas.ts', 'packages/react/src/live.ts']) copy(p);
  writeFileSync(join(dir, 'catalog.json'), JSON.stringify({ effects: NAMES.map((name) => ({ name })) }));
  for (const name of NAMES) {
    copy(`effects/${name}/registry-item.json`); copy(`specs/${name}.yaml`); copy(`packages/react/src/${T(name)}.tsx`);
    const ci = JSON.parse(readFileSync(join(REPO, `effects/${name}/registry-item.json`), 'utf8'));
    for (const f of [...ci.files, ...(ci.isomer?.platforms?.ios?.files ?? [])]) copy(f.path);
  }
  writeFileSync(join(dir, '.gitignore'), 'registry/out\nINCOMPLETE\n/.isomer-outputs.lock\n');
  // the release check runs each score generator's --check; here each stands in, and fails when ISOMER_TEST_STALE names it
  for (const f of GENERATORS) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), `if (process.env.ISOMER_TEST_STALE === ${JSON.stringify(f)}) { console.error('${f}: the committed file is not what the records give'); process.exit(1); }\n`);
  }
  const git = (...a) => execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=t', ...a], { cwd: dir, stdio: 'pipe', encoding: 'utf8' }).trim();
  git('init', '-q'); git('add', '.'); git('commit', '-qm', 'one');
  const build = (...args) => {
    const env = typeof args.at(-1) === 'object' ? { ...process.env, ...args.pop() } : process.env;
    const r = spawnSync(process.execPath, ['registry/build.mjs', ...args], { cwd: dir, encoding: 'utf8', env });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };
  // the outputs of a passing full run of this commit
  const passRun = () => {
    const run = { id: 'run-1', commit: git('rev-parse', 'HEAD') };
    for (const name of NAMES) writeFileSync(join(dir, `effects/${name}/parity.json`), JSON.stringify({ run, summary: { pass: true, minHeadline: 99.5 }, live: { pass: true } }));
    writeFileSync(join(dir, MANIFEST), JSON.stringify({ ...run, effects: NAMES.map((name) => ({ name, pass: true })) }));
  };
  return { dir, git, build, passRun };
}

// Holds the outputs lock in another process until killed: { pid, stop() }.
function holdLock(dir, command = 'a test holder') {
  const p = spawn(process.execPath, ['--input-type=module', '-e',
    `import { takeLock } from ${JSON.stringify(join(REPO, 'packages/checker/lib/outputs.mjs'))}; takeLock(${JSON.stringify(dir)}, ${JSON.stringify(command)}); process.stdout.write('held'); setInterval(() => {}, 1000);`], { stdio: ['ignore', 'pipe', 'inherit'] });
  return new Promise((res) => p.stdout.once('data', () => res({ pid: p.pid, stop: () => new Promise((r) => { p.once('exit', r); p.kill(); }) })));
}

test('a failed build leaves INCOMPLETE in registry/out, every reader refuses it, and the next good build repairs it', () => {
  const { dir, git, build } = sandbox();
  try {
    assert.equal(build().code, 0);
    assert.ok(!existsSync(join(dir, 'registry/out/INCOMPLETE')));
    assert.ok(!lstatSync(join(dir, 'registry/out')).isSymbolicLink(), 'an ordinary folder, not a link');
    rmSync(join(dir, 'effects/aurora/registry-item.json'));
    let r = build();
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /registry\/out keeps INCOMPLETE, so nothing will publish it/);
    assert.ok(existsSync(join(dir, 'registry/out/INCOMPLETE')));
    // the readers that ship from it: the skill table, the Swift package, `isomer add --registry`
    const reader = (args) => { try { execFileSync(process.execPath, args, { cwd: REPO, stdio: 'pipe', encoding: 'utf8' }); return ''; } catch (e) { return `${e.stdout}${e.stderr}`; } };
    assert.match(reader([join(REPO, 'skill/build.mjs'), '--check', '--registry', join(dir, 'registry/out')]), /holds INCOMPLETE/);
    assert.match(reader([join(REPO, 'swift/build.mjs'), '--check', '--registry', join(dir, 'registry/out')]), /holds INCOMPLETE/);
    const web = mkdtempSync(join(tmpdir(), 'isomer-add-'));
    assert.match(reader([join(REPO, 'packages/cli/bin/isomer.mjs'), 'add', 'ember', '--registry', join(dir, 'registry/out'), '--web', web]), /holds INCOMPLETE/);
    assert.deepEqual(readdirSync(web), [], 'nothing installed');
    rmSync(web, { recursive: true, force: true });
    // and the release check, which builds first, fails the same way
    r = build('--release');
    assert.equal(r.code, 1);
    git('checkout', '--', 'effects/aurora/registry-item.json');
    assert.equal(build().code, 0);
    assert.ok(!existsSync(join(dir, 'registry/out/INCOMPLETE')), 'a good build removes the marker');
    assert.deepEqual(readdirSync(join(dir, 'registry/out')).sort(), ['aurora.json', 'ember.json', 'index.json']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('one build at a time: a second build stops at once and names the holder; a dead holder\'s lock is taken over', async () => {
  const { dir, build } = sandbox();
  try {
    const holder = await holdLock(dir, 'node registry/build.mjs (the first)');
    const t0 = Date.now();
    const r = build();
    assert.equal(r.code, 2, r.out);
    assert.match(r.out, new RegExp(`another command is writing the generated outputs: "node registry/build.mjs \\(the first\\)" \\(process ${holder.pid}, started `));
    assert.ok(Date.now() - t0 < 5000, 'it does not wait');
    assert.ok(!existsSync(join(dir, 'registry/out')), 'it wrote nothing');
    await holder.stop();
    // the holder was killed, so its lock file stays behind: the next build takes it over and says so
    assert.ok(existsSync(join(dir, '.isomer-outputs.lock')));
    const next = build();
    assert.equal(next.code, 0, next.out);
    assert.match(next.out, new RegExp(`taking over the outputs lock left by "node registry/build.mjs \\(the first\\)" \\(process ${holder.pid}, .*no longer running`));
    assert.ok(!existsSync(join(dir, '.isomer-outputs.lock')), 'released at exit');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--out refuses any place inside the repository, the published ones included', () => {
  const { dir, build } = sandbox();
  try {
    mkdirSync(join(dir, '..inside'));
    for (const where of ['registry/out', 'registry', 'apps/site/public/r', 'effects/ember', '.', '..inside/r']) {
      const r = build('--out', where);
      assert.equal(r.code, 2, where);
      assert.match(r.out, /inside the repository/, where);
    }
    const r = build('--only', 'ember');
    assert.equal(r.code, 2);
    assert.match(r.out, /--only needs --out/);
    const tmp = join(mkdtempSync(join(tmpdir(), 'isomer-registry-out-')), 'r');
    assert.equal(build('--only', 'ember', '--out', tmp).code, 0);
    assert.ok(existsSync(join(tmp, 'ember.json')));
    rmSync(dirname(tmp), { recursive: true, force: true });
    // beside the repository, reached through ..: outside
    const beside = `${dir}-beside`;
    assert.equal(build('--only', 'ember', '--out', join('..', `${dir.split('/').at(-1)}-beside`)).code, 0);
    assert.ok(existsSync(join(beside, 'ember.json')));
    rmSync(beside, { recursive: true, force: true });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a score ships only while the run manifest matches the repository; then the release check passes', () => {
  const { dir, build, passRun } = sandbox();
  try {
    passRun();
    let r = build('--release');
    assert.equal(r.code, 0, r.out);
    assert.equal(JSON.parse(readFileSync(join(dir, 'registry/out/ember.json'), 'utf8')).isomer.parity.headline, 99.5);
    // any change, here a React component, and every score is gone: still shipped, with no parity at all
    writeFileSync(join(dir, 'packages/react/src/Ember.tsx'), readFileSync(join(dir, 'packages/react/src/Ember.tsx'), 'utf8') + '\n// edited\n');
    r = build();
    assert.equal(r.code, 0, r.out);
    const item = JSON.parse(readFileSync(join(dir, 'registry/out/ember.json'), 'utf8'));
    assert.equal(item.isomer.parity, undefined);
    assert.doesNotMatch(readFileSync(join(dir, 'registry/out/index.json'), 'utf8'), /99\.5|parity/);
    r = build('--release');
    assert.equal(r.code, 1);
    assert.match(r.out, /release check FAILED: the repository differs from the run's commit/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the release check fails while a committed score file is not what its generator gives now', () => {
  const { dir, build, passRun } = sandbox();
  try {
    passRun();
    assert.equal(build('--release').code, 0);
    for (const f of GENERATORS) {
      const r = build('--release', { ISOMER_TEST_STALE: f });
      assert.equal(r.code, 1, f);
      assert.match(r.out, new RegExp(`release check FAILED: ${f.replace(/\./g, '\\.')} --check: .*not what the records give`, 's'), f);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a file changed while the registry is built: the build fails and leaves INCOMPLETE', () => {
  const { dir, build, passRun } = sandbox();
  try {
    passRun();
    assert.equal(build().code, 0);
    const edit = join(dir, '..', `${dir.split('/').at(-1)}-edit.mjs`);
    writeFileSync(edit, `import { appendFileSync } from 'node:fs'; appendFileSync('packages/react/src/Ember.tsx', '\\n// edited mid-build\\n');\n`);
    const r = build({ ISOMER_REGISTRY_TEST_MIDBUILD: edit });
    rmSync(edit);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /the repository changed while the registry was being built.*registry\/out keeps INCOMPLETE/s);
    assert.ok(existsSync(join(dir, 'registry/out/INCOMPLETE')), 'the items it wrote carry a score for the code before the change: marked');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('an input that is ignored by git, or a link, fails the build', () => {
  const { dir, git, build } = sandbox();
  try {
    assert.equal(build().code, 0);
    writeFileSync(join(dir, '.gitignore'), readFileSync(join(dir, '.gitignore'), 'utf8') + 'packages/react/src/useIsomerCanvas.ts\n');
    git('add', '.gitignore'); git('commit', '-qm', 'ignore an input');
    let r = build();
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /an input sits where the parity rule cannot see it: packages\/react\/src\/useIsomerCanvas\.ts is ignored by git.*keeps INCOMPLETE/s);
    git('checkout', '-q', 'HEAD~1', '--', '.gitignore'); git('commit', '-qm', 'not ignored');
    assert.equal(build().code, 0);
    renameSync(join(dir, 'packages/react/src/useIsomerCanvas.ts'), join(dir, 'packages/react/src/canvas.ts'));
    execFileSync('ln', ['-s', 'canvas.ts', join(dir, 'packages/react/src/useIsomerCanvas.ts')]);
    git('add', '.'); git('commit', '-qm', 'a link');
    r = build();
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /packages\/react\/src\/useIsomerCanvas\.ts is a symbolic link.*keeps INCOMPLETE/s);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
