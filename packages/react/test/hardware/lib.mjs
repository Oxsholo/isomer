// Shared helpers: launch a visible browser, a static server over the repo, frame-time stats.
import { chromium, webkit } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
export const REPO = resolve(fileURLToPath(new URL('../../../../', import.meta.url)));
export const OUT = process.env.OUT;
if (!OUT) throw new Error('Set OUT to an evidence directory outside the checkout');
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const BROWSERS = (process.env.BROWSERS ?? 'chromium,webkit').split(',');
export const DPR = 2;
export const VIEW = { width: 1440, height: 900 };

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.css': 'text/css' };
// Serves the repo, plus extra pages from `pages` ({ '/x.html': string }).
export async function serve(pages = {}) {
  const server = createServer((req, res) => {
  if (req.url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    const path = decodeURIComponent(req.url.split('?')[0]);
    if (path === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><body></body>'); return; }
    if (pages[path]) { res.writeHead(200, { 'content-type': MIME[extname(path)] ?? 'text/html' }); res.end(pages[path]); return; }
    const file = path === '/packages/runtime-web/play.js' && process.env.ISOMER_PLAY ? process.env.ISOMER_PLAY : join(REPO, path);
    if (!existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }) };
}

// Visible browser. Chromium: default GPU path (no swiftshader flags). WebKit: Playwright's build.
export async function launch(name) {
  const type = name === 'webkit' ? webkit : chromium;
  const args = name === 'chromium' ? ['--enable-gpu-rasterization'] : [];
  const browser = await type.launch({ headless: false, args });
  return browser;
}
export async function newPage(browser, { viewport = VIEW, dpr = DPR, video = null, init = null } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr, ...(video ? { recordVideo: { dir: video, size: { width: viewport.width, height: viewport.height } } } : {}) });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
  return { ctx, page, logs };
}

export function stats(deltas) {
  const a = [...deltas].sort((x, y) => x - y), n = a.length;
  if (!n) return { n: 0 };
  const q = (p) => a[Math.min(n - 1, Math.floor(p * n))];
  const mean = a.reduce((s, x) => s + x, 0) / n;
  return { n, mean: +mean.toFixed(2), p95: +q(0.95).toFixed(2), worst: +a[n - 1].toFixed(2),
    over16_7: +(100 * a.filter((x) => x > 16.7).length / n).toFixed(1), over33: +(100 * a.filter((x) => x > 33).length / n).toFixed(1) };
}

// In-page: rAF delta recorder. window.__rec.start()/stop() -> array of ms deltas.
export const RAF_RECORDER = () => {
  const rec = { on: false, last: 0, d: [] };
  const loop = (t) => { if (rec.on) { if (rec.last) rec.d.push(t - rec.last); rec.last = t; } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  window.__rec = { start() { rec.d = []; rec.last = 0; rec.on = true; }, stop() { rec.on = false; return rec.d; } };
};

// GPU confirmation: the WebGL renderer string as the page sees it.
export async function gpuInfo(page) {
  return page.evaluate(() => {
    const c = document.createElement('canvas'); const gl = c.getContext('webgl2');
    if (!gl) return { webgl2: false };
    const e = gl.getExtension('WEBGL_debug_renderer_info');
    return { webgl2: true, vendor: e ? gl.getParameter(e.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR), renderer: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), version: gl.getParameter(gl.VERSION), maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE), ua: navigator.userAgent };
  });
}
