// The release command (scripts/release/build.mjs) and the steps that ship its output. Tried on a scratch repository
// holding the working tree, committed with run outputs that make its records current. The site part (a full Next build
// with posters) is left to the end-to-end release; everything else is the real command.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MANIFEST } from '../lib/proof.mjs';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=t', ...a], { cwd, stdio: 'pipe', encoding: 'utf8', maxBuffer: 64 << 20 }).trim();
const run = (cwd, cmd, args, env = {}) => { const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 256 << 20, env: { ...process.env, ...env } }); return { code: r.status, out: `${r.stdout}${r.stderr}` }; };
const node = (cwd, args, env) => run(cwd, process.execPath, args, env);

let tmp, work, release;
before(() => {
  tmp = mkdtempSync(join(tmpdir(), 'isomer-release-test-'));
  work = join(tmp, 'work');
  for (const f of git(REPO, 'ls-files', '-co', '--exclude-standard').split('\n').filter(Boolean)) {
    if (!lstatSync(join(REPO, f), { throwIfNoEntry: false })?.isFile()) continue;
    mkdirSync(dirname(join(work, f)), { recursive: true });
    cpSync(join(REPO, f), join(work, f));
  }
  git(work, 'init', '-q'); git(work, 'add', '.'); git(work, 'commit', '-qm', 'the working tree');
  execFileSync('ln', ['-s', join(REPO, 'node_modules'), join(work, 'node_modules')]);
  // the run's outputs for this commit, as a person writes and commits them after a full run
  const manifest = JSON.parse(readFileSync(join(work, MANIFEST), 'utf8'));
  writeFileSync(join(work, MANIFEST), JSON.stringify({ ...manifest, commit: git(work, 'rev-parse', 'HEAD') }, null, 2) + '\n');
  for (const args of [['registry/build.mjs'], ['docs/launch/parity-table.mjs', '--write'], ['skill/build.mjs'], ['apps/showcase-ios/scripts/gen-parity.mjs'], ['apps/showcase-ios/scripts/gen-catalog.mjs']]) {
    const r = node(work, args);
    assert.equal(r.code, 0, `${args.join(' ')}: ${r.out}`);
  }
  git(work, 'add', '-A'); git(work, 'commit', '-qm', 'the run outputs');
  release = join(tmp, 'release');
});
after(() => rmSync(tmp, { recursive: true, force: true }));

const build = (env = {}, out = release) => node(work, ['scripts/release/build.mjs', '--out', out, '--parts', 'registry,skill,swift,packages,ios'], env);

test('the release command refuses a working folder with uncommitted changes to tracked files', () => {
  appendFileSync(join(work, 'specs/ember.yaml'), '\n# an edit\n');
  const r = build({}, join(tmp, 'dirty'));
  git(work, 'checkout', '--', 'specs/ember.yaml');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /the working folder has uncommitted changes to tracked files/);
  assert.ok(!existsSync(join(tmp, 'dirty')), 'nothing written');
});

test('a release is built from the commit alone: edits made in the working folder while it runs never reach it', { timeout: 900000 }, () => {
  const show = (p) => execFileSync('git', ['show', `HEAD:${p}`], { cwd: work, encoding: 'utf8', maxBuffer: 64 << 20 });
  const committed = show('effects/ember/web/ember.glsl.js');
  const auroraCommitted = show('effects/aurora/web/aurora.glsl.js');
  const hook = join(tmp, 'midrun.mjs');
  // save a black Ember shader, then undo it; and an Aurora edit that stays
  writeFileSync(hook, `import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
const p = 'effects/ember/web/ember.glsl.js', original = readFileSync(p, 'utf8');
writeFileSync(p, 'export default "vec4 ember(vec2 uv, float t) { return vec4(0.0, 0.0, 0.0, 1.0); }";\\n');
await new Promise((r) => setTimeout(r, 200));
writeFileSync(p, original);
appendFileSync('effects/aurora/web/aurora.glsl.js', '// an edit saved while the release ran\\n');
`);
  const r = build({ ISOMER_RELEASE_TEST_MIDRUN: hook });
  git(work, 'checkout', '--', 'effects/aurora/web/aurora.glsl.js');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /manifest verified/);
  const shipped = (name) => JSON.parse(readFileSync(join(release, 'registry', `${name}.json`), 'utf8')).files.find((f) => f.path.endsWith(`${name}.glsl.js`)).content;
  assert.equal(shipped('ember'), committed);
  assert.equal(shipped('aurora'), auroraCommitted);
  const m = JSON.parse(readFileSync(join(release, 'release-manifest.json'), 'utf8'));
  assert.equal(m.commit, git(work, 'rev-parse', 'HEAD'));
  assert.ok(Object.keys(m.files).length > 300, `${Object.keys(m.files).length} files listed`);
  for (const p of ['registry/index.json', 'skill/SKILL.md', 'swift/Package.swift', 'ios/apps/showcase-ios/project.yml']) assert.ok(p in m.files, p);
  assert.ok(Object.keys(m.files).some((f) => /^packages\/isomerui-react-.*\.tgz$/.test(f)));
  // and the release verifies for the steps that ship it
  const v = node(work, ['scripts/release/publish-package.mjs', release, 'react', '--dry-run']);
  assert.equal(v.code, 0, v.out);
  assert.match(v.out, /release of [0-9a-f]{7} verified/);
});

test('every deploy, publish and archive step refuses the working folder\'s own outputs', () => {
  const site = join(work, 'apps/site');
  mkdirSync(join(site, 'out/r'), { recursive: true }); writeFileSync(join(site, 'out/r/index.json'), '{}');
  for (const [args, what] of [
    [['apps/site/scripts/deploy.mjs', join(site, 'out'), '--cloudflare', '--dry-run'], 'deploy'],
    [['apps/site/scripts/deploy.mjs', work, '--vercel', '--dry-run'], 'deploy'],
    [['scripts/release/publish-package.mjs', join(work, 'packages/react'), 'react', '--dry-run'], 'publish-package'],
  ]) {
    const r = node(work, args);
    assert.equal(r.code, 2, `${args.join(' ')}: ${r.out}`);
    assert.match(r.out, new RegExp(`${what}: refused\\. .*is not a release folder`));
  }
  let r = run(work, 'bash', ['apps/showcase-ios/scripts/archive.sh', work]);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /archive: refused\. .*is not a release folder/);
  r = run(work, 'bash', ['apps/showcase-ios/scripts/testflight.sh', join(work, 'apps/showcase-ios/build')]);
  assert.equal(r.code, 2, r.out);
  r = run(join(work, 'packages/react'), 'npm', ['publish', '--dry-run']);
  assert.notEqual(r.code, 0);
  assert.match(r.out, /npm publish from the working folder is refused/);
  r = node(join(work, 'apps/site'), ['scripts/refuse-host-build.mjs']);
  assert.equal(r.code, 1);
  rmSync(join(site, 'out'), { recursive: true, force: true });
});

test('a release with one byte changed, or a file added, after it was built is refused', () => {
  assert.ok(existsSync(join(release, 'release-manifest.json')), 'the release from the test above');
  const item = join(release, 'registry/ember.json');
  const original = readFileSync(item);
  const changed = Buffer.from(original); changed[changed.length - 2] ^= 1;
  writeFileSync(item, changed);
  try {
    let r = node(work, ['scripts/release/publish-package.mjs', release, 'react', '--dry-run']);
    assert.equal(r.code, 2, r.out);
    assert.match(r.out, /registry\/ember\.json has changed since the release was built/);
    r = run(work, 'bash', ['apps/showcase-ios/scripts/archive.sh', release]);
    assert.equal(r.code, 2, r.out);
    assert.match(r.out, /archive: refused\. registry\/ember\.json has changed/);
  } finally { writeFileSync(item, original); }
  writeFileSync(join(release, 'registry/extra.json'), '{}');
  try {
    const r = node(work, ['scripts/release/publish-package.mjs', release, 'react', '--dry-run']);
    assert.equal(r.code, 2);
    assert.match(r.out, /registry\/extra\.json was not part of the release/);
  } finally { rmSync(join(release, 'registry/extra.json')); }
  // restored exactly: it verifies again, and archive.sh gets past verification to its own checks
  const r = run(work, 'bash', ['apps/showcase-ios/scripts/archive.sh', release], { TEAM: '' });
  assert.match(r.out, /verified release of [0-9a-f]{7}/);
  assert.match(r.out, /TEAM is unset/);
});

test('testflight.sh uploads only the archive archive.sh made: a swapped or edited archive is refused', () => {
  assert.ok(existsSync(join(release, 'release-manifest.json')), 'the release from the tests above');
  const out = `${release}-archive`, archive = join(out, 'Isomer.xcarchive');
  rmSync(out, { recursive: true, force: true });
  // stand-in archive contents, then the receipt archive.sh writes after xcodebuild archive
  const put = (p, c) => { mkdirSync(dirname(join(archive, p)), { recursive: true }); writeFileSync(join(archive, p), c); };
  put('Info.plist', '<plist>today</plist>'); put('Products/Applications/IsomerShowcase.app/default.metallib', 'shaders of this release');
  let r = node(work, ['scripts/release/archive-receipt.mjs', 'write', release, out]);
  assert.equal(r.code, 0, r.out);
  const flight = (env = { TEAM: '' }) => run(work, 'bash', ['apps/showcase-ios/scripts/testflight.sh', out], env);
  r = flight();
  assert.match(r.out, /Isomer\.xcarchive is the archive of release [0-9a-f]{7}/);
  assert.match(r.out, /TEAM is unset/, 'verified, then stopped at its own credentials check');
  // an older complete archive copied in, the receipt left in place
  rmSync(archive, { recursive: true });
  put('Info.plist', '<plist>an older build</plist>'); put('Products/Applications/IsomerShowcase.app/default.metallib', 'shaders of an older build');
  r = flight();
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /refused\. Isomer\.xcarchive is not the archive archive\.sh made from this release/);
  assert.doesNotMatch(r.out, /TEAM/);
  // a file added to the right archive is refused too
  rmSync(archive, { recursive: true });
  put('Info.plist', '<plist>today</plist>'); put('Products/Applications/IsomerShowcase.app/default.metallib', 'shaders of this release');
  assert.match(flight().out, /TEAM is unset/);
  put('Products/Applications/IsomerShowcase.app/extra.bin', 'x');
  assert.equal(flight().code, 2);
  rmSync(out, { recursive: true, force: true });
});

test('a release tag is made only on the commit a verified release was just built from, and is never pushed', () => {
  const tag = (...args) => node(work, ['scripts/release/tag.mjs', ...args]);
  let r = tag(release, '--tag', 'v0.0.1-test');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /tagged [0-9a-f]{7} as v0\.0\.1-test \(not pushed/);
  assert.equal(git(work, 'rev-list', '-n', '1', 'v0.0.1-test'), git(work, 'rev-parse', 'HEAD'));
  assert.match(git(work, 'tag', '-n9', 'v0.0.1-test'), /release-manifest\.json sha256 [0-9a-f]{64}/);
  assert.equal(git(work, 'remote'), '', 'nothing to push to here, and the script never pushes');
  r = tag(release, '--tag', 'v0.0.1-test');
  assert.equal(r.code, 2); assert.match(r.out, /already exists/);
  r = tag(release, '--tag', 'v0.0.2-test', '--commit', 'HEAD~1');
  assert.equal(r.code, 2); assert.match(r.out, /the release was built from [0-9a-f]{7}, not [0-9a-f]{7}/);
  r = tag(join(work, 'registry'), '--tag', 'v0.0.3-test');
  assert.equal(r.code, 2); assert.match(r.out, /is not a release folder/);
  const item = join(release, 'registry/ember.json'), original = readFileSync(item);
  writeFileSync(item, Buffer.concat([original, Buffer.from(' ')]));
  try { r = tag(release, '--tag', 'v0.0.4-test'); } finally { writeFileSync(item, original); }
  assert.equal(r.code, 2); assert.match(r.out, /has changed since the release was built/);
  git(work, 'tag', '-d', 'v0.0.1-test');
});
