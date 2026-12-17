#!/usr/bin/env node
// Runs before `next build` (package.json): the site is built only from a sync that finished. A folder holding
// INCOMPLETE (packages/checker/lib/outputs.mjs), or a missing generated file or effect folder, stops the build.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OUTPUT_DIRS, REQUIRED } from './output-dirs.mjs';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
for (const d of OUTPUT_DIRS) if (existsSync(join(site, d, 'INCOMPLETE'))) problems.push(`${d} holds INCOMPLETE: the sync that wrote it did not finish`);
for (const f of REQUIRED) if (!existsSync(join(site, f))) problems.push(`${f} is missing`);
if (!problems.length) {
  const data = JSON.parse(readFileSync(join(site, 'src/generated/site.json'), 'utf8'));
  for (const e of data.effects ?? []) {
    if (!existsSync(join(site, 'public/fx', e.name))) problems.push(`public/fx/${e.name} is missing`);
    if (e.registry && !existsSync(join(site, 'public/r', `${e.name}.json`))) problems.push(`public/r/${e.name}.json is missing`);
  }
}
if (problems.length) {
  console.error(`verify-output: the site's generated files are not from a finished sync, so it will not be built:\n  ${problems.slice(0, 8).join('\n  ')}\nRun node scripts/sync-effects.mjs again.`);
  process.exit(1);
}
console.log('verify-output: the generated files are from a finished sync');
