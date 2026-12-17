// effects/<name>/web: the GLSL body as a module, the plain WebGL2 runtime, and the test-mode page.
import { generatedBy } from './banner.mjs';
import { floatLit, knobGroups } from './spec.mjs';
import { GEOMETRY } from './glsl-to-msl.mjs';
import { shaderSource } from './shader-helpers.mjs';
import { webImageExports, webImageMount, webImageRender, webImageSetter, webImageDispose } from './emit-image.mjs';

const glslType = p => (p.type === 'color' ? 'vec3' : 'float');

// consecutive parameters of the same type, e.g. [vec3 c0 c1 c2] [float amplitude speed blend]
function runs(params, key) {
  const out = [];
  for (const p of params) {
    const last = out[out.length - 1];
    if (last && last.key === key(p)) last.params.push(p);
    else out.push({ key: key(p), params: [p] });
  }
  return out;
}

// The fragment shader the runtime compiles is head + GLSL body + tail. The validator compiles the same string.
// spec.geometry is the entry's optional vec2 between uv and t (see GEOMETRY in glsl-to-msl.mjs).
export function fragmentParts(spec, params) {
  const g = spec.geometry && GEOMETRY[spec.geometry];
  const decl = runs(params, glslType).map(r => ` uniform ${r.key} ${r.params.map(p => p.name).join(', ')};`).join('')
    + (g?.uniform ? ` uniform float ${g.uniform};` : '') + (spec.image ? ' uniform sampler2D isomer_sampler;' : '')
    + (spec.live?.trail ? ` uniform vec2 isomer_trail[${spec.live.trail.samples}]; uniform float isomer_trailT[${spec.live.trail.samples}];` : '');
  const args = ['uv', ...(g ? [g.web] : []), 't', ...(spec.image ? ['isomer_sampler'] : []), ...params.map(p => p.name)].join(', ');
  return {
    head: `#version 300 es\nprecision highp float;\nprecision highp int;\n${spec.image ? 'precision highp sampler2D;\n' : ''}out vec4 o;\nuniform vec2 r; uniform float t;${decl}\n`,
    tail: `\nvoid main(){ vec2 uv = gl_FragCoord.xy / r; o = ${spec.name}(${args}); }`,
  };
}

export const fragmentShader = (spec, params) => {
  const { head, tail } = fragmentParts(spec, params);
  return head + shaderSource(spec) + tail;
};

// text for inside a JS template literal, with newlines as \n escapes
const tpl = s => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${').replace(/\n/g, '\\n');

const jsValue = p => (p.type === 'color' ? `'${p.default}'` : floatLit(p.default));

export function emitGlslModule(spec) {
  return `${generatedBy(spec, '//')}\nexport default ${JSON.stringify(shaderSource(spec))};\n`;
}

export function emitRuntime(spec, params) {
  const { name } = spec;
  const trail = spec.live?.trail;
  const { head, tail } = fragmentParts(spec, params);
  const defaults = params.length ? `{ ${params.map(p => `${p.name}: ${jsValue(p)}`).join(', ')} }` : '{}';
  const dpr = spec.geometry && GEOMETRY[spec.geometry].uniform;
  const uniforms = ['r', 't', ...params.map(p => p.name), ...(dpr ? [dpr] : []), ...(spec.image ? ['isomer_sampler'] : []), ...(trail ? ['isomer_trail', 'isomer_trailT'] : [])].map(n => `'${n}'`).join(', ');
  const setters = runs(params, p => p.type).map(r => '    ' + r.params.map(p => (p.type === 'color'
    ? `gl.uniform3fv(u.${p.name}, hexToRgb(k.${p.name}));`
    : `gl.uniform1f(u.${p.name}, k.${p.name});`)).join(' '));
  return [
    generatedBy(spec, '//'),
    `// Plain WebGL2 runtime for ${spec.title}. The React component wraps this; the checker drives it directly.`,
    `import glslBody from './${name}.glsl.js';`,
    ...(trail ? [`import { trailArrays, trailFrozen, trailRecord } from './trail.js';`] : []),
    `export const DEFAULTS = ${defaults};`,
    ...(trail ? webTrailExports(spec) : []),
    `export function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }`,
    ...(spec.image ? webImageExports(spec) : []),
    `// mount(canvas, options) returns render(t, knobs). preserveDrawingBuffer: keep each frame readable after it is`,
    `// shown (captures, toDataURL); live hosts leave it false.${dpr ? ' dpr: the backing pixels per CSS pixel the host sized the' : ''}`,
    ...(dpr ? [`// canvas with, as a function read every frame; default window.devicePixelRatio. Lengths in points divide by it.`,
      `// It is held to 1/16..16 (1 if not a positive number), so a canvas of at least one pixel is at least 1/16 of a point: the shader checks rely on that.`] : []),
    `// A canvas under one pixel wide or tall draws nothing.`,
    `export function mount(canvas, { preserveDrawingBuffer = false${dpr ? ', dpr = () => window.devicePixelRatio || 1' : ''} } = {}) {`,
    `  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer, antialias: false, premultipliedAlpha: true${spec.transparent ? ', alpha: true' : ''} });`,
    `  if (!gl) throw new Error('no webgl2');`,
    ...(spec.transparent ? [`  gl.clearColor(0, 0, 0, 0);`] : []),
    '  const vs = `#version 300 es\\nin vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;',
    '  const fs = `' + tpl(head) + '${glslBody}' + tpl(tail) + '`;',
    `  const sh = (ty, s) => { const h = gl.createShader(ty); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); return h; };`,
    `  const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);`,
    `  const pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr); gl.useProgram(pr);`,
    `  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);`,
    `  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);`,
    `  const u = {}; for (const n of [${uniforms}]) u[n] = gl.getUniformLocation(pr, n);`,
    ...(spec.image ? webImageMount(spec) : []),
    ...(trail ? [`  const noTrail = trailArrays([], TRAIL.samples, 0);`] : []),
    ...(trail ? [`  // render(t, knobs, trail): trail is { xy, age } from trailArrays, trailFrozen or your own recorder; leave it out for no strokes.`] : []),
    `  function render(t, knobs = {}${trail ? ', trail = noTrail' : ''}) {`,
    `    if (!(canvas.width >= 1 && canvas.height >= 1)) return;`,
    `    const k = { ...DEFAULTS, ...knobs };`,
    `    gl.viewport(0, 0, canvas.width, canvas.height);`,
    ...(spec.transparent ? [`    gl.clear(gl.COLOR_BUFFER_BIT);`] : []),
    `    gl.uniform2f(u.r, canvas.width, canvas.height); gl.uniform1f(u.t, t);`,
    ...(dpr ? [`    gl.uniform1f(u.${dpr}, (d => (d > 0 ? Math.min(16, Math.max(1 / 16, d)) : 1))(Number(dpr())));`] : []),
    ...setters,
    ...(trail ? [`    gl.uniform2fv(u.isomer_trail, trail.xy); gl.uniform1fv(u.isomer_trailT, trail.age);`] : []),
    ...(spec.image ? webImageRender(spec) : []),
    `    gl.drawArrays(gl.TRIANGLES, 0, 3);`,
    `  }`,
    ...(spec.image ? webImageSetter(spec) : []),
    `  // Frees what mount created. The context stays usable unless asked: the page may still own the canvas.`,
    `  render.dispose = ({ loseContext = false } = {}) => {`,
    `    gl.deleteBuffer(b); gl.deleteProgram(pr); gl.deleteShader(v); gl.deleteShader(f);${spec.image ? webImageDispose(spec) : ''}`,
    `    if (loseContext) gl.getExtension('WEBGL_lose_context')?.loseContext();`,
    `  };`,
    `  return render;`,
    `}`,
    '',
  ].join('\n');
}

// Test-mode page: ?t=<s>&knobs=<json> renders one frame and sets the title to 'ready'; no t runs a clock.
// With platforms.web.demo, no t (or ?demo) hands the page to that module instead: demo({ canvas, render, knobs, t }),
// t null for a live clock. The test-mode branch is the same text either way.
export function emitIndexHtml(spec) {
  const background = spec.platforms?.web?.background ?? '#000000';
  const trail = spec.live?.trail;
  // A trail page draws the spec's fixture.trail in test mode (frozen at t) and records the pointer on the canvas otherwise.
  const loop = trail
    ? `else {
  const t0 = performance.now(), buf = [];
  c.style.touchAction = 'none';
  c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); trailRecord(buf, TRAIL.samples, (e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, performance.now() / 1000, r.width, r.height); });
  (function loop() { const now = performance.now(); render((now - t0) / 1000, knobs, trailArrays(buf, TRAIL.samples, now / 1000)); requestAnimationFrame(loop); })();
}`
    : `else { const t0 = performance.now(); (function loop() { render((performance.now() - t0) / 1000, knobs); requestAnimationFrame(loop); })(); }`;
  const live = spec.demo
    ? `else import('./${spec.demo}').then(m => m.default({ canvas: c, render, knobs, t: q.has('t') ? parseFloat(q.get('t')) : null }));`
    : loop;
  const frame = trail ? 'render(parseFloat(q.get(\'t\')), knobs, frozen(parseFloat(q.get(\'t\'))))' : 'render(parseFloat(q.get(\'t\')), knobs)';
  const test = spec.demo ? `q.has('t') && !q.has('demo')` : `q.has('t')`;
  return `<!doctype html>
${generatedBy(spec, '<!--', ' -->')}
<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1">
<style>html,body{margin:0;background:${background};height:100%;overflow:hidden}canvas{display:block;width:100vw;height:100vh;background:${background}}${spec.transparent ? 'canvas.isomer-alpha{background:transparent}' : ''}</style></head>
<body><canvas id="c"></canvas>
<script type="module">
import { mount${spec.image ? ', loadImage, IMAGE' : ''}${trail ? ', TRAIL, trailArrays, trailFrozen, trailRecord' : ''} } from './${spec.name}.js';
const c = document.getElementById('c');
const dpr = window.devicePixelRatio || 1;
c.width = Math.round(innerWidth * dpr); c.height = Math.round(innerHeight * dpr);
const q = new URLSearchParams(location.search);
// A frozen frame (?t) or ?capture keeps the drawing buffer so a script can read the pixels; the live page does not.
const render = mount(c, { preserveDrawingBuffer: q.has('t') || q.has('capture') });${spec.transparent ? `
// Once mounted, preserve canvas alpha over the demo's host content.
c.classList.add('isomer-alpha');` : ''}${spec.image ? `
render.image(await loadImage(\`../\${IMAGE.file}\`));` : ''}${spec.transparent ? `
// Frozen captures always composite on black, including a demo opened at a fixed time.
if (q.has('t')) { document.documentElement.style.background = '#000'; document.body.style.background = '#000'; }` : ''}
const knobs = q.get('knobs') ? JSON.parse(q.get('knobs')) : {};${trail ? `
const frozen = t => trailFrozen(TRAIL.fixture, TRAIL.samples, t);` : ''}
window.__isomer = { render: (t, k = knobs) => { ${trail ? 'render(t, k, frozen(t))' : 'render(t, k)'}; return true; }, dpr, w: c.width, h: c.height };
if (${test}) { ${frame}; document.title = 'ready'; }
${live}
</script></body></html>
`;
}

// <name>.glsl: the shader body on its own, for reading and for glslang.
export function emitGlsl(spec) {
  return `${generatedBy(spec, '//')}\n${shaderSource(spec)}`;
}

// <name>.image.js: the image the effect reads (the baked atlas, or a host image spec's sample) as a PNG data URL,
// so it travels through npm, the registry and any bundler as text. loadImage(url) decodes it.
export function emitImageModule(spec, png) {
  return `${generatedBy(spec, '//')}
// ${spec.text ? `The glyph atlas for ${JSON.stringify(spec.text.string)}` : 'A sample host image (the test fixture)'}: ${spec.image.width} x ${spec.image.height} PNG, ${spec.image.file}.
export default 'data:image/png;base64,${Buffer.from(png).toString('base64')}';
`;
}

// knobs.json: test-mode defaults, one line. Presentation facts live in their own sidecar.
export function emitKnobsJson(params) {
  if (!params.length) return '{}\n';
  return `{ ${params.map(p => `${JSON.stringify(p.name)}: ${p.type === 'color' ? JSON.stringify(p.default) : floatLit(p.default)}`).join(', ')} }\n`;
}

export function emitKnobGroupsJson(knobs) {
  return JSON.stringify(knobGroups(knobs), null, 2) + '\n';
}

// The pointer trail on the web (live.inputs.trail): the runtime re-exports the vendored trail.js and carries the
// sample count and the spec's fixture.trail, the strokes the test page draws.
export const webTrailExports = spec => [
  `// The pointer trail the shader reads (live.inputs.trail): ${spec.live.trail.samples} samples. fixture is what the test page draws,`,
  `// [x, y, t]: 0..1 of the view with y up, and the second of the effect clock each was recorded at.`,
  `export const TRAIL = { samples: ${spec.live.trail.samples}, fixture: ${JSON.stringify(spec.fixture?.trail ?? [])} };`,
  `export { trailArrays, trailFrozen, trailRecord };`,
];
