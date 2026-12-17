// Which parity scores may be shown: one rule for the whole repository.
//
// A full checker run (`isomer-check --all`) is made from one commit, on a clean tree. It writes every effect's record
// (effects/<name>/parity.json and PARITY.md) and, last, the run manifest (parity-run.json at the repository root),
// which names the commit and the run. The records count only while the repository is exactly that commit, apart from
// the run's own outputs (RUN_OUTPUTS below): git decides it, comparing the commit with every file in the working tree,
// committed or not. Any other change anywhere, a shader, a React component, an atlas, a fixture, a test, a doc, makes
// every record count as absent until the full run is repeated. That is deliberate: it is simple, and it cannot miss
// a file.
//
// This detects drift; it is not tamper-proof. Someone who edits a record or the manifest by hand can make it claim
// anything. Those files are reviewed like code: a change to them that a full run did not make is caught by whoever reads the change,
// not by this tool.
//
// shownScore() is the one answer to "what score, if any, may be shown for this effect". Every publisher (the registry,
// the site, the README table, the showcase app's generated data, the side-by-side clips) uses it and nothing else, and
// shows nothing at all, no score, no mark, no label, when it returns null.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const MANIFEST = 'parity-run.json';
// Each effect's record and its readable report. Only this module and the code that writes them name these files
// (test/publishers.test.mjs refuses the names anywhere else); other code takes the names from here.
export const RECORD = 'parity.json';
export const REPORT = 'PARITY.md';
// What the run itself writes, or what is written from its records afterwards. Nothing else may differ. An exact list of
// files and file patterns, never a whole folder that could hold code: the run folders' data files only.
export const RUN_OUTPUTS = [
  'effects/*/parity.json',
  'effects/*/PARITY.md',
  MANIFEST,
  'docs/runs/**/*.json',
  'docs/runs/**/*.md',
  'docs/runs/**/*.jpg',
  'docs/runs/**/*.png',
  'apps/showcase-ios/Sources/Showcase/ParityData.swift',
  'apps/showcase-ios/Sources/Generated/CatalogParity.swift',
];
// Files where only a marked block is an output: the score table, generated from the records.
export const RUN_OUTPUT_BLOCKS = [
  { file: 'README.md', start: '<!-- parity:start -->', end: '<!-- parity:end -->' },
  { file: 'skill/SKILL.md', start: '<!-- effects:start', end: '<!-- effects:end -->' },
];

const git = (repo, args, opts = {}) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20, ...opts });
const gitOk = (repo, args) => { try { git(repo, args); return true; } catch { return false; } };
const excludes = () => [...RUN_OUTPUTS, ...RUN_OUTPUT_BLOCKS.map(b => b.file)].map(p => `:(exclude,glob)${p}`);
const withoutBlock = (text, { start, end }) => {
  const a = text.indexOf(start), b = text.indexOf(end);
  return a >= 0 && b > a ? text.slice(0, a) + text.slice(b + end.length) : text;
};

// Every way the files now differ from `commit`, outside the run's outputs: [] when they are the same.
export function differencesFrom(repo, commit) {
  const out = [];
  const changed = git(repo, ['diff', '--name-only', commit, '--', '.', ...excludes()]).split('\n').filter(Boolean);
  out.push(...changed.map(f => `changed: ${f}`));
  const untracked = git(repo, ['ls-files', '--others', '--exclude-standard', '--', '.', ...excludes()]).split('\n').filter(Boolean);
  out.push(...untracked.map(f => `not committed: ${f}`));
  for (const block of RUN_OUTPUT_BLOCKS) {
    const now = existsSync(join(repo, block.file)) ? readFileSync(join(repo, block.file), 'utf8') : null;
    let then = null;
    try { then = git(repo, ['show', `${commit}:${block.file}`]); } catch { /* not in that commit */ }
    if ((now === null) !== (then === null) || (now !== null && withoutBlock(now, block) !== withoutBlock(then, block))) out.push(`changed: ${block.file} (outside its score table)`);
  }
  return out;
}

export function readManifest(repo) {
  const p = join(repo, MANIFEST);
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; }
}

// Tracked symbolic links (mode 120000) and nested repositories (mode 160000): git compares a link's target name and a
// nested repository's commit, not the files behind them, so either could change what ships while the rule sees no
// change. The repository has none, and the rule refuses them outright.
export function linksAndRepos(repo) {
  return git(repo, ['ls-files', '-s']).split('\n').filter(l => /^(120000|160000) /.test(l)).map(l => l.split('\t')[1]);
}

// Which of these input paths (relative to repo) may not be trusted as inputs: ignored by git, one of the run's own
// outputs, or a symbolic link. Installed packages (node_modules) are not inputs this checks.
export function inputProblems(repo, paths) {
  const out = [];
  const inRepo = paths.filter(p => !p.split('/').includes('node_modules'));
  let ignored = [];
  try { ignored = git(repo, ['check-ignore', '--no-index', '--stdin'], { input: inRepo.join('\n'), stdio: ['pipe', 'pipe', 'pipe'] }).split('\n').filter(Boolean); }
  catch (e) { if (e.status !== 1) throw e; } // 1: none ignored
  for (const p of ignored) out.push(`${p} is ignored by git`);
  const outputs = new Set(git(repo, ['ls-files', '--cached', '--others', '--', ...RUN_OUTPUTS.map(g => `:(glob)${g}`)]).split('\n').filter(Boolean));
  for (const p of inRepo) {
    if (outputs.has(p)) out.push(`${p} is one of the parity run's outputs`);
    if (existsSync(join(repo, p)) && lstatSync(join(repo, p)).isSymbolicLink()) out.push(`${p} is a symbolic link`);
  }
  return out;
}

// { current, why, manifest }: current only when a manifest names a commit that exists and nothing but the run's
// outputs differs from it.
export function runState(repo) {
  let refused = [];
  try { refused = linksAndRepos(repo); } catch { /* no git: nothing is current below either */ }
  if (refused.length) return { current: false, why: `the repository tracks a symbolic link or nested repository, which the rule refuses: ${refused.slice(0, 3).join(', ')}`, manifest: readManifest(repo) };
  const manifest = readManifest(repo);
  if (!manifest?.commit || !manifest?.id) return { current: false, why: `no run manifest (${MANIFEST})`, manifest };
  if (!gitOk(repo, ['cat-file', '-e', `${manifest.commit}^{commit}`])) return { current: false, why: `the run's commit ${manifest.commit} is not in this repository`, manifest };
  const diff = differencesFrom(repo, manifest.commit);
  if (diff.length) return { current: false, why: `the repository differs from the run's commit ${manifest.commit.slice(0, 7)}: ${diff.slice(0, 3).join('; ')}${diff.length > 3 ? ` and ${diff.length - 3} more` : ''}`, manifest, diff };
  return { current: true, why: `the repository is the run's commit ${manifest.commit.slice(0, 7)} apart from the run's own outputs`, manifest };
}

// The records for this code, when they sit above it in the stack: a branch (local or remote) whose tip contains this
// commit, whose run manifest names a run of a commit that contains this commit, and whose tip is that run's commit
// apart from the run's own outputs. On a branch below the records commit there are no records of its own code (scores
// are shown only for the run's exact code), so the checks that need shown scores skip there, saying which run covers it.
// At the top of the stack (nothing above), stale records still fail. null when there is none.
export function recordsAbove(repo) {
  let head;
  try { head = git(repo, ['rev-parse', 'HEAD']).trim(); } catch { return null; }
  const refs = git(repo, ['for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes']).split('\n').filter(Boolean);
  for (const ref of refs) {
    let tip;
    try { tip = git(repo, ['rev-parse', ref]).trim(); } catch { continue; }
    if (tip === head || !gitOk(repo, ['merge-base', '--is-ancestor', head, tip])) continue;
    let commit;
    try { commit = JSON.parse(git(repo, ['show', `${tip}:${MANIFEST}`])).commit; } catch { continue; }
    if (!commit || !gitOk(repo, ['merge-base', '--is-ancestor', head, commit])) continue;
    if (git(repo, ['diff', '--name-only', commit, tip, '--', '.', ...excludes()]).split('\n').filter(Boolean).length) continue;
    return { ref, tip, commit };
  }
  return null;
}

export function readRecord(repo, effect) {
  const p = join(repo, 'effects', effect, 'parity.json');
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; }
}

// The one answer to "what score, if any, may be shown for this effect": { headline, record } or null.
// Pass a runState() result to check many effects with one look at the repository.
export function shownScore(repo, effect, state = runState(repo)) {
  const v = verdict(repo, effect, state);
  return v.pass ? { headline: v.record.summary.minHeadline, record: v.record } : null;
}

// The same decision with its reason, for `isomer-check --status` and build logs.
export function verdict(repo, effect, state = runState(repo)) {
  if (!state.current) return { pass: false, verdict: 'NONE', why: state.why };
  const record = readRecord(repo, effect);
  if (!record) return { pass: false, verdict: 'NONE', why: 'no record' };
  if (record.run?.id !== state.manifest.id) return { pass: false, verdict: 'NONE', why: `the record is not from the run ${state.manifest.id}` };
  if (!state.manifest.effects?.some(e => e.name === effect)) return { pass: false, verdict: 'NONE', why: 'the run did not cover this effect' };
  const pass = Boolean(record.summary?.pass) && (record.live?.pass ?? true) && typeof record.summary?.minHeadline === 'number';
  return pass ? { pass: true, verdict: 'PASS', why: state.why, record } : { pass: false, verdict: 'FAIL', why: 'the run did not pass this effect', record };
}
