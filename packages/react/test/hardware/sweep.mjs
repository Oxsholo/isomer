// Item 4. Part A (MODE=run): each of the 78 effects, one at a time, full window, 1 s warm-up + 3 s measured, in
// each browser. Part B (MODE=capture): one fixed-time frame (t = poster time, 800x500, pixel ratio 1) per effect in
// the repo's own reference renderer (headless Chromium, SwiftShader software GL: what every earlier test used), in
// the GPU Chromium and in WebKit, compared pixel by pixel.
import { serve, launch, newPage, stats, RAF_RECORDER, wait, BROWSERS, OUT, REPO, VIEW, gpuInfo } from './lib.mjs';
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const { PNG } = createRequire(REPO + '/packages/checker/score/package.json')('pngjs');
const MODE = process.env.MODE ?? 'run';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const catalog = JSON.parse(readFileSync(REPO + '/catalog.json', 'utf8')).effects.map((e) => e.name).filter((n) => !ONLY || ONLY.includes(n));
const posterT = (n) => { const m = readFileSync(`${REPO}/specs/${n}.yaml`, 'utf8').match(/^poster:\s*\{\s*t:\s*([\d.]+)/m); return m ? Number(m[1]) : 0; };
const hasImage = (n) => /export const IMAGE/.test(readFileSync(`${REPO}/effects/${n}/web/${n}.js`, 'utf8'));
const imageFile = (n) => readFileSync(`${REPO}/effects/${n}/web/${n}.js`, 'utf8').match(/IMAGE = \{[^}]*file: '([^']+)'/)?.[1];

const WATCH = () => {
  window.__gl = []; window.__shaderLogs = []; window.__draws = 0;
  const P = WebGL2RenderingContext.prototype;
  const cs = P.compileShader, ls = P.linkProgram, da = P.drawArrays, ga = HTMLCanvasElement.prototype.getContext;
  P.compileShader = function (s) { cs.call(this, s); const ok = this.getShaderParameter(s, this.COMPILE_STATUS); const log = this.getShaderInfoLog(s); if (!ok || (log && log.trim())) window.__shaderLogs.push((ok ? 'compile warning: ' : 'COMPILE FAILED: ') + (log || '').slice(0, 400)); };
  P.linkProgram = function (p) { ls.call(this, p); const ok = this.getProgramParameter(p, this.LINK_STATUS); const log = this.getProgramInfoLog(p); if (!ok || (log && log.trim())) window.__shaderLogs.push((ok ? 'link warning: ' : 'LINK FAILED: ') + (log || '').slice(0, 400)); };
  P.drawArrays = function (...a) { window.__draws++; return da.apply(this, a); };
  HTMLCanvasElement.prototype.getContext = function (...a) { const g = ga.apply(this, a); if (g && /webgl/.test(a[0])) window.__gl.push(g); return g; };
  window.__glErrors = () => window.__gl.map((g) => { const e = []; for (let i = 0; i < 5; i++) { const c = g.getError(); if (!c) break; e.push(c); } return e; }).flat();
};
const SWEEP = `<!doctype html><html><head><style>html,body{margin:0;height:100%;background:#ff00ff;overflow:hidden}canvas{position:fixed;inset:0;width:100%;height:100%;display:block}</style><script>(${WATCH})()</script></head><body><canvas id=c></canvas><script type=module>
import { play } from '/packages/runtime-web/play.js';
const q = new URLSearchParams(location.search), name = q.get('name');
const m = await import('/effects/' + name + '/web/' + name + '.js');
let image;
if (m.IMAGE && q.get('noimage') !== '1') image = await m.loadImage('/effects/' + name + '/' + m.IMAGE.file);
window.player = play(document.getElementById('c'), m.mount, { posterTime: Number(q.get('poster') ?? 0), image });
window.ready = true;
</script></body></html>`;
const CAP = `<!doctype html><html><head><style>html,body{margin:0;background:#ff00ff}canvas{display:block}</style><script>(${WATCH})()</script></head><body><canvas id=c width=800 height=500 style="width:800px;height:500px"></canvas><script type=module>
const q = new URLSearchParams(location.search), name = q.get('name'), t = Number(q.get('t'));
const m = await import('/effects/' + name + '/web/' + name + '.js');
const c = document.getElementById('c');
const render = m.mount(c, { preserveDrawingBuffer: true, dpr: () => 1 });
if (m.IMAGE) render.image(await m.loadImage('/effects/' + name + '/' + m.IMAGE.file));
render(t, {}); render(t, {});
window.ready = true; window.png = () => c.toDataURL('image/png');
</script></body></html>`;
const srv = await serve({ '/sweep.html': SWEEP, '/cap.html': CAP });
const png = (buf) => PNG.sync.read(buf);
function shotStats(buf) {
  const { data, width, height } = png(buf); const n = width * height; let mag = 0, white = 0, sum = 0, sum2 = 0; const q = new Set();
  for (let i = 0; i < data.length; i += 4) { const r = data[i], g = data[i + 1], b = data[i + 2]; if (r > 240 && g < 16 && b > 240) mag++; else if (r > 250 && g > 250 && b > 250) white++; const l = 0.2126 * r + 0.7152 * g + 0.0722 * b; sum += l; sum2 += l * l; q.add((r >> 4) << 8 | (g >> 4) << 4 | (b >> 4)); }
  const mean = sum / n; return { notMagenta: +(1 - mag / n).toFixed(4), white: +(white / n).toFixed(4), lumaMean: +mean.toFixed(1), lumaStd: +Math.sqrt(Math.max(0, sum2 / n - mean * mean)).toFixed(1), colours: q.size };
}
mkdirSync(OUT + '/sweep', { recursive: true }); mkdirSync(OUT + '/captures', { recursive: true });

if (MODE === 'run') {
  const all = {};
  for (const b of BROWSERS) {
    const br = await launch(b); all[b] = {}; mkdirSync(`${OUT}/sweep/${b}`, { recursive: true });
    const { ctx, page, logs } = await newPage(br, { init: RAF_RECORDER });
    await page.goto(srv.base); console.log(b, await gpuInfo(page));
    for (const n of catalog) {
      logs.length = 0; const r = all[b][n] = { poster: posterT(n), image: hasImage(n) };
      try {
        if (n === 'swing') await page.goto(`${srv.base}/effects/swing/web/index.html?raw=1`);
        else { await page.goto(`${srv.base}/sweep.html?name=${n}&poster=${r.poster}`); await page.waitForFunction(() => window.ready, null, { timeout: 15000 }); }
        await wait(1000);
        await page.evaluate(() => { window.__rec.start(); window.__d0 = window.__draws ?? 0; });
        await wait(Number(process.env.DUR ?? 3000));
        const d = await page.evaluate(() => ({ d: window.__rec.stop(), draws: (window.__draws ?? 0) - window.__d0, errs: window.__glErrors?.() ?? [], shader: window.__shaderLogs ?? [] }));
        Object.assign(r, stats(d.d), { drawCalls3s: d.draws, glErrors: d.errs.length ? d.errs : undefined, shader: d.shader.length ? d.shader : undefined });
        const buf = await page.screenshot({ scale: 'css' }); writeFileSync(`${OUT}/sweep/${b}/${n}.png`, buf);
        Object.assign(r, { shot: shotStats(buf) });
      } catch (e) { r.error = e.message.split('\n')[0]; }
      if (logs.length) r.console = [...new Set(logs)].slice(0, 5);
      if (n === 'vapour' && b === 'chromium' && process.env.HZ && r.mean > 1000 / Number(process.env.HZ) * 1.15) process.exitCode = 1;
      console.log(b, n, r.mean, r.p95, r.drawCalls3s, r.shot?.notMagenta, r.error ?? '', r.console ? 'CONSOLE' : '');
    }
    await ctx.close(); await br.close();
    writeFileSync(OUT + '/sweep.json', JSON.stringify(all, null, 1));
  }
} else {
  // capture: three renderers
  const res = {};
  const renderers = { reference_swiftshader: () => chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] }), chromium_gpu: () => launch('chromium'), webkit: () => launch('webkit') };
  for (const [rn, mk] of Object.entries(renderers)) {
    const br = await mk(); mkdirSync(`${OUT}/captures/${rn}`, { recursive: true });
    const ctx = await br.newContext({ viewport: { width: 800, height: 500 }, deviceScaleFactor: 1 }); const page = await ctx.newPage();
    for (const n of catalog) {
      try {
        const t = n === 'swing' ? 3 : posterT(n) || 3;
        if (n === 'swing') { await page.goto(`${srv.base}/effects/swing/web/index.html?raw=1&t=${t}`); await wait(1500); writeFileSync(`${OUT}/captures/${rn}/${n}.png`, await page.screenshot()); }
        else { await page.goto(`${srv.base}/cap.html?name=${n}&t=${t}`); await page.waitForFunction(() => window.ready, null, { timeout: 15000 }); writeFileSync(`${OUT}/captures/${rn}/${n}.png`, Buffer.from((await page.evaluate(() => window.png())).split(',')[1], 'base64')); }
        res[n] ??= { t }; 
      } catch (e) { (res[n] ??= {})[rn] = { error: e.message.split('\n')[0] }; }
    }
    await ctx.close(); await br.close();
  }
  const ref = (n, rn) => png(readFileSync(`${OUT}/captures/${rn}/${n}.png`));
  for (const n of catalog) for (const rn of ['chromium_gpu', 'webkit']) {
    try {
      const a = ref(n, 'reference_swiftshader'), b = ref(n, rn); let sum = 0, over = 0; const px = a.width * a.height;
      for (let i = 0; i < a.data.length; i += 4) { let mx = 0; for (let k = 0; k < 3; k++) { const d = Math.abs(a.data[i + k] - b.data[i + k]); sum += d; if (d > mx) mx = d; } if (mx > 24) over++; }
      const entry = { meanAbsDiff: +(sum / (px * 3)).toFixed(2), pixelsOver24: +(100 * over / px).toFixed(2) };
      // does it draw at all: share of pixels that are not the corner colour (transparent canvases read as alpha 0)
      let drawn = 0; for (let i = 0; i < b.data.length; i += 4) if (b.data[i + 3] > 0 && !(b.data[i] > 240 && b.data[i + 1] < 16 && b.data[i + 2] > 240)) drawn++;
      entry.drawnShare = +(drawn / px).toFixed(3);
      res[n][rn] = entry;
    } catch (e) { res[n][rn] = { error: e.message }; }
  }
  // posters, where the repo has one (800x500 jpg), against the reference render
  writeFileSync(OUT + '/captures.json', JSON.stringify(res, null, 1));
  console.log('captured', Object.keys(res).length);
  if (res.level && Object.values(res.level).some((r) => r?.meanAbsDiff > 1)) process.exitCode = 1;
}
await srv.close();
