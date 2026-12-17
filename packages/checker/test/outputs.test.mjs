// The outputs lock and the INCOMPLETE marker (lib/outputs.mjs), and the speed guard (lib/speed-guard.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCK, MARKER, markIncomplete, takeLock, unfinished } from '../lib/outputs.mjs';
import { rendererRefusal } from '../lib/speed-guard.mjs';

const LIB = fileURLToPath(new URL('../lib/outputs.mjs', import.meta.url));
const child = (dir, env = {}) => spawnSync(process.execPath, ['--input-type=module', '-e',
  `import { takeLock } from ${JSON.stringify(LIB)}; try { takeLock(${JSON.stringify(dir)}, 'child'); console.log('took it'); } catch (e) { console.log(e.message); process.exit(3); }`],
{ encoding: 'utf8', env: { ...process.env, ...env } });

test('a command started by the holder inherits the lock; any other process is refused while the holder lives', () => {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-lock-'));
  const saved = process.env.ISOMER_OUTPUTS_LOCK;
  try {
    const release = takeLock(dir, 'the parent');
    assert.ok(existsSync(join(dir, LOCK)));
    assert.equal(child(dir).stdout.trim(), 'took it', 'a child sees ISOMER_OUTPUTS_LOCK and goes ahead');
    const other = child(dir, { ISOMER_OUTPUTS_LOCK: '' });
    assert.equal(other.status, 3);
    assert.match(other.stdout, new RegExp(`another command is writing the generated outputs: "the parent" \\(process ${process.pid}`));
    release();
    assert.ok(!existsSync(join(dir, LOCK)), 'released');
    assert.equal(child(dir, { ISOMER_OUTPUTS_LOCK: '' }).stdout.trim(), 'took it');
  } finally { process.env.ISOMER_OUTPUTS_LOCK = saved ?? ''; if (!saved) delete process.env.ISOMER_OUTPUTS_LOCK; rmSync(dir, { recursive: true, force: true }); }
});

test('a lock whose process is gone, or which cannot be read, is taken over with a message', () => {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-lock-'));
  try {
    const dead = spawnSync(process.execPath, ['-e', 'console.log(process.pid)'], { encoding: 'utf8' }).stdout.trim();
    writeFileSync(join(dir, LOCK), JSON.stringify({ pid: Number(dead), command: 'a crashed build', started: 'earlier' }));
    let r = child(dir, { ISOMER_OUTPUTS_LOCK: '' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stderr, new RegExp(`taking over the outputs lock left by "a crashed build" \\(process ${dead}, started earlier\\), which is no longer running`));
    writeFileSync(join(dir, LOCK), 'not json');
    r = child(dir, { ISOMER_OUTPUTS_LOCK: '' });
    assert.equal(r.status, 0);
    assert.match(r.stderr, /taking over the outputs lock left by an unreadable lock file/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a marked folder, a missing folder and a missing file are each refused by name; a finished folder is not', () => {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-marker-'));
  try {
    const out = join(dir, 'out');
    assert.match(unfinished(out, [], dir), /out does not exist/);
    const finish = markIncomplete([out]);
    assert.ok(existsSync(join(out, MARKER)));
    writeFileSync(join(out, 'index.json'), '{}');
    assert.match(unfinished(out, ['index.json'], dir), /out holds INCOMPLETE: the build that wrote it did not finish/);
    finish();
    assert.equal(unfinished(out, ['index.json'], dir), null);
    assert.match(unfinished(out, ['index.json', 'ember.json'], dir), /out lacks ember\.json/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the speed guard refuses software renderers by name', () => {
  for (const r of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'Mesa softpipe'])
    assert.match(rendererRefusal(r), /draws in software/, r);
  assert.equal(rendererRefusal('ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)'), null);
  assert.equal(rendererRefusal('Apple GPU'), null);
});

test('a speed command reads the renderer its browser really uses, and refuses a software one', () => {
  const guard = fileURLToPath(new URL('../lib/speed-guard.mjs', import.meta.url));
  const pw = fileURLToPath(new URL('../web/package.json', import.meta.url));
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { createRequire } from 'node:module';
    import { refuseSoftwareBrowser } from ${JSON.stringify(guard)};
    const { chromium } = createRequire(${JSON.stringify(pw)})('playwright');
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] });
    await refuseSoftwareBrowser('a speed test', browser);
    console.log('it ran'); await browser.close();`], { encoding: 'utf8', timeout: 120000 });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /a speed test: not run: the browser draws in software \(.*SwiftShader/);
  assert.doesNotMatch(r.stdout, /it ran/);
});

// Run a second taker at the instant the first has created the lock file. The lock file must
// already say who holds it, so the second is refused (the old code created it empty, then wrote it).
test('a second taker started the instant the lock file appears is refused: the file is never empty', async () => {
  const fs = (await import('node:fs')).default;
  const { syncBuiltinESMExports } = await import('node:module');
  const dir = mkdtempSync(join(tmpdir(), 'isomer-lock-'));
  const saved = { openSync: fs.openSync, linkSync: fs.linkSync };
  let second = null;
  const probe = () => { if (second === null) second = child(dir, { ISOMER_OUTPUTS_LOCK: '' }); };
  fs.openSync = function (p, ...a) { const fd = saved.openSync(p, ...a); if (String(p).endsWith(LOCK) && a[0] === 'wx') probe(); return fd; };
  fs.linkSync = function (from, to) { const r = saved.linkSync(from, to); if (String(to).endsWith(LOCK)) probe(); return r; };
  syncBuiltinESMExports();
  try {
    const { takeLock: take } = await import(`../lib/outputs.mjs?probe=${Date.now()}`);
    const release = take(dir, 'the first', { log: () => {} });
    assert.ok(second, 'the probe ran');
    assert.equal(second.status, 3, `the second taker got the lock while the first held it: ${second.stdout}${second.stderr}`);
    assert.match(second.stdout, /another command is writing the generated outputs: "the first"/);
    release();
  } finally {
    Object.assign(fs, saved); syncBuiltinESMExports();
    delete process.env.ISOMER_OUTPUTS_LOCK;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a lock whose process id now belongs to another program is taken over', async () => {
  const { spawn } = await import('node:child_process');
  const dir = mkdtempSync(join(tmpdir(), 'isomer-lock-'));
  const other = spawn('sleep', ['60']);
  try {
    await new Promise((r) => setTimeout(r, 1500)); // the sleep starts after the lock below was taken
    writeFileSync(join(dir, LOCK), JSON.stringify({ pid: other.pid, command: 'an old build', started: new Date(Date.now() - 60000).toISOString() }));
    let r = child(dir, { ISOMER_OUTPUTS_LOCK: '' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stderr, /taking over the outputs lock left by "an old build"/);
    // the same with the start time recorded, as takeLock writes it now
    writeFileSync(join(dir, LOCK), JSON.stringify({ pid: other.pid, command: 'an old build', started: new Date().toISOString(), processStart: 'Mon Jan  1 00:00:00 2001' }));
    r = child(dir, { ISOMER_OUTPUTS_LOCK: '' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally { other.kill(); rmSync(dir, { recursive: true, force: true }); }
});
