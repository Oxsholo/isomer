// <IsomerFrame effect=... time={1} /> for legacy DOM/spring fixtures, scored against the plain capture.
// Native catalog components are covered by parity.mjs and the installed package test instead of an iframe.
// Effects the registry ships are installed with `isomer add` and served from the installed folder, as a user would.
// The rest are served from effects/<name>/web/ through the `src` prop until their registry item exists.
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, existsSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { nonBlackPixels } from './lib.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const REPO = here('../../../');
// its own folder per run, so two working copies testing at once never read each other's frames
const T = 1, W = 402, H = 874, DPR = 3, OUT = mkdtempSync(join(tmpdir(), 'isomer-react-frame-parity-'));
// the frames go when the script ends, unless ISOMER_KEEP_OUT is set (or the caller named the folder)
process.on('exit', () => { if (!process.env.ISOMER_KEEP_OUT) rmSync(OUT, { recursive: true, force: true }); });
mkdirSync(OUT, { recursive: true });

// DOM and spring fixtures that still use IsomerFrame rather than their own native component.
const effects = readdirSync(join(REPO, 'effects')).sort().filter((n) =>
  existsSync(join(REPO, `effects/${n}/web/${n}.js`)) && existsSync(join(REPO, `effects/${n}/web/index.html`)) && !existsSync(join(REPO, `effects/${n}/web/${n}.glsl.js`))
  && !existsSync(here(`../src/${n[0].toUpperCase() + n.slice(1)}.tsx`)));
if (!effects.includes('press')) { console.error('expected at least press among the DOM effects'); process.exit(1); }

const tmp = mkdtempSync(join(tmpdir(), 'isomer-frame-'));
const cleanup = () => rmSync(tmp, { recursive: true, force: true });
try {
  const reg = join(tmp, 'registry'); // its own registry build, never the shared output folder
  execFileSync('node', [join(REPO, 'registry/build.mjs'), '--out', reg], { cwd: REPO, stdio: 'ignore' });
  const inRegistry = new Set(JSON.parse(readFileSync(join(reg, 'index.json'), 'utf8')).items.map((i) => i.name));
  const installed = effects.filter((e) => inRegistry.has(e));
  const web = join(tmp, 'web');
  for (const e of installed) {
    execFileSync('node', [join(REPO, 'packages/cli/bin/isomer.mjs'), 'add', e, '--registry', reg, '--web', web], { cwd: REPO, stdio: 'ignore' });
  }
  const isomerDir = join(web, 'components/isomer');
  // The registry ships the catalog only, so these fixtures are no longer in it. With none
  // installed, the page renders the package's own IsomerFrame and every fixture is served through `src`.
  const frameFile = installed.length ? join(isomerDir, 'IsomerFrame.tsx') : here('../src/IsomerFrame.tsx');

  // Bundle a page that renders the INSTALLED IsomerFrame.
  writeFileSync(join(tmp, 'entry.tsx'), `
import { createRoot } from 'react-dom/client';
import { IsomerFrame } from ${JSON.stringify(frameFile)};
const q = new URLSearchParams(location.search);
const effect = q.get('effect')!;
createRoot(document.getElementById('root')!).render(
  <div style={{ width: ${W}, height: ${H} }}>
    <IsomerFrame effect={effect} time={Number(q.get('t'))} src={q.get('src') ?? undefined} />
  </div>,
);
`);
  writeFileSync(join(tmp, 'page.html'), '<!doctype html><html><head><style>html,body{margin:0;background:#000;overflow:hidden}</style></head><body><div id="root"></div><script type="module" src="./entry.js"></script></body></html>');
  await build({
    entryPoints: [join(tmp, 'entry.tsx')], outfile: join(tmp, 'entry.js'), bundle: true, format: 'esm', jsx: 'automatic', logLevel: 'error',
    define: { 'process.env.NODE_ENV': '"production"' },
    nodePaths: [here('../node_modules'), join(REPO, 'node_modules')],
  });

  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
  const server = createServer((req, res) => {
    const path = decodeURIComponent(req.url.split('?')[0]);
    let f = null;
    if (path.startsWith('/isomer/')) f = join(isomerDir, path.slice('/isomer/'.length));
    else if (path.startsWith('/effects/')) f = join(REPO, 'effects', path.slice('/effects/'.length));
    else f = join(tmp, path);
    if (!f || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
  const failures = [];
  try {
    for (const effect of effects) {
      execFileSync('node', [join(REPO, 'packages/checker/web/capture.mjs'), effect, String(T), OUT], { cwd: join(REPO, 'packages/checker/web'), stdio: ['ignore', 'ignore', 'inherit'] });
      const source = installed.includes(effect) ? 'installed' : 'src';
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(`pageerror ${e.message}`));
      const src = source === 'src' ? `&src=${encodeURIComponent(`/effects/${effect}/web/index.html`)}` : '';
      await page.goto(`http://127.0.0.1:${port}/page.html?effect=${effect}&t=${T}${src}`);
      await page.waitForSelector('iframe');
      const frame = await (await page.$('iframe')).contentFrame();
      await frame.waitForFunction(() => document.title === 'ready', null, { timeout: 15000 });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      // the first frame's fade (play.js FADE_MS: its pixels, copied in at rising alpha) is how a frame arrives, not what it is: compare once it is whole
      await frame.waitForFunction(() => !(globalThis.__isomerPool?.stats().surfaces ?? []).some((s) => s.fading));
      const shot = `${OUT}/frame-${effect}-t${T}.png`;
      await page.screenshot({ path: shot, scale: 'device' });
      await page.close();

      const ref = `${OUT}/web-${effect}-t${T}.png`;
      if (nonBlackPixels(shot) < 1000 || nonBlackPixels(ref) < 1000) { failures.push(`${effect}: a frame is blank`); continue; }
      const out = execFileSync('node', [join(REPO, 'packages/checker/score/score.mjs'), ref, shot], { cwd: join(REPO, 'packages/checker/score'), encoding: 'utf8' });
      const headline = /headline\D*([\d.]+)/i.exec(out)?.[1];
      console.log(`frame parity ${effect.padEnd(13)} t=${T}  headline ${headline ?? '?'}  (${source})`);
      if (errors.length) failures.push(`${effect}: ${errors.join('; ')}`);
      else if (headline === undefined || Number(headline) < 100) failures.push(`${effect}: headline ${headline} < 100\n${out}`);
    }
  } finally { await browser.close(); server.close(); }
  console.log(`frame parity: ${effects.length - failures.length}/${effects.length} effects at 100`);
  if (failures.length) { for (const f of failures) console.error(`FAIL ${f}`); process.exitCode = 1; }
} finally {
  cleanup();
}
