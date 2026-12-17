// One rule for the whole repository: records count only while nothing but the run's own outputs differs from the
// run's commit (lib/proof.mjs). Tried on a small scratch repository.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { MANIFEST, runState, shownScore, verdict } from '../lib/proof.mjs';

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-proof-'));
  const put = (p, c) => { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), c); };
  const git = (...a) => execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=t', ...a], { cwd: dir, stdio: 'pipe', encoding: 'utf8' }).trim();
  git('init', '-q');
  for (const [p, c] of Object.entries({
    'specs/fx.yaml': 'name: fx\n', 'effects/fx/fx.glsl': 'vec4 fx() {}\n', 'effects/fx/fixture.json': '{}\n', 'effects/fx/fx-atlas.png': 'png\n',
    'packages/react/src/Fx.tsx': 'export {}\n', 'packages/react/src/useIsomerCanvas.ts': 'export {}\n', 'swift/Sources/Isomer/fx.metal': '//\n',
    'README.md': 'intro\n<!-- parity:start -->\nold table\n<!-- parity:end -->\nend\n', 'docs/runs/old.md': 'x\n',
  })) put(p, c);
  git('add', '.'); git('commit', '-qm', 'one');
  const commit = git('rev-parse', 'HEAD');
  // a full run's outputs: the record, the manifest, the table, docs/runs
  const run = { id: 'run-1', commit };
  put('effects/fx/parity.json', JSON.stringify({ run, summary: { pass: true, minHeadline: 99.9 }, live: { pass: true } }));
  put('effects/fx/PARITY.md', '# fx\n');
  put(MANIFEST, JSON.stringify({ ...run, effects: [{ name: 'fx', pass: true }] }));
  put('README.md', 'intro\n<!-- parity:start -->\n| fx | 99.9 |\n<!-- parity:end -->\nend\n');
  put('docs/runs/new.md', 'y\n');
  git('add', '.'); git('commit', '-qm', 'the run\'s outputs');
  return { dir, put, git, commit };
}

test('a record counts while nothing but the run\'s own outputs differs from its commit', () => {
  const { dir } = repo();
  try {
    assert.equal(runState(dir).current, true, runState(dir).why);
    assert.deepEqual(shownScore(dir, 'fx')?.headline, 99.9);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('any other change anywhere makes every record absent: the files the per-file hashes missed included', () => {
  for (const [what, change] of [
    ['a React component', (r) => r.put('packages/react/src/Fx.tsx', 'export const x = 1\n')],
    ['the shared hook', (r) => r.put('packages/react/src/useIsomerCanvas.ts', '// edited\n')],
    ['a Swift package copy', (r) => r.put('swift/Sources/Isomer/fx.metal', '// edited\n')],
    ['an atlas', (r) => r.put('effects/fx/fx-atlas.png', 'other png\n')],
    ['a fixture', (r) => r.put('effects/fx/fixture.json', '{"times":[0]}\n')],
    ['a new file not committed', (r) => r.put('packages/new.mjs', '1\n')],
    ['a committed change', (r) => { r.put('specs/fx.yaml', 'name: fx\n# changed\n'); r.git('commit', '-qam', 'change'); }],
    ['README outside its score table', (r) => r.put('README.md', 'intro, edited\n<!-- parity:start -->\n| fx | 99.9 |\n<!-- parity:end -->\nend\n')],
    ['a deleted file', (r) => rmSync(join(r.dir, 'effects/fx/fx.glsl'))],
  ]) {
    const r = repo();
    try {
      change(r);
      const s = runState(r.dir);
      assert.equal(s.current, false, what);
      assert.equal(shownScore(r.dir, 'fx'), null, what);
      assert.equal(verdict(r.dir, 'fx').verdict, 'NONE', what);
    } finally { rmSync(r.dir, { recursive: true, force: true }); }
  }
});

test('the run\'s own outputs may change; a record from another run, a failed one, or a missing manifest shows nothing', () => {
  const r = repo();
  try {
    r.put('docs/runs/more.md', 'z\n');
    r.put('effects/fx/PARITY.md', '# fx, regenerated\n');
    r.put('README.md', 'intro\n<!-- parity:start -->\n| fx | regenerated |\n<!-- parity:end -->\nend\n');
    assert.equal(runState(r.dir).current, true, runState(r.dir).why);
    r.put('effects/fx/parity.json', JSON.stringify({ run: { id: 'run-0', commit: r.commit }, summary: { pass: true, minHeadline: 99.9 }, live: { pass: true } }));
    assert.equal(shownScore(r.dir, 'fx'), null, 'a record from another run');
    r.put('effects/fx/parity.json', JSON.stringify({ run: { id: 'run-1', commit: r.commit }, summary: { pass: false, minHeadline: 80 }, live: { pass: true } }));
    assert.equal(shownScore(r.dir, 'fx'), null, 'a failed record');
    rmSync(join(r.dir, MANIFEST));
    assert.equal(runState(r.dir).current, false);
    r.put(MANIFEST, JSON.stringify({ id: 'run-1', commit: '0'.repeat(40), effects: [{ name: 'fx' }] }));
    assert.match(runState(r.dir).why, /not in this repository/);
  } finally { rmSync(r.dir, { recursive: true, force: true }); }
});

test('a tracked symbolic link or nested repository makes every record absent, and a full run refuses to start', async () => {
  const { refuseFullRun } = await import('../cli.mjs');
  const { dir, git } = repo();
  try {
    assert.equal(runState(dir).current, true);
    assert.equal(refuseFullRun(dir), null);
    execFileSync('ln', ['-s', 'Fx.tsx', join(dir, 'packages/react/src/Link.tsx')]);
    git('add', '.'); git('commit', '-qm', 'a link');
    assert.match(runState(dir).why, /symbolic link or nested repository.*Link\.tsx/);
    assert.equal(shownScore(dir, 'fx'), null);
    assert.match(refuseFullRun(dir), /refuses a repository that tracks a symbolic link.*Link\.tsx/);
    git('rm', '-q', 'packages/react/src/Link.tsx'); git('commit', '-qm', 'no link');
    assert.equal(refuseFullRun(dir), null);
    git('update-index', '--add', '--cacheinfo', `160000,${git('rev-parse', 'HEAD')},vendor/lib`); git('commit', '-qm', 'a nested repository');
    assert.match(runState(dir).why, /symbolic link or nested repository.*vendor\/lib/);
    assert.match(refuseFullRun(dir), /vendor\/lib/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('an input that is ignored, a run output or a link is named; installed packages are not inputs', async () => {
  const { inputProblems } = await import('../lib/proof.mjs');
  const { dir, put, git } = repo();
  try {
    put('.gitignore', 'build/\n*.local.ts\n');
    put('build/gen.ts', 'x\n'); put('packages/react/src/a.local.ts', 'x\n'); put('node_modules/p/index.js', 'x\n');
    execFileSync('ln', ['-s', 'Fx.tsx', join(dir, 'packages/react/src/L.tsx')]);
    git('add', '.gitignore'); git('commit', '-qm', 'ignore');
    assert.deepEqual(inputProblems(dir, ['packages/react/src/Fx.tsx', 'node_modules/p/index.js']), []);
    const bad = inputProblems(dir, ['build/gen.ts', 'packages/react/src/a.local.ts', 'effects/fx/parity.json', 'docs/runs/new.md', 'packages/react/src/L.tsx']);
    assert.deepEqual(bad.sort(), [
      'build/gen.ts is ignored by git', 'docs/runs/new.md is one of the parity run\'s outputs', 'effects/fx/parity.json is one of the parity run\'s outputs',
      'packages/react/src/L.tsx is a symbolic link', 'packages/react/src/a.local.ts is ignored by git',
    ]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
