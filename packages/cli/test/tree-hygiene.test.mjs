// The repo is public: nothing tracked may name a home directory, a private machine or a private address, and
// nothing that ships may carry the project's internal working notes (each class removed once is listed below).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const BINARY = /\.(png|jpe?g|gif|woff2?|mp4|mov|ico|pdf|metallib)$/i;
// The project contact (hello@isomer.sh) is public, if a doc ever names it.
const PUBLIC_EMAILS = /\bhello@isomer\.sh\b/g;
const PRIVATE = [
  [/\/home\/[a-z][a-z0-9_-]*\//, 'an absolute home-directory path'],
  [/\/Users\/[A-Za-z][A-Za-z0-9_-]*\//, 'an absolute home-directory path'],
  [/\b[a-z0-9-]+\.ts\.net\b/, 'a private tailnet host name'],
  [/\b100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/, 'a private tailnet address'],
  [/\b(?:10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}\.\d{1,3}\b/, 'a private IPv4 address'],
  [/(?<![\w:])(?:f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]):[0-9a-f:]+/i, 'a private or link-local IPv6 address'],
  // Package coordinates (@scope/name, name@version) are not addresses. Reserved example domains are fixtures.
  [/\b[A-Za-z0-9._%+-]+@(?!(?:example\.(?:com|org|net)|[^\s@]+\.(?:test|invalid))\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/i, 'a personal-looking email address'],
];

test('no tracked file names a home directory, a private machine or a private address', () => {
  let files;
  try { files = execFileSync('git', ['ls-files', '-z'], { cwd: REPO, encoding: 'utf8' }).split('\0').filter(Boolean); }
  catch { return; } // not a git checkout (a tarball): nothing to list
  const found = [];
  for (const f of files) {
    // Skip binary media/fonts (no source text), package-lock.json (third-party metadata), and this test
    // (it necessarily spells the private patterns and synthetic addresses it detects). Deleted/unreadable tracked
    // files have no text to scan. All other tracked text is checked, including docs and review artifacts.
    if (BINARY.test(f) || f.endsWith('package-lock.json') || f === 'packages/cli/test/tree-hygiene.test.mjs') continue;
    let text;
    try { text = readFileSync(join(REPO, f), 'utf8'); } catch { continue; }
    text.split('\n').forEach((line, i) => {
      for (const [pattern, what] of PRIVATE) if (pattern.test(line.replace(PUBLIC_EMAILS, ''))) found.push(`${f}:${i + 1}: ${what}`);
    });
  }
  assert.deepEqual(found, []);
});

test('private patterns cover personal mail and standard private address ranges', () => {
  const privateText = (s) => PRIVATE.some(([pattern]) => pattern.test(s));
  for (const value of ['person@outlook.com', 'first.last@personal.domain', '10.3.2.1', '172.16.0.1', '172.31.255.254', '192.168.4.1', '100.64.1.2', 'fc01::123', 'fd12:3456::1', 'fe80::1']) {
    assert.ok(privateText(value), `detect ${value}`);
  }
  for (const value of ['person@example.com', 'person@example.org', 'name@host.test', '@scope/package', 'package@1.2.3', '172.15.0.1', '172.32.0.1', '192.169.1.1', '8.8.8.8']) {
    assert.equal(privateText(value), false, `allow ${value}`);
  }
});

// Paths the public repository does not have (kept with the maintainers' notes). Everything else ships.
const NOT_PUBLIC = /^(PLAN\.md|docs\/(review|runs|launch\/(campaign\.md|checklist\.md|teasers\.md|shots|post-[^/]*\.md|intent-links\.mjs))|docs\/install-notes\.md|docs\/design\/(BRIEF|catalog-proposal)\.md|docs\/research\/react-bits-inventory\.md)(\/|$)/;
// Each class of internal material that was removed before launch, so it fails the build if it comes back.
const INTERNAL = [
  [/~\/\w+\/isomer\b|(?<![\w/.~-])[A-Z]\w+\/isomer\b/, 'a home-relative personal path'],
  [/\bTEAM=[A-Z0-9]{10}\b|DEVELOPMENT_TEAM:\s*"?[A-Z0-9]{10}\b/, 'an Apple team ID (it is a value the user supplies)'],
  [/<TEAMID>|not on TestFlight|TestFlight is not available|Continue on iPhone/, 'the withheld phone handoff'],
  [/\bPLAN(?:\.md|\s+(?:section\s+)?\d|\s+\u00a7)/, 'a reference to the private plan'],
  [/\breview of PR\b|\breview 14b\b|\bCodex\b|\bthe review(?:er)?'s\b|\breviewer\b|\bcatalog review\b/i, 'a review-history reference'],
  [/\brounds? \d+\b(?! ?(?:pt|points?|px|ms)\b)|\bround-\d+\b/i, 'a round number from the working history'],
  [/\borchestrator\b|\bsub-agent\b|\bdelegated agent\b/i, 'delegation instructions'],
  [/:8460\b|\b8460 preview\b/, 'a private preview address'],
  [/\btailscale\b|\btailnet\b/i, 'a private network product'],
  [/design\/direction\b|continuity\/open-in-app|apple-app-site-association(?!`? (?:naming|while))/, 'a removed prototype or handoff file'],
];
// Words tied to the owner, kept here only as the SHA-256 of the exact word so this file does not spell them: the
// maintainer's ssh alias, the owner's Apple team ID, and the owner's first name (capitalised and lower case).
const PRIVATE_WORDS = new Set([
  '26b47209413e5776b8a32b9ef89bb47312a75875bf475d39a78e5ae4dcc095f3',
  '51a399fd082e9e03b95c0e154665612d5355a32828f167cb94019857f2b1ea70',
  '7b723c860915649f39d6fd9398646071021a371dc67d3c9df02ace861aa45665',
  'd01be09a4d10a294ad94197ce3c15556bc9dd44ab36349fbf1523c182d692a1b',
]);
const sha = (w) => createHash('sha256').update(w).digest('hex');
const privateWord = (line, words = PRIVATE_WORDS) => (line.match(/[A-Za-z0-9]+/g) ?? []).some((w) => words.has(sha(w)));
// This file spells every pattern it looks for.
const INTERNAL_EXEMPT = new Set(['packages/cli/test/tree-hygiene.test.mjs']);
// The site's smoke test checks that the handoff is gone, so it names what it looks for.
const CLASS_EXEMPT = { 'apps/site/scripts/smoke.mjs': ['the withheld phone handoff', 'a removed prototype or handoff file'] };

function shipped() {
  let files;
  try { files = execFileSync('git', ['ls-files', '-z'], { cwd: REPO, encoding: 'utf8' }).split('\0').filter(Boolean); }
  catch { return null; }
  return files.filter((f) => !NOT_PUBLIC.test(f) && !BINARY.test(f) && !f.endsWith('package-lock.json') && !INTERNAL_EXEMPT.has(f) && existsSync(join(REPO, f)));
}

test('nothing that ships carries internal working notes', () => {
  const files = shipped();
  if (!files) return;
  const found = [];
  for (const f of files) {
    let text;
    try { text = readFileSync(join(REPO, f), 'utf8'); } catch { continue; }
    // a file name is text too (the reload fixtures once carried round numbers in theirs)
    for (const [pattern, what] of INTERNAL) if (pattern.test(f)) found.push(`${f}: ${what} in the file name`);
    if (privateWord(f)) found.push(`${f}: a word tied to the owner in the file name`);
    text.split('\n').forEach((line, i) => {
      for (const [pattern, what] of INTERNAL) if (pattern.test(line) && !CLASS_EXEMPT[f]?.includes(what)) found.push(`${f}:${i + 1}: ${what}`);
      if (privateWord(line)) found.push(`${f}:${i + 1}: a word tied to the owner (ssh alias, team ID or name)`);
    });
  }
  assert.deepEqual(found, []);
});

test('the internal patterns catch each removed class and pass ordinary text', () => {
  const hit = (s) => INTERNAL.some(([p]) => p.test(s));
  for (const s of ['cd ~/Projects/isomer', 'rsync . host:Work/isomer/', 'TEAM=AB12CD34EF', 'DEVELOPMENT_TEAM: AB12CD34EF',
    'TestFlight is not available yet', '"<TEAMID>.sh.isomer.showcase"', 'see PLAN 4.3', 'PLAN.md records it', 'review of PR 2, item 3',
    "the reviewer's case", 'round 20: one blank', 'chromium-390-round-20.json', 'The orchestrator stages and commits',
    'http://127.0.0.1:8460/', 'over Tailscale', 'docs/design/direction/index.html', 'Codex review']) assert.ok(hit(s), `catches ${s}`);
  for (const s of ['background 120ms', 'Math.round(x * 10)', 'A round 40 point dial', 'a round 12 px dot', 'round1(x)', 'surround 3',
    'MacBook Pro', 'GROUND2', 'reviewed like code', 'TEAM=<your 10-character Apple team ID>', 'DEVELOPMENT_TEAM: ""',
    'https://github.com/someone/isomer', 'git clone https://github.com/someone/isomer.git']) assert.equal(hit(s), false, `allows ${s}`);
  // the hashed words: found as whole words in any case of surrounding text, and only those exact words
  assert.equal(PRIVATE_WORDS.size, 4);
  const decoy = new Set([sha('Quillon')]);
  for (const s of ['--ios-host Quillon', 'Hi Quillon,', 'x=Quillon;']) assert.ok(privateWord(s, decoy), `catches ${s}`);
  for (const s of ['quillon', 'Quillons', 'MacBook Pro']) assert.equal(privateWord(s, decoy), false, `allows ${s}`);
});

test('every record names the one run and a commit this repository has', () => {
  if (!existsSync(join(REPO, 'parity-run.json'))) return; // a tree without records (the first commit of a fresh history)
  const run = JSON.parse(readFileSync(join(REPO, 'parity-run.json'), 'utf8'));
  try { execFileSync('git', ['cat-file', '-e', `${run.commit}^{commit}`], { cwd: REPO, stdio: 'ignore' }); }
  catch (e) { if (e.code === 'ENOENT') return; assert.fail(`parity-run.json names commit ${run.commit}, which this repository does not have`); }
  const names = JSON.parse(readFileSync(join(REPO, 'catalog.json'), 'utf8')).effects.map((e) => e.name);
  const off = names.filter((n) => {
    const p = join(REPO, 'effects', n, 'parity.json');
    if (!existsSync(p)) return false;
    const r = JSON.parse(readFileSync(p, 'utf8')).run ?? {};
    return r.id !== run.id || r.commit !== run.commit;
  });
  assert.deepEqual(off, [], 'records from another run');
});
