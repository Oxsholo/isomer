// By hand, real GPU: the size budget in visible Chromium and WebKit. Six oversized boxes, each at its own pixel ratio:
// 6,000 x 6,000; 16,385 x 16,385; 5,462 x 5,462 at ratio 3; 127 x 16,385; 16,385 x 91; a full-page background of
// 1,440 x 9,000 at ratio 2. Each shows Aurora at t = 1.5, then a small (127 x 91) Dot Grid is added on top. Checks:
//   smallDiff   the Dot Grid's largest difference from one drawn alone (levels)
//   bigDiff     Aurora's canvas against Aurora drawn directly at the same backing size and scaled pixel ratio
//   shotBlank   share of the window, outside the Dot Grid, showing the page's magenta in a screenshot
//   OUT=/abs/dir node packages/react/test/hardware/sizes.mjs      (ISOMER_PLAY=/abs/old/play.js for before)
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createRequire } from 'node:module';
import { OUT, BROWSERS, REPO, serve, launch, newPage } from './lib.mjs';
const { PNG } = createRequire(REPO + '/packages/checker/score/package.json')('pngjs');

const CASES = [['6000x6000', [6000, 6000], 1], ['16385x16385', [16385, 16385], 1], ['5462x5462 @3', [5462, 5462], 3], ['127x16385', [127, 16385], 1], ['16385x91', [16385, 91], 1], ['1440x9000 @2', [1440, 9000], 2]];
const PAGE = `<!doctype html><html><head><style>html,body{margin:0;background:#ff00ff}canvas{position:fixed;left:0;top:0;display:block}</style></head><body><script type="module">
import { play } from '/packages/runtime-web/play.js';
const { mount: aurora } = await import('/effects/aurora/web/aurora.js');
const { mount: dotgrid } = await import('/effects/dotgrid/web/dotgrid.js');
const frames = (n) => new Promise((done) => { let i = 0; const f = () => (++i >= n ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); });
const pixels = (c) => { const x = document.createElement('canvas'); x.width = c.width; x.height = c.height; const g = x.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
const bare = (mount, w, h, d) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const r = mount(c, { preserveDrawingBuffer: true, dpr: () => d }); r(1.5, {}); const p = pixels(c); r.dispose({ loseContext: true }); c.width = c.height = 1; return p; };
const maxDiff = (a, b) => { if (a.length !== b.length) return 999; let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
window.run = async ([cssW, cssH]) => {
  const dpr = devicePixelRatio;
  const big = document.createElement('canvas'); big.style.width = cssW + 'px'; big.style.height = cssH + 'px'; document.body.append(big);
  const p = play(big, aurora, { time: 1.5 }); await frames(15);
  const small = document.createElement('canvas'); small.style.cssText = 'left:20px;top:20px;width:127px;height:91px;z-index:1'; document.body.append(small);
  const q = play(small, dotgrid, { time: 1.5 }); await frames(15);
  const box = [Math.round(cssW * dpr), Math.round(cssH * dpr)], backing = [big.width, big.height];
  const out = { box, backing, megapixels: +(backing[0] * backing[1] / 1e6).toFixed(2) };
  out.smallDiff = maxDiff(pixels(small), bare(dotgrid, small.width, small.height, dpr));
  out.bigDiff = backing[0] * backing[1] <= 6291456 ? maxDiff(pixels(big), bare(aurora, backing[0], backing[1], dpr * backing[0] / box[0])) : 'too big to read back';
  window.done = () => { p.dispose(); q.dispose(); };
  return out;
};
window.ready = true;
</script></body></html>`;
mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/sizes.html': PAGE });
const report = { play: process.env.ISOMER_PLAY ?? 'current' };
for (const name of BROWSERS) {
  const browser = await launch(name);
  report[name] = {};
  for (const [label, size, dpr] of CASES) {
    const { page, ctx, logs } = await newPage(browser, { viewport: { width: 1000, height: 700 }, dpr });
    await page.goto(`${base}/sizes.html`);
    await page.waitForFunction(() => window.ready);
    let r;
    try {
      r = await page.evaluate((s) => window.run(s), size);
      const shot = PNG.sync.read(await page.screenshot({ scale: 'css' }));
      let mag = 0, n = 0;
      for (let y = 0; y < shot.height; y += 4) for (let x = 0; x < shot.width; x += 4) {
        if (x < 160 && y < 130) continue; // the Dot Grid
        const i = (y * shot.width + x) * 4; n++;
        if (shot.data[i] > 240 && shot.data[i + 1] < 16 && shot.data[i + 2] > 240) mag++;
      }
      r.shotBlank = +(mag / n).toFixed(3);
      await page.evaluate(() => window.done());
    } catch (e) { r = { error: e.message.split('\n')[0] }; }
    if (logs.length) r.console = logs.slice(0, 3);
    report[name][label] = r;
    console.log(name, label, JSON.stringify(r));
    await ctx.close();
  }
  await browser.close();
}
writeFileSync(join(OUT, process.env.ISOMER_PLAY ? 'sizes-before.json' : 'sizes-after.json'), JSON.stringify(report, null, 1));
await close();
