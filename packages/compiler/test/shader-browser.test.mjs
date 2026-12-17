// Use the repository's Chromium/SwiftShader capture workflow for actual float32 and alpha checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { build, REPO_ROOT } from '../src/build.mjs';
import { SPRING_HELPER } from '../src/shader-helpers.mjs';
import { emitIndexHtml } from '../src/emit-web.mjs';
import { component } from '../../react/scripts/gen-components.mjs';
import { springValue } from '../../runtime-web/spring.js';
import { closeAtEnd } from './teardown.mjs';

const requireReact = createRequire(new URL('../../react/package.json', import.meta.url));
const { chromium } = requireReact('playwright');
const { build: bundle } = requireReact('esbuild');
const { PNG } = createRequire(new URL('../../checker/score/package.json', import.meta.url))('pngjs');
const FIXTURE = fileURLToPath(new URL('./fixtures/springSurface.yaml', import.meta.url));

test('browser: shader spring float32 parity, transparent compositing, black captures, and React host props', { timeout: 60000 }, async t => {
  const { spec, files } = build(FIXTURE);
  const web = new Map(files.filter(f => f.path.startsWith('effects/springSurface/web/')).map(f => ['/' + f.path.split('/').at(-1), f.content]));
  web.set('/demo.html', emitIndexHtml({ ...spec, demo: 'demo.js' }));
  web.set('/demo.js', "export default ({ render, knobs, t }) => { render(t ?? 1, knobs); document.title = 'ready'; };");
  const defaults = Object.fromEntries(spec.knobs.map(k => [k.name, k.default]));
  const bundled = await bundle({
    stdin: {
      contents: component(spec.name, defaults) + `
import { createRoot } from 'react-dom/client';
createRoot(document.getElementById('root')).render(<SpringSurface className="surface-probe" style={{ width: 64, height: 32, borderRadius: 6 }} time={1} />);
`,
      resolveDir: `${REPO_ROOT}/packages/react/src`, loader: 'tsx',
    },
    bundle: true, write: false, format: 'esm', jsx: 'automatic',
    plugins: [{
      name: 'compiler-fixture-runtime',
      setup(build) {
        build.onResolve({ filter: /runtimes\/springSurface\/springSurface.js$/ }, () => ({ path: '/springSurface.js', namespace: 'fixture' }));
        build.onResolve({ filter: /\.\/springSurface.glsl.js$/, namespace: 'fixture' }, () => ({ path: '/springSurface.glsl.js', namespace: 'fixture' }));
        build.onLoad({ filter: /.*/, namespace: 'fixture' }, args => ({ contents: web.get(args.path), loader: 'js' }));
      },
    }],
  });
  web.set('/react.js', bundled.outputFiles[0].text);
  web.set('/react.html', '<style>body{margin:0;background:#0000ff}#root{width:64px;height:32px}</style><div id="root"></div><script type="module" src="/react.js"></script>');
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (!web.has(path)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': path.endsWith('.js') ? 'text/javascript' : 'text/html' });
    res.end(web.get(path));
  });
  closeAtEnd.server(t, server);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] });
  closeAtEnd.browser(t, browser);
  const page = await browser.newPage({ viewport: { width: 64, height: 32 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const url = path => `http://127.0.0.1:${server.address().port}${path}`;
  await page.goto(url('/index.html?t=1'));
  await page.waitForFunction(() => document.title === 'ready');

  // Transform feedback reads float32 shader output directly, avoiding colour quantization.
  const samples = await page.evaluate(helper => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) throw new Error('no webgl2 for spring test');
    const shader = (type, source) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, source); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const vertex = shader(gl.VERTEX_SHADER, `#version 300 es
precision highp float;
in float sampleTime;
uniform float stiffness, dampingRatio;
out float sampleValue;
${helper}
void main() { sampleValue = isomer_spring(sampleTime, stiffness, dampingRatio); gl_Position = vec4(0.0); }
`);
    const fragment = shader(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; out vec4 color; void main() { color = vec4(0.0); }');
    const program = gl.createProgram();
    gl.attachShader(program, vertex); gl.attachShader(program, fragment);
    gl.transformFeedbackVaryings(program, ['sampleValue'], gl.SEPARATE_ATTRIBS);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const times = Float32Array.from({ length: 200 }, (_, i) => i * 4 / 199);
    const input = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, input); gl.bufferData(gl.ARRAY_BUFFER, times, gl.STATIC_DRAW);
    const attribute = gl.getAttribLocation(program, 'sampleTime');
    gl.enableVertexAttribArray(attribute); gl.vertexAttribPointer(attribute, 1, gl.FLOAT, false, 0, 0);
    const output = gl.createBuffer(); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, output); gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, times.byteLength, gl.STREAM_READ);
    const feedback = gl.createTransformFeedback(); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, output);
    gl.enable(gl.RASTERIZER_DISCARD);
    const result = [];
    for (const stiffness of [1, 220, 600]) for (const dampingRatio of [0.5, 1, 2.5]) {
      gl.uniform1f(gl.getUniformLocation(program, 'stiffness'), stiffness); gl.uniform1f(gl.getUniformLocation(program, 'dampingRatio'), dampingRatio);
      gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, times.length); gl.endTransformFeedback();
      const values = new Float32Array(times.length);
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, values);
      result.push({ stiffness, dampingRatio, times: [...times], values: [...values] });
    }
    if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL error in spring transform feedback');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return result;
  }, SPRING_HELPER);
  let maxError = 0;
  for (const sample of samples) for (const [i, t] of sample.times.entries()) {
    const expected = springValue(sample, 0, 1, 0, t).value;
    const error = Math.abs(sample.values[i] - expected);
    maxError = Math.max(maxError, error);
    assert.ok(Number.isFinite(sample.values[i]), `nonfinite GLSL spring at t=${t}`);
  }
  console.log(`shader spring WebGL float32: 200 times x 3 regimes x 3 stiffnesses, max error ${maxError}`);
  // The scalar formula test requires 1e-6. Actual SwiftShader transcendental evaluation differs
  // by up to 1.823e-4 here, so keep that separately visible and bound the browser regression.
  assert.ok(maxError <= 2e-4, `SwiftShader spring error ${maxError} exceeds the browser regression bound`);

  const pixel = async x => {
    const png = PNG.sync.read(await page.screenshot({ omitBackground: true }));
    return [...png.data.subarray((16 * png.width + x) * 4, (16 * png.width + x) * 4 + 4)];
  };
  const near = (actual, expected) => actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) <= 1, `${actual} differs from ${expected}`));
  // The shader returns half-alpha red in the middle and zero-alpha RGBA at the left edge.
  for (const path of ['/index.html?t=1', '/demo.html?t=1&demo']) {
    await page.goto(url(path)); await page.waitForFunction(() => document.title === 'ready');
    near(await pixel(2), [0, 0, 0, 255]); near(await pixel(32), [128, 0, 0, 255]);
  }
  // Freeze rAF before the live module starts, so a pending live callback cannot overwrite frame 1.
  await page.addInitScript(() => {
    // Only the imperative live fixture needs a frozen clock. React's surface grant
    // intentionally waits for a paint, including when its effect has a fixed time.
    if (location.pathname === '/index.html') window.requestAnimationFrame = () => 0;
  });
  await page.goto(url('/index.html'));
  await page.waitForFunction(() => window.__isomer);
  await page.evaluate(() => window.__isomer.render(1));
  // Live pages have an explicit black backing from first paint; the canvas still preserves alpha.
  near(await pixel(2), [0, 0, 0, 255]); near(await pixel(32), [128, 0, 0, 255]);
  await page.evaluate(() => { document.body.style.background = '#0000ff'; });
  near(await pixel(2), [0, 0, 255, 255]); near(await pixel(32), [128, 0, 127, 255]);
  const attributes = await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getContextAttributes());
  assert.equal(attributes.alpha, true); assert.equal(attributes.premultipliedAlpha, true);

  await page.goto(url('/react.html'));
  await page.waitForFunction(() => { const c = document.querySelector('canvas'); return c?.width === 64 && c?.height === 32; });
  const props = await page.evaluate(() => {
    const canvas = document.querySelector('canvas'), style = getComputedStyle(canvas);
    return { className: canvas.className, width: style.width, height: style.height, radius: style.borderRadius, background: style.backgroundColor };
  });
  assert.deepEqual(props, { className: 'surface-probe', width: '64px', height: '32px', radius: '6px', background: 'rgba(0, 0, 0, 0)' });
  // the player copies a first frame in at rising alpha over 200 ms (packages/runtime-web/play.js): read pixels once it is whole
  await page.waitForFunction(() => !(globalThis.__isomerPool?.stats().surfaces ?? []).some((s) => s.fading));
  near(await pixel(2), [0, 0, 255, 255]); near(await pixel(32), [128, 0, 127, 255]);
  assert.deepEqual(errors, []);
  console.log('transparent surface WebGL + React: RGBA preserved, blue host composites correctly, frozen captures black, style/className preserved');
});
