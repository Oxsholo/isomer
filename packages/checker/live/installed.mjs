import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, relative, sep, join } from 'node:path';

// The effect as `isomer add` would install it: the registry builder's own assembly, not a copy of the compiler
// item. It is built on its own into a temporary folder (registry/build.mjs --only), never into registry/, so it
// needs no parity record (the live run may be making that record now) and nothing about it is published.
export function readInstalledItem(repo, effect) {
  const out = mkdtempSync(join(tmpdir(), `isomer-item-${effect}-`));
  try {
    try { execFileSync(process.execPath, [join(repo, 'registry/build.mjs'), '--only', effect, '--out', out], { cwd: repo, stdio: 'pipe' }); }
    catch (e) { if (!existsSync(join(out, `${effect}.json`))) throw new Error(`registry build did not produce ${effect}; check its compiler item\n${e.stdout ?? ''}${e.stderr ?? ''}`); }
    const itemFile = join(out, `${effect}.json`);
    if (!existsSync(itemFile)) throw new Error(`registry build did not produce ${effect}; check its compiler item`);
    return JSON.parse(readFileSync(itemFile, 'utf8'));
  } finally { rmSync(out, { recursive: true, force: true }); }
}

export function writeInstalled(item, folder, name, spec) {
  const files = item.files ?? [];
  for (const file of files) {
    const target = resolve(folder, file.target ?? file.path);
    if (relative(folder, target).startsWith(`..${sep}`) || relative(folder, target) === '..' || target === folder) throw new Error(`unsafe registry path: ${file.path}`);
    if (typeof file.content !== 'string') throw new Error(`registry file has no content: ${file.path}`);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, file.encoding === 'base64' ? Buffer.from(file.content, 'base64') : file.content);
  }
  const runtime = files.find(f => (f.target ?? f.path).endsWith(`/${name}.js`));
  if (!runtime) throw new Error(`registry item has no React-free ${name}.js mount`);
  if (item.isomer?.image) {
    const image = item.isomer.image;
    if (image.png?.encoding !== 'base64' || typeof image.png.content !== 'string') throw new Error('installed image has no base64 PNG');
    const asset = resolve(dirname(resolve(folder, runtime.target ?? runtime.path)), image.file);
    if (relative(folder, asset).startsWith('..')) throw new Error('unsafe image path');
    writeFileSync(asset, Buffer.from(image.png.content, 'base64'));
  }
  const url = './' + relative(folder, resolve(folder, runtime.target ?? runtime.path)).split(sep).join('/');
  const metadata = JSON.stringify({ redraw: spec.redraw ?? 'clock', settleAt: spec.settleAt, poster: spec.poster?.t ?? 0 });
  if (spec.platforms?.web?.mount === 'dom') {
    const background = spec.platforms.web.background ?? '#000000';
    writeFileSync(resolve(folder, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${background};height:100%;overflow:hidden}#scene{position:relative;width:100%;height:100%;overflow:hidden;background:${background}}</style></head><body><div id="scene"></div><script type="module">
import * as runtime from ${JSON.stringify(url)};
const policy = ${metadata}, root = document.querySelector('#scene');
const render = runtime.mount(root);
await render.ready;
const q = new URLSearchParams(location.search), knobs = JSON.parse(q.get('knobs') || '{}');
const fixed = q.has('t') ? Number(q.get('t')) : null;
const clock = policy.redraw !== 'inputs' && (typeof policy.redraw !== 'object' || (knobs[policy.redraw.clockWhile] ?? runtime.DEFAULTS?.[policy.redraw.clockWhile]) !== 0);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let raf = 0, player;
window.__isomer = { render: (t, k = knobs) => render(t, k) };
if (fixed !== null) render(fixed, knobs);
else if (clock && render.play) window.__isomer.player = player = render.play({ knobs });
else {
  const started = performance.now();
  const frame = now => {
    const t = !clock || reduced.matches ? policy.poster : Math.min((now - started) / 1000, policy.settleAt ?? Infinity);
    render(t, knobs);
    if (clock && !reduced.matches && (policy.settleAt === undefined || t < policy.settleAt)) raf = requestAnimationFrame(frame);
  };
  const motion = () => { cancelAnimationFrame(raf); frame(performance.now()); };
  reduced.addEventListener('change', motion);
  addEventListener('pagehide', () => reduced.removeEventListener('change', motion), { once: true });
  motion();
}
document.title = 'ready';
addEventListener('pagehide', () => { cancelAnimationFrame(raf); player?.dispose(); render.dispose?.(); }, { once: true });
</script></body></html>`);
    return;
  }
  // This host supplies the documented clock contract; it imports only the installed item.
  writeFileSync(resolve(folder, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000;height:100%;overflow:hidden}canvas{display:block;width:100vw;height:100vh}</style></head><body><canvas id="c"></canvas><script type="module">
import * as runtime from ${JSON.stringify(url)};
const policy = ${metadata};
const canvas = document.querySelector('canvas');
canvas.width = innerWidth * devicePixelRatio; canvas.height = innerHeight * devicePixelRatio;
const mounted = runtime.mount(canvas);
const render = typeof mounted === 'function' ? mounted : mounted.render;
if (runtime.IMAGE) {
  if (!runtime.loadImage || !render.image) throw new Error('installed image runtime has no upload API');
  render.image(await runtime.loadImage(new URL(runtime.IMAGE.file, new URL(${JSON.stringify(url)}, location.href)).href));
}
let knobs = JSON.parse(new URLSearchParams(location.search).get('knobs') || '{}');
const started = performance.now();
window.__isomer = { render: (t, k = knobs) => render(t, k) };
const defaults = runtime.DEFAULTS || {};
const clock = policy.redraw !== 'inputs' && (typeof policy.redraw !== 'object' || (knobs[policy.redraw.clockWhile] ?? defaults[policy.redraw.clockWhile]) !== 0);
function frame(now) {
  const t = clock ? Math.min((now - started) / 1000, policy.settleAt ?? Infinity) : policy.poster;
  render(t, knobs);
  if (clock && (policy.settleAt === undefined || t < policy.settleAt)) requestAnimationFrame(frame);
}
frame(started); document.title = 'ready';
</script></body></html>`);
}
