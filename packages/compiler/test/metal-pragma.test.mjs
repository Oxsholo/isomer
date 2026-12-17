// Every Metal file in the repository, generated or written by hand, keeps its arithmetic exact under a consumer's fast
// math: `#pragma METAL fp math_mode(safe)` before its first #include (see swift/README.md, "Fast math").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from '../src/build.mjs';

test('every tracked .metal file starts its code with the safe math pragma', () => {
  const files = execFileSync('git', ['ls-files', '*.metal'], { cwd: REPO_ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
  assert.ok(files.length > 100, `${files.length} Metal files`);
  const missing = files.filter((f) => {
    const code = readFileSync(join(REPO_ROOT, f), 'utf8').split('\n').filter((l) => l.trim() && !l.trim().startsWith('//'));
    return code[0]?.trim() !== '#pragma METAL fp math_mode(safe)';
  });
  assert.deepEqual(missing, []);
});
