// A release works from a clean clone in one documented command: `node registry/build.mjs --release` builds the
// registry in place under the outputs lock, then checks the committed score copies and the Swift package against it.
// (The previous release check read registry/out before anything had built it.) Tried on a fresh clone of the working
// tree in a temporary folder, at a commit whose run outputs say the run's records are current.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MANIFEST } from '../lib/proof.mjs';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=t', ...a], { cwd, stdio: 'pipe', encoding: 'utf8', maxBuffer: 64 << 20 }).trim();
const node = (cwd, ...args) => { const r = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', maxBuffer: 64 << 20 }); return { code: r.status, out: `${r.stdout}${r.stderr}` }; };
const linkPackages = (dir) => symlinkSync(join(REPO, 'node_modules'), join(dir, 'node_modules'));

test('a clean clone releases with one command', { timeout: 600000 }, () => {
  const tmp = mkdtempSync(join(tmpdir(), 'isomer-release-clone-'));
  try {
    // 1. the working tree as it is, committed in a scratch repository
    const work = join(tmp, 'work');
    for (const f of git(REPO, 'ls-files', '-co', '--exclude-standard').split('\n').filter(Boolean)) {
      const from = join(REPO, f);
      if (!lstatSync(from, { throwIfNoEntry: false })?.isFile()) continue;
      mkdirSync(dirname(join(work, f)), { recursive: true });
      cpSync(from, join(work, f));
    }
    git(work, 'init', '-q'); git(work, 'add', '.'); git(work, 'commit', '-qm', 'the working tree');
    // 2. the run's outputs for this commit: the records as they are, the manifest naming this commit, and the score
    //    copies written from them (what a person does after a full run), committed
    linkPackages(work);
    const manifest = JSON.parse(readFileSync(join(work, MANIFEST), 'utf8'));
    writeFileSync(join(work, MANIFEST), JSON.stringify({ ...manifest, commit: git(work, 'rev-parse', 'HEAD') }, null, 2) + '\n');
    for (const args of [['registry/build.mjs'], ['docs/launch/parity-table.mjs', '--write'], ['skill/build.mjs'],
      ['apps/showcase-ios/scripts/gen-parity.mjs'], ['apps/showcase-ios/scripts/gen-catalog.mjs']]) {
      const r = node(work, ...args);
      assert.equal(r.code, 0, `${args.join(' ')}: ${r.out}`);
    }
    git(work, 'add', '-A'); git(work, 'commit', '-qm', 'the run outputs');
    // 3. a fresh clone: no registry/out, nothing built
    const clone = join(tmp, 'clone');
    git(tmp, 'clone', '-q', work, clone);
    assert.ok(!existsSync(join(clone, 'registry/out')));
    linkPackages(clone);
    const r = node(clone, 'registry/build.mjs', '--release');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /release check passed: the run manifest matches the repository and all \d+ catalog effects have a passing record/);
    assert.ok(!existsSync(join(clone, 'registry/out/INCOMPLETE')));
    assert.ok(!existsSync(join(clone, '.isomer-outputs.lock')));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
