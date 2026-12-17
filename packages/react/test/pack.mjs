// The package as a user installs it: `npm pack`, unpack the tarball into
// a temp node_modules outside the repo, then import every component from it in Node and render one in Chromium.
// Repository tests resolve ../../../effects/ paths that a tarball does not have, so only this can see that defect.
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, extname, relative } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { nonBlackPixels } from './lib.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const PKG = here('../');
const require = createRequire(import.meta.url);
const tmp = mkdtempSync(join(tmpdir(), 'isomer-pack-'));
try {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  // prepack builds first and prints to stdout; npm's JSON is the array at the end
  const out = execFileSync(npm, ['pack', '--json', '--pack-destination', tmp], { cwd: PKG, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], shell: process.platform === 'win32' });
  const [{ filename, files }] = JSON.parse(out.slice(out.search(/^\[/m)));
  const packed = files.map((f) => f.path);
  const runtimes = packed.filter((p) => p.startsWith('dist/runtimes/'));
  console.log(`packed ${filename}: ${packed.length} files, ${runtimes.length} of them under dist/runtimes/`);

  // Every runtime dependency is in the tarball, including a scene's spring, live controller and bundled font.
  const components = readdirSync(join(PKG, 'src/runtimes')).sort();
  for (const name of components) {
    for (const f of readdirSync(join(PKG, 'src/runtimes', name))) assert.ok(packed.includes(`dist/runtimes/${name}/${f}`), `the tarball has dist/runtimes/${name}/${f}`);
  }

  // unpack as node_modules/@isomerui/react, next to the peer dependencies
  const nm = join(tmp, 'node_modules');
  mkdirSync(join(nm, '@isomerui'), { recursive: true });
  execFileSync('tar', ['-xzf', join(tmp, filename), '-C', tmp]);
  renameSync(join(tmp, 'package'), join(nm, '@isomerui/react'));
  // the peers may be hoisted to the repo root by npm workspaces: resolve them, do not assume PKG/node_modules
  for (const dep of ['react', 'react-dom', 'scheduler']) symlinkSync(dirname(require.resolve(`${dep}/package.json`)), join(nm, dep), 'dir');
  const installed = join(nm, '@isomerui/react');

  // no file in the package imports anything outside it
  for (const p of packed.filter((p) => p.endsWith('.js'))) {
    for (const [, spec] of readFileSync(join(installed, p), 'utf8').matchAll(/(?:from|import)\s*\(?\s*'(\.[^']*)'/g)) {
      const target = relative(installed, join(installed, p, '..', spec));
      assert.ok(!target.startsWith('..'), `${p} imports ${spec}, outside the package`);
    }
  }

  // Every compiled component and hook is a client module, so a Next.js App Router page (a server file) can
  // import the package directly. The entry point only re-exports. test/next-app.mjs builds a real Next.js app.
  const compiled = packed.filter((p) => /^dist\/[^/]+\.js$/.test(p) && p !== 'dist/index.js');
  assert.ok(compiled.length >= components.length + 2, 'the tarball has a compiled file per component, the hook and live');
  for (const p of compiled) assert.match(readFileSync(join(installed, p), 'utf8'), /^'use client';\n/, `${p} starts with "use client"`);
  assert.doesNotMatch(readFileSync(join(installed, 'dist/index.js'), 'utf8'), /use client/, 'the entry point is not marked');
  console.log(`client modules: ${compiled.length} compiled files start with "use client"`);

  // Node: the entry point and every component resolve from the unpacked tarball
  writeFileSync(join(tmp, 'probe.mjs'), `
import * as isomer from '@isomerui/react';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
const markup = renderToString(createElement(isomer.Swing, { time: 1 }));
if (!markup.includes('background:#111815')) throw new Error('Swing has no server-rendered backing colour');
const names = Object.keys(isomer).filter((k) => /^[A-Z]/.test(k) && typeof isomer[k] === 'function');
const defaults = Object.keys(isomer).filter((k) => k.endsWith('Defaults'));
console.log(JSON.stringify({ names, defaults: defaults.length }));
`);
  const probe = JSON.parse(execFileSync(process.execPath, [join(tmp, 'probe.mjs')], { cwd: tmp, encoding: 'utf8' }).trim().split('\n').at(-1));
  const want = components.map((n) => n[0].toUpperCase() + n.slice(1));
  for (const T of want) assert.ok(probe.names.includes(T), `${T} is exported by the installed package`);
  assert.equal(probe.defaults, components.length, 'one Defaults per component');
  // an image effect's module is a PNG data URL
  for (const name of components) {
    if (!packed.includes(`dist/runtimes/${name}/${name}.image.js`)) continue;
    const { default: url } = await import(pathToFileURL(join(installed, `dist/runtimes/${name}/${name}.image.js`)).href);
    assert.match(url, /^data:image\/png;base64,iVBORw0KGgo/, `${name}.image.js is a PNG data URL`);
  }
  console.log(`node: ${want.length} components import from the tarball`);

  // Chromium: a bundle that resolves @isomerui/react from the temp node_modules renders a frame
  writeFileSync(join(tmp, 'entry.jsx'), `
import { createRoot } from 'react-dom/client';
import { Aurora, Swing } from '@isomerui/react';
const Component = location.search.includes('scene') ? Swing : Aurora;
createRoot(document.getElementById('root')).render(<div style={{ width: 200, height: 200 }}><Component time={1} /></div>);
`);
  writeFileSync(join(tmp, 'page.html'), '<!doctype html><html lang="en"><head><style>html,body{margin:0;background:#000}</style></head><body><div id="root"></div><script type="module" src="./entry.js"></script></body></html>');
  await build({
    entryPoints: [join(tmp, 'entry.jsx')], outfile: join(tmp, 'entry.js'), bundle: true, format: 'esm', jsx: 'automatic', logLevel: 'error',
    absWorkingDir: tmp, nodePaths: [], define: { 'process.env.NODE_ENV': '"production"' },
  });
  const bundled = readFileSync(join(tmp, 'entry.js'), 'utf8');
  assert.ok(!bundled.includes('/effects/aurora/'), 'the bundle never reached into the repository');
  const types = { '.html': 'text/html', '.js': 'text/javascript' };
  const server = createServer((req, res) => {
    const f = join(tmp, decodeURIComponent(req.url.split('?')[0]));
    try { res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f)); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const shot = join(tmp, 'aurora.png');
  try {
    const page = await browser.newPage({ viewport: { width: 200, height: 200 } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/page.html`);
    await page.waitForFunction(() => { const c = document.querySelector('canvas'); return c && c.width === 200; });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    // the first frame's fade (play.js FADE_MS: its pixels, copied in at rising alpha) is how a frame arrives, not what it is: compare once it is whole
    await page.waitForFunction(() => !(globalThis.__isomerPool?.stats().surfaces ?? []).some((s) => s.fading));
    await page.screenshot({ path: shot });
    await page.goto(`http://127.0.0.1:${server.address().port}/page.html?scene`);
    await page.waitForFunction(() => document.querySelector('#root')?.textContent.includes('O'));
    assert.equal(await page.evaluate(() => document.fonts.check('600 48px "Mona Sans"')), true, 'the installed Swing loaded its bundled font');
    assert.ok(await page.locator('#root > div > div > div').count() > 20, 'the installed Swing mounted its scene');
  } finally { await browser.close(); server.close(); }
  assert.deepEqual(errors, []);
  const lit = nonBlackPixels(shot);
  assert.ok(lit > 1000, `the installed Aurora drew a frame (${lit} lit pixels)`);
  console.log(`browser: the installed Aurora rendered ${lit} lit pixels`);
  console.log('browser: the installed Swing rendered its native letters with the bundled font');
  console.log('pack: ok');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
