#!/usr/bin/env node
// Publishes one npm package from a release folder made by `npm run release:build`: the tarball release:build packed
// from the exported commit, after the folder verifies against its manifest. Publishing from the working folder is
// refused by each package's prepublishOnly.
//   node scripts/release/publish-package.mjs <release> react|cli [--dry-run]
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { requireRelease } from './manifest.mjs';

const [dir, which, ...flags] = process.argv.slice(2);
const prefix = { react: 'isomerui-react-', cli: 'isomerui-cli-' }[which];
if (!prefix) { console.error('publish-package: say react or cli'); process.exit(2); }
const m = requireRelease(dir, 'publish-package');
const tgz = readdirSync(join(dir, 'packages')).filter((f) => f.startsWith(prefix) && f.endsWith('.tgz'));
if (tgz.length !== 1) { console.error(`publish-package: refused. expected one ${prefix}*.tgz in ${dir}/packages, found ${tgz.length}`); process.exit(2); }
const file = resolve(dir, 'packages', tgz[0]);
console.log(`publish-package: release of ${m.commit.slice(0, 7)} verified; npm publish ${file} --access public`);
if (flags.includes('--dry-run')) process.exit(0);
execFileSync('npm', ['publish', file, '--access', 'public'], { stdio: 'inherit', env: { ...process.env, ISOMER_RELEASE_PUBLISH: m.commit } });
