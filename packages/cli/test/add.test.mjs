import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { add, CliError } from '../src/add.mjs';

const BIN = fileURLToPath(new URL('../bin/isomer.mjs', import.meta.url));

function fixtureRegistry() {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-reg-'));
  const item = {
    name: 'demo', title: 'Demo', description: 'A demo.',
    files: [
      { path: 'isomer/demo.tsx', content: "import './demo.js';\n" },
      { path: 'isomer/demo.js', content: 'export const x = 1;\n' },
    ],
    isomer: {
      usage: { web: ['import { Demo } from "@/components/isomer/demo";'], ios: ['DemoView(t: 0)'] },
      platforms: { ios: { files: [{ path: 'Isomer/DemoView.swift', content: 'import SwiftUI\n' }, { path: 'Isomer/Demo.metal', content: '// metal\n' }] } },
      parity: { headline: 100, url: 'https://isomer.sh/effects/demo' },
    },
  };
  writeFileSync(join(dir, 'demo.json'), JSON.stringify(item));
  writeFileSync(join(dir, 'index.json'), JSON.stringify({ items: [{ name: 'demo' }] }));
  return dir;
}

const collect = () => { const lines = []; return { lines, log: l => lines.push(l) }; };

test('add writes web and swift files from a local registry dir', async () => {
  const reg = fixtureRegistry(), out = mkdtempSync(join(tmpdir(), 'isomer-out-'));
  try {
    const { lines, log } = collect();
    const code = await add(['add', 'demo', '--registry', reg, '--web', join(out, 'web'), '--swift', join(out, 'swift')], { log });
    assert.equal(code, 0);
    assert.equal(readFileSync(join(out, 'web/components/isomer/demo.js'), 'utf8'), 'export const x = 1;\n');
    assert.ok(existsSync(join(out, 'web/components/isomer/demo.tsx')));
    assert.equal(readFileSync(join(out, 'swift/Isomer/Demo.metal'), 'utf8'), '// metal\n');
    assert.ok(existsSync(join(out, 'swift/Isomer/DemoView.swift')));
    const text = lines.join('\n');
    assert.match(text, /wrote .*demo\.js/);
    assert.match(text, /import \{ Demo \}/);
    assert.match(text, /DemoView\(t: 0\)/);
    // a second run changes nothing and says so
    const again = collect();
    await add(['add', 'demo', '--registry', reg, '--web', join(out, 'web')], again);
    assert.match(again.lines.join('\n'), /unchanged .*demo\.js/);
  } finally { rmSync(reg, { recursive: true }); rmSync(out, { recursive: true }); }
});

test('add with only --web writes no swift files', async () => {
  const reg = fixtureRegistry(), out = mkdtempSync(join(tmpdir(), 'isomer-out-'));
  try {
    await add(['add', 'demo', '--registry', reg, '--web', out], collect());
    assert.ok(!existsSync(join(out, 'Isomer')));
  } finally { rmSync(reg, { recursive: true }); rmSync(out, { recursive: true }); }
});

test('add with no platform flag writes nothing, prints the shadcn hint, returns 1', async () => {
  const reg = fixtureRegistry();
  try {
    const { lines, log } = collect();
    assert.equal(await add(['add', 'demo', '--registry', reg], { log }), 1);
    assert.match(lines.join('\n'), /npx shadcn@latest add .*\/demo\.json/);
  } finally { rmSync(reg, { recursive: true }); }
});

test('unknown effect is an error that lists what exists', async () => {
  const reg = fixtureRegistry();
  try {
    await assert.rejects(add(['add', 'nope', '--registry', reg, '--web', tmpdir()], collect()), e => {
      assert.ok(e instanceof CliError);
      assert.match(e.message, /unknown effect "nope"/);
      assert.match(e.message, /Available: demo/);
      return true;
    });
  } finally { rmSync(reg, { recursive: true }); }
});

test('effect names cannot escape the registry', async () => {
  await assert.rejects(add(['add', '../secrets', '--registry', tmpdir(), '--web', tmpdir()], collect()), /not a valid effect name/);
});

test('a registry file path cannot write outside the target folder', async () => {
  const reg = fixtureRegistry(), out = mkdtempSync(join(tmpdir(), 'isomer-out-'));
  try {
    const item = JSON.parse(readFileSync(join(reg, 'demo.json'), 'utf8'));
    item.files = [{ path: '../../evil.js', content: 'x' }];
    writeFileSync(join(reg, 'demo.json'), JSON.stringify(item));
    await assert.rejects(add(['add', 'demo', '--registry', reg, '--web', out], collect()), /bad path/);
    assert.ok(!existsSync(join(out, 'components/isomer/evil.js')));
    assert.ok(!existsSync(join(out, '../evil.js')));
  } finally { rmSync(reg, { recursive: true }); rmSync(out, { recursive: true }); }
});

test('the executable exits 1 with a message for an unknown effect', () => {
  const reg = fixtureRegistry();
  try {
    const r = spawnSync('node', [BIN, 'add', 'nope', '--registry', reg, '--web', tmpdir()], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /isomer: unknown effect "nope"/);
  } finally { rmSync(reg, { recursive: true }); }
});

// ---- overwrite, https, symlinks, size and time limits ----
import { createServer } from 'node:http';
import { symlinkSync } from 'node:fs';

const listen = handler => new Promise(res => {
  const server = createServer(handler);
  server.listen(0, '127.0.0.1', () => res({ server, url: `http://127.0.0.1:${server.address().port}` }));
});
const serveDir = dir => (req, res) => {
  const f = join(dir, req.url.slice(1));
  if (!existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': 'application/json' }); res.end(readFileSync(f));
};

test('add refuses to overwrite an edited file unless --overwrite, and says unchanged for identical files', async () => {
  const reg = fixtureRegistry(), out = mkdtempSync(join(tmpdir(), 'isomer-out-'));
  try {
    await add(['add', 'demo', '--registry', reg, '--web', out], collect());
    const demo = join(out, 'components/isomer/demo.js');
    writeFileSync(demo, '// my edit\n');
    const before = readFileSync(join(out, 'components/isomer/demo.tsx'), 'utf8');
    await assert.rejects(add(['add', 'demo', '--registry', reg, '--web', out], collect()), e => {
      assert.ok(e instanceof CliError);
      assert.match(e.message, /demo\.js/);
      assert.match(e.message, /--overwrite/);
      assert.doesNotMatch(e.message, /demo\.tsx/); // identical files are not listed
      return true;
    });
    assert.equal(readFileSync(demo, 'utf8'), '// my edit\n');
    // the edited file blocks the whole run, so a changed sibling is not half-written either
    writeFileSync(join(out, 'components/isomer/demo.tsx'), '// also edited\n');
    await assert.rejects(add(['add', 'demo', '--registry', reg, '--web', out], collect()), CliError);
    assert.equal(readFileSync(join(out, 'components/isomer/demo.tsx'), 'utf8'), '// also edited\n');
    writeFileSync(join(out, 'components/isomer/demo.tsx'), before);
    const { lines, log } = collect();
    assert.equal(await add(['add', 'demo', '--registry', reg, '--web', out, '--overwrite'], { log }), 0);
    assert.equal(readFileSync(demo, 'utf8'), 'export const x = 1;\n');
    assert.match(lines.join('\n'), /updated .*demo\.js/);
    assert.match(lines.join('\n'), /unchanged .*demo\.tsx/);
  } finally { rmSync(reg, { recursive: true }); rmSync(out, { recursive: true }); }
});

test('the executable exits 1 and leaves an edited file alone', () => {
  const reg = fixtureRegistry(), out = mkdtempSync(join(tmpdir(), 'isomer-out-'));
  try {
    execFileSync('node', [BIN, 'add', 'demo', '--registry', reg, '--web', out]);
    const demo = join(out, 'components/isomer/demo.js');
    writeFileSync(demo, '// mine\n');
    const r = spawnSync('node', [BIN, 'add', 'demo', '--registry', reg, '--web', out], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /already exist with different content/);
    assert.equal(readFileSync(demo, 'utf8'), '// mine\n');
  } finally { rmSync(reg, { recursive: true }); rmSync(out, { recursive: true }); }
});

test('a plain http registry is refused without --insecure, and http to a real host is refused even with it', async () => {
  const reg = fixtureRegistry(), out = mkdtempSync(join(tmpdir(), 'isomer-out-'));
  let hits = 0;
  const { server, url } = await listen((req, res) => { hits++; serveDir(reg)(req, res); });
  try {
    await assert.rejects(add(['add', 'demo', '--registry', url, '--web', out], collect()), /plain http.*--insecure/);
    assert.equal(hits, 0);
    await assert.rejects(add(['add', 'demo', '--registry', 'http://example.com/r', '--insecure', '--web', out], collect()), /refusing plain http/);
    assert.equal(await add(['add', 'demo', '--registry', url, '--insecure', '--web', out], collect()), 0);
    assert.ok(existsSync(join(out, 'components/isomer/demo.js')));
  } finally { server.close(); rmSync(reg, { recursive: true }); rmSync(out, { recursive: true }); }
});

test('registry redirects are checked hop by hop and capped at 5', async () => {
  const reg = fixtureRegistry(), out = mkdtempSync(join(tmpdir(), 'isomer-out-'));
  const { server, url } = await listen((req, res) => {
    if (req.url === '/demo.json' || req.url === '/index.json') { res.writeHead(302, { location: '/loop/1' }); return res.end(); }
    const m = /^\/loop\/(\d+)$/.exec(req.url);
    if (m) { res.writeHead(302, { location: `/loop/${Number(m[1]) + 1}` }); return res.end(); }
    res.writeHead(404); res.end();
  });
  const evil = await listen((req, res) => { res.writeHead(302, { location: 'http://example.com/demo.json' }); res.end(); });
  try {
    await assert.rejects(add(['add', 'demo', '--registry', url, '--insecure', '--web', out], collect()), /redirected more than 5 times/);
    await assert.rejects(add(['add', 'demo', '--registry', evil.url, '--insecure', '--web', out], collect()), /refusing plain http for example\.com/);
  } finally { server.close(); evil.server.close(); rmSync(reg, { recursive: true }); rmSync(out, { recursive: true }); }
});

test('a symlinked destination file is refused and its target is untouched', async () => {
  const reg = fixtureRegistry(), out = mkdtempSync(join(tmpdir(), 'isomer-out-')), elsewhere = mkdtempSync(join(tmpdir(), 'isomer-else-'));
  try {
    mkdirSync(join(out, 'components/isomer'), { recursive: true });
    writeFileSync(join(elsewhere, 'victim.js'), 'precious\n');
    symlinkSync(join(elsewhere, 'victim.js'), join(out, 'components/isomer/demo.js'));
    for (const extra of [[], ['--overwrite']]) {
      await assert.rejects(add(['add', 'demo', '--registry', reg, '--web', out, ...extra], collect()), /symlink/);
    }
    assert.equal(readFileSync(join(elsewhere, 'victim.js'), 'utf8'), 'precious\n');
  } finally { rmSync(reg, { recursive: true }); rmSync(out, { recursive: true }); rmSync(elsewhere, { recursive: true }); }
});

test('a symlinked install folder that points outside the project is refused', async () => {
  const reg = fixtureRegistry(), out = mkdtempSync(join(tmpdir(), 'isomer-out-')), elsewhere = mkdtempSync(join(tmpdir(), 'isomer-else-'));
  try {
    mkdirSync(join(out, 'components'), { recursive: true });
    symlinkSync(elsewhere, join(out, 'components/isomer'));
    await assert.rejects(add(['add', 'demo', '--registry', reg, '--web', out], collect()), /resolves outside/);
    assert.deepEqual(readdirSync(elsewhere), []);
  } finally { rmSync(reg, { recursive: true }); rmSync(out, { recursive: true }); rmSync(elsewhere, { recursive: true }); }
});

test('an oversized registry response is cut off at the byte cap', async () => {
  const out = mkdtempSync(join(tmpdir(), 'isomer-out-'));
  const { server, url } = await listen((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' }); // no content-length: streamed
    const chunk = Buffer.alloc(64 * 1024, 32);
    let sent = 0;
    const pump = () => { while (sent < 8 * 1024 * 1024) { sent += chunk.length; if (!res.write(chunk)) return res.once('drain', pump); } res.end(); };
    res.on('close', () => { sent = Infinity; });
    pump();
  });
  try {
    await assert.rejects(add(['add', 'demo', '--registry', url, '--insecure', '--web', out], collect()), /larger than the 5 MB limit/);
  } finally { server.close(); rmSync(out, { recursive: true }); }
});

test('a registry that trickles bytes forever hits the time limit', async () => {
  const out = mkdtempSync(join(tmpdir(), 'isomer-out-'));
  let timer;
  const { server, url } = await listen((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.write('{');
    timer = setInterval(() => res.write(' '), 20);
    res.on('close', () => clearInterval(timer));
  });
  try {
    const t0 = Date.now();
    await assert.rejects(add(['add', 'demo', '--registry', url, '--insecure', '--web', out], { ...collect(), timeoutMs: 300 }), /within the 0\.3 s limit/);
    assert.ok(Date.now() - t0 < 5000);
  } finally { clearInterval(timer); server.closeAllConnections?.(); server.close(); rmSync(out, { recursive: true }); }
});

// The usage hint is written for the project the files went into, not for a shadcn project by default.
const USAGE = ['import { Demo } from "@/components/isomer/demo";', '<div className="h-96"><Demo /></div>  {/* props: accent */}'];
function usageRegistry() {
  const dir = fixtureRegistry();
  const item = JSON.parse(readFileSync(join(dir, 'demo.json'), 'utf8'));
  item.isomer.usage.web = USAGE;
  writeFileSync(join(dir, 'demo.json'), JSON.stringify(item));
  return dir;
}
async function hintIn(project, web) {
  const reg = usageRegistry();
  try {
    const { lines, log } = collect();
    assert.equal(await add(['add', 'demo', '--registry', reg, '--web', join(project, web)], { log }), 0);
    return lines.slice(lines.indexOf('\nWeb:') + 1).join('\n');
  } finally { rmSync(reg, { recursive: true }); }
}

test('usage hint in a plain Vite app: a relative import and a style height, no @/ and no Tailwind class', async () => {
  const app = mkdtempSync(join(tmpdir(), 'isomer-vite-'));
  try {
    writeFileSync(join(app, 'package.json'), JSON.stringify({ dependencies: { react: '^19' }, devDependencies: { vite: '^8' } }));
    writeFileSync(join(app, 'tsconfig.json'), '{ "files": [], "references": [{ "path": "./tsconfig.app.json" }] }');
    writeFileSync(join(app, 'tsconfig.app.json'), '{ "compilerOptions": { "jsx": "react-jsx" }, "include": ["src"] }');
    const hint = await hintIn(app, 'src');
    assert.match(hint, /import \{ Demo \} from "\.\/components\/isomer\/demo";/);
    assert.match(hint, /<div style=\{\{ height: 384 \}\}><Demo \/><\/div>/);
    assert.match(hint, /the import path is relative to .*src; adjust it/);
    assert.doesNotMatch(hint, /@\/|h-96/);
  } finally { rmSync(app, { recursive: true }); }
});

test('usage hint in a Next.js app with Tailwind and an @/ alias onto src: the shadcn form', async () => {
  const app = mkdtempSync(join(tmpdir(), 'isomer-next-'));
  try {
    writeFileSync(join(app, 'package.json'), JSON.stringify({ dependencies: { next: '16', react: '^19' }, devDependencies: { tailwindcss: '^4', '@tailwindcss/postcss': '^4' } }));
    // comments and a trailing comma, as create-next-app and editors leave them
    writeFileSync(join(app, 'tsconfig.json'), '{\n  // paths\n  "compilerOptions": { "paths": { "@/*": ["./src/*"], }, /* end */ },\n}');
    const hint = await hintIn(app, 'src');
    assert.match(hint, /import \{ Demo \} from "@\/components\/isomer\/demo";/);
    assert.match(hint, /<div className="h-96"><Demo \/><\/div>/);
    assert.doesNotMatch(hint, /relative to/);
  } finally { rmSync(app, { recursive: true }); }
});

test('usage hint follows where the @/ alias really points', async () => {
  const app = mkdtempSync(join(tmpdir(), 'isomer-alias-'));
  try {
    writeFileSync(join(app, 'package.json'), '{}');
    // the alias is the project root and the files went into src: the import names src
    writeFileSync(join(app, 'tsconfig.json'), '{ "compilerOptions": { "paths": { "@/*": ["./*"] } } }');
    assert.match(await hintIn(app, 'src'), /from "@\/src\/components\/isomer\/demo";/);
    assert.match(await hintIn(app, '.'), /from "@\/components\/isomer\/demo";/);
    // the alias points somewhere the files are not: no @/ at all
    writeFileSync(join(app, 'tsconfig.json'), '{ "compilerOptions": { "paths": { "@/*": ["./app/*"] } } }');
    const hint = await hintIn(app, 'src');
    assert.match(hint, /from "\.\/components\/isomer\/demo";/);
    assert.doesNotMatch(hint, /@\//);
  } finally { rmSync(app, { recursive: true }); }
});
