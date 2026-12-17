// By hand, real GPU: five shared-context cases of the plain player, in visible Chromium and WebKit, each measured
// as described below. Run against the current play.js, and with ISOMER_PLAY=/abs/old/play.js for the before column.
//   1 oversized   a 127 by 16,385 effect, then a 127 by 91 Dot Grid: the Dot Grid's largest difference from its own
//                 canvas (levels) and how much of it is transparent
//   2 lost draw   fixed-time Aurora whose context is taken during a draw (from the knobs callback), never given
//                 back: transparent share of its canvas while lost, and after the replacement context has had 3 s
//   3 clock       a running Dot Grid's context taken and given back after 0.5 s: how far its clock moved
//   4 compiles    100 custom runtimes with their own shaders, cancelled while compiling, then one more mounted and
//                 disposed: unused programs left in the shared context
//   5 dispose     Aurora disposed from inside its own knobs callback after a Dot Grid drew: did Dot Grid's picture
//                 land on Aurora's canvas
//   OUT=/abs/dir node packages/react/test/hardware/context-cases.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, BROWSERS, serve, launch, newPage, wait } from './lib.mjs';

const PAGE = `<!doctype html><html><head><style>html,body{margin:0;background:#000}canvas{display:block}</style></head><body><script type="module">
import { play } from '/packages/runtime-web/play.js';
const { mount: dotgrid } = await import('/effects/dotgrid/web/dotgrid.js');
const { mount: aurora } = await import('/effects/aurora/web/aurora.js');
const frames = (n) => new Promise((done) => { let i = 0; const f = () => (++i >= n ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); });
const add = (w, h) => { const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;left:0;top:0;width:' + w + 'px;height:' + h + 'px'; document.body.append(c); return c; };
const pixels = (c) => { const x = document.createElement('canvas'); x.width = c.width; x.height = c.height; const g = x.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
const bare = (mount, w, h, t) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const r = mount(c, { preserveDrawingBuffer: true, dpr: () => 1 }); r(t, {}); const p = pixels(c); r.dispose({ loseContext: true }); return p; };
const transparent = (p) => { let n = 0; for (let i = 3; i < p.length; i += 4) if (p[i] === 0) n++; return +(n / (p.length / 4)).toFixed(3); };
const maxDiff = (a, b) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
const shared = () => globalThis.__isomerPool.canvases()[0].getContext('webgl2').getExtension('WEBGL_lose_context');
const clean = () => { document.body.innerHTML = ''; };
window.cases = {
  async oversized() {
    const tall = add(127, 16385), small = add(127, 91);
    const a = play(tall, dotgrid, { time: 1.5 }); await frames(10);
    const b = play(small, dotgrid, { time: 1.5 }); await frames(10);
    const p = pixels(small), r = { smallMaxDiff: maxDiff(p, bare(dotgrid, 127, 91, 1.5)), smallTransparent: transparent(p) };
    a.dispose(); b.dispose(); clean(); return r;
  },
  async lostDraw() {
    const c = add(300, 200); const p = play(c, aurora, { time: 1 }); await frames(10);
    let once = true;
    p.set({ time: 2, knobs: () => { if (once) { once = false; shared().loseContext(); } return {}; } });
    await frames(5); const during = transparent(pixels(c));
    await new Promise((r) => setTimeout(r, 3000)); await frames(5);
    const px = pixels(c), r = { transparentWhileLost: during, transparentAfter3s: transparent(px), maxDiffFromT2: maxDiff(px, bare(aurora, 300, 200, 2)) };
    p.dispose(); clean(); return r;
  },
  async clock() {
    const c = add(300, 200); const ts = [];
    const logged = (cv, o) => { const r = dotgrid(cv, o); const f = (t, k) => { ts.push(t); r(t, k); }; f.dispose = r.dispose; return f; };
    const p = play(c, logged); await frames(30);
    const ext = shared(); const last = ts.at(-1); ts.length = 0; ext.loseContext();
    await new Promise((r) => setTimeout(r, 500)); ext.restoreContext();
    while (!ts.length) await frames(1);
    const r = { lastBefore: +last.toFixed(4), firstAfter: +ts[0].toFixed(4), jumpSeconds: +(ts[0] - last).toFixed(4) };
    p.dispose(); clean(); return r;
  },
  async compiles() {
    const custom = (i) => (canvas) => {
      const gl = canvas.getContext('webgl2');
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('compile'); return s; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\\nin vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }'));
      // a fragment shader with enough work that compiling it takes a moment
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float; out vec4 o; uniform float t; void main(){ float v = 0.0; for (int k = 0; k < 64; k++) v += sin(float(k) * ' + (i + 1) + '.0 + t + gl_FragCoord.x) * cos(float(k) * ' + (i + 7) + '.0); o = vec4(v, 0.0, 0.0, 1.0); }'));
      gl.linkProgram(pr); gl.useProgram(pr);
      const render = () => { gl.viewport(0, 0, canvas.width, canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 0); };
      render.dispose = () => gl.deleteProgram(pr);
      return render;
    };
    const host = document.createElement('div'); host.style.cssText = 'display:flex;flex-wrap:wrap'; document.body.append(host);
    const ps = [];
    for (let i = 0; i < 100; i++) { const c = document.createElement('canvas'); c.style.cssText = 'width:20px;height:20px'; host.append(c); ps.push(play(c, custom(i))); }
    // cancel as soon as the compiles have been asked for
    for (let n = 0; n < 120 && (globalThis.__isomerPool.stats().contexts[0]?.programs ?? 0) < 50; n++) await frames(1);
    const asked = globalThis.__isomerPool.stats().contexts[0]?.programs ?? 0;
    ps.forEach((p) => p.dispose());
    await new Promise((r) => setTimeout(r, 1500));
    const c = add(20, 20); const last = play(c, custom(1000)); await frames(20); last.dispose(); await frames(70);
    const s = globalThis.__isomerPool.stats().contexts[0];
    clean(); return { programsWhenCancelled: asked, unusedProgramsLeft: s.programs - s.programsInUse };
  },
  async dispose() {
    const a = add(300, 200); const p = play(a, aurora, { time: 1 }); await frames(15);
    const before = pixels(a);
    const d = add(300, 200); d.style.top = '220px'; const q = play(d, dotgrid, { time: 1 }); await frames(15);
    p.set({ time: 2, knobs: () => { p.dispose(); return {}; } }); await frames(10);
    const after = pixels(a), dot = pixels(d);
    const r = { auroraChangedLevels: maxDiff(before, after), auroraNowEqualsDotGrid: maxDiff(after, dot) === 0 };
    q.dispose(); clean(); return r;
  },
};
window.ready = true;
</script></body></html>`;

mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/cases.html': PAGE });
const report = { play: process.env.ISOMER_PLAY ?? 'current' };
for (const name of BROWSERS) {
  const browser = await launch(name);
  report[name] = {};
  for (const c of ['oversized', 'lostDraw', 'clock', 'compiles', 'dispose']) {
    const { page, ctx } = await newPage(browser, { viewport: { width: 800, height: 600 }, dpr: 1 });
    await page.goto(`${base}/cases.html`);
    await page.waitForFunction(() => window.ready);
    try { report[name][c] = await page.evaluate((c) => window.cases[c](), c); } catch (e) { report[name][c] = { error: e.message.split('\n')[0] }; }
    console.log(name, c, JSON.stringify(report[name][c]));
    await ctx.close();
  }
  await browser.close();
}
writeFileSync(join(OUT, process.env.ISOMER_PLAY ? 'context-cases-before.json' : 'context-cases-after.json'), JSON.stringify(report, null, 1));
await close();
