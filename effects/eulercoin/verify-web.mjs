// Dev-only web verification. Run from the repo root: node effects/eulercoin/verify-web.mjs
// No simulator work: fixture previews, transparent RGBA, the wobble speeding up, one-shot replay,
// reduced motion and the React component.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, extname } from 'node:path';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../../', import.meta.url));
const requireReact = createRequire(join(root, 'packages/react/package.json'));
const { chromium } = requireReact('playwright');
const { build: bundle } = requireReact('esbuild');
const { PNG } = createRequire(join(root, 'packages/checker/score/package.json'))('pngjs');
const out = join(root, 'effects/eulercoin/captures');
mkdirSync(out, { recursive: true });
const fixture = JSON.parse(readFileSync(join(root, 'effects/eulercoin/fixture.json'), 'utf8'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2' };
const react = await bundle({
  stdin: { contents: `import React from 'react'; import { createRoot } from 'react-dom/client';
import { Eulercoin } from './Eulercoin.tsx';
createRoot(document.getElementById('root')).render(<Eulercoin time={3} style={{ width: 300, height: 300 }} />);`,
    resolveDir: join(root, 'packages/react/src'), loader: 'tsx' },
  bundle: true, write: false, format: 'esm', jsx: 'automatic',
});
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/react.js') { res.setHeader('content-type', 'text/javascript'); return res.end(react.outputFiles[0].text); }
  if (path === '/react.html') {
    res.setHeader('content-type', 'text/html');
    return res.end('<style>body{margin:0;background:#28465e}#root{width:300px;height:300px}</style><div id="root"></div><script type="module" src="/react.js"></script>');
  }
  const file = join(root, decodeURIComponent(path));
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); return res.end(); }
  res.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream');
  res.end(readFileSync(file));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const effect = '/effects/eulercoin/web/index.html';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
const errors = [];
const report = { browser: 'Chromium / ANGLE SwiftShader', fixtureTimes: fixture.times, sizes: [], checks: [] };
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const shot = async (page, file) => digest(await page.screenshot({ path: file && join(out, file), scale: 'device' }));
const ready = page => page.waitForFunction(() => document.title === 'ready');
// Raw canvas RGBA: corner, premultiplication, coin (opaque) and shadow (black, partly transparent) pixel counts.
const raw = page => page.evaluate(() => {
  const c = document.querySelector('canvas'), gl = c.getContext('webgl2');
  const data = new Uint8Array(c.width * c.height * 4);
  gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
  let coin = 0, shadow = 0, bad = 0, x0 = c.width, x1 = 0, y0 = c.height, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
    if (r > a || g > a || b > a) bad++;
    if (a > 250) { coin++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    else if (a > 8 && r + g + b === 0) shadow++;
  }
  return { corner: Array.from(data.subarray(0, 4)), bad, coin, shadow, w: x1 - x0 + 1, h: y1 - y0 + 1, top: c.height - y0, glError: gl.getError() };
});

try {
  for (const [width, height, dpr] of [[1440, 900, 1], [390, 844, 2]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    const size = `${width}x${height}`, metrics = [];
    for (const t of fixture.times) {
      await page.goto(`${base}${effect}?t=${t}&demo`);
      await ready(page);
      const overflow = await page.evaluate(() => document.querySelector('.ec-card').getBoundingClientRect().right > innerWidth);
      assert.equal(overflow, false, `${size} card overflows`);
      await shot(page, `preview-${size}-t${t}.png`);
      await page.goto(`${base}${effect}?t=${t}`);
      await ready(page);
      const sample = await raw(page);
      assert.deepEqual(sample.corner, [0, 0, 0, 0], 'outside the coin and its shadow must be transparent');
      assert.equal(sample.bad, 0, 'every pixel must be premultiplied');
      assert.equal(sample.glError, 0);
      metrics.push({ t, ...sample });
    }
    for (const variant of fixture.variants) {
      const q = encodeURIComponent(JSON.stringify(variant.knobs));
      await page.goto(`${base}${effect}?t=0.6`); await ready(page);
      const plain = await shot(page);
      await page.goto(`${base}${effect}?t=0.6&knobs=${q}`); await ready(page);
      assert.notEqual(await shot(page, `preview-shader-${size}-${variant.name}.png`), plain, `${variant.name} must change the frame`);
    }
    report.sizes.push({ width, height, dpr, metrics });
    await context.close();
  }
  report.checks.push('fixture previews at 1440x900 and 390x844; transparent outside, all pixels premultiplied; both wrong-knob variants change the frame');

  // The wobble speeds up as it flattens. The face flashes each time it swings through the key light, so the
  // gaps between brightness peaks are the wobble periods. Sampled from after the landing bounce to the moment
  // it lies flat (0.17 + 2.4 s); the last three must each be under half the longest.
  const probe = await browser.newPage({ viewport: { width: 300, height: 300 }, deviceScaleFactor: 1 });
  probe.on('pageerror', error => errors.push(error.message));
  await probe.goto(`${base}${effect}?t=0`); await ready(probe);
  const series = await probe.evaluate(() => {
    const c = document.querySelector('canvas'), gl = c.getContext('webgl2');
    const data = new Uint8Array(c.width * c.height * 4), rows = [];
    for (let i = 0; i <= 234; i++) {
      const t = 0.6 + i / 120;
      window.__isomer.render(t);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
      let s = 0, n = 0;
      for (let p = 0; p < data.length; p += 4) if (data[p + 3] > 250) { s += data[p] + data[p + 1]; n++; }
      rows.push([t, s / n]);
    }
    return rows;
  });
  const peaks = [];
  for (let i = 1; i < series.length - 1; i++) {
    if (series[i][1] > series[i - 1][1] && series[i][1] >= series[i + 1][1]) peaks.push(series[i][0]);
  }
  const gaps = peaks.slice(1).map((p, i) => +(p - peaks[i]).toFixed(3));
  report.wobble = { peaks: peaks.map(p => +p.toFixed(3)), gaps };
  assert.ok(gaps.length >= 6, 'expected at least six wobbles before the coin lies flat');
  assert.ok(gaps.slice(-3).every(g => g < Math.max(...gaps) / 2), `the last wobbles must be twice as fast as the slowest: ${gaps}`);
  await probe.close();
  report.checks.push(`wobble periods shrink as it flattens: ${gaps.join(' ')} s`);

  const live = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await live.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.install({ time: new Date('2026-10-14T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-10-14T12:00:00Z'));
  await page.goto(`${base}${effect}`); await ready(page);
  await page.clock.runFor(3400);
  const end = await raw(page);
  const settled = await shot(page, 'preview-live-390x844-settled.png');
  await page.clock.runFor(2000);
  assert.equal(await shot(page), settled, 'the one-shot must stop');
  assert.equal(await page.locator('.ec-balance b').textContent(), '1,250');
  await page.getByRole('button', { name: 'Replay' }).click();
  assert.notDeepEqual(await raw(page), end, 'Replay must restart from frame zero');
  assert.equal(await page.locator('.ec-balance b').textContent(), '1,200');
  await page.clock.runFor(3400);
  assert.deepEqual(await raw(page), end, 'replay must settle to the same frame');
  await live.close();
  report.checks.push('Replay restarts the clock; the coin and the balance settle to the same state; the settled page stays still');

  const reduced = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const reducedPage = await reduced.newPage();
  reducedPage.on('pageerror', error => errors.push(error.message));
  await reducedPage.goto(`${base}${effect}`); await ready(reducedPage);
  assert.deepEqual(await raw(reducedPage), end, 'reduced motion opens on the settled frame');
  await shot(reducedPage, 'preview-reduced-390x844.png');
  await reducedPage.getByRole('button', { name: 'Replay' }).click();
  assert.deepEqual(await raw(reducedPage), end, 'reduced-motion Replay stays settled');
  await reduced.close();
  report.checks.push('reduced motion shows the settled coin and Replay keeps it there');

  // Transparent over any host: a coloured page shows through outside the coin.
  const host = await browser.newPage({ viewport: { width: 300, height: 300 }, deviceScaleFactor: 1 });
  host.on('pageerror', error => errors.push(error.message));
  await host.goto(`${base}${effect}?t=3`); await ready(host);
  await host.evaluate(() => { document.body.style.background = '#28465e'; document.documentElement.style.background = '#28465e'; });
  const expected = PNG.sync.read(await host.screenshot());
  assert.deepEqual(Array.from(expected.data.subarray(0, 4)), [40, 70, 94, 255]);
  await host.evaluate(() => { document.body.style.background = '#d9d5cd'; document.documentElement.style.background = '#d9d5cd'; });
  // The shadow is black at partial alpha: only a light host shows it, so keep one look at that.
  await host.evaluate(() => window.__isomer.render(1.2));
  await host.screenshot({ path: join(out, 'preview-host-light-t1.2.png') });
  await host.goto(`${base}/react.html`);
  await host.waitForFunction(() => {
    const c = document.querySelector('canvas');
    if (!c || c.width !== 300 || c.height !== 300) return false;
    const gl = c.getContext('webgl2'), data = new Uint8Array(4);
    gl.readPixels(150, 130, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return data[3] === 255;
  });
  const actual = PNG.sync.read(await host.screenshot({ path: join(out, 'preview-react-300x300.png') }));
  assert.deepEqual(actual.data, expected.data, 'React must draw the same RGBA over the same host');
  await host.close();
  report.checks.push('transparent over a coloured host; the React component matches the runtime pixel for pixel');
  assert.deepEqual(errors, [], 'browser page errors');
  report.checks.push('no browser page errors');
  writeFileSync(join(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('Euler Coin web verification PASS');
  for (const item of report.sizes) console.log(`${item.width}x${item.height}@${item.dpr}: ` + item.metrics.map(m => `t=${m.t} coin=${m.w}x${m.h} shadow=${m.shadow}`).join('; '));
  for (const check of report.checks) console.log(`PASS ${check}`);
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
