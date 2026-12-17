// Web-only evidence for Komorebi. Run from the repo root: node effects/komorebi/verify.mjs
// Writes captures/preview-<W>x<H>-t<t>.png (the journal demo), preview-shader-*.png (test mode, what the
// checker captures) and verification.txt. Every PASS line is an assertion that held.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extname, resolve, sep } from 'node:path';
const require = createRequire(new URL('../../packages/checker/web/package.json', import.meta.url));
const { chromium } = require('playwright');
const { PNG } = createRequire(new URL('../../packages/checker/score/package.json', import.meta.url))('pngjs');

const root = fileURLToPath(new URL('./web/', import.meta.url));
const captures = fileURLToPath(new URL('./captures/', import.meta.url));
mkdirSync(captures, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) { res.writeHead(403).end(); return; }
  try { res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }); res.end(readFileSync(path)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/index.html`;

const logs = [];
const report = text => { console.log(text); logs.push(text); };
const errors = [];
const watch = page => {
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
};
const pixels = b => PNG.sync.read(b).data;
const distance = (a, b) => {
  assert.equal(a.length, b.length);
  let sum = 0;
  for (let i = 0; i < a.length; i++) if (i % 4 !== 3) sum += Math.abs(a[i] - b[i]);
  return sum / (a.length / 4 * 3);
};
const lin = c => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const percentiles = data => {
  const ys = [];
  for (let i = 0; i < data.length; i += 4 * 5) ys.push(luminance(data.subarray(i, i + 3)));
  ys.sort((a, b) => a - b);
  return p => ys[Math.floor(p * (ys.length - 1))];
};
const shoot = async (page, path) => pixels(await page.screenshot(path ? { path: captures + path } : {}));

let browser;
try {
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    watch(page);

    // The journal demo at the fixture times. Each time is its own page load, as a screenshot tool would do.
    let first;
    for (const t of [0, 2, 5]) {
      await page.goto(`${url}?t=${t}&demo`);
      await page.waitForFunction(() => document.title === 'ready');
      const data = await shoot(page, `preview-${width}x${height}-t${t}.png`);
      if (t === 0) first = data;
      report(`capture preview-${width}x${height}-t${t}.png${t ? ` | mean change from t=0: ${distance(first, data).toFixed(3)}/255` : ''}`);
    }
    assert.equal(await page.locator('.km-body p').count(), 2);
    assert.equal(await page.locator('.km-tags li').count(), 3);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    report(`PASS ${width}x${height}: date, two paragraphs, three tags, no horizontal overflow`);
    const boxes = await page.locator('.km-day, .km-date, .km-body p, .km-tags li').evaluateAll(els => els.map(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height, color: getComputedStyle(el).color.match(/[\d.]+/g).slice(0, 3).map(Number) };
    }));

    // Test mode: the shader alone, no running clock, the same pixels every time.
    const frames = {};
    for (const t of [0, 2, 5]) {
      await page.goto(`${url}?t=${t}`);
      await page.waitForFunction(() => document.title === 'ready');
      frames[t] = await shoot(page, `preview-shader-${width}x${height}-t${t}.png`);
    }
    assert.equal(await page.locator('.km-entry').count(), 0);
    const base = frames[2];
    await page.waitForTimeout(150);
    assert.equal(distance(frames[5], await shoot(page)), 0, 'test mode has no running clock');
    await page.evaluate(() => window.__isomer.render(0));
    await page.evaluate(() => window.__isomer.render(2));
    assert.equal(distance(base, await shoot(page)), 0, 'same input must reproduce identical pixels');
    const move = distance(frames[0], frames[5]);
    assert.ok(move > 0.3 && move < 12, `canopy should drift gently between t=0 and t=5, got ${move}`);
    report(`PASS ${width}x${height}: test mode is frozen and repeatable; mean change t=0 to t=5 ${move.toFixed(3)}/255 (gentle sway)`);

    // Sun against shade: the brightest and darkest 2% of the frame, as luminance.
    const pct = percentiles(base);
    const drop = 1 - pct(0.02) / pct(0.98);
    report(`MEASURE ${width}x${height}: sun luminance ${pct(0.98).toFixed(3)}, deep shade ${pct(0.02).toFixed(3)}, shade is ${(drop * 100).toFixed(1)}% darker; median ${pct(0.5).toFixed(3)}`);

    // Ink against whatever the paper is under it (the CSS colour; the multiply blend only darkens it further).
    let contrast = Infinity;
    for (const box of boxes) {
      const ink = luminance(box.color);
      for (let y = Math.max(0, Math.floor(box.y)); y < Math.min(height, Math.ceil(box.y + box.height)); y++) {
        for (let x = Math.max(0, Math.floor(box.x)); x < Math.min(width, Math.ceil(box.x + box.width)); x++) {
          const at = (y * width + x) * 4;
          const paper = luminance(base.subarray(at, at + 3));
          contrast = Math.min(contrast, (paper + 0.05) / (ink + 0.05));
        }
      }
    }
    assert.ok(contrast >= 4.5, `text contrast ${contrast} must stay at or above 4.5:1`);
    report(`PASS ${width}x${height}: lowest contrast under any journal text ${contrast.toFixed(2)}:1 at t=2`);

    const fixture = JSON.parse(readFileSync(new URL('./fixture.json', import.meta.url)));
    for (const variant of fixture.variants) {
      await page.goto(`${url}?t=2&knobs=${encodeURIComponent(JSON.stringify(variant.knobs))}`);
      await page.waitForFunction(() => document.title === 'ready');
      const diff = distance(base, await shoot(page, `preview-shader-${width}x${height}-${variant.name}.png`));
      assert.ok(diff > 1, 'a control variant must visibly change the frame');
      report(`PASS ${width}x${height}: variant ${variant.name}, mean pixel change ${diff.toFixed(3)}/255`);
    }
    await page.evaluate(() => window.__isomer.render(2, { px: 0.8, py: -0.6 }));
    const nudged = distance(base, await shoot(page));
    assert.ok(nudged > 1);
    report(`PASS ${width}x${height}: px/py sun nudge moves the light (${nudged.toFixed(3)}/255)`);
    await page.evaluate(() => window.__isomer.render(0, { swaySpeed: 0 }));
    const resting = await shoot(page);
    await page.evaluate(() => window.__isomer.render(5, { swaySpeed: 0 }));
    assert.equal(distance(resting, await shoot(page)), 0);
    report(`PASS ${width}x${height}: swaySpeed=0 freezes every pixel, including the paper grain`);
    await context.close();
  }

  // The live page (no query) under Playwright's clock: it animates, the pointer nudges the sun,
  // reduced motion holds still, and the canvas follows a resize.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page);
  const epoch = new Date('2026-10-14T07:40:00Z');
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch);
  await page.goto(url);
  await page.waitForSelector('.km-entry');
  await page.clock.runFor(500);
  const before = await shoot(page);
  await page.clock.runFor(2000);
  const after = await shoot(page, 'preview-live-1440x900.png');
  assert.ok(distance(before, after) > 0.05, 'live page must animate');
  report(`PASS live demo: journal visible and the canopy sways (${distance(before, after).toFixed(3)}/255 over 2 s)`);
  await page.mouse.move(1430, 10);
  await page.clock.runFor(16);
  const early = await shoot(page);
  await page.clock.runFor(600);
  const settled = await shoot(page);
  await page.clock.runFor(16);
  const later = await shoot(page);
  assert.ok(distance(early, settled) > distance(settled, later) * 4, 'the pointer nudge must move more than the sway alone');
  report(`PASS live demo: pointer nudges the sun (${distance(early, settled).toFixed(3)}/255 while settling, ${distance(settled, later).toFixed(3)}/255 per frame after)`);
  await page.setViewportSize({ width: 600, height: 700 });
  await page.clock.runFor(100);
  assert.deepEqual(await page.evaluate(() => [document.getElementById('c').width, document.getElementById('c').height]), [600, 700]);
  report('PASS resize: canvas backing size follows the viewport');
  await context.close();

  const still = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const quiet = await still.newPage();
  watch(quiet);
  await quiet.clock.install({ time: epoch });
  await quiet.clock.pauseAt(epoch);
  await quiet.goto(url);
  await quiet.waitForSelector('.km-entry');
  await quiet.clock.runFor(200);
  const a = await shoot(quiet);
  await quiet.clock.runFor(3000);
  assert.equal(distance(a, await shoot(quiet)), 0);
  report('PASS reduced motion: the live page renders one still frame and holds it');
  await still.close();

  assert.deepEqual(errors, []);
  report('PASS browser: no page errors or console errors');
  writeFileSync(captures + 'verification.txt', logs.join('\n') + '\n');
} finally {
  await browser?.close();
  server.close();
}
