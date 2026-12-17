// The packed package in a real Next.js App Router app, imported straight into a page (a server file).
//
//   npm run test:next            (needs the network: it installs Next.js into a temp folder)
//
// Not part of `npm test`, which stays offline; test/pack.mjs checks the "use client" lines there. This is the full
// install case: `npm pack`, install the tarball into a fresh static-export Next.js app, import a
// component in app/page.tsx with no "use client" of the app's own, `next build`, then load the exported page in
// Chromium and see the effect draw. As a control it then strips the directive from the installed files and expects
// the same build to fail the way it used to, so a pass here cannot be an accident of the app's shape.
import { chromium } from 'playwright';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { nonBlackPixels } from './lib.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const PKG = here('../');
const NEXT = process.env.ISOMER_NEXT_VERSION ?? '16';
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const tmp = mkdtempSync(join(tmpdir(), 'isomer-next-'));
const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', CI: '1' }, shell: process.platform === 'win32' });

try {
  const out = execFileSync(npm, ['pack', '--json', '--pack-destination', tmp], { cwd: PKG, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], shell: process.platform === 'win32' });
  const [{ filename }] = JSON.parse(out.slice(out.search(/^\[/m)));

  const app = join(tmp, 'app');
  mkdirSync(join(app, 'app'), { recursive: true });
  writeFileSync(join(app, 'package.json'), JSON.stringify({
    name: 'isomer-next-check', private: true, version: '0.0.0',
    scripts: { build: 'next build' },
    dependencies: { next: NEXT, react: '^19', 'react-dom': '^19', '@isomerui/react': `file:../${filename}` },
    devDependencies: { typescript: '^5.9', '@types/react': '^19', '@types/react-dom': '^19', '@types/node': '^22' },
  }, null, 2));
  writeFileSync(join(app, 'next.config.mjs'), `export default { output: 'export' };\n`);
  writeFileSync(join(app, 'tsconfig.json'), JSON.stringify({
    compilerOptions: { target: 'ES2022', lib: ['dom', 'dom.iterable', 'esnext'], strict: true, noEmit: true, esModuleInterop: true, module: 'esnext',
      moduleResolution: 'bundler', resolveJsonModule: true, isolatedModules: true, jsx: 'preserve', incremental: true, skipLibCheck: true, plugins: [{ name: 'next' }] },
    include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'], exclude: ['node_modules'],
  }, null, 2));
  writeFileSync(join(app, 'app/layout.tsx'), `export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body style={{ margin: 0, background: '#000' }}>{children}</body></html>;
}
`);
  // No "use client" here: this page is a server component, the case that used to fail.
  writeFileSync(join(app, 'app/page.tsx'), `import { Ember, Swing } from '@isomerui/react';

export default function Page() {
  return (
    <main>
      <div style={{ width: 400, height: 300 }}><Ember /></div>
      <div style={{ width: 400, height: 300 }}><Swing time={1} /></div>
    </main>
  );
}
`);

  const install = run(npm, ['install', '--no-audit', '--no-fund'], app);
  assert.equal(install.status, 0, `npm install failed:\n${install.stdout}\n${install.stderr}`);
  const version = JSON.parse(readFileSync(join(app, 'node_modules/next/package.json'), 'utf8')).version;
  const react = JSON.parse(readFileSync(join(app, 'node_modules/react/package.json'), 'utf8')).version;
  console.log(`fresh app: Next.js ${version}, React ${react}, @isomerui/react from ${filename}`);

  const built = run('npx', ['next', 'build'], app);
  assert.equal(built.status, 0, `next build failed with the package imported in a server page:\n${built.stdout}\n${built.stderr}`);
  console.log('next build: ok (app/page.tsx imports the package with no "use client" of its own)');

  // The exported page draws.
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
  const root = join(app, 'out');
  const server = createServer((req, res) => {
    let path = decodeURIComponent(req.url.split('?')[0]);
    if (path.endsWith('/')) path += 'index.html';
    let body;
    try { body = readFileSync(join(root, path)); } catch { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const shot = join(tmp, 'page.png');
  try {
    const page = await browser.newPage({ viewport: { width: 400, height: 600 } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => { const c = document.querySelector('canvas'); return c && c.width === 400 && c.height === 300; });
    await page.waitForFunction(() => document.querySelector('main')?.textContent.includes('O'));
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
    // the first frame's fade (play.js FADE_MS: its pixels, copied in at rising alpha) is how a frame arrives, not what it is: compare once it is whole
    await page.waitForFunction(() => !(globalThis.__isomerPool?.stats().surfaces ?? []).some((s) => s.fading));
    await page.screenshot({ path: shot, clip: { x: 0, y: 0, width: 400, height: 300 } });
  } finally { await browser.close(); server.close(); }
  assert.deepEqual(errors, [], 'the exported page logged errors');
  const lit = nonBlackPixels(shot);
  assert.ok(lit > 1000, `Ember drew in the exported page (${lit} lit pixels)`);
  console.log(`browser: Ember drew ${lit} lit pixels in the exported page, Swing mounted, no errors`);

  // Control: without the directive the same app must fail the old way.
  const dist = join(app, 'node_modules/@isomerui/react/dist');
  for (const f of readdirSync(dist).filter((f) => f.endsWith('.js'))) {
    const p = join(dist, f);
    writeFileSync(p, readFileSync(p, 'utf8').replace(/^'use client';\n/, ''));
  }
  rmSync(join(app, '.next'), { recursive: true, force: true });
  const control = run('npx', ['next', 'build'], app);
  const log = `${control.stdout}\n${control.stderr}`;
  assert.notEqual(control.status, 0, 'control: the build should fail once "use client" is stripped from the package');
  const line = log.split('\n').find((l) => /useRef|useState|useEffect|Client Component|"use client"/.test(l)) ?? log.trim().split('\n').slice(-3).join(' | ');
  console.log(`control: with the directive stripped the build fails, as before: ${line.trim()}`);
  console.log('next-app: ok');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
