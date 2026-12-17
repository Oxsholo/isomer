// Screenshots of the built site: every main page at 1440x900 and 390x844, dark and light, the first screen and the
// whole page, frozen with ?t= so shots repeat.
// Run after `npm run build`: node scripts/shoot.mjs [path ...]. Writes scripts/shots/<page>-<size>[-light][-full].png.
// Uses the Playwright already installed for the parity checker (packages/checker/web). Exits 1 on any page error.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(site, 'out');
const shots = join(site, 'scripts', 'shots');
mkdirSync(shots, { recursive: true });
const { chromium } = createRequire(join(site, '..', '..', 'packages', 'checker', 'web', 'package.json'))('playwright');
const data = JSON.parse(readFileSync(join(site, 'src', 'generated', 'site.json'), 'utf8'));

const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.md': 'text/markdown' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const file = [join(outDir, path), join(outDir, path + '.html'), join(outDir, path, 'index.html')].find((f) => f.startsWith(outDir) && existsSync(f) && statSync(f).isFile());
  if (!file) { res.writeHead(404, { 'content-type': 'text/html' }); return res.end(readFileSync(join(outDir, '404.html'))); }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const pages = process.argv.slice(2).length
  ? process.argv.slice(2).map((p) => ({ path: p, stem: p === '/' ? 'landing' : p.replace(/^\//, '').replace(/\//g, '-') }))
  : [
      { path: '/', stem: 'landing' },
      { path: '/effects', stem: 'effects' },
      { path: `/effects/${data.hero.name}`, stem: 'effect' },
      { path: '/method', stem: 'method' },
      { path: '/install', stem: 'install' },
      { path: '/docs', stem: 'docs' },
    ];
const sizes = [
  { name: 'desktop', width: 1440, height: 900, dpr: 1 },
  { name: 'mobile', width: 390, height: 844, dpr: 2 },
];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] });
let failed = false;
for (const theme of ['dark', 'light']) {
  for (const p of pages) {
    for (const s of sizes) {
      const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.dpr, isMobile: s.name === 'mobile', hasTouch: s.name === 'mobile' });
      const page = await ctx.newPage();
      const tag = `${p.stem} ${s.name} ${theme}`;
      page.on('pageerror', (e) => { failed = true; console.error(`${tag} pageerror:`, e.message); });
      page.on('console', (m) => { if (m.type() === 'error') { failed = true; console.error(`${tag} console:`, m.text()); } });
      page.on('response', (r) => { if (r.status() >= 400) { failed = true; console.error(`${tag} ${r.status()}:`, r.url()); } });
      await page.goto(`${base}${p.path}?t=3.4&theme=${theme}`, { waitUntil: 'load' });
      await page.waitForFunction(() => document.documentElement.dataset.hydrated === '1', null, { timeout: 30000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => !document.querySelector('[data-fx]') || document.documentElement.dataset.fxReady === '1', null, { timeout: 20000 }).catch(() => console.warn(`${tag}: effects not reported ready`));
      await page.waitForTimeout(1200);
      const stem = `${p.stem}-${s.name}${theme === 'light' ? '-light' : ''}`;
      await page.screenshot({ path: join(shots, `${stem}.png`) });
      // Views draw when they come into view: grow the viewport to the whole page so every view has a frame.
      const full = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: s.width, height: Math.min(full, 16000) });
      await page.waitForTimeout(2500);
      await page.screenshot({ path: join(shots, `${stem}-full.png`), fullPage: true });
      console.log(join(shots, `${stem}.png`));
      await ctx.close();
    }
  }
}
await browser.close();
server.close();
if (failed) process.exitCode = 1;
