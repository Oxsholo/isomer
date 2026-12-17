// Phase 5 gate, web half: what a user installs is what the checker checked.
// Builds the registry, installs aurora with `isomer add` into an empty folder, renders the INSTALLED aurora.tsx
// at time={1} in Chromium (402x874 @3x, the checker's flags) and scores it against the checker's own capture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const W = 402, H = 874, DPR = 3, T = 1;

// esbuild and playwright are dev dependencies of packages/react (and playwright of the checker); resolve them from there.
const fromReact = createRequire(join(REPO, 'packages/react/package.json'));
const { build } = fromReact('esbuild');
const { chromium } = fromReact('playwright');
const { PNG } = createRequire(join(REPO, 'packages/checker/score/package.json'))('pngjs');
const reactModules = dirname(dirname(fromReact.resolve('react/package.json')));

const nonBlack = file => {
  const { data } = PNG.sync.read(readFileSync(file));
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] > 8 || data[i + 1] > 8 || data[i + 2] > 8) n++;
  return n;
};

test('isomer add aurora into an empty folder renders identically to what the checker checked', { timeout: 240_000 }, async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'isomer-fresh-'));
  try {
    // its own registry build, so tests running at the same time never share an output folder
    const reg = join(tmp, 'registry');
    execFileSync('node', ['registry/build.mjs', '--out', reg], { cwd: REPO, stdio: 'pipe' });
    const web = join(tmp, 'web');
    const add = execFileSync('node', ['packages/cli/bin/isomer.mjs', 'add', 'aurora', '--registry', reg, '--web', web], { cwd: REPO, encoding: 'utf8' });
    assert.match(add, /wrote .*aurora\.tsx/);
    const dir = join(web, 'components/isomer');
    for (const f of ['aurora.tsx', 'useIsomerCanvas.ts', 'runtimes/aurora/aurora.js', 'runtimes/aurora/aurora.glsl.js']) assert.ok(existsSync(join(dir, f)), `${f} was not installed`);
    // The shipped runtime is the checked runtime, byte for byte.
    for (const f of ['aurora.js', 'aurora.glsl.js']) {
      assert.equal(readFileSync(join(dir, 'runtimes/aurora', f), 'utf8'), readFileSync(join(REPO, 'effects/aurora/web', f), 'utf8'), `${f} differs from the checked source`);
    }

    // A page that renders the installed component and nothing else.
    writeFileSync(join(tmp, 'entry.tsx'), `
import { createRoot } from 'react-dom/client';
import { Aurora } from ${JSON.stringify(join(dir, 'aurora.tsx'))};
createRoot(document.getElementById('root')!).render(<div style={{ width: ${W}, height: ${H} }}><Aurora time={${T}} /></div>);
`);
    writeFileSync(join(tmp, 'page.html'), '<!doctype html><html><head><style>html,body{margin:0;background:#000;overflow:hidden}</style></head><body><div id="root"></div><script type="module" src="./entry.js"></script></body></html>');
    await build({
      entryPoints: [join(tmp, 'entry.tsx')], outfile: join(tmp, 'entry.js'), bundle: true, format: 'esm', jsx: 'automatic', logLevel: 'error',
      define: { 'process.env.NODE_ENV': '"production"' }, nodePaths: [reactModules],
    });

    const types = { '.html': 'text/html', '.js': 'text/javascript' };
    const server = createServer((req, res) => {
      const f = join(tmp, decodeURIComponent(req.url.split('?')[0]));
      if (!f.startsWith(tmp) || !existsSync(f)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f));
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
    const shot = join(tmp, `installed-aurora-t${T}.png`);
    try {
      const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      await page.goto(`http://127.0.0.1:${server.address().port}/page.html`);
      await page.waitForFunction(([w, h]) => { const c = document.querySelector('canvas'); return c && c.width === w && c.height === h; }, [W * DPR, H * DPR]);
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
      // the player copies a first frame in at rising alpha over 200 ms (packages/runtime-web/play.js): capture it whole
      await page.waitForFunction(() => !(globalThis.__isomerPool?.stats().surfaces ?? []).some((s) => s.fading));
      await page.screenshot({ path: shot, scale: 'device' });
      assert.deepEqual(errors, [], 'the installed component logged errors');
    } finally {
      await browser.close();
      server.close();
    }

    // The checker's own capture of the same frame, scored against the installed render.
    const refDir = join(tmp, 'ref');
    execFileSync('node', ['capture.mjs', 'aurora', String(T), refDir], { cwd: join(REPO, 'packages/checker/web'), stdio: 'pipe' });
    const ref = join(refDir, `web-aurora-t${T}.png`);
    assert.ok(nonBlack(shot) > 1000 && nonBlack(ref) > 1000, 'a frame is blank, so a 100 would mean nothing');
    const out = execFileSync('node', ['score.mjs', ref, shot], { cwd: join(REPO, 'packages/checker/score'), encoding: 'utf8' });
    console.log(out.trim());
    const headline = Number(/headline\D*([\d.]+)/i.exec(out)?.[1]);
    assert.equal(headline, 100, `installed aurora scored ${headline}, not 100:\n${out}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
