// Every command the skill and the READMEs tell a reader to run must work in a fresh shell, not only on the machine
// that wrote it. A fresh shell here has nothing but the system folders and Node on its PATH (no global `isomer`, no
// Homebrew tools), an empty home folder and no inherited environment.
//  1. Every program a documented command starts must be found by that shell (a bare `isomer add ...` is not: it
//     exits 127 for a reader who never installed the CLI globally).
//  2. The offline install commands (`npx isomer registry`, then `npx isomer add <name> --registry ./registry/out ...`)
//     run exactly as written, in a fresh copy of this checkout, and must exit 0 and write the effect's files.
// Placeholders are filled in (`<name>` is ember, `<dir>` a folder name); nothing else in a command is changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
// The maintainers' notes are not published, so their commands are not a reader's.
const NOT_PUBLIC = /^(PLAN\.md|docs\/(review|runs|launch|install-notes\.md|research\/react-bits)|docs\/design\/(BRIEF|catalog-proposal))/;
const RUNNER = /^(npx|npm|node|curl|git|cd|swift|xcrun|xcodebuild|mkdir|\.\/)\b/;

function tracked() {
  try { return execFileSync('git', ['ls-files'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean); }
  catch { return null; }
}

function docs(files) {
  return files.filter((f) => !NOT_PUBLIC.test(f) && existsSync(join(REPO, f))
    && (/(^|\/)README\.md$/.test(f) || /^skill\/[^/]+\.md$/.test(f) || f === 'docs/contributing.md' || f === 'apps/site/DEPLOY.md'));
}

const fill = (s) => s.replace(/<name>/g, 'ember').replace(/<effect>/g, 'ember').replace(/<dir>/g, 'app-dir').replace(/<folder>/g, 'app-dir');

// [{ at: 'file:line', cmd }] for every command line a reader is told to run
export function commands(files) {
  const out = [];
  for (const f of docs(files)) {
    const lines = readFileSync(join(REPO, f), 'utf8').split('\n');
    let lang = null;
    for (let i = 0; i < lines.length; i++) {
      const fence = /^\s*```\s*([\w-]*)/.exec(lines[i]);
      if (fence) { lang = lang === null ? fence[1] : null; continue; }
      if (lang !== null) {
        let line = lines[i].replace(/^\s*\$ /, '').trim();
        while (line.endsWith('\\') && i + 1 < lines.length) line = line.slice(0, -1) + ' ' + lines[++i].trim();
        line = line.replace(/\s+#\s.*$/, '').trim();
        if (!line || line.startsWith('#') || line.startsWith('-')) continue;
        if (/^(sh|bash|shell|console|zsh)$/.test(lang) || (lang === '' && RUNNER.test(line))) out.push({ at: `${f}:${i + 1}`, cmd: line });
      } else if (f.startsWith('skill/')) {
        // the skill is read by coding agents, which run its inline commands as they stand
        for (const m of lines[i].matchAll(/`([^`]+)`/g)) {
          const c = m[1].trim();
          // a bare `isomer add` names the command; with arguments it is one to run
          if (RUNNER.test(c) || /^isomer\s+(add|build|check|registry)\s+\S/.test(c)) out.push({ at: `${f}:${i + 1}`, cmd: c });
        }
      }
    }
  }
  return out;
}

// the program each part of a command line starts
export function programs(cmd) {
  // quoted text is an argument, not a command separator
  return cmd.replace(/'[^']*'|"[^"]*"/g, 'Q').split(/&&|\|\||;|\|/).map((part) => part.trim().replace(/^\(+/, '').trim().split(/\s+/).filter((w) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(w))[0]).filter(Boolean);
}

// A clean PATH: a folder holding only node, npm and npx, then the system folders.
function cleanShell() {
  const home = mkdtempSync(join(tmpdir(), 'isomer-fresh-home-'));
  const bin = join(home, 'bin');
  mkdirSync(bin);
  const nodeDir = dirname(process.execPath);
  for (const p of ['node', 'npm', 'npx']) {
    const src = p === 'node' ? process.execPath : join(nodeDir, p);
    if (existsSync(src)) symlinkSync(realpathSync(src), join(bin, p));
  }
  const env = { PATH: `${bin}:/usr/bin:/bin:/usr/sbin:/sbin`, HOME: home, npm_config_update_notifier: 'false', npm_config_offline: 'true' };
  const sh = (cmd, cwd) => spawnSync('/bin/sh', ['-c', cmd], { cwd, env, encoding: 'utf8' });
  return { home, env, sh };
}

test('the documented commands are found in the skill and the READMEs', () => {
  const files = tracked();
  if (!files) return;
  const all = commands(files);
  assert.ok(all.length > 40, `only ${all.length} commands found`);
  assert.ok(all.some((c) => c.at.startsWith('skill/SKILL.md') && /registry\/out/.test(c.cmd)), 'the skill\'s offline install is among them');
});

test('every program a documented command starts is found in a fresh shell', () => {
  const files = tracked();
  if (!files) return;
  const { home, sh } = cleanShell();
  try {
    // the shell really is clean: a globally installed isomer, if there is one, is not on its PATH
    assert.notEqual(sh('command -v isomer', REPO).status, 0, 'the fresh shell finds an isomer command; its PATH is not clean');
    const seen = new Map();
    const missing = [];
    for (const { at, cmd } of commands(files)) {
      for (const p of programs(fill(cmd))) {
        if (/^\.\.?\//.test(p)) { if (!existsSync(join(REPO, p))) missing.push(`${at}: ${p} does not exist (from \`${cmd}\`)`); continue; }
        if (!seen.has(p)) seen.set(p, sh(`command -v '${p.replace(/'/g, '')}'`, REPO).status === 0);
        if (!seen.get(p)) missing.push(`${at}: \`${p}\` is not found in a fresh shell (from \`${cmd}\`)`);
      }
    }
    assert.deepEqual(missing, []);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

// A copy of the checkout (tracked files as they are now) with its own git history and a node_modules that points
// at this one's packages, except the workspace packages, which point into the copy.
function copyCheckout(files) {
  const root = mkdtempSync(join(tmpdir(), 'isomer-fresh-checkout-'));
  const repo = join(root, 'repo');
  for (const f of files) {
    const src = join(REPO, f);
    if (!existsSync(src) || lstatSync(src).isDirectory()) continue;
    mkdirSync(dirname(join(repo, f)), { recursive: true });
    if (lstatSync(src).isSymbolicLink()) symlinkSync(readlinkSync(src), join(repo, f));
    else copyFileSync(src, join(repo, f), constants.COPYFILE_FICLONE);
  }
  const nm = join(REPO, 'node_modules'), to = join(repo, 'node_modules');
  mkdirSync(to);
  for (const e of readdirSync(nm)) {
    const p = join(nm, e);
    if (e === '.bin' || e.startsWith('@isomerui')) {
      mkdirSync(join(to, e));
      for (const x of readdirSync(p)) {
        const q = join(p, x);
        // relative links (.bin entries, workspace packages) keep their target, so they resolve inside the copy
        if (lstatSync(q).isSymbolicLink() && !readlinkSync(q).startsWith('/')) symlinkSync(readlinkSync(q), join(to, e, x));
        else symlinkSync(q, join(to, e, x));
      }
    } else symlinkSync(p, join(to, e));
  }
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a], { cwd: repo, stdio: 'ignore' });
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'copy');
  return { root, repo };
}

test('the offline install commands run as written in a fresh shell', { timeout: 600_000 }, () => {
  const files = tracked();
  if (!files || !existsSync(join(REPO, 'node_modules', '.bin', 'isomer'))) return; // needs npm ci at the root
  const offline = commands(files).filter(({ cmd }) => /^(npx isomer|node packages\/cli\/bin\/isomer\.mjs) (registry\b|add\b.*registry\/out)/.test(cmd));
  assert.ok(offline.some(({ at }) => at.startsWith('skill/SKILL.md')), 'the skill\'s offline install is tested');
  const { root, repo } = copyCheckout(files);
  const { home, sh } = cleanShell();
  try {
    const failed = [];
    let built = false;
    for (const { at, cmd } of [...offline].sort((a, b) => Number(/ add /.test(a.cmd)) - Number(/ add /.test(b.cmd)))) {
      if (/ registry\b/.test(cmd) && !/ add /.test(cmd) && built) continue; // one registry build serves every add
      // each install starts from an empty project folder (`../my-app` is beside the copy, `app-dir` inside it)
      for (const e of readdirSync(root)) if (e !== 'repo') rmSync(join(root, e), { recursive: true, force: true });
      rmSync(join(repo, 'app-dir'), { recursive: true, force: true });
      const r = sh(fill(cmd), repo);
      if (r.status !== 0) { failed.push(`${at}: \`${cmd}\` exited ${r.status}: ${(r.stderr || r.stdout).trim().split('\n').slice(-2).join(' / ')}`); continue; }
      if (/ registry\b/.test(cmd) && !/ add /.test(cmd)) { built = existsSync(join(repo, 'registry', 'out', 'ember.json')); if (!built) failed.push(`${at}: \`${cmd}\` wrote no registry/out/ember.json`); }
      else if (!/^wrote /m.test(r.stdout)) failed.push(`${at}: \`${cmd}\` wrote nothing`);
    }
    assert.ok(built, 'a documented command built the local registry');
    assert.deepEqual(failed, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});
