// The before-and-after comparison (test/hardware/shader-before-after.mjs) must never count a frame it did not
// really drawn and read as identical. Run in the software renderer with injected faults: readbacks that return nothing
// on every page, readbacks that fail on the first page only, a context lost on the first page, and draws that fail
// after a context's first, leaving the earlier frame's pixels in place (on every page, and on the first page only).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const NAME = 'ember';
const run = (fault) => {
  const out = mkdtempSync(join(tmpdir(), 'isomer-before-after-'));
  try {
    execFileSync(process.execPath, [join(REPO, 'packages/react/test/hardware/shader-before-after.mjs')], {
      env: { ...process.env, BEFORE: join(REPO, 'effects'), OUT: out, NAMES: NAME, SOFTWARE: '1', BROWSERS: 'chromium', FAULT: fault }, stdio: 'pipe' });
    return JSON.parse(readFileSync(join(out, 'shader-before-after-software.json'), 'utf8')).chromium.effects[NAME];
  } finally { rmSync(out, { recursive: true, force: true }); }
};

const none = run('zeros-always');
assert.equal(none.framesCompared, 0, 'no frame was read, so none is compared');
assert.equal(none.framesIdentical, 0, 'no unread frame counts as identical');
assert.equal(none.framesUnread, none.framesPlanned);
assert.match(none.unread[0].why, /all-zero frame/);
console.log(`every readback empty: ${none.framesPlanned} planned, ${none.framesCompared} compared, ${none.framesUnread} unread`);

// draws fail after the first on each context: pixels kept from an earlier frame must never pass for a new one
const stale = run('draw-always');
assert.ok(stale.framesUnread >= stale.framesPlanned - 8, `${stale.framesUnread} of ${stale.framesPlanned} unread`);
assert.equal(stale.framesCompared + stale.framesUnread, stale.framesPlanned);
assert.match(stale.unread[0].why, /the draw raised a graphics error/);
console.log(`every draw after a context's first fails: ${stale.framesPlanned} planned, ${stale.framesCompared} compared (each really drawn), ${stale.framesUnread} unread`);

for (const fault of ['zeros', 'lose', 'draw']) {
  const e = run(fault);
  assert.equal(e.framesUnread, 0, `${fault}: every frame read in the end`);
  assert.ok(e.framesReadOnRetry > 0, `${fault}: the failed frames were read on a retry in a fresh page`);
  assert.equal(e.framesIdentical, e.framesPlanned, `${fault}: the same files give identical frames`);
  console.log(`${fault} on the first page: ${e.framesPlanned} planned, ${e.framesReadOnRetry} read on a retry, ${e.framesIdentical} identical`);
}
