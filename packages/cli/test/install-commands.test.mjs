// Every install command a reader can copy (READMEs, docs, the skill, the site and the app) must run as written:
// `add` without a destination writes nothing and exits 1, a local registry is the built registry/out folder, and the
// effect it names must be in the catalogue.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const NOT_PUBLIC = /^(PLAN\.md|docs\/(review|runs|launch|install-notes\.md)|docs\/design\/(BRIEF|catalog-proposal)\.md|docs\/research\/react-bits-inventory\.md)(\/|$)/;
const TEXT = /\.(md|tsx?|swift|mjs|html)$/;
// `npx @isomerui/cli add`, `npx isomer add`, `isomer add` at the start of a command, `${CLI} add`, `node .../isomer.mjs add`
const ADD = /(?:npx\s+@isomerui\/cli|npx\s+isomer|(?:^|[`$#>]\s*)isomer|\$\{CLI\}|node\s+\S*packages\/cli\/bin\/isomer\.mjs)\s+add\s+((?!-)\S+)([^`\n]*)/;

function commands() {
  let files;
  try { files = execFileSync('git', ['ls-files', '-z'], { cwd: REPO, encoding: 'utf8' }).split('\0').filter(Boolean); }
  catch { return null; }
  const out = [];
  for (const f of files) {
    if (NOT_PUBLIC.test(f) || !TEXT.test(f) || /(^|\/)test\//.test(f) || !existsSync(join(REPO, f))) continue;
    readFileSync(join(REPO, f), 'utf8').split('\n').forEach((line, i) => {
      const m = line.match(ADD);
      if (m) out.push({ where: `${f}:${i + 1}`, line, name: m[1], rest: m[2] });
    });
  }
  return out;
}

const catalog = JSON.parse(readFileSync(join(REPO, 'catalog.json'), 'utf8')).effects.map((e) => e.name);

test('every add command names a destination, a real effect and the built registry', () => {
  const found = commands();
  if (!found) return;
  assert.ok(found.length >= 8, `found the install commands (${found.length})`);
  const bad = [];
  for (const { where, name, rest } of found) {
    if (name === '<name>' && /\[--web/.test(rest)) continue; // a usage line that lists the options
    if (!/--(web|swift)\b/.test(rest)) bad.push(`${where}: no --web or --swift (the CLI writes nothing and exits 1)`);
    const literal = /^[a-z][a-z0-9-]*$/.test(name) ? name : null;
    if (literal && !catalog.includes(literal)) bad.push(`${where}: ${literal} is not in the catalogue`);
    const reg = rest.match(/--registry\s+(\S+)/)?.[1];
    if (reg && !/^https?:|^<|\/out\/?$/.test(reg)) bad.push(`${where}: a local registry is the built folder registry/out, not ${reg}`);
  }
  assert.deepEqual(bad, []);
});

test('the site\'s homepage command is the one the tests above cover', () => {
  const home = readFileSync(join(REPO, 'apps/site/src/app/page.tsx'), 'utf8');
  assert.match(home, /cmd=\{`\$\{CLI\} add \$\{hero\.name\} --(web|swift) [^`]+`\}/);
});
