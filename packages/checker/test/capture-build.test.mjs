// A failed simulator build must stop the capture with a non-zero exit and install nothing: an older app left in
// build/ must never be captured as if it were the current one. Xcode's tools are stubbed; the old app is real files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('../ios/', import.meta.url));

function stubs(buildExit) {
  const bin = mkdtempSync(join(tmpdir(), 'isomer-xcode-stubs-'));
  const log = join(bin, 'calls.log');
  const stub = (name, body) => { writeFileSync(join(bin, name), `#!/bin/bash\necho "${name} $*" >> "${log}"\n${body}\n`); chmodSync(join(bin, name), 0o755); };
  stub('xcodegen', 'exit 0');
  stub('xcodebuild', `echo "error: the build failed" >&2; exit ${buildExit}`);
  stub('xcrun', `if [[ "$1 $2" == "simctl list" ]]; then echo '{"devices":{"com.apple.CoreSimulator.SimRuntime.iOS-26-3":[{"name":"iPhone 17 Pro","udid":"STUB"}]}}'; fi; exit 0`);
  return { bin, log };
}

for (const script of ['capture.sh', 'capture-knobs.sh']) {
  test(`${script} stops when the build fails, and installs nothing`, () => {
    const { bin, log } = stubs(65);
    const out = mkdtempSync(join(tmpdir(), 'isomer-capture-out-'));
    // an older app where the build would have put the new one
    const old = join(HERE, '../../../apps/showcase-ios/build/Build/Products/Debug-iphonesimulator/IsomerShowcase.app');
    const made = !existsSync(old);
    if (made) mkdirSync(old, { recursive: true });
    try {
      const args = script === 'capture.sh' ? ['level', '0 0.5', out] : ['level', '0', out, '{}'];
      const r = spawnSync(join(HERE, script), args, { env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, encoding: 'utf8' });
      assert.notEqual(r.status, 0, `${script} exited 0 after a failed build`);
      assert.match(r.stderr, /xcodebuild failed \(exit 65\)/);
      const calls = readFileSync(log, 'utf8');
      assert.match(calls, /^xcodebuild /m);
      assert.doesNotMatch(calls, /simctl install|simctl launch|simctl io/, 'nothing was installed, launched or captured');
    } finally {
      if (made) rmSync(join(HERE, '../../../apps/showcase-ios/build'), { recursive: true, force: true });
      rmSync(bin, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true });
    }
  });
}
