#!/usr/bin/env node
// isomer build <spec.yaml>          write the generated files into the repo, print the list
// isomer build --check <spec.yaml>  build into a temp dir and exit 1 if any output differs from the repo
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, REPO_ROOT } from '../src/build.mjs';

const USAGE = 'usage: isomer build [--check] <spec.yaml>';

function writeAll(root, files) {
  for (const f of files) {
    const p = join(root, f.path);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, f.content);
  }
}

// first differing line between two texts, for the summary
function firstDiff(a, b) {
  const x = a.split('\n'), y = b.split('\n');
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if (x[i] !== y[i]) return { line: i + 1, disk: x[i], built: y[i] };
  }
  return null;
}

const clip = s => (s === undefined ? '(end of file)' : JSON.stringify(s.length > 100 ? s.slice(0, 100) + '...' : s));

function check(files, root) {
  const tmp = mkdtempSync(join(tmpdir(), 'isomer-check-'));
  try {
    writeAll(tmp, files);
    const problems = [];
    for (const f of files) {
      const disk = join(root, f.path);
      if (!existsSync(disk)) { problems.push(`missing  ${f.path}`); continue; }
      // binary outputs (an effect's image) compare byte for byte
      if (Buffer.isBuffer(f.content)) { if (!readFileSync(disk).equals(f.content)) problems.push(`differs  ${f.path}: binary content differs`); continue; }
      const built = readFileSync(join(tmp, f.path), 'utf8');
      const onDisk = readFileSync(disk, 'utf8');
      if (onDisk === built) continue;
      const d = firstDiff(onDisk, built);
      const lines = Math.abs(onDisk.split('\n').length - built.split('\n').length);
      problems.push(`differs  ${f.path}: first at line ${d.line}${lines ? ` (${lines} line(s) longer or shorter)` : ''}\n           on disk: ${clip(d.disk)}\n           build:   ${clip(d.built)}`);
    }
    return problems;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

export function main(argv, { root = REPO_ROOT } = {}) {
  const [cmd, ...rest] = argv;
  if (cmd !== 'build') { console.error(USAGE); return 2; }
  const checkMode = rest.includes('--check');
  const specs = rest.filter(a => a !== '--check');
  if (specs.length !== 1 || specs[0].startsWith('-')) { console.error(USAGE); return 2; }

  const { files, warnings } = build(specs[0], { root });
  for (const w of warnings) console.error(`warning: ${w}`);
  if (checkMode) {
    const problems = check(files, root);
    if (problems.length) {
      console.error(`isomer build --check: ${problems.length} of ${files.length} file(s) differ from the build. Run isomer build ${specs[0]}.`);
      for (const p of problems) console.error(`  ${p}`);
      return 1;
    }
    console.log(`isomer build --check: all ${files.length} files match`);
    return 0;
  }
  for (const f of files) {
    const p = join(root, f.path);
    const same = existsSync(p) && (Buffer.isBuffer(f.content) ? readFileSync(p).equals(f.content) : readFileSync(p, 'utf8') === f.content);
    if (!same) { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, f.content); }
    console.log(`${same ? 'unchanged' : 'wrote    '}  ${f.path}`);
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    console.error(`isomer: ${e.message}`);
    process.exitCode = 2;
  }
}
