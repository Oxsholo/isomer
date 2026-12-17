// The first-frame fade (packages/runtime-web/play.js, FADE_MS) on the plain player and on the React hook, in
// Chromium and WebKit: only the effect's pixels fade, never the element. Cases:
//   surface      a canvas given the README's own surface (background #16161a) on a white page, playing an effect whose
//                first frame is fully clear: the surface never goes, at any sampled frame or in the screenshot of the
//                first frame; the element's opacity stays 1 and it never carries an animation
//   fade         a first frame drawn in view: its pixels arrive at once part way in (never fully clear), their alpha
//                only rises, and it is whole within the fade (plus a few frames); the element is untouched throughout
//   edge-10      a canvas 10 px below the viewport (inside the scheduler's 64 px margin), and edge-70: drawn ahead,
//                whole at once; scrolled into view, its first sample in view is whole
//   reduced      with reduced motion a first frame is whole at once
//   host-opacity a host's own opacity (0.4) and transition on the canvas stay exactly as set, before and after
//   resize       resized during the fade: still whole within the fade (plus a few frames)
//   remount      disposed and played again during the fade: whole afterwards, nothing left on the element
//   dispose      stopped for good during the fade while the canvas stays (player.dispose(); the React hook
//                unmounted from a canvas it does not own): the canvas is left holding the whole frame, pixel for
//                pixel the frame a fade that ran to its end leaves
//   node test/fade.mjs
import { chromium, webkit } from 'playwright';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import assert from 'node:assert/strict';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const repo = resolve(here('../../../'));
const tmp = mkdtempSync(join(tmpdir(), 'isomer-fade-'));
writeFileSync(join(tmp, 'entry.tsx'), `
import { createRoot } from 'react-dom/client';
import { play } from ${JSON.stringify(here('../../runtime-web/play.js'))};
import { useIsomerCanvas } from ${JSON.stringify(here('../src/useIsomerCanvas.ts'))};
const q = new URLSearchParams(location.search);
const host = q.get('host');
const { mount: dotgrid } = await import('/effects/dotgrid/web/dotgrid.js');
// An effect whose every frame is fully clear.
const clear = (canvas: any) => { const gl = canvas.getContext('webgl2'); const r: any = () => { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }; r.dispose = () => {}; return r; };
const mounts: Record<string, any> = { dotgrid, clear };
function Hooked({ mount }: { mount: any }) {
  const ref = useIsomerCanvas({ mount, knobs: {}, time: 1 });
  return <canvas id="c" ref={ref as any} />;
}
// The hook on a canvas it does not own, so unmounting it leaves the canvas in the page.
function Headless({ mount, canvas }: { mount: any; canvas: HTMLCanvasElement }) {
  const ref = useIsomerCanvas({ mount, knobs: {}, time: 1 });
  (ref as any).current = canvas; // before the hook's own layout effect starts the player
  return null;
}
(window as any).start = (which: string, kase: string) => {
  const mount = mounts[which];
  if (kase === 'dispose') {
    const c = document.createElement('canvas'); c.id = 'c'; document.getElementById('slot')!.append(c);
    if (host === 'plain') { const p = play(c, mount, { time: 1 }); (window as any).stop = () => p.dispose(); }
    else { const div = document.createElement('div'); document.body.append(div); const r = createRoot(div); r.render(<Headless mount={mount} canvas={c} />); (window as any).stop = () => r.unmount(); }
    return;
  }
  if (host === 'plain') {
    const c = document.createElement('canvas'); c.id = 'c'; document.getElementById('slot')!.append(c);
    (window as any).again = () => { (window as any).player.dispose(); (window as any).player = play(c, mount, { time: 1 }); };
    (window as any).player = play(c, mount, { time: 1 });
  } else {
    const root = createRoot(document.getElementById('slot')!);
    root.render(<Hooked mount={mount} />);
    (window as any).again = () => { root.render(<></>); setTimeout(() => root.render(<Hooked mount={mount} />), 0); };
  }
};
(window as any).ready = true;
`);
await build({ entryPoints: [join(tmp, 'entry.tsx')], bundle: true, format: 'esm', outfile: join(tmp, 'entry.js'), jsx: 'automatic', target: 'es2022', external: ['/effects/*'], logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"' }, nodePaths: [here('../node_modules'), here('../../../node_modules')] });
const PAGE = `<!doctype html><html><head><style>html,body{margin:0;background:#fff}#spacer{height:0}canvas{display:block;width:320px;height:200px}</style></head>
<body><div id="spacer"></div><div id="slot"></div><div style="height:2000px"></div><script type="module" src="/entry.js"></script></body></html>`;
const types = { '.js': 'text/javascript', '.html': 'text/html' };
const server = createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/page.html') { res.setHeader('content-type', 'text/html'); res.end(PAGE); return; }
  if (p === '/entry.js') { res.setHeader('content-type', 'text/javascript'); res.end(readFileSync(join(tmp, 'entry.js'))); return; }
  const f = join(repo, p);
  if (!f.startsWith(repo) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
  res.setHeader('content-type', types[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

// Every frame from play() until 400 ms after the first draw: the canvas's place, computed opacity, animations, style
// attribute, the alpha of its centre pixel, and the surface colour behind it as computed.
const RUN = async ([which, kase]) => {
  const c0 = () => document.getElementById('c');
  if (kase.startsWith('edge-')) document.getElementById('spacer').style.height = (innerHeight + Number(kase.slice(5))) + 'px';
  window.start(which, kase);
  await new Promise((r) => { const f = () => (c0() ? r() : requestAnimationFrame(f)); f(); });
  const c = c0();
  if (kase === 'surface') c.style.background = '#16161a';
  // the host's own opacity, then its own transition (set after, so none is running)
  if (kase === 'host-opacity') { c.style.opacity = '0.4'; getComputedStyle(c).opacity; c.style.transition = 'opacity 2s'; }
  const styleBefore = c.getAttribute('style');
  const pictured = () => globalThis.__isomerPool?.stats().surfaces.some((s) => s.pictured);
  const fading = () => globalThis.__isomerPool?.stats().surfaces.some((s) => s.fading);
  const sample = () => {
    const el = c0(), r = el.getBoundingClientRect(), x = el.getContext('2d')?.getImageData(el.width >> 1, el.height >> 1, 1, 1).data;
    return { at: performance.now(), top: Math.round(r.top), inView: r.top < innerHeight && r.bottom > 0, opacity: getComputedStyle(el).opacity, anims: el.getAnimations().length, style: el.getAttribute('style'), alpha: x ? x[3] : null, bg: getComputedStyle(el).backgroundColor, fading: fading() };
  };
  const frames = [];
  await new Promise((r) => { const f = () => { if (pictured()) { r(); return; } frames.push(sample()); requestAnimationFrame(f); }; f(); });
  const first = sample(); frames.push(first);
  const t0 = performance.now();
  if (kase === 'resize') requestAnimationFrame(() => { c0().style.width = '300px'; });
  if (kase === 'remount') requestAnimationFrame(() => window.again());
  if (kase === 'dispose') window.stop();
  if (kase.startsWith('edge-')) { await new Promise((r) => requestAnimationFrame(r)); scrollTo(0, Number(kase.slice(5)) + 150); await new Promise((r) => requestAnimationFrame(r)); frames.push({ ...sample(), scrolled: true }); }
  while (performance.now() - t0 < 400) { await new Promise((r) => requestAnimationFrame(r)); if (c0()) frames.push(sample()); }
  // The whole frame as the canvas holds it now, as a digest of every pixel.
  const el = c0(), d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', d))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { styleBefore, first, frames, digest, wholeAt: frames.find((f) => f.at >= first.at && f.alpha === 255 && !f.fading)?.at - first.at };
};

let passed = 0, failed = 0;
const check = (ok, what, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? `  (${detail})` : ''}`); };
const CASES = ['surface', 'fade', 'edge-10', 'edge-70', 'reduced', 'host-opacity', 'resize', 'remount', 'dispose'];
const whole = {}; // the digest of the frame a fade that ran to its end leaves, per browser and host
try {
  for (const [name, type] of [['chromium', chromium], ['webkit', webkit]]) {
    const browser = await type.launch(name === 'chromium' ? { args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] } : {});
    for (const host of ['plain', 'react']) for (const kase of CASES) {
      const ctx = await browser.newContext({ viewport: { width: 400, height: 500 }, reducedMotion: kase === 'reduced' ? 'reduce' : 'no-preference' });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(`${base}/page.html?host=${host}`);
      await page.waitForFunction(() => window.ready);
      const r = await page.evaluate(RUN, [kase === 'surface' ? 'clear' : 'dotgrid', kase]);
      const tag = `${name} ${host} ${kase}`;
      const untouched = r.frames.every((f) => f.anims === 0) && r.frames.every((f) => f.opacity === (kase === 'host-opacity' ? '0.4' : '1'));
      if (kase === 'surface') {
        const shot = await page.screenshot({ clip: { x: 150, y: 90, width: 20, height: 20 } });
        const { PNG } = (await import('module')).createRequire(here('../../checker/score/package.json'))('pngjs');
        const px = PNG.sync.read(shot).data;
        check(untouched && r.frames.every((f) => f.bg === 'rgb(22, 22, 26)' && (f.alpha === 0 || f.alpha === null)), `${tag}: the host's surface stays, the element is never faded, a clear frame shows nothing`, `${r.frames.length} frames`);
        check(Math.abs(px[0] - 22) <= 2 && Math.abs(px[1] - 22) <= 2 && Math.abs(px[2] - 26) <= 2, `${tag}: the screen shows the surface just after the first frame`, `rgb ${px[0]},${px[1]},${px[2]}`);
      } else if (kase === 'fade' || kase === 'resize' || kase === 'remount') {
        if (kase === 'fade') whole[`${name} ${host}`] = r.digest;
        const after = r.frames.filter((f) => f.at >= r.first.at);
        const rising = kase === 'remount' || after.every((f, i) => i === 0 || f.alpha >= after[i - 1].alpha);
        check(r.first.alpha > 0 && (kase !== 'fade' || r.first.alpha < 255), `${tag}: the first frame is on the canvas at once, part way in`, `alpha ${r.first.alpha}`);
        check(rising && r.wholeAt !== undefined && r.wholeAt <= 300, `${tag}: its alpha only rises and it is whole within the fade`, `whole after ${Math.round(r.wholeAt)} ms`);
        check(untouched && (kase === 'resize' || r.frames.every((f) => f.style === r.styleBefore)), `${tag}: the element is untouched (opacity, ${kase === 'resize' ? '' : 'style, '}no animation)`);
      } else if (kase.startsWith('edge-')) {
        const scrolled = r.frames.find((f) => f.scrolled);
        check(!r.first.inView && r.first.alpha === 255 && scrolled.inView && scrolled.alpha === 255 && untouched, `${tag}: drawn ahead outside the viewport, whole; whole on its first frame in view`, `first ${r.first.top}px alpha ${r.first.alpha}, in view alpha ${scrolled.alpha}`);
      } else if (kase === 'reduced') {
        check(r.first.alpha === 255 && untouched, `${tag}: whole at once, no fade`, `alpha ${r.first.alpha}`);
      } else if (kase === 'dispose') {
        check(r.first.alpha > 0 && r.first.alpha < 255, `${tag}: stopped part way into the fade`, `alpha ${r.first.alpha}`);
        check(r.frames.at(-1).alpha === 255 && r.digest === whole[`${name} ${host}`], `${tag}: the canvas keeps the whole frame, pixel for pixel the finished fade's`, `alpha ${r.frames.at(-1).alpha}, ${r.digest === whole[`${name} ${host}`] ? 'same frame' : 'a different frame'}`);
      } else if (kase === 'host-opacity') {
        check(untouched && r.frames.every((f) => f.style === r.styleBefore) && r.styleBefore.includes('opacity: 0.4'), `${tag}: the host's opacity and transition stay as set`);
      }
      check(errors.length === 0, `${tag}: no page errors`, errors[0]);
      await ctx.close();
    }
    await browser.close();
  }
} finally {
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
