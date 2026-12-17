// useIsomerCanvas behaviour that the per-effect parity run cannot see: swapping `mount`, disposers,
// StrictMode, unmount, and devicePixelRatio changes. Two toy runtimes paint a solid colour (red / blue)
// so a pixel read tells which one is live. Uses the same server flags as parity.mjs.
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import assert from 'node:assert/strict';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'isomer-remount-'));
const W = 200, H = 120;

writeFileSync(join(tmp, 'entry.tsx'), `
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { useIsomerCanvas } from ${JSON.stringify(here('../src/useIsomerCanvas.ts'))};

const stats: any = { calls: { red: 0, blue: 0 }, disposed: { red: 0, blue: 0 }, mounted: { red: 0, blue: 0 }, gl: [] };
(window as any).stats = stats;

// Each toy runtime owns one program and one buffer, like a real effect.
function toy(name: 'red' | 'blue', rgb: number[], shape: 'fn' | 'prop' | 'obj' | 'plain') {
  return (canvas: HTMLCanvasElement): any => {
    const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true })!;
    stats.gl.push(gl);
    stats.mounted[name]++;
    const sh = (ty: number, src: string) => { const s = gl.createShader(ty)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\\nin vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, \`#version 300 es\\nprecision highp float; out vec4 o; void main(){ o = vec4(\${rgb.join(',')}, 1.); }\`));
    gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const render = () => { stats.calls[name]++; gl.viewport(0, 0, canvas.width, canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const dispose = () => { stats.disposed[name]++; gl.deleteProgram(pr); gl.deleteBuffer(b); };
    if (shape === 'fn') return Object.assign(render, { dispose });
    if (shape === 'obj') return { render, dispose };
    return render; // plain: the old shape, no disposer
  };
}
const runtimes: any = {
  red: toy('red', [1, 0, 0], 'fn'),
  blue: toy('blue', [0, 0, 1], 'obj'),
  plainRed: toy('red', [1, 0, 0], 'plain'),
};

function Surface({ mountName, time }: { mountName: string; time?: number }) {
  const ref = useIsomerCanvas({ mount: runtimes[mountName], knobs: {}, time });
  return <canvas ref={ref} style={{ display: 'block', width: '100%', height: '100%' }} />;
}

const q = new URLSearchParams(location.search);
const time = q.has('t') ? Number(q.get('t')) : undefined;
const root = createRoot(document.getElementById('root')!);
const box = (mountName: string) => <div style={{ width: ${W}, height: ${H} }}><Surface mountName={mountName} time={time} /></div>;
const wrap = (el: any) => q.has('strict') ? <StrictMode>{el}</StrictMode> : el;
(window as any).show = (mountName: string) => root.render(wrap(box(mountName)));
(window as any).hide = () => root.render(<div />);
(window as any).show(q.get('mount') ?? 'red');
`);
writeFileSync(join(tmp, 'page.html'), '<!doctype html><html><head><style>html,body{margin:0;background:#000;overflow:hidden}</style></head><body><div id="root"></div><script type="module" src="./entry.js"></script></body></html>');
await build({
  entryPoints: [join(tmp, 'entry.tsx')], outfile: join(tmp, 'entry.js'), bundle: true, format: 'esm', jsx: 'automatic', logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"development"' }, // development build so StrictMode double-invokes effects
  nodePaths: [here('../node_modules'), here('../../../node_modules')],
});

const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = createServer((req, res) => {
  const f = join(tmp, decodeURIComponent(req.url.split('?')[0]));
  try { res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f)); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
const results = [];
const run = async (name, fn) => {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try { await fn(page, ctx); assert.deepEqual(errors, [], 'page errors'); console.log(`ok   ${name}`); results.push(true); }
  catch (e) { console.error(`FAIL ${name}\n${e.stack ?? e}`); results.push(false); }
  await ctx.close();
};
const frames = (page, n = 3) => page.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const sized = (page, w, h) => page.waitForFunction(([w, h]) => { const c = document.querySelector('canvas'); return c && c.width === w && c.height === h; }, [w, h]);
// Reads the centre pixel through a 2D copy of the canvas (a 2D canvas: the frame is always readable).
const pixel = (page) => page.evaluate(() => {
  const c = document.querySelector('canvas'); const k = document.createElement('canvas'); k.width = c.width; k.height = c.height;
  const x = k.getContext('2d'); x.drawImage(c, 0, 0); return [...x.getImageData(c.width >> 1, c.height >> 1, 1, 1).data];
});
const stats = (page) => page.evaluate(() => ({ calls: { ...stats.calls }, disposed: { ...stats.disposed }, mounted: { ...stats.mounted } }));

await run('fixed time: swapping mount draws the new runtime at once', async (page) => {
  await page.goto(`${base}/page.html?t=1&mount=red`);
  await sized(page, W, H); await frames(page);
  assert.deepEqual((await pixel(page)).slice(0, 3), [255, 0, 0]);
  await page.evaluate(() => window.show('blue'));
  await frames(page);
  assert.deepEqual((await pixel(page)).slice(0, 3), [0, 0, 255]);
  const s = await stats(page);
  assert.equal(s.disposed.red, 1, 'old runtime disposed once');
});

await run('running clock: after a swap the old render is never called again', async (page) => {
  await page.goto(`${base}/page.html?mount=red`);
  await sized(page, W, H); await frames(page, 5);
  assert.ok((await stats(page)).calls.red > 2);
  await page.evaluate(() => window.show('blue'));
  await frames(page, 4);
  const a = await stats(page);
  await frames(page, 8);
  const b = await stats(page);
  assert.equal(b.calls.red, a.calls.red, 'red render stopped');
  assert.ok(b.calls.blue > a.calls.blue, 'blue render keeps running');
  assert.deepEqual((await pixel(page)).slice(0, 3), [0, 0, 255]);
});

await run('a runtime with no disposer (plain function) still mounts, swaps and unmounts', async (page) => {
  await page.goto(`${base}/page.html?t=1&mount=plainRed`);
  await sized(page, W, H); await frames(page);
  assert.deepEqual((await pixel(page)).slice(0, 3), [255, 0, 0]);
  await page.evaluate(() => window.show('blue'));
  await frames(page);
  assert.deepEqual((await pixel(page)).slice(0, 3), [0, 0, 255]);
  await page.evaluate(() => window.hide());
  await frames(page);
});

await run('unmount disposes the runtime and leaves the shared context to the other effects', async (page) => {
  await page.goto(`${base}/page.html?t=1&mount=blue`);
  await sized(page, W, H); await frames(page);
  await page.evaluate(() => window.hide());
  await frames(page, 3);
  assert.equal((await stats(page)).disposed.blue, 1);
  assert.equal(await page.evaluate(() => window.stats.gl.length > 0 && window.stats.gl.every((g) => !g.isContextLost())), true, 'a runtime cannot lose the shared context');
});

await run('StrictMode keeps one live runtime and disposes every completed earlier mount', async (page) => {
  await page.goto(`${base}/page.html?t=1&mount=red&strict`);
  await sized(page, W, H); await frames(page);
  await new Promise((r) => setTimeout(r, 150)); // let the deferred release run
  const s = await stats(page);
  // Batched context grants can arrive after StrictMode has replayed setup. Only actual mounts own resources.
  assert.equal(s.mounted.red, 1, 'the deferred grant runs once, after StrictMode setup replay');
  assert.equal(s.disposed.red, 0, 'the cancelled preflight made no runtime to dispose');
  assert.equal(await page.evaluate(() => window.stats.gl.some((g) => g.isContextLost())), false, 'the shared context is alive');
  assert.deepEqual((await pixel(page)).slice(0, 3), [255, 0, 0]);
  await page.evaluate(() => window.hide()); await frames(page);
  assert.equal((await stats(page)).disposed.red, 1, 'the one actual runtime is disposed exactly once on unmount');
});

// Headless Chromium fires neither `resize` nor the `(resolution: Ndppx)` change event when devicePixelRatio
// is emulated, so this stands in for the browser: devicePixelRatio is a settable value and matchMedia
// returns lists that fire `change` on the ones whose match flipped. It proves the hook subscribes, re-measures,
// redraws and re-arms for the new ratio, and that it never fires a resize.
const FAKE_DPR = () => {
  const real = window.matchMedia.bind(window);
  let dpr = 1;
  Object.defineProperty(window, 'devicePixelRatio', { get: () => dpr, configurable: true });
  window.__mqs = [];
  window.__resizes = 0;
  window.addEventListener('resize', () => window.__resizes++);
  window.matchMedia = (q) => {
    const m = /^\(resolution: ([\d.]+)dppx\)$/.exec(q);
    if (!m) return real(q);
    const at = Number(m[1]), listeners = new Set();
    const mq = { media: q, at, listeners, get matches() { return dpr === at; }, addEventListener(t, f) { if (t === 'change') listeners.add(f); }, removeEventListener(t, f) { listeners.delete(f); } };
    window.__mqs.push(mq);
    return mq;
  };
  window.__setDpr = (n) => {
    const old = dpr; dpr = n;
    for (const mq of [...window.__mqs]) if ((old === mq.at) !== (dpr === mq.at)) for (const f of [...mq.listeners]) f({ matches: dpr === mq.at });
  };
};
await run('a devicePixelRatio change with no resize re-measures, redraws and re-arms', async (page) => {
  await page.addInitScript(FAKE_DPR);
  await page.goto(`${base}/page.html?t=1&mount=red`);
  await sized(page, W, H); await frames(page);
  await page.evaluate(() => window.__setDpr(2));
  await sized(page, W * 2, H * 2); await frames(page);
  assert.deepEqual((await pixel(page)).slice(0, 3), [255, 0, 0], 'redrawn after the buffer was cleared');
  await page.evaluate(() => window.__setDpr(3));
  await sized(page, W * 3, H * 3); // the listener was re-armed for 2dppx, so this change was seen too
  await frames(page);
  assert.deepEqual((await pixel(page)).slice(0, 3), [255, 0, 0]);
  assert.equal(await page.evaluate(() => window.__resizes), 0, 'no resize event was involved');
  assert.equal(await page.evaluate(() => window.__mqs.reduce((n, mq) => n + mq.listeners.size, 0)), 1, 'exactly one live dpr listener');
  await page.evaluate(() => window.hide());
  await frames(page);
  assert.equal(await page.evaluate(() => window.__mqs.reduce((n, mq) => n + mq.listeners.size, 0)), 0, 'listener removed on unmount');
});

await browser.close();
server.close();
rmSync(tmp, { recursive: true, force: true });
console.log(`remount: ${results.filter(Boolean).length}/${results.length} checks passed`);
if (results.includes(false)) process.exit(1);
