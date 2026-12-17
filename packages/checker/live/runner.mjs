import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdtempSync, rmSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, extname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { checkKnobs } from './knobs.mjs';
import { SCENE, isDom, instrumentScene, waitForScene, sceneInputResponse, sceneReducedMotion } from './scene.mjs';
import { pixels, flashVerdict, cropHashes } from './pixels.mjs';
import { writeInstalled, readInstalledItem } from './installed.mjs';
const webRequire = createRequire(new URL('../web/package.json', import.meta.url));
const compilerRequire = createRequire(new URL('../../compiler/package.json', import.meta.url));
const { chromium } = webRequire('playwright');
const { parse } = compilerRequire('yaml');
const REPO = fileURLToPath(new URL('../../../', import.meta.url));
export const SWIFTSHADER_FLAGS = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'];
export const MIN_CLOCK_HASHES = 3;
const result = (pass, detail) => ({ pass, detail: detail.replace(/\x1b\[[0-9;]*m/g, '').replace(/\s+/g, ' ').trim() });
const merge = entries => result(entries.every(([, r]) => r.pass), entries.map(([n, r]) => `${n}: ${r.detail}`).join('; '));
const delay = ms => new Promise(r => setTimeout(r, Math.max(0, ms)));

export async function serve(root, { dom = false } = {}) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const server = createServer((req, res) => {
    try {
      const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
      const rel = relative(root, path);
      if (rel === '..' || rel.startsWith(`..${sep}`) || !existsSync(path) || !statSync(path).isFile()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      let body = readFileSync(path);
      // Expose the existing image uploader to the probe without changing any effect file or draw path.
      if (extname(path) === '.html' && /const\s+render\s*=\s*mount\(/.test(body.toString('utf8'))) {
        body = body.toString('utf8').replace(/window\.__isomer\s*=\s*\{/, `window.__isomer = {
          __liveImage: typeof render.image === 'function' ? render.image.bind(render) : null,
          __liveImageSize: typeof IMAGE !== 'undefined' ? [IMAGE.width, IMAGE.height] : null,
          __liveImageUrl: typeof IMAGE !== 'undefined' ? new URL('../' + IMAGE.file, location.href).href : null,
          __liveLoadImage: typeof loadImage === 'function' ? loadImage : null,`);
      }
      if (dom && extname(path) === '.js') body = instrumentScene(body.toString('utf8'));
      res.end(body);
    } catch { res.writeHead(400); res.end(); }
  });
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', ok); });
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(r => server.close(r)) };
}

// Track existing contexts without creating extra ones. For response probes only, hold the shader's
// time uniform at the selected probe frame. rAF and sensor-follow springs keep running on real wall time.
export function instrumentation({ dom = false } = {}) {
  const state = window.__isomerLiveProbe = { contexts: [], draws: 0, freezeTime: false, holdCallbacks: false };
  if (dom) {
    const now = performance.now.bind(performance);
    Object.defineProperty(performance, 'now', { configurable: true, value: () => state.sceneNow ?? now() });
  }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = callback => raf(time => { if (!state.holdCallbacks) callback.call(window, dom ? state.sceneNow ?? time : time); });
  for (const name of ['setTimeout', 'setInterval']) {
    const native = window[name].bind(window);
    window[name] = (callback, ms, ...args) => typeof callback === 'function'
      ? native(() => { if (!state.holdCallbacks && !state.holdTimers) callback.apply(window, args); }, ms)
      : native(callback, ms, ...args);
  }
  const tracked = new WeakSet();
  const proto = HTMLCanvasElement.prototype;
  const get = proto.getContext;
  proto.getContext = function (...args) {
    const gl = get.apply(this, args);
    if (gl && /^webgl/.test(args[0]) && !tracked.has(gl)) {
      tracked.add(gl); state.contexts.push(gl);
      const draw = gl.drawArrays.bind(gl);
      gl.drawArrays = (...args) => { const out = draw(...args); state.draws++; return out; };
      const times = new Map();
      const locate = gl.getUniformLocation.bind(gl), set = gl.uniform1f.bind(gl);
      gl.getUniformLocation = (program, name) => { const loc = locate(program, name); if (name === 't') times.set(loc, 0); return loc; };
      gl.uniform1f = (loc, value) => {
        if (times.has(loc)) { if (state.freezeTime) value = state.probeTime ?? times.get(loc); else times.set(loc, value); }
        return set(loc, value);
      };
    }
    return gl;
  };
}

// Measure mounted effect surfaces rather than a blinking label or a hover decoration elsewhere.
async function canvasBoxes(page, selector = 'canvas') {
  return await page.locator(selector).evaluateAll(cs => cs.map(c => {
    const r = c.getBoundingClientRect(), style = getComputedStyle(c);
    return style.display !== 'none' && style.visibility !== 'hidden' && r.width > 0 && r.height > 0
      ? { x: Math.max(0, r.x), y: Math.max(0, r.y), width: Math.min(innerWidth, r.right) - Math.max(0, r.x), height: Math.min(innerHeight, r.bottom) - Math.max(0, r.y) } : null;
  }).filter(b => b && b.width > 0 && b.height > 0));
}
async function surface(page, path, spec = {}) {
  const dom = isDom(spec);
  const boxes = await canvasBoxes(page, dom ? SCENE : 'canvas');
  if (!boxes.length) throw new Error(dom ? 'no visible effect scene' : 'no visible effect canvas');
  if (path) await page.screenshot({ path });
  // Visibility leaves layout intact. Only shapes created by mount belong to a DOM capture;
  // a demo label placed inside the same root still cannot prove scene motion.
  const mask = await page.addStyleTag({ content: dom ? `body *{visibility:hidden!important}${SCENE},${SCENE} [data-isomer-live-shape],${SCENE} [data-isomer-live-shape] *{visibility:visible!important}` : 'body *{visibility:hidden!important}body canvas{visibility:visible!important}' });
  try { return cropHashes(await page.screenshot(), boxes); }
  finally { await mask.evaluate(node => node.remove()); }
}

export function playbackVerdict(spec, samples, { minHashes = MIN_CLOCK_HASHES, clockOn, installed = false } = {}) {
  const count = xs => new Set(xs.map(s => s.hash)).size;
  if (spec.settleAt !== undefined) {
    const before = samples.filter(s => s.ms < spec.settleAt * 1000), after = samples.filter(s => s.ms >= spec.settleAt * 1000 + 100);
    const changed = count(before), still = count(after);
    return result(changed >= 2 && (!installed || (after.length >= 2 && still === 1)),
      `${changed} distinct frames before settleAt=${spec.settleAt}s; ${installed ? `${still} after (${after.length} samples)` : 'attract playback may replay afterwards'}`);
  }
  const shouldPlay = spec.redraw !== 'inputs' && clockOn !== false;
  const distinct = count(samples);
  return result(shouldPlay ? distinct >= minHashes : distinct === 1,
    `${distinct} distinct frames over at least 3s (${samples.length} samples); expected ${shouldPlay ? `at least ${minHashes}` : '1 without input'}`);
}

const inputDefaults = spec => Object.fromEntries([
  ...(spec.inputs ?? []).filter(i => typeof i === 'object').map(i => [i.name, i.default ?? 0]),
  ...Object.entries(spec.knobs ?? {}).map(([name, k]) => [name, k.default]),
]);

// Some inputs exist only during the initial burst or in a fixture's active context.
export function responseTimes(spec) {
  return [...new Set([...(spec.fixture?.times ?? []), spec.poster?.t, 0, 0.18,
    ...(spec.settleAt === undefined ? [] : [Math.min(0.12, spec.settleAt / 4)])]
    .filter(t => Number.isFinite(t) && t >= 0))].sort((a, b) => a - b);
}

async function numericResponse(page, spec, input, artifacts, overrides = {}) {
  if (isDom(spec)) input = { ...spec.knobs?.[input.name], ...input };
  const name = input.name, defaults = { ...inputDefaults(spec), ...overrides };
  const base = defaults[name] ?? input.default ?? 0;
  const tilt = /^tilt[XY]$/.test(name) || (spec.live?.inputs?.[name] ?? '').startsWith('tilt.');
  const values = tilt ? [-0.65, 0.65] : typeof base === 'string' ? [base, base.toLowerCase() === '#000000' ? '#ffffff' : '#000000']
    : [base, input.max !== undefined && input.max !== base ? input.max : input.min !== undefined && input.min !== base ? input.min : base + Math.max(0.5, Math.abs(base) * 0.5)];
  const probes = [{ a: { ...defaults, [name]: values[0] }, b: { ...defaults, [name]: values[1] }, detail: '' }];
  for (const variant of [{ name: 'base', knobs: spec.fixture?.knobs ?? {} }, ...(spec.fixture?.variants ?? [])]) {
    const context = { ...defaults, ...variant.knobs, ...overrides };
    const other = context[name] !== base ? context[name] : values[1];
    probes.push({ a: { ...context, [name]: base }, b: { ...context, [name]: other }, detail: ` (fixture ${variant.name})` });
  }
  for (const t of responseTimes(spec)) for (const probe of probes) {
    const draw = async knobs => {
      const ok = await page.evaluate(({ t, knobs }) => {
        if (!window.__isomer?.render) return false;
        window.__isomerLiveProbe.holdCallbacks = true;
        window.__isomerLiveProbe.freezeTime = false;
        window.__isomer.render(t, knobs); return true;
      }, { t, knobs });
      if (!ok) throw new Error('window.__isomer.render is missing');
    };
    await draw(probe.a); const a = await surface(page, undefined, spec);
    await draw(probe.b); const b = await surface(page, artifacts && join(artifacts, `input-${name}.png`), spec);
    if (a !== b) return result(true, `pixels change${probe.detail} at t=${t}`);
  }
  return result(false, 'pixels unchanged after input');
}

async function installedResponse(page, spec, artifacts, clockOn) {
  const inputs = (spec.inputs ?? []).map(i => typeof i === 'string' ? { name: i } : i)
    .filter(i => !['time', 'size', 'image'].includes(i.name));
  // Conditional effects with no sensor inputs still accept their documented knobs.
  if (!inputs.length) inputs.push(...Object.entries(spec.knobs ?? {}).filter(([name]) => name !== spec.redraw?.clockWhile).map(([name, k]) => ({ name, ...k })));
  const overrides = clockOn === undefined ? {} : { [spec.redraw.clockWhile]: clockOn ? 1 : 0 };
  const failures = [];
  for (const input of inputs) {
    const r = await numericResponse(page, spec, input, artifacts, overrides);
    if (r.pass) return result(true, `${input.name}: ${r.detail}`);
    failures.push(input.name);
  }
  return result(false, failures.length ? `pixels unchanged for installed inputs: ${failures.join(', ')}` : 'no declared input or knob to drive');
}

export async function responds(page, spec, artifacts, { motionTime } = {}) {
  if (isDom(spec)) return respondsDom(page, spec, artifacts);
  if (motionTime !== undefined) spec = { ...spec, fixture: { ...spec.fixture, times: [...(spec.fixture?.times ?? []), motionTime] } };
  const declarations = (spec.inputs ?? []).map(i => typeof i === 'string' ? { name: i } : i);
  const bindings = spec.live?.inputs ?? {};
  const eventCoordinate = i => /^(px|py|pointer)$/.test(i.name) && spec.live?.event && !(bindings[i.name] ?? '').startsWith('pointer.');
  const physical = i => !eventCoordinate(i) && /^(px|py|pointer|press|pressure|on)$/.test(i.name)
    || (bindings[i.name] ?? '').startsWith('pointer.') || bindings[i.name] === 'press';
  const inputs = declarations.filter(i => !['time', 'size'].includes(i.name)).sort((a, b) => Number(physical(b)) - Number(physical(a)));
  if (!inputs.length) return result(true, 'no declared interactive inputs');
  await page.evaluate(t => { window.__isomerLiveProbe.freezeTime = true; window.__isomerLiveProbe.probeTime = t; }, spec.poster?.t ?? 0.18);
  const outcomes = [];
  const viewport = page.viewportSize();
  const deferred = [];
  for (const input of inputs) {
    const name = input.name, binding = bindings[name] ?? '';
    try {
      if (name === 'image') {
        const setup = await page.evaluate(() => {
          const api = window.__isomer;
          if (!api?.__liveImage || !api.__liveImageSize || !api.__liveLoadImage || !api.__liveImageUrl) return false;
          window.__isomerLiveProbe.holdCallbacks = true;
          window.__isomerLiveProbe.freezeTime = false;
          return true;
        });
        if (!setup) throw new Error('page exposes no image upload and restoration API');
        const defaults = Object.fromEntries(declarations.filter(i => i.default !== undefined).map(i => [i.name, i.default]));
        for (const [k, v] of Object.entries(spec.knobs ?? {})) defaults[k] = v.default;
        const t = spec.poster?.t ?? spec.settleAt ?? 1;
        await page.evaluate(({ t, defaults }) => window.__isomer.render(t, defaults), { t, defaults });
        const original = await surface(page, undefined, spec);
        let different = false, restored = false;
        try {
          for (const value of [0, 255]) {
            await page.evaluate(({ value, t, defaults }) => {
              const api = window.__isomer, [w, h] = api.__liveImageSize;
              const data = new Uint8ClampedArray(w * h * 4).fill(value);
              for (let i = 3; i < data.length; i += 4) data[i] = 255;
              api.__liveImage(new ImageData(data, w, h)); api.render(t, defaults);
            }, { value, t, defaults });
            if (await surface(page, artifacts && join(artifacts, 'input-image.png'), spec) !== original) { different = true; break; }
          }
        } finally {
          await page.evaluate(async ({ t, defaults }) => {
            const api = window.__isomer, image = await api.__liveLoadImage(api.__liveImageUrl);
            try { api.__liveImage(image); api.render(t, defaults); } finally { image.close?.(); }
          }, { t, defaults });
          restored = await surface(page, artifacts && join(artifacts, 'input-image-restored.png'), spec) === original;
        }
        outcomes.push([name, result(different && restored, !different ? 'pixels unchanged after image replacement' : restored ? 'image replacement changes pixels; original asset restored' : 'original image could not be restored exactly')]);
        continue;
      }
      let a, b;
      if ((!eventCoordinate(input) && /^(px|py|pointer)$/.test(name)) || binding.startsWith('pointer.')) {
        const xAxis = name !== 'py' && binding !== 'pointer.y';
        await page.mouse.move(xAxis ? viewport.width * 0.15 : viewport.width * 0.5, xAxis && name !== 'pointer' ? viewport.height * 0.5 : viewport.height * 0.15, { steps: 8 });
        const hold = inputs.some(i => /^(press|pressure)$/.test(i.name));
        if (hold) await page.mouse.down();
        await page.waitForTimeout(350); a = await surface(page, undefined, spec);
        await page.mouse.move(xAxis ? viewport.width * 0.85 : viewport.width * 0.5, xAxis && name !== 'pointer' ? viewport.height * 0.5 : viewport.height * 0.85, { steps: 8 });
        await page.waitForTimeout(350); b = await surface(page, artifacts && join(artifacts, `input-${name}.png`), spec);
        if (hold) { await page.mouse.up(); await page.waitForTimeout(350); }
      } else if (/^(press|pressure)$/.test(name) || binding === 'press') {
        await page.evaluate(() => { window.__isomerLiveProbe.freezeTime = false; });
        const values = () => page.evaluate(name => window.__isomerLiveProbe.contexts.map(gl => {
          const program = gl.getParameter(gl.CURRENT_PROGRAM);
          if (!program) return null;
          const location = gl.getUniformLocation(program, name);
          return location === null ? null : gl.getUniform(program, location);
        }), name);
        await page.mouse.move(viewport.width * 0.5, viewport.height * 0.5); a = await surface(page, undefined, spec);
        const beforeInput = await values();
        await page.mouse.down(); await page.waitForTimeout(500); b = await surface(page, artifacts && join(artifacts, `input-${name}.png`), spec);
        const duringInput = await values();
        await page.mouse.up(); await page.waitForTimeout(500);
        const released = await surface(page, undefined, spec);
        const afterInput = await values();
        const inputChanged = !beforeInput.length || (JSON.stringify(beforeInput) !== JSON.stringify(duringInput) && JSON.stringify(duringInput) !== JSON.stringify(afterInput));
        await page.evaluate(() => { window.__isomerLiveProbe.freezeTime = true; });
        outcomes.push([name, result(a !== b && b !== released && inputChanged, a !== b && b !== released && inputChanged ? 'pointerdown and pointerup change pixels' : 'press or release did not change pixels')]); continue;
      } else if (name === 'on') {
        const control = page.locator('[role="switch"], input[type="checkbox"], button').first();
        if (!await control.count()) throw new Error('no toggle control');
        await control.hover(); await page.waitForTimeout(250); a = await surface(page, undefined, spec);
        await control.click(); await page.waitForTimeout(350); b = await surface(page, artifacts && join(artifacts, `input-${name}.png`), spec);
      } else {
        outcomes.push([name, await numericResponse(page, spec, input, artifacts)]); continue;
      }
      // Unbound coordinates may be host-fed burst origins rather than pointer listeners.
      // Finish all physical checks before direct renders hold the page's callbacks.
      if (a === b && /^(px|py|pointer)$/.test(name) && !binding.startsWith('pointer.')) {
        deferred.push(input); continue;
      }
      outcomes.push([name, result(a !== b, a !== b ? 'pixels change' : 'pixels unchanged after input')]);
    } catch (e) { outcomes.push([name, result(false, e.message)]); }
  }
  for (const input of deferred) {
    try { outcomes.push([input.name, await numericResponse(page, spec, input, artifacts)]); }
    catch (e) { outcomes.push([input.name, result(false, e.message)]); }
  }
  return merge(outcomes);
}

async function respondsDom(page, spec, artifacts) {
  const outcomes = [], bindings = spec.live?.inputs ?? {};
  // Physical inputs run before fixed-time renders stop queued live callbacks.
  for (const [name, source] of Object.entries(bindings)) {
    if (source !== 'scroll.velocity') continue;
    try {
      const probe = await sceneInputResponse(page, spec, name, () => surface(page, undefined, spec));
      outcomes.push([`${name} scroll.velocity`, result(probe.scroll, probe.scroll ? 'two scroll bursts change scene pixels, with idle between bursts' : 'scene ignored a scroll burst')]);
      outcomes.push([`${name} live`, result(probe.kick, probe.kick ? 'live kick changes scene pixels at the same elapsed time' : 'scene ignored live kick')]);
    } catch (e) { outcomes.push([name, result(false, e.message)]); }
  }
  const inputs = new Map((spec.inputs ?? []).map(i => typeof i === 'string' ? [i, { name: i }] : [i.name, i]));
  for (const name of Object.keys(bindings)) if (!inputs.has(name)) inputs.set(name, { name });
  for (const [name, input] of inputs) {
    if (['time', 'size'].includes(name) || (name === 'scroll' && Object.values(bindings).some(source => source.startsWith('scroll.')))) continue;
    try { outcomes.push([name, await numericResponse(page, spec, input, artifacts)]); }
    catch (e) { outcomes.push([name, result(false, e.message)]); }
  }
  return outcomes.length ? merge(outcomes) : result(true, 'no declared interactive inputs');
}

export async function checkPage({ browser, url, spec, posterLuminance, installed = false, artifacts, clockOn }) {
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  await page.addInitScript(instrumentation, { dom: isDom(spec) });
  const errors = [];
  page.on('pageerror', e => errors.push(`page error: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' || /Too many active WebGL contexts/i.test(m.text())) errors.push(`${m.type()}: ${m.text()}`); });
  page.on('requestfailed', r => errors.push(`request: ${r.url()} (${r.failure()?.errorText})`));
  page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  if (artifacts) mkdirSync(artifacts, { recursive: true });
  let plays, response = result(installed, installed ? 'not required for installed item' : 'input checks did not complete'), flash = result(installed, installed ? 'not required for installed item' : 'startup checks did not complete');
  let cdp;
  const startupShot = async () => {
    for (let attempt = 0; ; attempt++) {
      try { return Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false })).data, 'base64'); }
      catch (e) { if (attempt >= 1 || !/(Unable to capture screenshot|Not attached to an active page)/.test(e.message)) throw e; await page.waitForLoadState('domcontentloaded'); await delay(25); }
    }
  };
  try {
    await page.goto(url, { waitUntil: 'commit' });
    const start = performance.now();
    if (!installed) cdp = await ctx.newCDPSession(page);
    if (!installed) {
      const pending = [];
      for (let ms = 0; ms <= 1000; ms += 50) {
        await delay(start + ms - performance.now());
        const at = performance.now() - start;
        // Request each screenshot on its own deadline rather than waiting for the preceding GPU readback.
        pending.push(startupShot().then(buffer => ({ ms: at, target: ms, buffer }), error => ({ error })));
      }
      const startup = [];
      const readbacks = await Promise.all(pending);
      for (const shot of readbacks) {
        if (shot.error) throw shot.error;
        const { ms: at, target, buffer } = shot;
        if (artifacts && (target === 0 || target === 1000)) writeFileSync(join(artifacts, `startup-${target}.png`), buffer);
        startup.push({ ms: at, luminance: pixels(buffer).luminance });
        // Startup hashes are deliberately not used to prove motion: readback completion can lag its request.
      }
      flash = flashVerdict(posterLuminance, startup);
      if (artifacts && !flash.pass) {
        const bad = startup.findIndex(frame => !flashVerdict(posterLuminance, [frame]).pass);
        writeFileSync(join(artifacts, 'flash.png'), readbacks[bad].buffer);
      }
    }
    // Start playback afresh so startup readbacks cannot consume a one-shot's moving frames.
    if (!installed) await page.goto(url, { waitUntil: 'commit' });
    const playbackNavigation = performance.now();
    if (isDom(spec)) await waitForScene(page);
    else await page.waitForFunction(() => document.title === 'ready' || window.__isomerLiveProbe?.draws > 0);
    const samples = [], playStart = performance.now();
    // One-shots need observations both before and after their real settling deadline.
    const duration = installed ? Math.max(3000, (spec.settleAt ?? 0) * 1000 + 3000) : Math.max(3000, (spec.settleAt ?? 0) * 1000);
    let target = 0;
    while (true) {
      await delay(playStart + target - performance.now());
      samples.push({ ms: performance.now() - playbackNavigation, hash: await surface(page, artifacts && (target === 0 || target === duration) ? join(artifacts, `play-${Math.round(target)}.png`) : undefined, spec) });
      if (target >= duration) {
        // A GPU readback can consume the whole wall-time window on a busy machine.
        // Keep the motion threshold: observe at least three frames before judging it.
        if (spec.settleAt !== undefined || samples.length >= MIN_CLOCK_HASHES) break;
        target = performance.now() - playStart + 250;
        continue;
      }
      const elapsed = performance.now() - playStart;
      const step = elapsed < 1000 ? 100 : 250;
      target = spec.settleAt === undefined && samples.length < MIN_CLOCK_HASHES && elapsed >= duration
        ? elapsed + 250 : Math.min(duration, Math.max(target + step, Math.ceil(elapsed / step) * step));
    }
    // Count clocked and input-only frames across a full three-second observation window.
    plays = playbackVerdict(spec, spec.settleAt === undefined ? samples.map(s => ({ ...s, ms: s.ms - (playStart - playbackNavigation) })) : samples, { clockOn, installed });
    if (installed && !isDom(spec) && (spec.redraw === 'inputs' || clockOn === false || (!plays.pass && spec.settleAt === undefined && spec.live?.inputs && new Set(samples.map(s => s.hash)).size === 1))) {
      const input = await installedResponse(page, spec, artifacts, clockOn);
      const idle = spec.redraw === 'inputs' || clockOn === false;
      plays = merge([...(idle ? [['idle', plays]] : []), ['input', input]]);
    }
    if (isDom(spec)) {
      const reduced = await sceneReducedMotion(page, () => surface(page, undefined, spec));
      response = await respondsDom(page, spec, artifacts);
      if (installed && (spec.redraw === 'inputs' || clockOn === false)) response = merge([['declared inputs', response], ['input', await installedResponse(page, spec, artifacts, clockOn)]]);
      if (installed && !plays.pass && spec.settleAt === undefined && spec.live?.inputs && new Set(samples.map(s => s.hash)).size === 1) plays = response;
      plays = merge([['playback', plays], ['reduced motion', result(reduced, reduced ? 'scene stays still under clock and inputs' : 'scene moved with reduced motion')], ...(installed ? [['inputs', response]] : [])]);
    }
    if (!installed && !isDom(spec)) {
      const motion = samples.find(s => s.hash !== samples[0].hash && (spec.settleAt === undefined || s.ms < spec.settleAt * 1000));
      // A demo that finishes, such as a loading skeleton, stops taking input once it is done.
      // Prove response at the start of its life, on a fresh page, not after three seconds of playback.
      await lostContext(page, errors);
      await page.goto(url, { waitUntil: 'commit' });
      await page.waitForFunction(() => document.title === 'ready' || window.__isomerLiveProbe?.draws > 0);
      response = await responds(page, spec, artifacts, { motionTime: motion && motion.ms / 1000 });
    }

  } catch (e) {
    plays ??= result(false, e.message);
    if (!installed) response = result(false, `page could not complete input checks: ${e.message}`);
    errors.push(e.message);
  } finally {
    await lostContext(page, errors);
    await ctx.close();
  }
  return { plays, responds: response, flash, clean: result(errors.length === 0, errors.length ? [...new Set(errors)].join(' | ') : 'zero page/console/request errors; no context warning or lost context') };
}

async function lostContext(page, errors) {
  try { if (await page.evaluate(() => window.__isomerLiveProbe?.contexts.some(gl => gl.canvas.isConnected && gl.isContextLost()))) errors.push('gl.isContextLost() is true'); } catch (e) { errors.push(e.message); }
}

async function poster(browser, url, spec) {
  const page = await browser.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1 });
  try {
    await page.goto(url);
    if (isDom(spec)) await waitForScene(page);
    else await page.waitForFunction(() => document.title === 'ready', { timeout: 10000 });
    return pixels(await page.screenshot()).luminance;
  } finally { await page.close(); }
}

// A separate frozen runtime route avoids demo UI and fixture knob overrides.
export async function runKnobs(effect, { repo = REPO, browser, url, spec } = {}) {
  spec ??= parse(readFileSync(join(repo, 'specs', `${effect}.yaml`), 'utf8'));
  let server, ownedBrowser, context;
  try {
    if (!url) { server = await serve(repo, { dom: isDom(spec) }); url = `${server.url}/effects/${effect}/web/index.html?t=${spec.poster?.t ?? 0}`; }
    if (!browser) { ownedBrowser = await chromium.launch({ args: SWIFTSHADER_FLAGS }); browser = ownedBrowser; }
    context = await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.addInitScript(instrumentation, { dom: isDom(spec) });
    await page.goto(url);
    if (isDom(spec)) await waitForScene(page);
    await page.waitForFunction(() => document.title === 'ready' && !!window.__isomer?.render, { timeout: 10000 });
    return await checkKnobs(page, spec, () => surface(page, undefined, spec));
  } finally {
    if (context) await context.close();
    if (ownedBrowser) await ownedBrowser.close();
    if (server) await server.close();
  }
}

export async function runLive(effect, { repo = REPO, artifacts = process.env.ISOMER_LIVE_ARTIFACTS && join(process.env.ISOMER_LIVE_ARTIFACTS, effect) } = {}) {
  const specFile = join(repo, 'specs', `${effect}.yaml`);
  const spec = parse(readFileSync(existsSync(specFile) ? specFile : join(repo, 'effects', effect, 'spec.yaml'), 'utf8'));
  const item = readInstalledItem(repo, effect);
  const checks = { plays: [], responds: [], flash: [], clean: [] };
  const server = await serve(repo, { dom: isDom(spec) });
  let browser;
  try {
    browser = await chromium.launch({ args: SWIFTSHADER_FLAGS });
    for (const [label, query] of [['runtime', isDom(spec) ? '?raw' : ''], ['demo', '?demo']]) {
      const base = `${server.url}/effects/${effect}/web/index.html${query}`;
      const frozen = new URL(base); frozen.searchParams.set('t', String(spec.poster?.t ?? 0));
      let posterLuminance;
      try { posterLuminance = await poster(browser, frozen.href, spec); }
      catch (e) { for (const name of Object.keys(checks)) checks[name].push([label, result(false, `poster failed: ${e.message}`)]); continue; }
      const modes = typeof spec.redraw === 'object' ? [false, true] : [undefined];
      for (const clockOn of modes) {
        const url = new URL(base);
        if (clockOn !== undefined) url.searchParams.set('knobs', JSON.stringify({ [spec.redraw.clockWhile]: clockOn ? 1 : 0 }));
        const id = label + (clockOn === undefined ? '' : clockOn ? ' clock on' : ' clock off');
        const pageChecks = await checkPage({ browser, url: url.href, spec, posterLuminance, clockOn, artifacts: artifacts && join(artifacts, id.replaceAll(' ', '-')) });
        for (const name of Object.keys(checks)) checks[name].push([id, pageChecks[name]]);
      }
    }
    const installedChecks = [];
    let folder, installedServer;
    try {
      folder = mkdtempSync(join(tmpdir(), `isomer-live-${effect}-`));
      writeInstalled(item, folder, effect, spec);
      installedServer = await serve(folder, { dom: isDom(spec) });
      for (const clockOn of typeof spec.redraw === 'object' ? [false, true] : [undefined]) {
        const url = new URL(`${installedServer.url}/index.html`);
        if (clockOn !== undefined) url.searchParams.set('knobs', JSON.stringify({ [spec.redraw.clockWhile]: clockOn ? 1 : 0 }));
        const r = await checkPage({ browser, url: url.href, spec, installed: true, clockOn, artifacts: artifacts && join(artifacts, `installed-${clockOn ?? 'default'}`) });
        installedChecks.push(['plays', r.plays], ['clean', r.clean]);
      }
    } catch (e) { installedChecks.push(['registry', result(false, e.message)]); }
    finally { if (installedServer) await installedServer.close(); if (folder) rmSync(folder, { recursive: true, force: true }); }
    const output = Object.fromEntries(Object.entries(checks).map(([name, values]) => [name, merge(values)]));
    output.installed = merge(installedChecks);
    try { output.knobs = await runKnobs(effect, { repo, browser, spec, url: `${server.url}/effects/${effect}/web/index.html?t=${spec.poster?.t ?? 0}` }); }
    catch (e) { output.knobs = result(false, e.message); }
    return { date: new Date().toISOString().slice(0, 10), checks: output, pass: Object.values(output).every(c => c.pass) };
  } finally { if (browser) await browser.close(); await server.close(); }
}
