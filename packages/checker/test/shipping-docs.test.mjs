// The only supported ways to ship are the release command and the steps that verify its output. No doc or script
// may tell a person to ship any other way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
// history (review notes, run records, screenshots) and the release scripts themselves are not instructions
const skip = (f) => /^docs\/(review|runs|launch\/shots)\//.test(f) || /(^|\/)test\//.test(f) || f.startsWith('scripts/release/');
const files = execFileSync('git', ['ls-files', '*.md', '*.sh', '*.mjs', '*.ts', '*.tsx', '*.json'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter((f) => f && !skip(f) && existsSync(join(REPO, f)));
const lines = files.flatMap((f) => readFileSync(join(REPO, f), 'utf8').split('\n').map((l, k) => ({ where: `${f}:${k + 1}`, l, f })));

test('no doc or script ships anything around the release', () => {
  const bad = [];
  for (const { where, l, f } of lines) {
    if (/altool\b[^\n]*--upload-app/.test(l)) bad.push(`${where}: an altool upload`);
    if (/raw\.githubusercontent\.com\/[^/\s]+\/isomer\/(master|main)\//.test(l)) bad.push(`${where}: a raw GitHub link to a branch`);
    if (/wrangler@?[\d.]*\s+pages deploy (out|holding)\b/.test(l)) bad.push(`${where}: a direct Pages deploy of a working folder`);
    if (/vercel (build|deploy)\b/.test(l) && !/deploy\.mjs|refuse/.test(l) && f !== 'apps/site/scripts/deploy.mjs') bad.push(`${where}: a direct Vercel build or deploy`);
    if (/\bnpm publish\b/.test(l) && !/publish-package|refused|not supported|--dry-run|prepublishOnly/i.test(l)) bad.push(`${where}: a plain npm publish`);
  }
  assert.deepEqual(bad, []);
});

test('every doc that gives the Swift package URL says to use a release tag', () => {
  // any owner: the address is github.com/<owner>/isomer
  const url = /github\.com\/[A-Za-z0-9-]+\/isomer\b/;
  const swift = lines.filter(({ l, f }) => f.endsWith('.md') && url.test(l) && /Add Package|Package\.swift|Swift Package/.test(l));
  assert.ok(swift.length >= 3, `the README, skill and Swift README give the package URL (found ${swift.length})`);
  assert.deepEqual(swift.filter(({ l }) => !/release tag/.test(l)).map(({ where }) => where), []);
  // the site's install page builds the URL from REPO (src/lib/install.ts) and says the same
  const install = readFileSync(join(REPO, 'apps/site/src/app/install/page.tsx'), 'utf8');
  assert.match(install, /\{REPO\}/);
  assert.match(install, /release tag/);
});
