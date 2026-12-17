// Dev-only web verification. Run from the repo root: node effects/waxseal/verify-web.mjs
// No simulator work: fixture previews, transparent RGBA, one-shot replay, reduced motion and React.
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
const out = join(root, 'effects/waxseal/captures');
mkdirSync(out, { recursive: true });
const fixture = JSON.parse(readFileSync(join(root, 'effects/waxseal/fixture.json'), 'utf8'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2' };
const react = await bundle({
  stdin: { contents: `import React from 'react'; import { createRoot } from 'react-dom/client';
import { Waxseal } from './Waxseal.tsx';
createRoot(document.getElementById('root')).render(<Waxseal time={3} className="wax-host" style={{ width: 300, height: 320 }} />);`,
    resolveDir: join(root, 'packages/react/src'), loader: 'tsx' },
  bundle: true, write: false, format: 'esm', jsx: 'automatic',
});
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/react.js') { res.setHeader('content-type', 'text/javascript'); return res.end(react.outputFiles[0].text); }
  if (path === '/react.html') {
    res.setHeader('content-type', 'text/html');
    return res.end('<style>body{margin:0;background:#28465e}#root{width:300px;height:320px}</style><div id="root"></div><script type="module" src="/react.js"></script>');
  }
  const file = join(root, decodeURIComponent(path));
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); return res.end(); }
  res.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream');
  res.end(readFileSync(file));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const effect = '/effects/waxseal/web/index.html';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
const errors = [];
const report = { browser: 'Chromium / ANGLE SwiftShader', fixtureTimes: fixture.times, sizes: [], variants: fixture.variants, checks: [] };
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const screenshot = async (page, file) => {
  const bytes = await page.screenshot({ path: join(out, file), scale: 'device' });
  return digest(bytes);
};
const ready = page => page.waitForFunction(() => document.title === 'ready');
const raw = page => page.evaluate(() => {
  const c = document.querySelector('canvas'), gl = c.getContext('webgl2');
  const data = new Uint8Array(c.width * c.height * 4);
  gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
  let count = 0, badPremultiplied = 0, x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4, [r, g, b, a] = data.subarray(i, i + 4);
    if (r > a || g > a || b > a) badPremultiplied++;
    if (a > 200 && r > g + 12 && r > b + 8) {
      count++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  return { corner: Array.from(data.subarray(0, 4)), badPremultiplied, count,
    waxWidth: x1 - x0 + 1, waxHeight: y1 - y0 + 1, glError: gl.getError() };
});

try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    const size = `${width}x${height}`, metrics = [], frames = {};
    for (const t of fixture.times) {
      await page.goto(`${base}${effect}?t=${t}&demo`);
      await ready(page);
      const overflow = await page.evaluate(() => document.querySelector('.ws-receipt').getBoundingClientRect().right > innerWidth);
      assert.equal(overflow, false, `${size} receipt overflows`);
      await screenshot(page, `preview-${size}-t${t}.png`);
      await page.goto(`${base}${effect}?t=${t}`);
      await ready(page);
      frames[t] = await screenshot(page, `preview-shader-${size}-t${t}.png`);
      const sample = await raw(page);
      assert.deepEqual(sample.corner, [0, 0, 0, 0], 'outside the seal must be transparent black');
      assert.equal(sample.badPremultiplied, 0, 'all pixels must be premultiplied');
      assert.equal(sample.glError, 0);
      metrics.push({ t, ...sample });
    }
    assert.equal(frames[1.2], frames[3], 'default settled frames must stay identical');
    const squash = metrics.find(m => m.t === 0.25), settled = metrics.find(m => m.t === 3);
    assert.ok(squash.waxWidth > settled.waxWidth * 1.04, 'impact must visibly spread beyond the settled seal');
    report.sizes.push({ width, height, dpr: 1, metrics, settledSha256: frames[3] });
    for (const variant of fixture.variants) {
      const query = encodeURIComponent(JSON.stringify(variant.knobs));
      await page.goto(`${base}${effect}?t=0.25&knobs=${query}`); await ready(page);
      const hash = await screenshot(page, `preview-shader-${size}-${variant.name}.png`);
      assert.notEqual(hash, frames[0.25], `${variant.name} must alter the rendered output`);
    }
    // The fixed-time showcase stays black; the installable RGBA still lets arbitrary host colours through.
    await page.goto(`${base}${effect}?t=3`); await ready(page);
    await page.evaluate(() => { document.body.style.background = '#28465e'; document.documentElement.style.background = '#28465e'; });
    const composed = PNG.sync.read(await page.screenshot());
    assert.deepEqual(Array.from(composed.data.subarray(0, 4)), [40, 70, 94, 255]);
    await context.close();
  }
  report.checks.push('24 fixture screenshots at both requested sizes; two wrong-knob variants change the shader',
    'transparent RGBA outside the die/seal, every pixel premultiplied, arbitrary host colour preserved',
    'impact wax width exceeds settled width by more than 4%; t=1.2 and t=3 are byte-identical');

  const live = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await live.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.install({ time: new Date('2026-10-14T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-10-14T12:00:00Z'));
  await page.goto(`${base}${effect}`); await ready(page);
  await page.clock.runFor(3200);
  const end = await raw(page);
  const stopped = await screenshot(page, 'preview-live-390x844-settled.png');
  await page.clock.runFor(2000);
  assert.equal(await screenshot(page, 'preview-live-390x844-held.png'), stopped, 'one-shot must stop');
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  assert.notDeepEqual(await raw(page), end, 'Confirm must reset to frame zero');
  await page.clock.runFor(3200);
  assert.deepEqual(await raw(page), end, 'replay must settle to the same seal');
  await live.close();
  report.checks.push('Confirm restarts the one-shot; replay returns to the same output; the settled screen stays still');

  const reduced = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const reducedPage = await reduced.newPage();
  reducedPage.on('pageerror', error => errors.push(error.message));
  await reducedPage.goto(`${base}${effect}`); await ready(reducedPage);
  const reducedPixels = await raw(reducedPage);
  assert.deepEqual(reducedPixels, end);
  await screenshot(reducedPage, 'preview-reduced-390x844.png');
  await reducedPage.getByRole('button', { name: 'Confirm', exact: true }).click();
  assert.deepEqual(await raw(reducedPage), end, 'reduced-motion Confirm must jump to settled');
  await reduced.close();
  report.checks.push('reduced motion opens and confirms directly at the settled state');

  const reactPage = await browser.newPage({ viewport: { width: 300, height: 320 }, deviceScaleFactor: 1 });
  reactPage.on('pageerror', error => errors.push(error.message));
  await reactPage.goto(`${base}${effect}?t=3`); await ready(reactPage);
  await reactPage.evaluate(() => { document.body.style.background = '#28465e'; document.documentElement.style.background = '#28465e'; });
  const expected = PNG.sync.read(await reactPage.screenshot());
  await reactPage.goto(`${base}/react.html`);
  await reactPage.waitForFunction(() => {
    const c = document.querySelector('canvas');
    if (!c || c.width !== 300 || c.height !== 320) return false;
    const gl = c.getContext('webgl2'), data = new Uint8Array(4);
    gl.readPixels(150, 109, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return data[3] === 255;
  });
  const actual = PNG.sync.read(await reactPage.screenshot({ path: join(out, 'preview-react-300x320.png') }));
  assert.deepEqual(actual.data, expected.data, 'React must draw the same RGBA over the same host');
  await reactPage.close();
  report.checks.push('generated React component matches plain runtime pixels over a coloured host');
  assert.deepEqual(errors, [], 'browser page errors');
  report.checks.push('no browser page errors');
  writeFileSync(join(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('Wax Seal web verification PASS');
  for (const item of report.sizes) console.log(`${item.width}x${item.height}: ` + item.metrics.map(m => `t=${m.t} wax=${m.waxWidth}x${m.waxHeight}`).join('; '));
  for (const check of report.checks) console.log(`PASS ${check}`);
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
