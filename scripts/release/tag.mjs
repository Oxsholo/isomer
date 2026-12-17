#!/usr/bin/env node
// Tags a commit for release, only when a release of exactly that commit has just been built and still verifies.
// The Swift package and the skill are consumed straight from git, so a release tag is what consumers must use.
//   npm run release:tag -- <release folder> --tag <name> [--commit <rev>]
// It refuses unless the folder verifies against its manifest (scripts/release/manifest.mjs), the manifest names that
// commit (HEAD by default), it was built within the last 24 hours, and the tag does not exist. It never pushes: a
// person pushes the tag after looking at it.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireRelease } from './manifest.mjs';

const REPO = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const git = (args) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const arg = (flag) => { const k = process.argv.indexOf(flag); return k > 0 ? process.argv[k + 1] : undefined; };
const fail = (m) => { console.error(`release:tag: refused. ${m}`); process.exit(2); };

const dir = process.argv[2];
const tag = arg('--tag');
if (!dir || dir.startsWith('--') || !tag) fail('usage: npm run release:tag -- <release folder> --tag <name> [--commit <rev>]');
const m = requireRelease(dir, 'release:tag');
let commit;
try { commit = git(['rev-parse', '--verify', `${arg('--commit') ?? 'HEAD'}^{commit}`]); } catch { fail(`no commit ${arg('--commit')}`); }
if (m.commit !== commit) fail(`the release was built from ${m.commit.slice(0, 7)}, not ${commit.slice(0, 7)}: build a release of this commit first (npm run release:build)`);
const age = Date.now() - Date.parse(m.created);
if (!(age >= 0 && age < 24 * 3600 * 1000)) fail(`the release was built ${m.created}, not within the last 24 hours: build it again`);
try { git(['check-ref-format', `refs/tags/${tag}`]); } catch { fail(`"${tag}" is not a valid tag name`); }
let exists = true;
try { git(['rev-parse', '--verify', '--quiet', `refs/tags/${tag}`]); } catch { exists = false; }
if (exists) fail(`the tag ${tag} already exists`);
const manifestSha = createHash('sha256').update(readFileSync(join(dir, 'release-manifest.json'))).digest('hex');
git(['tag', '-a', tag, commit, '-m', `Isomer release ${tag}\n\nBuilt by npm run release:build at ${m.created}; release-manifest.json sha256 ${manifestSha}.`]);
console.log(`release:tag: tagged ${commit.slice(0, 7)} as ${tag} (not pushed; push it with git push origin ${tag} after checking it)`);
