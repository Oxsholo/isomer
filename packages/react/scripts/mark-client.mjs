// After tsc: puts the "use client" directive at the top of every compiled component and hook in dist/, so the
// package works when it is imported straight into a Next.js App Router page (a server file). Without it that
// build fails with `TypeError: (0 , c.useRef) is not a function`: the server bundle has no client React hooks.
// dist/index.js only re-exports, so it stays unmarked; dist/runtimes/ is plain JS with no React in it. The
// source files stay unmarked too: the registry adds its own directive to the copies it installs.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
if (!existsSync(dist)) throw new Error('dist is missing: run tsc first');
const DIRECTIVE = "'use client';\n";
let marked = 0;
for (const f of readdirSync(dist)) {
  if (!f.endsWith('.js') || f === 'index.js') continue;
  const p = join(dist, f);
  const js = readFileSync(p, 'utf8');
  if (!/^\s*['"]use client['"]/.test(js)) writeFileSync(p, DIRECTIVE + js);
  marked++;
}
if (marked === 0) throw new Error('dist has no compiled components to mark');
console.log(`marked ${marked} files in dist as client modules`);
