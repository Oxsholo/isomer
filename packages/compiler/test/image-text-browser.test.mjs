// Chromium/SwiftShader renders of the image input (G8) and shader text (G4), served the way
// packages/checker/web/capture.mjs serves effects/ (a PNG goes out as application/octet-stream).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../src/build.mjs';
import { layoutLine, FONT_DIR } from '../src/text-atlas.mjs';
import { encodePngRgb } from '../src/png.mjs';
import { closeAtEnd } from './teardown.mjs';

const { chromium } = createRequire(new URL('../../react/package.json', import.meta.url))('playwright');
const { PNG } = createRequire(new URL('../../checker/score/package.json', import.meta.url))('pngjs');
const FIXTURE = fileURLToPath(new URL('./fixtures/isomerText.yaml', import.meta.url));

// effects/ of a build, plus extra files, over HTTP on a loopback port
async function serve(t, files, extra = {}) {
  const served = new Map(files.filter(f => f.path.startsWith('effects/')).map(f => ['/' + f.path.slice('effects/'.length), f.content]));
  for (const [k, v] of Object.entries(extra)) served.set(k, v);
  const server = createServer((req, res) => {
    const path = decodeURIComponent(req.url.split('?')[0]);
    if (!served.has(path)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': path.endsWith('.html') ? 'text/html' : path.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
    res.end(served.get(path));
  });
  closeAtEnd.server(t, server);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return path => `http://127.0.0.1:${server.address().port}${path}`;
}

async function launch(t) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
  closeAtEnd.browser(t, browser);
  return browser;
}

test('browser: the text fixture draws readable "Isomer", matching Chromium\'s own Mona Sans 700 and its kerning', { timeout: 120000 }, async t => {
  const out = mkdtempSync(join(tmpdir(), 'isomer-text-render-'));
  const root = mkdtempSync(join(tmpdir(), 'isomer-text-root-'));
  t.after(() => { rmSync(out, { recursive: true, force: true }); rmSync(root, { recursive: true, force: true }); });
  const { spec, files } = build(FIXTURE, { root });
  const [cx, cy] = [(spec.atlas.bounds[0] + spec.atlas.bounds[2]) / 2, (spec.atlas.bounds[1] + spec.atlas.bounds[3]) / 2];
  // Chromium's own text, placed where the shader puts the layout origin: p = (uv - 0.5) * size + centre
  const reference = `<!doctype html><style>html,body{margin:0;background:#000}canvas{display:block;width:402px;height:874px}</style>
<canvas id="c" width="1206" height="2622"></canvas><script type="module">
const face = new FontFace('MonaTest', 'url(/font.woff2)', { weight: '200 900' });
await face.load(); document.fonts.add(face);
const ctx = document.getElementById('c').getContext('2d');
ctx.scale(3, 3); ctx.fillStyle = '#fff'; ctx.fontKerning = 'normal';
ctx.font = '700 96px MonaTest';
ctx.fillText('Isomer', ${201 - cx}, ${437 + cy});
ctx.font = '700 1000px MonaTest';
window.widths = Object.fromEntries(['AV', 'A', 'V', 'Isomer'].map(s => [s, ctx.measureText(s).width]));
document.title = 'ready';
</script>`;
  const url = await serve(t, files, { '/reference.html': reference, '/font.woff2': readFileSync(FONT_DIR + 'MonaSans-latin.woff2') });
  const browser = await launch(t);
  const page = await (await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3 })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  await page.goto(url('/isomerText/web/index.html?t=0'));
  await page.waitForFunction(() => document.title === 'ready');
  await page.evaluate(() => window.__isomer.render(0));
  const shot = join(out, 'web-isomerText-t0.png');
  writeFileSync(shot, await page.screenshot({ scale: 'device' }));
  await page.goto(url('/reference.html'));
  await page.waitForFunction(() => document.title === 'ready');
  const widths = await page.evaluate(() => window.widths);
  const refShot = join(out, 'chromium-text-reference.png');
  writeFileSync(refShot, await page.screenshot({ scale: 'device' }));
  console.log(`text fixture render: ${shot}\nChromium reference: ${refShot}`);
  assert.deepEqual(errors, []);

  // Coverage: the word fills a band across the middle of the 1206 x 2622 frame, nothing elsewhere.
  const a = PNG.sync.read(readFileSync(shot)), b = PNG.sync.read(readFileSync(refShot));
  assert.deepEqual([a.width, a.height], [1206, 2622]);
  const lit = (png, i) => png.data[i * 4] > 127;
  let on = 0, both = 0, either = 0, minX = Infinity, maxX = -1, minY = Infinity, maxY = -1;
  for (let i = 0; i < a.width * a.height; i++) {
    const x = i % a.width, y = Math.floor(i / a.width);
    if (lit(a, i)) { on++; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    if (lit(a, i) && lit(b, i)) both++;
    if (lit(a, i) || lit(b, i)) either++;
  }
  const share = on / (a.width * a.height), iou = both / either;
  const ink = spec.atlas.bounds.map(v => v * 3);
  console.log(`lit share ${share.toFixed(4)}, lit box x ${minX}..${maxX} y ${minY}..${maxY} (ink ${(ink[2] - ink[0]).toFixed(1)} x ${(ink[3] - ink[1]).toFixed(1)} px), IoU with Chromium's text ${iou.toFixed(4)}`);
  assert.ok(share > 0.02 && share < 0.12, `lit share ${share}`);
  assert.ok(Math.abs((maxX - minX + 1) - (ink[2] - ink[0])) < 4 && Math.abs((maxY - minY + 1) - (ink[3] - ink[1])) < 4, 'the lit box is the layout\'s ink box');
  assert.ok(Math.abs((minX + maxX) / 2 - 603) < 3 && Math.abs((minY + maxY) / 2 - 1311) < 3, 'the word is centred');
  assert.ok(iou > 0.93, `IoU with Chromium's own rendering of the same text is ${iou}`);

  // Layout against HarfBuzz (Chromium's shaper) at 1000 px: advances and the A-V kerning agree to a pixel.
  const em = (s, layout = layoutLine({ string: s, font: 'Mona Sans', weight: 700 })) => layout.advance * 1000 / layout.unitsPerEm;
  console.log(`1000 px widths, isomer layout vs Chromium: ${['AV', 'A', 'V', 'Isomer'].map(s => `${s} ${em(s).toFixed(2)} / ${widths[s].toFixed(2)}`).join(', ')}`);
  for (const s of ['AV', 'A', 'V', 'Isomer']) assert.ok(Math.abs(em(s) - widths[s]) < 1, `${s}: ${em(s)} vs ${widths[s]}`);
  assert.ok(widths.A + widths.V - widths.AV > 50, 'Chromium kerns A-V too');
});

test('browser: the image input reads texels exactly and blends them bilinearly in shader code', { timeout: 60000 }, async t => {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-image-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // a 4 x 3 image with a different colour in every texel
  const rgb = Buffer.from(Array.from({ length: 36 }, (_, i) => (i * 67 + 13) & 255));
  writeFileSync(join(dir, 'pic.png'), encodePngRgb(4, 3, rgb));
  writeFileSync(join(dir, 'picture.yaml'), `name: picture
kind: background
inputs: [time, size, image]
image: { width: 4, height: 3 }
shader:
  lang: glsl
  source: |
    vec4 picture(vec2 uv, float t, sampler2D image) {
        // image pixels with y down, so the PNG's top row is at the top of the canvas
        return isomer_image(image, vec2(uv.x, 1.0 - uv.y) * vec2(isomer_image_size));
    }
platforms:
  ios: { effect: colorEffect }
  web: { mount: canvas }
fixture:
  times: [0]
  image: pic.png
`);
  const { files } = build(join(dir, 'picture.yaml'), { root: dir });
  const url = await serve(t, files);
  const browser = await launch(t);
  const page = await (await browser.newContext({ viewport: { width: 32, height: 24 }, deviceScaleFactor: 1 })).newPage();
  await page.goto(url('/picture/web/index.html?t=0'));
  await page.waitForFunction(() => document.title === 'ready');
  const png = PNG.sync.read(await page.screenshot());
  const texel = (x, y) => { x = Math.min(3, Math.max(0, x)); y = Math.min(2, Math.max(0, y)); return [0, 1, 2].map(c => rgb[(y * 4 + x) * 3 + c]); };
  let worst = 0;
  for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) {
    // the canvas pixel centre in image pixels, then the same bilinear the helper writes out
    const px = (x + 0.5) / 32 * 4 - 0.5, py = (y + 0.5) / 24 * 3 - 0.5;
    const [fx, fy] = [Math.floor(px), Math.floor(py)], [wx, wy] = [px - fx, py - fy];
    const lo = [0, 1, 2].map(c => texel(fx, fy)[c] * (1 - wx) + texel(fx + 1, fy)[c] * wx);
    const hi = [0, 1, 2].map(c => texel(fx, fy + 1)[c] * (1 - wx) + texel(fx + 1, fy + 1)[c] * wx);
    for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(png.data[(y * 32 + x) * 4 + c] - (lo[c] * (1 - wy) + hi[c] * wy)));
  }
  console.log(`image input: worst channel difference from the float64 bilinear over 32 x 24 pixels: ${worst.toFixed(3)}`);
  assert.ok(worst <= 0.51, `worst channel difference ${worst}`);

  // an <img> is checked by its decoded pixels, not the size it is displayed at
  const checks = await page.evaluate(async () => {
    const { mount } = await import('./picture.js');
    const render = mount(document.createElement('canvas'));
    const img = async (src, w, h) => { const i = new Image(); i.src = src; await i.decode(); if (w) { i.width = w; i.height = h; } return i; };
    const attempt = source => { try { render.image(source); return 'ok'; } catch (e) { return e.message; } };
    const wrongSize = document.createElement('canvas');
    wrongSize.width = 2; wrongSize.height = 3;
    return {
      displayedSmaller: attempt(await img('../picture-image.png', 2, 3)),
      natural: attempt(await img('../picture-image.png')),
      displayedRight: attempt(await img(wrongSize.toDataURL(), 4, 3)),
    };
  });
  assert.deepEqual(checks, { displayedSmaller: 'ok', natural: 'ok', displayedRight: 'image is 2 x 3, the effect reads 4 x 3' });
});
