// Every published score goes through shownScore() (lib/proof.mjs), and the committed outputs match what the records
// give: the README table, the skill's effects table and the showcase app's generated score files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const run = (script, ...args) => execFileSync(process.execPath, [join(REPO, script), ...args], { cwd: REPO, encoding: 'utf8', stdio: 'pipe' });
// On a branch below the stack's records commit there are no records of its own code: the three checks of what the
// records give are skipped there, naming the run that covers it (lib/proof.mjs recordsAbove). Anywhere else they run.
const { runState, recordsAbove } = await import(new URL('../lib/proof.mjs', import.meta.url));
const below = (() => { if (runState(REPO).current) return false; const a = recordsAbove(REPO); return a ? `this branch is below its records: the run of ${a.commit.slice(0, 7)} on ${a.ref.replace(/^refs\/(heads|remotes)\//, '')}` : false; })();

test('the committed README score table is exactly what the records give', { skip: below }, () => {
  assert.match(run('docs/launch/parity-table.mjs', '--check'), /matches the records/);
});

// Every test that needs a registry builds its own, outside the repository: no test reads or writes registry/out.
test('the committed skill effects table is exactly what the records give', { skip: below }, () => {
  const reg = join(mkdtempSync(join(tmpdir(), 'isomer-skill-registry-')), 'r');
  try {
    run('registry/build.mjs', '--out', reg);
    run('skill/build.mjs', '--check', '--registry', reg);
  } finally { rmSync(dirname(reg), { recursive: true, force: true }); }
});

test('the committed Swift package is exactly what a fresh registry build gives', () => {
  const reg = join(mkdtempSync(join(tmpdir(), 'isomer-swift-registry-')), 'r');
  try {
    run('registry/build.mjs', '--out', reg);
    assert.match(run('swift/build.mjs', '--check', '--registry', reg), /matches the registry/);
  } finally { rmSync(dirname(reg), { recursive: true, force: true }); }
});

test('the showcase app\'s committed score files are exactly what the records give', { skip: below }, () => {
  run('apps/showcase-ios/scripts/gen-parity.mjs', '--check');
  run('apps/showcase-ios/scripts/gen-catalog.mjs', '--check');
});

// Only the proof module and the code that writes the records may even name a record file. Anything that shows a score
// asks shownScore(); a name in a comment counts too, so a reader cannot be added by writing around a pattern.
const ALLOWED = new Set(['packages/checker/lib/proof.mjs', 'packages/checker/cli.mjs', 'packages/checker/lib/aggregate.mjs']);
export function namesARecord(repo) {
  const files = execFileSync('git', ['ls-files'], { cwd: repo, encoding: 'utf8', maxBuffer: 64 << 20 }).split('\n')
    .filter((f) => f && /\.(mjs|cjs|js|jsx|ts|tsx|swift|py|sh|rb|yml|yaml)$/.test(f) && !/(^|\/)test\//.test(f) && !f.startsWith('docs/runs/') && !ALLOWED.has(f));
  const hits = [];
  for (const f of files) {
    readFileSync(join(repo, f), 'utf8').split('\n').forEach((line, k) => {
      if (/parity\.json|parity-run\.json|PARITY\.md/.test(line)) hits.push(`${f}:${k + 1}: ${line.trim()}`);
    });
  }
  return hits;
}

test('no source file outside the proof module and the record writer names a record file', () => {
  assert.deepEqual(namesARecord(REPO), []);
});
