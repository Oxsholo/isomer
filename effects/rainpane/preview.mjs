// Run from the repo root: node effects/rainpane/preview.mjs
// Screenshots of the demo page (effect plus weather screen) to look over, through the checker's Playwright.
// Dev tool, never shipped with the effect. Writes effects/rainpane/captures/preview-<size>-<moment>.png.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(join(root, 'packages/checker/web/package.json'));
const { chromium } = require('playwright');
const out = join(root, 'effects/rainpane/captures');
mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const path = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
  if (!path.startsWith(root) || !existsSync(path)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
  res.end(readFileSync(path));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/effects/rainpane/web/index.html`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
const moments = [['t0', 0, {}], ['t2', 2, {}], ['t6', 6, {}], ['tilted', 6, { tiltX: 1, tiltY: 0 }]];
const only = process.argv[2];
try {
  for (const s of [{ name: 'desktop', width: 1440, height: 900, dpr: 1 }, { name: 'mobile', width: 390, height: 844, dpr: 3 }]) {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.dpr });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    for (const [name, t, knobs] of moments) {
      if (only && name !== only) continue;
      await page.goto(`${base}?t=${t}&demo&knobs=${encodeURIComponent(JSON.stringify(knobs))}`);
      await page.waitForFunction(() => document.title === 'ready');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no sideways scroll');
      const path = join(out, `preview-${s.name}-${name}.png`);
      await page.screenshot({ path, scale: 'device' });
      console.log(path.slice(root.length));
    }
    assert.deepEqual(errors, []);
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
