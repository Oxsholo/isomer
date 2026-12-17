// effects/<name>/web for a scene: <name>.js, a plain DOM runtime (one absolutely positioned div per shape), and
// index.html, the test-mode page. Same contract as the shader pages: ?t=<s>&knobs=<json> renders one frame and
// sets the title to 'ready'; without t the page plays on a continuous clock, wrapped every ?loop=<s> seconds when
// given, else every spec.loop seconds when the spec has loop (the SwiftUI view wraps the same way).
import { generatedBy } from './banner.mjs';
import { typeName, floatLit } from './spec.mjs';
import { emitExpr, isZero, isSimple } from './scene.mjs';

const JS = {
  knob: n => `k.${n}`,
  anim: (n, f) => `${n}.${f}`,
  call: (fn, a) => (fn === 'clamp' ? `Math.min(${a[2]}, Math.max(${a[1]}, ${a[0]}))` : `Math.${fn}(${a.join(', ')})`),
};
export const PLAIN = { knob: n => n, anim: (n, f) => (f === 'value' ? n : `${n}.${f}`), call: (fn, a) => `${fn}(${a.join(', ')})` };
const js = e => emitExpr(e, JS);
// a - b with b's own parentheses when it is compound
const minus = (a, b, lang) => `${a} - ${isSimple(b) ? emitExpr(b, lang) : `(${emitExpr(b, lang)})`}`;

const jsColor = c => (c.knob ? `k.${c.knob}` : `'${c.hex}'`);
const jsValue = k => (k.type === 'color' ? `'${k.default}'` : floatLit(k.default));

// "scale: down from 1 to pressedScale at 0; up to 1 at pressDuration, velocity carried"
export function describeAnimation(anim) {
  return `${anim.name}: ${anim.segments.map(s => [
    s.spring,
    s.from ? `from ${emitExpr(s.from, PLAIN)}` : null,
    `to ${emitExpr(s.to, PLAIN)} at ${emitExpr(s.at, PLAIN)}`,
  ].filter(Boolean).join(' ') + (s.carryVelocity ? ', velocity carried' : '')).join('; ')}`;
}

export const animFunctionName = (spec, anim) => spec.name + typeName(anim.name);

// The value of one animation at t: the segment that started last, its start state taken from the one before.
function animationFunction(spec, anim) {
  const spring = s => `{ stiffness: ${js(spec.motion[s.spring].stiffness)}, dampingRatio: ${js(spec.motion[s.spring].dampingRatio)} }`;
  const call = (i, time) => {
    const s = anim.segments[i];
    let from = s.from ? js(s.from) : `seg${i}.value`;
    let velocity = s.carryVelocity ? `seg${i}.velocity` : s.initialVelocity ? js(s.initialVelocity) : '0';
    if (spec.live && i === 0) { from = `initial?.value ?? (${from})`; velocity = `initial?.velocity ?? (${velocity})`; }
    return `springValue(${spring(s)}, ${from}, ${js(s.to)}, ${velocity}, ${time})`;
  };
  const since = (time, at) => (isZero(at) ? time : minus(time, at, JS));
  const segs = anim.segments;
  const lines = [];
  for (let i = 0; i < segs.length; i++) {
    if (i === segs.length - 1) { lines.push(`  return ${call(i, since('t', segs[i].at))};`); break; }
    const next = segs[i + 1];
    lines.push(`  if (t < ${js(next.at)}) return ${call(i, since('t', segs[i].at))};`);
    if (!next.from || next.carryVelocity) {
      const at = isSimple(next.at) ? js(next.at) : `(${js(next.at)})`;
      lines.push(`  const seg${i + 1} = ${call(i, since(at, segs[i].at))};`);
    }
  }
  return [
    `// ${describeAnimation(anim)}`,
    `export function ${animFunctionName(spec, anim)}(t, knobs = {}${spec.live ? ', initial' : ''}) {`,
    `  const k = { ...DEFAULTS, ...knobs };`,
    ...lines,
    `}`,
  ].join('\n');
}

function fillCss(shape) {
  const f = shape.fill;
  if (f.kind === 'color') return jsColor(f.color);
  if (f.kind === 'mix') return `mix(${jsColor(f.a)}, ${jsColor(f.b)}, ${js(f.f)})`;
  const stops = f.stops.map(s => `[${jsColor(s.color)}, ${s.at}]`).join(', ');
  return `sweep([${stops}], ${shape.id}W, ${shape.id}H, ${js(f.period)}, ${js(f.length)}, ${js(f.angle)}, t)`;
}

function transformCss(s) {
  const parts = [];
  if (s.offsetX && s.offsetY) parts.push(`translate(\${${js(s.offsetX)}}px, \${${js(s.offsetY)}}px)`);
  else if (s.offsetX) parts.push(`translateX(\${${js(s.offsetX)}}px)`);
  else if (s.offsetY) parts.push(`translateY(\${${js(s.offsetY)}}px)`);
  if (s.rotate) parts.push(`rotate(\${${js(s.rotate)}}deg)`);
  if (s.scale) parts.push(`scale(\${${js(s.scale)}})`);
  else if (s.scaleX && s.scaleY) parts.push(`scale(\${${js(s.scaleX)}}, \${${js(s.scaleY)}})`);
  else if (s.scaleX) parts.push(`scaleX(\${${js(s.scaleX)}})`);
  else if (s.scaleY) parts.push(`scaleY(\${${js(s.scaleY)}})`);
  return parts.join(' ');
}

const moves = s => Boolean(s.offsetX || s.offsetY || s.rotate || s.scale || s.scaleX || s.scaleY);

function shapeRender(s) {
  const n = s.id;
  const zero = { num: 0 };
  const size = s.shape === 'circle'
    ? [`const ${n}W = ${js(s.d)}, ${n}H = ${n}W`]
    : [`const ${n}W = ${js(s.w)}, ${n}H = ${js(s.h)}`];
  const lines = [
    `    // ${n}`,
    `    ${size[0]}, ${n}X = ${js(s.x ?? zero)}, ${n}Y = ${js(s.y ?? zero)};`,
    `    ${n}.style.width = \`\${${n}W}px\`; ${n}.style.height = \`\${${n}H}px\`;`,
    `    ${n}.style.margin = \`\${${n}Y - ${n}H / 2}px 0 0 \${${n}X - ${n}W / 2}px\`;`,
  ];
  if (s.shape === 'rect' && s.radius) lines.push(`    ${n}.style.borderRadius = \`\${${js(s.radius)}}px\`;`);
  if (s.shape === 'text') {
    lines.push(`    ${n}.style.fontSize = \`\${${js(s.sizePts)}}px\`;`, `    ${n}.style.fontWeight = ${js(s.weight)};`);
    if (s.fill.kind === 'sweep') lines.push(`    ${n}.style.backgroundImage = ${fillCss(s)};`);
    else lines.push(`    ${n}.style.color = ${fillCss(s)};`);
  } else lines.push(`    ${n}.style.background = ${fillCss(s)};`);
  // the pivot of rotate and scale: px from the shape's own top-left corner (CSS defaults to the centre)
  if (s.anchor) lines.push(`    ${n}.style.transformOrigin = \`\${${js(s.anchor[0])}}px \${${js(s.anchor[1])}}px\`;`);
  if (moves(s)) lines.push(`    ${n}.style.transform = \`${transformCss(s)}\`;`);
  return lines.join('\n');
}

const RGB = `function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
// Per-channel lerp of two sRGB colours as CSS rgb(); the browser rounds the fractional channels.
function mix(a, b, m) {
  const x = rgb(a), y = rgb(b);
  const c = x.map((v, i) => v + (y[i] - v) * m);
  return \`rgb(\${c[0]}, \${c[1]}, \${c[2]})\`;
}`;

const SWEEP = `// A band sweeping across a w x h shape once per period, along the axis angle degrees below horizontal
// (the CSS gradient angle 90 + angle). CSS puts 0 px of the gradient line at the centre minus half the shape's
// extent along that axis, so every stop is written in px from there: no browser angle rules involved.
function sweep(stops, w, h, period, length, angle, t) {
  const th = (angle * Math.PI) / 180;
  const half = (w * Math.abs(Math.cos(th)) + h * Math.abs(Math.sin(th))) / 2;
  const x = t / period;
  const f = x - Math.floor(x);
  const c = -half - length / 2 + f * (2 * half + length);
  return \`linear-gradient(\${90 + angle}deg, \${stops.map(([col, at]) => \`\${col} \${c - length / 2 + at * length + half}px\`).join(', ')})\`;
}`;

export function emitDomRuntime(spec) {
  const { name } = spec;
  const fills = spec.shapes.map(s => s.fill.kind);
  const defaults = spec.knobs.length ? `{ ${spec.knobs.map(k => `${k.name}: ${jsValue(k)}`).join(', ')} }` : '{}';
  const text = spec.shapes.some(s => s.shape === 'text');
  // No will-change: on the graphics card it makes Chromium draw each moving part as its own layer and move that
  // layer, which drew Swing's letters about a pixel lower and heavier than the same page drawn without it, and than
  // the iPhone. The parts are still moved with a transform every frame.
  const mountCss = s => ['position:absolute;left:50%;top:50%', ...(s.shape === 'circle' ? ['border-radius:50%'] : []), ...(s.shape === 'text' ? ['display:flex;align-items:center;justify-content:center;white-space:pre;line-height:1;font-family:"Mona Sans",sans-serif;font-stretch:100%;font-synthesis:none', ...(s.fill.kind === 'sweep' ? ['background-clip:text;color:transparent'] : [])] : [])].join(';');
  return [
    generatedBy(spec, '//'),
    `// Plain DOM runtime for ${spec.title}: one absolutely positioned div per shape, centred in the mount root's`,
    `// containing block. The React frame wraps this; the checker drives it directly.`,
    ...(spec.animations.length ? [`import { springValue } from './spring.js';`] : []),
    ...(text ? [`import { loadSceneFont } from './scene-font.js';`] : []),
    ...(spec.live ? [`import { playScene } from './scene-live.js';`] : []),
    `export const DEFAULTS = ${defaults};`,
    ...(fills.includes('mix') ? [RGB] : []),
    ...(fills.includes('sweep') ? [SWEEP] : []),
    ...spec.animations.map(a => animationFunction(spec, a)),
    `export function mount(root) {`,
    ...(text ? [`  const ready = loadSceneFont();`] : []),
    `  const add = css => { const el = document.createElement('div'); el.style.cssText = css; root.appendChild(el); return el; };`,
    ...spec.shapes.map(s => `  const ${s.id} = add('${mountCss(s)}');`),
    ...spec.shapes.filter(s => s.shape === 'text').map(s => `  ${s.id}.textContent = ${JSON.stringify(s.string)};`),
    `  ${text || spec.live ? '' : 'return '}function render(t, knobs = {}${spec.live ? ', initial = {}' : ''}) {`,
    `    const k = { ...DEFAULTS, ...knobs };`,
    ...spec.animations.map(a => `    const ${a.name} = ${animFunctionName(spec, a)}(t, k${spec.live ? `, initial.${a.name}` : ''});`),
    ...spec.shapes.map(shapeRender),
    `  };`,
    ...(text ? ['  render.ready = ready;'] : []),
    ...(spec.live ? [
      `  render.sample = (t, k, initial = {}) => ({ ${spec.animations.map(a => `${a.name}: ${animFunctionName(spec, a)}(t, k, initial.${a.name})`).join(', ')} });`,
      `  render.play = (options = {}) => playScene(root, render, { defaults: DEFAULTS, input: '${spec.live.inputs[0].name}', loop: ${spec.loop ?? 0}, poster: ${spec.poster?.t ?? 0}, ...options });`,
    ] : []),
    ...(text || spec.live ? [`  render.dispose = () => { ${spec.shapes.map(s => `${s.id}.remove();`).join(' ')} };`, '  return render;'] : []),
    `}`,
    '',
  ].join('\n');
}

export function emitDomIndexHtml(spec) {
  if (spec.demo || spec.live || spec.shapes.some(s => s.shape === 'text') || spec.poster) return sceneIndexHtml(spec);
  return `<!doctype html>
${generatedBy(spec, '<!--', ' -->')}
<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1">
<style>html,body{margin:0;background:#000;height:100%;overflow:hidden}</style></head>
<body>
<script type="module">
import { mount } from './${spec.name}.js';
const render = mount(document.body);
const q = new URLSearchParams(location.search);
const knobs = q.get('knobs') ? JSON.parse(q.get('knobs')) : {};
window.__isomer = { render: (t, k = knobs) => { render(t, k); return true; }, dpr: window.devicePixelRatio || 1 };
if (q.has('t')) { render(parseFloat(q.get('t')), knobs); document.title = 'ready'; }
else { const loop = parseFloat(q.get('loop')) > 0 ? parseFloat(q.get('loop')) : ${spec.loop ?? 0}; const t0 = performance.now(); (function frame() { const s = (performance.now() - t0) / 1000; render(loop > 0 ? s % loop : s, knobs); requestAnimationFrame(frame); })(); }
</script></body></html>
`;
}

function sceneIndexHtml(spec) {
  return `<!doctype html>
${generatedBy(spec, '<!--', ' -->')}
<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1">
<style>html,body{margin:0;background:${spec.platforms.web.background ?? '#000'};height:100%;overflow:hidden}</style></head><body>
<script type="module">
import { mount } from './${spec.name}.js';
const q = new URLSearchParams(location.search);
const knobs = q.get('knobs') ? JSON.parse(q.get('knobs')) : {};
const t = q.has('t') ? Number(q.get('t')) : null;
${spec.demo ? `if (q.has('demo') || (t === null && !q.has('raw'))) {
  const { default: demo } = await import('./${spec.demo}');
  await demo({ mount, knobs, t });
} else ` : ''}{
  const root = document.createElement('div'); root.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden'; document.body.append(root);
  const render = mount(root);
  await render.ready;
  window.__isomer = { render: (seconds, k = knobs) => { render(seconds, k); return true; }, dpr: devicePixelRatio || 1 };
  if (t !== null) { render(t, knobs); document.title = 'ready'; }
  else {
    ${spec.live ? `const player = render.play({ knobs, loop: Number(q.get('loop')) || ${spec.loop ?? 0} });
    window.__isomer.player = player;
    addEventListener('pagehide', () => { player.dispose(); render.dispose(); }, { once: true });` : `const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const start = performance.now(); let raf;
    const frame = () => { const s = (performance.now() - start) / 1000; render(reduced.matches ? ${spec.poster?.t ?? 0} : ${spec.loop ? `s % ${spec.loop}` : 's'}, knobs); if (!reduced.matches) raf = requestAnimationFrame(frame); };
    frame(); addEventListener('pagehide', () => { cancelAnimationFrame(raf); render.dispose?.(); }, { once: true });`}
  }
}
</script></body></html>
`;
}
