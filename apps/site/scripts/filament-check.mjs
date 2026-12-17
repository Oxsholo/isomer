// node scripts/filament-check.mjs http://127.0.0.1:8080
// Reproduce the fixed-time font race. The first canvas draw arrives while
// the heading is still blocked on its font. The poster must stay above it.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(new URL('../../../packages/checker/web/package.json', import.meta.url))('playwright');
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await p.goto(new URL('/effects?t=20', process.argv[2]).href);
  const card = p.locator('[data-card-media=filament]');
  await card.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await p.mouse.move(1, 1);
  let held = false;
  const font = Promise.withResolvers();
  await p.route('**/_shared/fonts/MonaSans-latin.woff2', async (route) => {
    held = true;
    await font.promise;
    await route.continue();
  });
  try {
    await card.hover();
    await card.frameLocator('iframe').locator('.fl-panel h1').waitFor({ state: 'attached' });
    const early = await card.evaluate(async (el) => {
      const results = [];
      for (let i = 0; i < 12; i++) {
        await new Promise(requestAnimationFrame);
        const doc = el.querySelector('iframe').contentDocument;
        results.push([doc.fonts.status, getComputedStyle(el.querySelector('.fxv-poster')).opacity]);
      }
      return results;
    });
    assert.ok(held && early.some(([status]) => status === 'loading'), 'font delay was not exercised');
    assert.ok(early.every(([, opacity]) => opacity === '1'), JSON.stringify(early));
  } finally { font.resolve(); }
  await card.locator('.fxv[data-live]').waitFor({ timeout: 8000 });
  assert.equal(await card.frameLocator('iframe').locator('.fl-panel h1').innerText(), 'Home');
  console.log('1 passed, 0 failed. Filament kept its poster during 12 delayed-font frames, then showed Home.');
} finally { await browser.close(); }
