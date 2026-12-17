// After tsc: copies src/runtimes/ (the plain JS effect runtimes the generator vendored) into dist/runtimes/, so the
// compiled components' `./runtimes/<name>/<name>.js` imports resolve inside the packed package. tsc does not copy
// .js files without allowJs, and allowJs would rewrite them.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const from = here('../src/runtimes'), to = here('../dist/runtimes');
if (!existsSync(from)) throw new Error('src/runtimes is missing: run node scripts/gen-components.mjs first');
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log('copied src/runtimes -> dist/runtimes');
