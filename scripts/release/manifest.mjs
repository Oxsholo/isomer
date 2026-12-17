// A release folder (made only by scripts/release/build.mjs) holds release-manifest.json: the commit it was built from,
// when, and the SHA-256 of every other file in the folder. Everything that deploys, uploads, packs or archives calls
// verifyRelease() first and refuses the folder unless every listed file is there with its hash and nothing else is.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

export const MANIFEST = 'release-manifest.json';

const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
function walk(dir, root = dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p, { throwIfNoEntry: false });
    if (!st) continue;
    if (st.isDirectory()) walk(p, root, out);
    else out.push(relative(root, p).split('\\').join('/'));
  }
  return out;
}

export function writeManifest(dir, { commit, parts }) {
  const files = {};
  for (const f of walk(dir).filter((f) => f !== MANIFEST).sort()) files[f] = sha256(join(dir, f));
  const manifest = { commit, created: new Date().toISOString(), parts, node: process.version, files };
  writeFileSync(join(dir, MANIFEST), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

// { ok, manifest, problems }: why the folder is not a verified release, if it is not.
export function verifyRelease(dir) {
  const root = resolve(dir);
  const problems = [];
  if (!existsSync(join(root, MANIFEST))) return { ok: false, problems: [`${dir} is not a release folder: it has no ${MANIFEST} (make one with npm run release:build)`] };
  let manifest;
  try { manifest = JSON.parse(readFileSync(join(root, MANIFEST), 'utf8')); } catch { return { ok: false, problems: [`${MANIFEST} in ${dir} cannot be read`] }; }
  if (!/^[0-9a-f]{40}$/.test(manifest.commit ?? '') || !manifest.files) return { ok: false, problems: [`${MANIFEST} in ${dir} names no commit or no files`] };
  const listed = Object.keys(manifest.files);
  for (const f of listed) {
    const p = join(root, f);
    if (!existsSync(p)) problems.push(`${f} is missing`);
    else if (sha256(p) !== manifest.files[f]) problems.push(`${f} has changed since the release was built`);
  }
  const extra = walk(root).filter((f) => f !== MANIFEST && !(f in manifest.files));
  for (const f of extra) problems.push(`${f} was not part of the release`);
  return { ok: problems.length === 0, manifest, problems };
}

// For the deploy, publish and archive steps: exits 2 with every reason when the folder does not verify.
export function requireRelease(dir, what) {
  if (!dir) { console.error(`${what}: give the release folder made by npm run release:build`); process.exit(2); }
  const v = verifyRelease(dir);
  if (!v.ok) {
    console.error(`${what}: refused. ${v.problems.slice(0, 8).join('; ')}${v.problems.length > 8 ? `; and ${v.problems.length - 8} more` : ''}`);
    process.exit(2);
  }
  return v.manifest;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  // node scripts/release/manifest.mjs <release folder>: verify, for shell scripts (archive.sh, testflight.sh)
  const m = requireRelease(process.argv[2], process.argv[3] ?? 'release check');
  console.log(`verified release of ${m.commit.slice(0, 7)} built ${m.created}: ${Object.keys(m.files).length} files`);
}
