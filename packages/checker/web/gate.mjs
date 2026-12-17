// Phase 0 gate: a WebGL2 canvas screenshots non-black under SwiftShader with a frozen clock,
// and two runs produce byte-identical PNGs. Run: node gate.mjs [outdir]
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] ?? 'out';
mkdirSync(out, { recursive: true });
export const CHROMIUM_ARGS = [
  '--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader',
  '--font-render-hinting=none', '--disable-lcd-text',
];
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
const ctx = await browser.newContext({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const t0 = new Date('2026-01-01T00:00:00Z');
await page.clock.install({ time: t0 });
await page.goto('file://' + fileURLToPath(new URL('./fixtures/webgl-gate.html', import.meta.url)));
await page.clock.pauseAt(new Date(t0.getTime() + 1000));
for (let i = 0; i < 3; i++) await page.clock.runFor(16.667);
console.log(await page.title());
await page.screenshot({ path: `${out}/web-t1.png`, scale: 'device' });
for (let i = 0; i < 30; i++) await page.clock.runFor(16.667);
await page.screenshot({ path: `${out}/web-t1.5.png`, scale: 'device' });
await browser.close();
