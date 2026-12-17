#!/usr/bin/env node
// The receipt beside an iPhone archive: which verified release it was built from, and a content hash of the archive
// itself, so what testflight.sh uploads is exactly what archive.sh produced from that release.
//   node scripts/release/archive-receipt.mjs write <release> <archive folder>   (archive.sh, after xcodebuild archive)
//   node scripts/release/archive-receipt.mjs verify <archive folder>            (testflight.sh, before any upload)
// The archive hash covers every entry under Isomer.xcarchive in a stable order: each file's SHA-256, each link's
// target, each folder's name, with its path.
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, readlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { requireRelease } from './manifest.mjs';

export const RECEIPT = 'isomer-release.json';
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

export function archiveHash(dir) {
  const lines = [];
  const walk = (rel) => {
    for (const name of readdirSync(join(dir, rel)).sort()) {
      const r = rel ? `${rel}/${name}` : name, p = join(dir, r), st = lstatSync(p);
      if (st.isSymbolicLink()) lines.push(`link ${r} ${readlinkSync(p)}`);
      else if (st.isDirectory()) { lines.push(`dir ${r}`); walk(r); }
      else lines.push(`file ${r} ${sha256(readFileSync(p))}`);
    }
  };
  walk('');
  return { hash: sha256(lines.join('\n')), entries: lines.length };
}

const fail = (m) => { console.error(`archive receipt: refused. ${m}`); process.exit(2); };
const [mode, a, b] = process.argv.slice(2);
if (mode === 'write') {
  const release = resolve(a), out = resolve(b);
  requireRelease(release, 'archive receipt');
  const archive = join(out, 'Isomer.xcarchive');
  if (!existsSync(archive)) fail(`${archive} does not exist`);
  const { hash, entries } = archiveHash(archive);
  const manifest = readFileSync(join(release, 'release-manifest.json'));
  writeFileSync(join(out, RECEIPT), JSON.stringify({ release, commit: JSON.parse(manifest).commit, manifestSha256: sha256(manifest), archiveSha256: hash, archiveEntries: entries }, null, 2) + '\n');
  console.log(`archive receipt: ${entries} entries of Isomer.xcarchive from release ${JSON.parse(manifest).commit.slice(0, 7)}`);
} else if (mode === 'verify') {
  const out = resolve(a ?? '');
  if (!a || !existsSync(join(out, RECEIPT)) || !existsSync(join(out, 'Isomer.xcarchive'))) fail('give the folder archive.sh wrote (it holds Isomer.xcarchive and isomer-release.json); nothing else is uploaded');
  const receipt = JSON.parse(readFileSync(join(out, RECEIPT), 'utf8'));
  requireRelease(receipt.release, 'archive receipt');
  if (sha256(readFileSync(join(receipt.release, 'release-manifest.json'))) !== receipt.manifestSha256) fail('the release folder is not the one this archive was made from');
  if (!receipt.archiveSha256) fail('the receipt holds no hash of the archive (made by an older archive.sh); archive again');
  if (archiveHash(join(out, 'Isomer.xcarchive')).hash !== receipt.archiveSha256) fail('Isomer.xcarchive is not the archive archive.sh made from this release');
  console.log(`archive receipt: Isomer.xcarchive is the archive of release ${receipt.commit.slice(0, 7)}`);
} else fail('usage: archive-receipt.mjs write <release> <archive folder> | verify <archive folder>');
