// By hand, real GPU: a bare WebGL page, no Isomer code, one full-window canvas drawn every animation frame for 90 s;
// frames a second in each 5-second window. INPUT=1 moves the mouse every 5 s (a page the visitor is using).
//   OUT=/abs BROWSERS=webkit node packages/react/test/hardware/bare-rate.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, BROWSERS, serve, launch, newPage, wait } from './lib.mjs';

const PAGE = `<!doctype html><style>html,body{margin:0;background:#000;overflow:hidden}canvas{position:fixed;inset:0;width:100vw;height:100vh;display:block}</style>
<canvas id=c></canvas><script>
const c = document.getElementById('c'); c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio;
const gl = c.getContext('webgl2');
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
const p = gl.createProgram();
gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\\nvoid main(){vec2 v=vec2(float(gl_VertexID%2),float(gl_VertexID/2))*4.-1.;gl_Position=vec4(v,0.,1.);}'));
gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float;uniform float t;out vec4 o;void main(){vec2 q=gl_FragCoord.xy/400.;o=vec4(.5+.5*sin(q.x+t),.5+.5*sin(q.y+t*1.3),.5+.5*sin(q.x+q.y+t*.7),1.);}'));
gl.linkProgram(p); gl.useProgram(p); const u = gl.getUniformLocation(p, 't');
window.windows = []; let n = 0, w0 = performance.now(); const t0 = w0;
const f = (now) => { gl.viewport(0, 0, c.width, c.height); gl.uniform1f(u, now / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); n++;
  if (now - w0 >= 5000) { window.windows.push([Math.round((now - t0) / 1000), +(n * 1000 / (now - w0)).toFixed(1)]); n = 0; w0 = now; }
  if (now - t0 < 90000) requestAnimationFrame(f); else window.done = true; };
requestAnimationFrame(f);
</script>`;
mkdirSync(OUT, { recursive: true });
const { base, close } = await serve({ '/bare.html': PAGE });
const report = {};
for (const name of BROWSERS) {
  const browser = await launch(name);
  const { page, ctx } = await newPage(browser, { viewport: { width: 1440, height: 900 }, dpr: 2 });
  await page.goto(`${base}/bare.html`);
  for (let i = 0; i < 19 && !(await page.evaluate(() => window.done)); i++) { if (process.env.INPUT) await page.mouse.move(100 + i * 10, 100 + i * 5); await wait(5000); }
  await page.waitForFunction(() => window.done, null, { timeout: 30000 });
  report[name] = await page.evaluate(() => window.windows);
  console.log(name, process.env.INPUT ? 'with input' : 'no input', JSON.stringify(report[name]));
  await ctx.close(); await browser.close();
}
writeFileSync(join(OUT, `bare-rate${process.env.INPUT ? '-input' : ''}.json`), JSON.stringify(report, null, 1));
await close();
