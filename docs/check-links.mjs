#!/usr/bin/env node
// Reports relative links in the repo's Markdown files whose target does not exist in a fresh clone.
//   node docs/check-links.mjs
// Checks [text](target), ![alt](target), <img src="target"> and <a href="target">, outside code.
// Skips http(s), mailto and other schemes, and pure #anchors; strips a #fragment or ?query first.
// A target that exists on this disk but is matched by a .gitignore is reported too ("ignored"):
// it is generated output, so the link is dead on GitHub and in a fresh clone.
// Walks every folder except .git, node_modules and gitignored folders. Exit code: 0 none, 1 some.
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ALWAYS_SKIP = new Set(['.git', 'node_modules']);

// ---- a small .gitignore matcher: enough for the patterns this repo uses (no negation, no **)

const rules = []; // { base: repo-relative dir ('' for root), re, dirOnly }

function globToRe(glob) {
  return glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
}

function loadGitignore(dir) {
  const file = join(dir, '.gitignore');
  if (!existsSync(file)) return;
  const base = relative(ROOT, dir).split(sep).join('/');
  for (let line of readFileSync(file, 'utf8').split('\n')) {
    line = line.trim();
    if (!line || line.startsWith('#') || line.startsWith('!')) continue;
    const dirOnly = line.endsWith('/');
    if (dirOnly) line = line.slice(0, -1);
    // a slash at the start or in the middle anchors the pattern to the .gitignore's folder
    const anchored = line.includes('/');
    if (line.startsWith('/')) line = line.slice(1);
    rules.push({ base, re: new RegExp(`^${anchored ? '' : '(?:.*/)?'}${globToRe(line)}$`), dirOnly });
  }
}

// true if the repo-relative path, or any folder above it, is ignored
function isIgnored(relPath) {
  const parts = relPath.split('/');
  for (let i = 1; i <= parts.length; i++) {
    const prefix = parts.slice(0, i).join('/');
    const isDir = i < parts.length || (existsSync(join(ROOT, prefix)) && statSync(join(ROOT, prefix)).isDirectory());
    for (const r of rules) {
      if (r.dirOnly && !isDir) continue;
      if (r.base && !(prefix === r.base || prefix.startsWith(`${r.base}/`))) continue;
      const local = r.base ? prefix.slice(r.base.length + 1) : prefix;
      if (local && r.re.test(local)) return true;
    }
  }
  return false;
}

// ---- walk. Every .gitignore is loaded before any link is checked, so a link in the root README
// to a file under an ignored folder deeper down is still caught.

function loadAllGitignores(dir) {
  loadGitignore(dir);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && !ALWAYS_SKIP.has(entry.name)) loadAllGitignores(join(dir, entry.name));
  }
}

function* markdownFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    const rel = relative(ROOT, abs).split(sep).join('/');
    if (entry.isDirectory()) {
      if (!ALWAYS_SKIP.has(entry.name) && !isIgnored(rel)) yield* markdownFiles(abs);
    } else if (entry.isFile() && entry.name.endsWith('.md') && !isIgnored(rel)) {
      yield abs;
    }
  }
}

// Blanks fenced and inline code, where a link-shaped string is an example, not a link.
function stripCode(text) {
  return text
    .replace(/^[ \t]*(```|~~~)[^\n]*\n[\s\S]*?^[ \t]*\1[^\n]*$/gm, m => m.replace(/[^\n]/g, ' '))
    .replace(/`[^`\n]*`/g, m => ' '.repeat(m.length));
}

const PATTERNS = [
  /!?\[[^\]\n]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g,
  /<(?:img|a)\b[^>]*?\s(?:src|href)\s*=\s*"([^"]+)"/gi,
];

const isExternal = target => /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#') || target.startsWith('//');

loadAllGitignores(ROOT);
const dead = [];
let files = 0, links = 0;
for (const file of markdownFiles(ROOT)) {
  files++;
  const text = stripCode(readFileSync(file, 'utf8'));
  for (const re of PATTERNS) {
    for (const m of text.matchAll(re)) {
      const target = m[1];
      if (isExternal(target)) continue;
      const path = decodeURIComponent(target.split('#')[0].split('?')[0]);
      if (!path) continue;
      links++;
      const abs = path.startsWith('/') ? join(ROOT, path) : resolve(dirname(file), path);
      const rel = relative(ROOT, abs).split(sep).join('/');
      const line = text.slice(0, m.index).split('\n').length;
      const where = `${relative(ROOT, file)}:${line}  ${target}`;
      if (!existsSync(abs)) dead.push(`missing  ${where}`);
      else if (!rel.startsWith('..') && isIgnored(rel)) dead.push(`ignored  ${where}`);
    }
  }
}

for (const d of dead) console.log(d);
console.log(`checked ${links} relative link(s) in ${files} Markdown file(s): ${dead.length} dead`);
process.exitCode = dead.length ? 1 : 0;
