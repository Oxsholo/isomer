// Records come only from the full fresh run (`--all`, one method for every effect). Every other mode is for
// debugging: it writes its report under out/check/<effect>/ and never touches a record or the manifest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { parseArgs, targetOf, remoteDirOf } from '../cli.mjs';
import { MANIFEST } from '../lib/proof.mjs';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));

test('--all is the one method: it takes no effect and no other flag', () => {
  assert.equal(parseArgs(['--all']).all, true);
  for (const extra of [['level'], ['--skip-ios'], ['--only-ios-from', '/tmp'], ['--times', '0'], ['--variant', 'base'], ['--web-gpu', 'webkit'], ['--frozen-only']]) {
    assert.throws(() => parseArgs(['--all', ...extra]), /--all takes no effect and no other flag/, extra.join(' '));
  }
  assert.deepEqual(targetOf('level', true, REPO).dir, join(REPO, 'effects', 'level'));
  assert.deepEqual(targetOf('level', false, REPO).dir, join(REPO, 'out', 'check', 'level'));
});

test('a run that reuses iPhone frames writes its report under out/check and no record', { timeout: 120000 }, () => {
  const frames = mkdtempSync(join(tmpdir(), 'isomer-old-frames-'));
  const record = join(REPO, 'effects/level/parity.json'), manifest = join(REPO, MANIFEST);
  const before = [record, manifest].map((p) => (existsSync(p) ? readFileSync(p, 'utf8') : null));
  try {
    const png = new PNG({ width: 1206, height: 2622 });
    writeFileSync(join(frames, 'ios-level-t0.png'), PNG.sync.write(png));
    execFileSync(process.execPath, [join(REPO, 'packages/checker/cli.mjs'), 'level', '--only-ios-from', frames, '--times', '0', '--frozen-only'], { cwd: REPO, stdio: 'pipe' }).toString();
  } catch (e) { if (e.status !== 1) throw e; /* the black frame fails, as it should */ }
  finally { rmSync(frames, { recursive: true, force: true }); }
  assert.deepEqual([record, manifest].map((p) => (existsSync(p) ? readFileSync(p, 'utf8') : null)), before, 'the record and the manifest are untouched');
  const report = JSON.parse(readFileSync(join(REPO, 'out/check/level/parity.json'), 'utf8'));
  assert.equal(report.run, undefined, 'a debug report is not part of any run');
  assert.match(readFileSync(join(REPO, 'out/check/level/PARITY.md'), 'utf8'), /A debug run: not a record/);
});

test('the remote iOS host has no built-in default: it comes from --ios-host or ISOMER_IOS_HOST', () => {
  const saved = process.env.ISOMER_IOS_HOST;
  try {
    delete process.env.ISOMER_IOS_HOST;
    assert.equal(parseArgs(['ember']).host, undefined);
    assert.equal(parseArgs(['ember', '--ios-host', 'my-mac']).host, 'my-mac');
    process.env.ISOMER_IOS_HOST = 'build-mac';
    assert.equal(parseArgs(['ember']).host, 'build-mac');
  } finally { if (saved === undefined) delete process.env.ISOMER_IOS_HOST; else process.env.ISOMER_IOS_HOST = saved; }
  assert.equal(remoteDirOf({}), 'isomer-check');
  assert.equal(remoteDirOf({ ISOMER_IOS_DIR: 'work/isomer/' }), 'work/isomer');
  for (const bad of ['/abs', '../up', 'a/../b', 'sp ace', '$HOME']) assert.throws(() => remoteDirOf({ ISOMER_IOS_DIR: bad }), /plain folder/, bad);
});
