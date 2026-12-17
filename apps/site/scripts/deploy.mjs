#!/usr/bin/env node
// The only way the site goes out: from a release folder made by `npm run release:build`, verified against its
// manifest here. The working folder's own out/ (or anything else) is refused.
//   node apps/site/scripts/deploy.mjs <release> --cloudflare [--dry-run]   wrangler pages deploy <release>/site
//   node apps/site/scripts/deploy.mjs <release> --vercel [--dry-run]       vercel deploy <release>/site --prod
//   node apps/site/scripts/deploy.mjs <release> --holding [--dry-run]      the holding page, <release>/holding
// --dry-run verifies and prints the command without running it.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { requireRelease } from '../../../scripts/release/manifest.mjs';
import { proofProblems } from './proof-files.mjs';

const [dir, ...flags] = process.argv.slice(2);
const target = flags.includes('--vercel') ? 'vercel' : flags.includes('--holding') ? 'holding' : flags.includes('--cloudflare') ? 'cloudflare' : null;
if (!target) { console.error('deploy: say --cloudflare, --vercel or --holding'); process.exit(2); }
const m = requireRelease(dir, 'deploy');
const folder = resolve(dir, target === 'holding' ? 'holding' : 'site');
if (!existsSync(folder)) { console.error(`deploy: refused. this release has no ${target === 'holding' ? 'holding page' : 'site'} (build it with that part)`); process.exit(2); }
if (target !== 'holding' && !existsSync(join(folder, 'r', 'index.json'))) { console.error('deploy: refused. the site in this release has no r/index.json'); process.exit(2); }
// Every proof picture must ship (proof-files.mjs): each pair, thumbnail and wrong-setting frame the release's records
// and pages call for, and the proof section of the method page. One missing file is a broken image on a page.
if (target !== 'holding') {
  const problems = proofProblems(resolve(dir));
  if (problems.length) {
    console.error(`deploy: refused. ${problems.length} proof picture problem(s): ${problems.slice(0, 5).join('; ')}${problems.length > 5 ? `; and ${problems.length - 5} more` : ''}`);
    console.error('deploy: build the release again from a folder that holds the full run\'s captures (npm run release:build -- --out <new folder>)');
    process.exit(2);
  }
}
const cmd = target === 'vercel' ? ['npx', ['--yes', 'vercel@latest', 'deploy', folder, '--prod']]
  : ['npx', ['--yes', 'wrangler@4', 'pages', 'deploy', folder, '--project-name', 'isomer', '--branch', 'main', '--commit-hash', m.commit]];
console.log(`deploy: release of ${m.commit.slice(0, 7)} (built ${m.created}) verified; ${cmd[0]} ${cmd[1].join(' ')}`);
if (flags.includes('--dry-run')) process.exit(0);
execFileSync(cmd[0], cmd[1], { stdio: 'inherit' });
