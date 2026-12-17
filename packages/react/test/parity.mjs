// For every shader and catalog DOM component: screenshot at t=1, 402x874 @3x, against the plain runtime capture.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { join, extname } from 'node:path';
import { nonBlackPixels } from './lib.mjs';
import { loadSpec } from '../../compiler/src/spec.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
// its own folder per run, so two working copies testing at once never read each other's frames
const T = 1, W = 402, H = 874, DPR = 3, OUT = process.env.ISOMER_REACT_PARITY_OUT ?? mkdtempSync(join(tmpdir(), 'isomer-react-parity-'));
// the frames go when the script ends, unless ISOMER_KEEP_OUT is set (or the caller named the folder)
process.on('exit', () => { if (!process.env.ISOMER_KEEP_OUT && !process.env.ISOMER_REACT_PARITY_OUT) rmSync(OUT, { recursive: true, force: true }); });
mkdirSync(OUT, { recursive: true });

// Shader effects are the ones with a generated React component: web/<name>.js next to web/<name>.glsl.js.
const shaders = readdirSync(here('../../../effects')).sort().filter((n) =>
  existsSync(here(`../../../effects/${n}/web/${n}.js`)) && existsSync(here(`../../../effects/${n}/web/${n}.glsl.js`)));
const catalog = JSON.parse(readFileSync(here('../../../catalog.json'), 'utf8'));
const scenes = catalog.effects.map(e => e.name).filter(n => {
  const spec = [here(`../../../specs/${n}.yaml`), here(`../../../effects/${n}/spec.yaml`)].find(p => existsSync(p));
  return spec && loadSpec(spec).platforms?.web?.mount === 'dom';
});
const requested = process.argv.slice(2);
const effects = [...new Set([...shaders, ...scenes])].sort().filter(n => !requested.length || requested.includes(n));
if (!effects.length) throw new Error('no components found');

// ES modules do not load over file://, so serve test/ on a loopback port.
const root = here('./');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = createServer((req, res) => {
  const f = join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
const failures = [];
try {
  for (const effect of effects) {
    // Plain runtime capture (the reference).
    execFileSync('node', [here('../../checker/web/capture.mjs'), effect, String(T), OUT], { cwd: here('../../checker/web/'), stdio: ['ignore', 'ignore', 'inherit'] });

    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console ${m.text()}`); });
    await page.goto(`http://127.0.0.1:${server.address().port}/page.html?effect=${effect}&t=${T}`);
    if (scenes.includes(effect)) {
      await page.waitForFunction(() => document.querySelector('#root > div > div')?.firstElementChild?.getAttribute('style')?.includes('width:'));
      await page.evaluate(() => document.fonts.ready);
    } else {
      await page.waitForFunction(([w, h]) => { const c = document.querySelector('canvas'); return c && c.width === w && c.height === h; }, [W * DPR, H * DPR]);
    }
    // let the hook's effect draw the frame, then two paints
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
    // the first frame's fade (play.js FADE_MS: its pixels, copied in at rising alpha) is how a frame arrives, not what it is: compare once it is whole
    await page.waitForFunction(() => !(globalThis.__isomerPool?.stats().surfaces ?? []).some((s) => s.fading));
    const shot = `${OUT}/react-${effect}-t${T}.png`;
    await page.screenshot({ path: shot, scale: 'device' });
    await page.close();

    const ref = `${OUT}/web-${effect}-t${T}.png`;
    // Two blank frames also score 100, so check there is something on screen first.
    if (nonBlackPixels(shot) < 1000 || nonBlackPixels(ref) < 1000) { failures.push(`${effect}: a frame is blank`); continue; }
    const out = execFileSync('node', [here('../../checker/score/score.mjs'), ref, shot], { cwd: here('../../checker/score/'), encoding: 'utf8' });
    const headline = /headline\D*([\d.]+)/i.exec(out)?.[1];
    console.log(`react parity ${effect.padEnd(10)} t=${T}  headline ${headline ?? '?'}`);
    if (errors.length) { failures.push(`${effect}: ${errors.join('; ')}`); }
    else if (headline === undefined || Number(headline) < 100) { failures.push(`${effect}: headline ${headline} < 100\n${out}`); }
  }
} finally { await browser.close(); server.close(); }
console.log(`react parity: ${effects.length - failures.length}/${effects.length} effects at 100`);
if (failures.length) { for (const f of failures) console.error(`FAIL ${f}`); process.exit(1); }
