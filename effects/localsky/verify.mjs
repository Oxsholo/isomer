// Web-only evidence for Local Sky. Run from the repo root: node effects/localsky/verify.mjs
// Writes captures/preview-<W>x<H>-h<hour>.png (the alarm demo at that hour), preview-shader-*.png (test
// mode, what the checker captures) and verification.txt. Every PASS line is an assertion that held.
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
const at = (q, knobs) => `${url}?${q}${knobs ? `&knobs=${encodeURIComponent(JSON.stringify(knobs))}` : ''}`;

const logs = [];
const report = text => { console.log(text); logs.push(text); };
const errors = [];
const watch = page => {
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
};
const decode = b => PNG.sync.read(b);
const distance = (a, b) => {
  assert.equal(a.length, b.length);
  let sum = 0;
  for (let i = 0; i < a.length; i++) if (i % 4 !== 3) sum += Math.abs(a[i] - b[i]);
  return sum / (a.length / 4 * 3);
};
const lin = c => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const shoot = async (page, path) => decode(await page.screenshot(path ? { path: captures + path } : {}));
// Mean sRGB colour of a band of rows (fractions of the height, 0 at the top).
const band = ({ data, width, height }, y0, y1) => {
  const sum = [0, 0, 0]; let n = 0;
  for (let y = Math.floor(y0 * height); y < Math.ceil(y1 * height); y++) {
    for (let x = 0; x < width; x += 3) { const i = (y * width + x) * 4; sum[0] += data[i]; sum[1] += data[i + 1]; sum[2] += data[i + 2]; n++; }
  }
  return sum.map(v => Math.round(v / n));
};
const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();

const HOURS = [7, 12, 18.6, 19.4, 23];
const CLOCK = { 7: '07:00', 12: '12:00', 18.6: '18:36', 19.4: '19:24', 23: '23:00' };

let browser;
try {
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    watch(page);

    // The alarm demo at each hour, one page load each, as a screenshot tool would do.
    for (const hour of HOURS) {
      await page.goto(at('t=0&demo', { hour }));
      await page.waitForFunction(() => document.title === 'ready');
      await shoot(page, `preview-${width}x${height}-h${hour}.png`);
      assert.equal(await page.locator('.ls-time').textContent(), CLOCK[hour]);
      assert.equal(Number(await page.locator('#ls-hour').inputValue()), hour);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      // Contrast: render the frame with the ink made transparent (scrims and the alarm pill stay), then
      // compare the warm white text with the lightest backdrop pixel under each text box.
      const boxes = await page.locator('.ls-date, .ls-time, .ls-alarm, .ls-stats dd, .ls-stats dt').evaluateAll(els => els.map(el => {
        // The box of the text itself, not the element: the alarm pill's rounded corners are open sky.
        const range = document.createRange();
        range.selectNodeContents(el);
        const { x, y, width, height } = range.getBoundingClientRect();
        return { name: el.className || el.tagName.toLowerCase(), x, y, width, height, alpha: Number(getComputedStyle(el).color.match(/[\d.]+/g)[3] ?? 1) };
      }));
      await page.addStyleTag({ content: '.ls-screen, .ls-screen * { color: transparent !important; text-shadow: none !important; } .ls-scrub { visibility: hidden !important; }' });
      const bare = await shoot(page);
      const worst = {};
      for (const box of boxes) {
        let lo = Infinity;
        for (let y = Math.max(0, Math.floor(box.y)); y < Math.min(height, Math.ceil(box.y + box.height)); y++) {
          for (let x = Math.max(0, Math.floor(box.x)); x < Math.min(width, Math.ceil(box.x + box.width)); x++) {
            const i = (y * width + x) * 4;
            const bg = [bare.data[i], bare.data[i + 1], bare.data[i + 2]];
            const ink = [0xF3, 0xF1, 0xEC].map((c, k) => Math.round(c * box.alpha + bg[k] * (1 - box.alpha)));
            const l1 = luminance(ink), l2 = luminance(bg);
            lo = Math.min(lo, (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05));
          }
        }
        const key = box.name.split(' ')[0];
        worst[key] = Math.min(worst[key] ?? Infinity, lo);
      }
      const shader = await (async () => {
        await page.goto(at('t=0', { hour }));
        await page.waitForFunction(() => document.title === 'ready');
        return shoot(page);
      })();
      // Large text (the clock, 24px and up) needs 3:1; everything is held to that floor here, and the
      // small-text numbers are reported against 4.5:1 rather than asserted.
      for (const [name, v] of Object.entries(worst)) assert.ok(v >= 3, `${name} contrast ${v.toFixed(2)} at hour ${hour} is under 3:1`);
      report(`capture preview-${width}x${height}-h${hour}.png | clock ${CLOCK[hour]} | sky top ${hex(band(shader, 0, 0.05))}, mid ${hex(band(shader, 0.35, 0.4))}, above horizon ${hex(band(shader, 0.7, 0.73))}, ground ${hex(band(shader, 0.92, 1))} | lowest text contrast ${Object.entries(worst).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')}`);
    }
    report(`PASS ${width}x${height}: clock face and scrubber show each hour, no horizontal overflow`);

    // Test mode: drift is 0 by default, so the frame depends on the hour and never on t.
    const frames = {};
    for (const t of [0, 1, 4]) {
      await page.goto(at(`t=${t}`));
      await page.waitForFunction(() => document.title === 'ready');
      frames[t] = await shoot(page, t === 0 ? `preview-shader-${width}x${height}-h18.6.png` : undefined);
    }
    assert.equal(await page.locator('.ls-screen').count(), 0);
    assert.equal(distance(frames[0].data, frames[1].data), 0);
    assert.equal(distance(frames[0].data, frames[4].data), 0);
    report(`PASS ${width}x${height}: test mode at t=0, 1, 4 is the same frame (drift 0: the hour decides the sky)`);
    await page.evaluate(() => window.__isomer.render(0));
    await page.evaluate(() => window.__isomer.render(4));
    assert.equal(distance(frames[4].data, (await shoot(page)).data), 0, 'same input must reproduce identical pixels');
    await page.evaluate(() => window.__isomer.render(0, { drift: 1 }));
    const d0 = await shoot(page);
    await page.evaluate(() => window.__isomer.render(30, { drift: 1 }));
    const d30 = await shoot(page);
    const drifted = distance(d0.data, d30.data);
    assert.ok(drifted > 1, `drift 1 must move the sky over 30 s (half an hour of sky), got ${drifted}`);
    report(`PASS ${width}x${height}: drift 1 moves the sky ${drifted.toFixed(3)}/255 between t=0 and t=30`);

    const fixture = JSON.parse(readFileSync(new URL('./fixture.json', import.meta.url)));
    for (const variant of fixture.variants) {
      await page.goto(at('t=0', variant.knobs));
      await page.waitForFunction(() => document.title === 'ready');
      const diff = distance(frames[0].data, (await shoot(page, `preview-shader-${width}x${height}-${variant.name}.png`)).data);
      assert.ok(diff > 1, 'a control variant must visibly change the frame');
      report(`PASS ${width}x${height}: variant ${variant.name}, mean pixel change ${diff.toFixed(3)}/255`);
    }
    await context.close();
  }

  // The live page (no query) under Playwright's clock: the scrubber drives the hour through the spring,
  // the hour drifts on, and the canvas follows a resize.
  const epoch = new Date('2026-10-14T18:36:00Z');
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page);
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch);
  await page.goto(url);
  await page.waitForSelector('.ls-time');
  await page.clock.runFor(500);
  assert.equal(await page.locator('.ls-time').textContent(), '18:36');
  await page.locator('#ls-hour').fill('12');
  const path = [];
  for (let i = 0; i < 8; i++) { await page.clock.runFor(32); path.push(await page.locator('.ls-time').textContent()); }
  await page.clock.runFor(1500);
  const landed = await page.locator('.ls-time').textContent();
  const minutes = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  assert.ok(path.every((s, i) => i === 0 || minutes(s) <= minutes(path[i - 1])), `the spring never overshoots: ${path}`);
  assert.ok(minutes(path[0]) < minutes('18:36') && minutes(path[0]) > minutes('12:00'), `the hour glides, it does not jump: ${path[0]}`);
  assert.equal(landed, '12:00');
  report(`PASS live demo: scrubbing 18:36 to 12:00 glides on the spring (${path.join(' ')}) and lands on ${landed}`);
  await page.clock.runFor(60000);
  const later = Number(await page.locator('#ls-hour').inputValue());
  assert.ok(later > 12.2 && later < 12.3, `the hour drifts a quarter hour per minute, got ${later}`);
  report(`PASS live demo: the hour drifts on (12:00 to ${await page.locator('.ls-time').textContent()} after a minute)`);
  await page.setViewportSize({ width: 600, height: 700 });
  // Chrome fires resize on its next real frame, which the paused clock does not drive: wait for it.
  await page.waitForFunction(() => document.getElementById('c').width === 600, null, { timeout: 5000 });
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
  await quiet.waitForSelector('.ls-time');
  await quiet.clock.runFor(200);
  const a = await shoot(quiet);
  await quiet.clock.runFor(5000);
  assert.equal(distance(a.data, (await shoot(quiet)).data), 0);
  await quiet.locator('#ls-hour').fill('7');
  await quiet.clock.runFor(32);
  assert.equal(await quiet.locator('.ls-time').textContent(), '07:00');
  report('PASS reduced motion: no drift (the frame holds for 5 s), and the scrubber sets the hour at once');
  await still.close();

  assert.deepEqual(errors, []);
  report('PASS browser: no page errors or console errors');
  writeFileSync(captures + 'verification.txt', logs.join('\n') + '\n');
} finally {
  await browser?.close();
  server.close();
}
