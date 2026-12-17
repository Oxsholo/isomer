#!/usr/bin/env node
// The one supported way to make anything that is published, packaged or archived.
//
//   npm run release:build -- --out <dir> [--commit <rev>] [--parts registry,skill,swift,packages,ios,site]
//
// 1. Takes a commit (HEAD by default) and refuses while the working folder has uncommitted changes to tracked files.
// 2. Exports exactly that commit into a new folder outside the repository (a detached git worktree in the system temp
//    folder), so no editor, dev server or other command can change what the release reads.
// 3. There, runs every generator check (all specs, the React components, the score copies, the Swift package against a
//    fresh registry) and the proof rule (the run's records current for this commit, every catalog effect passing).
// 4. Builds the parts into <dir>: the registry, the skill, the Swift package, the npm tarballs, the iPhone archive
//    inputs and the site's production build. The site shows the run's captures: they are not committed, so they are
//    copied from the working folder only where their SHA-256 matches the one the committed record holds for that frame.
// 5. Writes release-manifest.json (commit, time, SHA-256 of every file) and removes the exported folder.
// Every deploy, publish and archive step verifies that manifest and refuses anything else (scripts/release/manifest.mjs).
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeManifest, verifyRelease } from './manifest.mjs';

const REPO = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const ALL_PARTS = ['registry', 'skill', 'swift', 'packages', 'ios', 'site'];
const arg = (flag) => { const k = process.argv.indexOf(flag); return k > 0 ? process.argv[k + 1] : undefined; };
const fail = (m) => { console.error(`release:build: ${m}`); process.exit(1); };
const log = (m) => console.log(`release:build: ${m}`);
const sh = (cmd, args, cwd, opts = {}) => execFileSync(cmd, args, { cwd, stdio: opts.quiet ? 'pipe' : 'inherit', encoding: 'utf8', maxBuffer: 256 << 20, env: { ...process.env, ...opts.env } });
const git = (args, cwd = REPO) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 }).trim();
const sha256 = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

const OUT_ARG = arg('--out');
if (!OUT_ARG) fail('give --out <dir>, a new folder outside the repository');
const OUT = resolve(OUT_ARG);
{
  let d = OUT; while (!existsSync(d)) d = dirname(d);
  const rel = relative(realpathSync(REPO), realpathSync(d));
  if (!(rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel))) fail(`--out ${OUT_ARG} is inside the repository; give a folder outside it`);
  if (existsSync(OUT) && readdirSync(OUT).length) fail(`--out ${OUT_ARG} is not empty`);
}
const parts = (arg('--parts') ?? ALL_PARTS.join(',')).split(',');
for (const p of parts) if (!ALL_PARTS.includes(p)) fail(`unknown part "${p}" (${ALL_PARTS.join(', ')})`);

// 1. one commit, and a working folder with nothing uncommitted in tracked files
const commit = git(['rev-parse', '--verify', `${arg('--commit') ?? 'HEAD'}^{commit}`]);
const dirty = git(['status', '--porcelain', '--untracked-files=no']);
if (dirty) fail(`the working folder has uncommitted changes to tracked files; commit or stash them first:\n${dirty}`);

// 2. that commit, alone, in a folder nothing else uses
const tmp = mkdtempSync(join(tmpdir(), 'isomer-release-'));
const SRC = join(tmp, 'src');
let worktree = false;
const cleanup = () => {
  if (worktree) { try { git(['worktree', 'remove', '--force', SRC]); } catch { /* removed below */ } }
  rmSync(tmp, { recursive: true, force: true });
  try { git(['worktree', 'prune']); } catch { /* nothing to prune */ }
};
process.on('exit', cleanup);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));
git(['worktree', 'add', '--detach', '--quiet', SRC, commit]);
worktree = true;
log(`exported ${commit.slice(0, 7)} to ${SRC}`);
// (ISOMER_RELEASE_TEST_MIDRUN names a script run now, so a test can change the working folder while a release runs.)
if (process.env.ISOMER_RELEASE_TEST_MIDRUN) sh(process.execPath, [process.env.ISOMER_RELEASE_TEST_MIDRUN], REPO);

try {
  sh('npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], SRC, { quiet: true });

  // 3. every generator check, then the proof rule
  const specs = readdirSync(join(SRC, 'specs')).filter((f) => f.endsWith('.yaml')).sort();
  log(`checking ${specs.length} specs against what the compiler gives now`);
  const stale = [];
  for (const s of specs) {
    try { sh(process.execPath, ['packages/compiler/bin/isomer.mjs', 'build', '--check', `specs/${s}`], SRC, { quiet: true }); }
    catch (e) { stale.push(`${s}: ${String(e.stderr || e.stdout).trim().split('\n')[0]}`); }
  }
  if (stale.length) throw new Error(`${stale.length} spec(s) differ from what the compiler gives: ${stale.slice(0, 3).join('; ')}`);
  sh(process.execPath, ['packages/react/scripts/gen-components.mjs', '--check'], SRC, { quiet: true });
  log('the React components match the generator');
  // builds registry/out in the export, then checks the proof rule, every catalog effect's record, the score copies
  // and the Swift package against it
  sh(process.execPath, ['registry/build.mjs', '--release'], SRC);

  // 4. the parts
  mkdirSync(OUT, { recursive: true });
  const copyTracked = (paths, to) => {
    for (const f of git(['ls-files', '--', ...paths], SRC).split('\n').filter(Boolean)) {
      mkdirSync(dirname(join(to, f)), { recursive: true });
      copyFileSync(join(SRC, f), join(to, f));
    }
  };
  if (parts.includes('registry')) cpSync(join(SRC, 'registry/out'), join(OUT, 'registry'), { recursive: true });
  if (parts.includes('skill')) copyTracked(['skill/SKILL.md'], OUT);
  if (parts.includes('swift')) copyTracked(['Package.swift', 'swift/Sources'], join(OUT, 'swift'));
  if (parts.includes('packages')) {
    mkdirSync(join(OUT, 'packages'), { recursive: true });
    for (const pkg of ['packages/react', 'packages/cli']) sh('npm', ['pack', '--silent', '--pack-destination', join(OUT, 'packages')], join(SRC, pkg), { quiet: true });
    log(`packed ${readdirSync(join(OUT, 'packages')).join(', ')}`);
  }
  if (parts.includes('ios')) {
    // what archive.sh builds from: the app and the effects it compiles (captures and records are not inputs)
    copyTracked(['apps/showcase-ios', 'effects'], join(OUT, 'ios'));
    log('copied the iPhone archive inputs');
  }
  if (parts.includes('site')) {
    // The run's captures the site shows (every base frame, web and iPhone, and the web frames of the variants the
    // parity page offers), each only where its bytes are the ones the committed record names for that frame. They are
    // cloned (copy-on-write, no extra space on APFS) by the system cp -c, then hashed again where they landed.
    let copied = 0;
    const missing = [];
    const catalog = JSON.parse(readFileSync(join(SRC, 'catalog.json'), 'utf8')).effects.map((e) => e.name);
    const proofSets = JSON.parse(readFileSync(join(SRC, 'apps/site/src/lib/proof.json'), 'utf8')).sets ?? [];
    // the records as the exported commit's own proof module reads them
    const { readRecord } = await import(pathToFileURL(join(SRC, 'packages/checker/lib/proof.mjs')).href);
    const clone = (pairs) => {
      if (!pairs.length) return;
      const byDir = new Map();
      for (const [from, to] of pairs) { mkdirSync(dirname(to), { recursive: true }); if (!byDir.has(dirname(to))) byDir.set(dirname(to), []); byDir.get(dirname(to)).push(from); }
      for (const [dir, files] of byDir) {
        if (process.platform === 'darwin') execFileSync('cp', ['-c', ...files, dir]);
        else for (const f of files) copyFileSync(f, join(dir, f.split('/').at(-1)));
      }
    };
    for (const name of catalog) {
      const record = readRecord(SRC, name) ?? {};
      const shown = new Set(['base', ...proofSets.filter((p) => p.name === name).map((p) => p.variant)]);
      const pairs = [], want = new Map();
      for (const f of record.frames ?? []) {
        if (!shown.has(f.variant)) continue;
        const sides = f.variant === 'base' ? [['web', `${name}-base-t${f.t}.png`], ['ios', `${name}-base-t${f.t}.png`]] : [['web', `${name}-${f.variant}-t${f.t}.png`]];
        for (const [side, file] of sides) {
          const hash = f.files?.[side];
          if (!hash) { missing.push(`${name} ${side} t=${f.t}: the record holds no hash`); continue; }
          const from = join(REPO, 'effects', name, 'captures', side, file), to = join(SRC, 'effects', name, 'captures', side, file);
          if (want.has(to)) continue;
          if (!existsSync(from)) { missing.push(`${name}/captures/${side}/${file} is not in the working folder`); continue; }
          want.set(to, hash); pairs.push([from, to]);
        }
      }
      clone(pairs);
      for (const [to, hash] of want) {
        if (sha256(to) !== hash) { rmSync(to); missing.push(`${relative(SRC, to)} is not the file the record scored`); continue; }
        copied++;
      }
    }
    if (missing.length) throw new Error(`the site needs the run's captures, and ${missing.length} are missing or differ: ${missing.slice(0, 3).join('; ')}. The captures are not committed: build the release in the checkout where the full run (npx isomer check --all) made them, or make a new full run on a Mac, commit its records and build from there (apps/site/DEPLOY.md)`);
    log(`copied ${copied} captures, each matching its record`);
    sh('npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], join(SRC, 'apps/site'), { quiet: true });
    sh('npm', ['run', 'build'], join(SRC, 'apps/site'));
    cpSync(join(SRC, 'apps/site/out'), join(OUT, 'site'), { recursive: true });
    copyTracked(['apps/site/holding'], join(OUT, 'holding-src'));
    cpSync(join(OUT, 'holding-src/apps/site/holding'), join(OUT, 'holding'), { recursive: true });
    rmSync(join(OUT, 'holding-src'), { recursive: true, force: true });
    log('built the site');
  }

  // 5. the manifest
  const m = writeManifest(OUT, { commit, parts });
  const v = verifyRelease(OUT);
  if (!v.ok) throw new Error(`the new release does not verify: ${v.problems.slice(0, 3).join('; ')}`);
  log(`release of ${commit.slice(0, 7)} in ${OUT}: ${Object.keys(m.files).length} files, manifest verified`);
} catch (e) {
  rmSync(OUT, { recursive: true, force: true });
  fail(`${e.message.split('\n')[0]}; no release was written`);
}
