// README.md must match the shipped package: (a) the knob table is what scripts/readme-knobs.mjs writes from
// dist/*.d.ts, and (b) every ```tsx and ```ts block type-checks against the built package, imported as a user
// would (`@isomerui/react`), with React 18 types. A prop that does not exist fails here. Run after npm run build.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const PKG = here('../');
const require = createRequire(import.meta.url);
const ts = require('typescript');
const README = join(PKG, 'README.md');

// (a) the generated knob table
try {
  execFileSync(process.execPath, [join(PKG, 'scripts/readme-knobs.mjs'), '--check'], { stdio: 'inherit' });
} catch { process.exit(1); }

// (b) the code blocks
const lines = readFileSync(README, 'utf8').split('\n');
const blocks = [];
for (let i = 0; i < lines.length; i++) {
  const m = /^```(tsx|ts)\s*$/.exec(lines[i]);
  if (!m) continue;
  const end = lines.findIndex((l, j) => j > i && /^```\s*$/.test(l));
  if (end < 0) { console.error(`README.md:${i + 1}: unclosed code block`); process.exit(1); }
  blocks.push({ lang: m[1], line: i + 2, code: lines.slice(i + 1, end).join('\n') });
  i = end;
}
if (!blocks.length) { console.error('README.md has no ```tsx or ```ts blocks; this test expected some'); process.exit(1); }

// A project folder outside the repository whose node_modules holds this package (by its published name) and React.
const dir = mkdtempSync(join(tmpdir(), 'isomer-readme-'));
let failed = false;
try {
  const link = (name, target) => {
    const at = join(dir, 'node_modules', name);
    mkdirSync(dirname(at), { recursive: true });
    symlinkSync(target, at, 'dir');
  };
  link('@isomerui/react', PKG);
  link('react', dirname(require.resolve('react/package.json')));
  link('@types/react', dirname(require.resolve('@types/react/package.json')));
  const files = blocks.map((b, n) => {
    const file = join(dir, `block${n}.${b.lang}`);
    writeFileSync(file, b.code + '\n');
    return file;
  });
  const program = ts.createProgram(files, {
    strict: true,
    noEmit: true,
    jsx: ts.JsxEmit.ReactJSX,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    moduleDetection: ts.ModuleDetectionKind.Force,
    lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    types: [],
    skipLibCheck: true,
  });
  const diags = ts.getPreEmitDiagnostics(program);
  for (const d of diags) {
    const msg = ts.flattenDiagnosticMessageText(d.messageText, '\n');
    const n = d.file ? files.indexOf(d.file.fileName) : -1;
    if (n >= 0 && d.start !== undefined) {
      const { line, character } = d.file.getLineAndCharacterOfPosition(d.start);
      console.error(`README.md:${blocks[n].line + line}:${character + 1}: TS${d.code}: ${msg}`);
    } else console.error(`${d.file?.fileName ?? 'tsc'}: TS${d.code}: ${msg}`);
  }
  failed = diags.length > 0;
  if (!failed) console.log(`readme: ${blocks.length} code blocks in README.md type-check against the built package`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
