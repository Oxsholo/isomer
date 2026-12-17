import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdtempSync, rmSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { checkPage, serve, SWIFTSHADER_FLAGS, playbackVerdict, responseTimes } from '../live/runner.mjs';
import { flashVerdict } from '../live/pixels.mjs';
import { withLive, appendLive } from '../live/report.mjs';
import { writeInstalled, readInstalledItem } from '../live/installed.mjs';
import { parseArgs } from '../cli.mjs';
import { validateSpec } from '../../compiler/src/spec.mjs';
import { emitIndexHtml } from '../../compiler/src/emit-web.mjs';
const { chromium } = createRequire(new URL('../web/package.json', import.meta.url))('playwright');

test('web backing colour validates hex and paints runtime and demo hosts before scripts', () => {
  const { parse } = createRequire(new URL('../../compiler/package.json', import.meta.url))('yaml');
  const raw = parse(readFileSync(new URL('../../compiler/test/fixtures/springSurface.yaml', import.meta.url), 'utf8'));
  const withBackground = background => ({ ...raw, platforms: { ...raw.platforms, web: { ...raw.platforms.web, background } } });
  for (const value of [null, 42, 'white', '#fff', '#12345678', '#12345g']) assert.throws(() => validateSpec(withBackground(value)), /platforms.web.background/);
  const defaults = validateSpec(withBackground(undefined));
  assert.equal(defaults.platforms.web.background, '#000000');
  const spec = validateSpec(withBackground('#F2eDe3'));
  for (const demo of [undefined, 'demo.js']) {
    const html = emitIndexHtml({ ...spec, transparent: false, demo });
    assert.match(html.split('<script')[0], /html,body\{[^}]*background:#F2eDe3/);
    assert.match(html.split('<script')[0], /canvas\{[^}]*background:#F2eDe3/);
  }
  assert.match(emitIndexHtml({ ...spec, transparent: true }), /background:transparent/);
  assert.match(emitIndexHtml({ ...spec, transparent: true }), /if \(q.has\('t'\)\)/);
});
test('live flags select live alone, both by default, or frozen alone', () => {
  assert.equal(parseArgs(['ember', '--live']).liveOnly, true);
  assert.equal(parseArgs(['ember', '--frozen-only']).frozenOnly, true);
  assert.equal(parseArgs(['ember']).liveOnly, undefined);
  assert.throws(() => parseArgs(['ember', '--live', '--frozen-only']), /cannot be combined/);
});
test('playback requires motion, idle stillness, conditional motion and post-settle stillness', () => {
  const moving = Array.from({ length: 7 }, (_, i) => ({ hash: String(i), ms: i * 500 }));
  const still = moving.map(s => ({ ...s, hash: 'x' }));
  assert.equal(playbackVerdict({}, moving).pass, true);
  assert.equal(playbackVerdict({}, still).pass, false);
  assert.equal(playbackVerdict({ redraw: 'inputs' }, still).pass, true);
  assert.equal(playbackVerdict({ redraw: 'inputs' }, moving).pass, false);
  assert.equal(playbackVerdict({ redraw: { clockWhile: 'on' } }, still, { clockOn: false }).pass, true);
  assert.equal(playbackVerdict({ redraw: { clockWhile: 'on' } }, still, { clockOn: true }).pass, false);
  assert.equal(playbackVerdict({ settleAt: 1 }, moving).pass, true);
  assert.equal(playbackVerdict({ settleAt: 1 }, moving, { installed: true }).pass, false);
  assert.equal(playbackVerdict({ settleAt: 1 }, still).pass, false);
  assert.equal(playbackVerdict({ settleAt: 1 }, moving.map(s => ({ ...s, hash: s.ms >= 1000 ? 'rest' : s.hash }))).pass, true);
});
test('response probes include fixture times and early burst frames', () => {
  assert.deepEqual(responseTimes({ fixture: { times: [0, 0.3, 1.2] }, poster: { t: 0.65 }, settleAt: 4.5 }), [0, 0.12, 0.18, 0.3, 0.65, 1.2]);
});
test('flash detection covers dark effects and both extremes on light effects', () => {
  assert.equal(flashVerdict(0.1, [{ ms: 100, luminance: 0.9 }]).pass, false);
  assert.equal(flashVerdict(0.7, [{ ms: 100, luminance: 0.99 }]).pass, false);
  assert.equal(flashVerdict(0.7, [{ ms: 100, luminance: 0.01 }]).pass, false);
  assert.equal(flashVerdict(1, [{ ms: 100, luminance: 1 }]).pass, true);
});
test('live result preserves frozen fields, fails summary, and recovers on a later success', () => {
  const parity = { frames: [{ variant: 'base', headline: 100 }], summary: { minHeadline: 100, pass: true, passLine: 95 }, variants: { wrong: { fails: true } } };
  assert.equal(withLive({ frames: [], summary: { pass: false } }, { pass: true }).summary.pass, false);
  const failed = withLive(parity, { pass: false });
  assert.equal(failed.summary.pass, false);
  assert.deepEqual(failed.frames, parity.frames); assert.deepEqual(failed.variants, parity.variants);
  assert.equal(withLive(failed, { pass: true }).summary.pass, true);
  const live = { date: '2026-10-14', pass: false, checks: { plays: { pass: false, detail: 'dead' } } };
  const md = appendLive('# Frozen\n', live);
  assert.equal(appendLive(md, live), md);
  assert.match(appendLive(md + '\n## Extra frozen detail\nkeep this\n', live), /Extra frozen detail\nkeep this/);
});
test('the live check assembles its item with the registry builder, into a temporary folder, never registry/', () => {
  const folder = mkdtempSync(join(tmpdir(), 'isomer-registry-build-'));
  try {
    mkdirSync(join(folder, 'registry'));
    writeFileSync(join(folder, 'registry/build.mjs'), `import { writeFileSync } from 'node:fs'; import { join } from 'node:path';
      const a = process.argv, only = a[a.indexOf('--only') + 1], out = a[a.indexOf('--out') + 1];
      writeFileSync(join(out, only + '.json'), JSON.stringify({ name: only, assembled: true }));`);
    assert.deepEqual(readInstalledItem(folder, 'x'), { name: 'x', assembled: true });
    assert.ok(!existsSync(join(folder, 'registry/x.json')), 'nothing written to registry/');
    assert.ok(!existsSync(join(folder, 'effects/x/parity.json')), 'no parity record made up');
    writeFileSync(join(folder, 'registry/build.mjs'), '');
    assert.throws(() => readInstalledItem(folder, 'x'), /registry build did not produce x/);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
test('installed files cannot escape the temporary installation', () => {
  const folder = mkdtempSync(join(tmpdir(), 'isomer-live-test-'));
  try {
    assert.throws(() => writeInstalled({ files: [{ path: '../escape.js', content: '' }] }, folder, 'x', {}), /unsafe/);
    writeInstalled({ files: [{ path: 'isomer/x.js', content: 'export const mount = () => () => {}' }] }, folder, 'x', {});
    assert.match(readFileSync(join(folder, 'index.html'), 'utf8'), /\.\/isomer\/x.js/);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
test('browser live fixtures catch a dead canvas, startup white flash, errors, and real pointer response', { timeout: 180000 }, async t => {
  const server = await serve(fileURLToPath(new URL('fixtures/', import.meta.url)));
  const browser = await chromium.launch({ args: SWIFTSHADER_FLAGS });
  const run = (mode, spec = {}) => checkPage({ browser, url: `${server.url}/live.html?mode=${mode}`, spec, posterLuminance: 21 / 255, artifacts: process.env.ISOMER_LIVE_TEST_ARTIFACTS && join(process.env.ISOMER_LIVE_TEST_ARTIFACTS, mode) });
  try {
    await t.test('animated canvas plays and stays clean', async () => {
      const r = await run('animate'); assert.equal(r.plays.pass, true, r.plays.detail); assert.equal(r.clean.pass, true, r.clean.detail); assert.equal(r.flash.pass, true);
    });
    await t.test('slow screenshot readback still observes three frames without excusing a dead clock', async () => {
      const slow = { newContext: async options => {
        const context = await browser.newContext(options), createPage = context.newPage.bind(context);
        context.newPage = async () => {
          const page = await createPage(), shot = page.screenshot.bind(page); let first = true;
          page.screenshot = async options => { if (first) { first = false; await new Promise(r => setTimeout(r, 3100)); } return shot(options); };
          return page;
        };
        return context;
      } };
      for (const mode of ['animate', 'static']) {
        const r = await checkPage({ browser: slow, url: `${server.url}/live.html?mode=${mode}`, spec: {}, installed: true });
        assert.equal(r.plays.pass, mode === 'animate', r.plays.detail); assert.match(r.plays.detail, /3 samples/);
      }
    });
    await t.test('dead canvas fails plays', async () => { const r = await run('static'); assert.equal(r.plays.pass, false); });
    await t.test('an animated DOM overlay cannot prove a stopped canvas plays', async () => {
      const r = await run('overlay'); assert.equal(r.plays.pass, false, r.plays.detail);
    });
    await t.test('white flash in the first second fails', async () => { const r = await run('flash'); assert.equal(r.flash.pass, false, r.flash.detail); });
    await t.test('pointer-driven canvas stays still without input and responds', async () => {
      const r = await run('inputs', { redraw: 'inputs', inputs: ['time', 'size', { name: 'px' }] });
      assert.equal(r.plays.pass, true, r.plays.detail); assert.equal(r.responds.pass, true, r.responds.detail);
    });
    await t.test('a demo that finishes, like a loading skeleton, is probed for input on a fresh page', async () => {
      const r = await run('skeleton', { inputs: ['time', 'size', { name: 'px' }] });
      assert.equal(r.responds.pass, true, r.responds.detail);
    });
    await t.test('press checks both event directions and rejects a clock that ignores press', async () => {
      const r = await run('gl-press', { inputs: ['pressure'] }); assert.equal(r.responds.pass, true, r.responds.detail);
      const ignored = await run('gl-animate', { inputs: ['pressure'] }); assert.equal(ignored.responds.pass, false, ignored.responds.detail);
    });
    await t.test('an on input clicks its toggle even when the spec also declares a press event', async () => {
      const r = await run('toggle', { inputs: [{ name: 'on' }], live: { event: { trigger: 'press', state: 'on' } } });
      assert.equal(r.responds.pass, true, r.responds.detail);
    });
    await t.test('an elapsed input is probed in its fixture context as well as at rest', async () => {
      const r = await run('coupled', { inputs: [{ name: 'moveT', default: 4 }], fixture: { variants: [{ name: 'fresh', knobs: { tiltX: 0.65, moveT: 0 } }] } });
      assert.equal(r.responds.pass, true, r.responds.detail); assert.match(r.responds.detail, /fixture fresh/);
    });
    await t.test('unbound burst origins are probed in their fixture time window', async () => {
      const r = await run('burst', { inputs: [{ name: 'px', default: 0.5 }, { name: 'py', default: 0.34 }], fixture: { times: [0, 0.65, 4.5] }, poster: { t: 4.5 }, live: { event: { trigger: 'press' } } });
      assert.equal(r.responds.pass, true, r.responds.detail); assert.match(r.responds.detail, /at t=0.65/);
    });
    await t.test('event state and from-value inputs are probed before their spring settles', async () => {
      const r = await run('springstate', { poster: { t: 2.5 }, inputs: [{ name: 'progress', default: 0.68 }, { name: 'fromProgress', default: 0.12 }], live: { event: { trigger: 'press', state: 'progress', from: 'fromProgress' } } });
      assert.equal(r.responds.pass, true, r.responds.detail); assert.match(r.responds.detail, /fromProgress: pixels change at t=0/);
    });
    await t.test('a baked image input changes pixels and restores its original asset', async () => {
      const folder = mkdtempSync(join(tmpdir(), 'isomer-image-browser-')); let images;
      try {
        const { PNG } = createRequire(new URL('../score/package.json', import.meta.url))('pngjs');
        const png = new PNG({ width: 8, height: 8 });
        for (let i = 0; i < png.data.length; i += 4) { png.data[i] = 180; png.data[i + 1] = 20; png.data[i + 2] = 20; png.data[i + 3] = 255; }
        writeFileSync(join(folder, 'image.png'), PNG.sync.write(png)); mkdirSync(join(folder, 'web'));
        writeFileSync(join(folder, 'web/image-runtime.js'), readFileSync(new URL('fixtures/image-runtime.js', import.meta.url)));
        writeFileSync(join(folder, 'web/index.html'), `<!doctype html><style>html,body{margin:0;background:#151515}canvas{width:100vw;height:100vh;display:block}</style><canvas id="c" width="402" height="874"></canvas><script type="module">
          import { mount, IMAGE, loadImage } from './image-runtime.js'; const c=document.querySelector('canvas');
          const render = mount(c); render.image(await loadImage('../image.png'));
          window.__isomer = { render: (t,k) => render(t,k) }; render(0); document.title='ready';
        </script>`);
        images = await serve(folder);
        const r = await checkPage({ browser, url: images.url + '/web/index.html', spec: { redraw: 'inputs', inputs: ['image'], text: { string: 'baked' } }, posterLuminance: 0.2 });
        assert.equal(r.responds.pass, true, r.responds.detail); assert.match(r.responds.detail, /original asset restored/); assert.equal(r.clean.pass, true, r.clean.detail);
      } finally { if (images) await images.close(); rmSync(folder, { recursive: true, force: true }); }
    });
    await t.test('numeric tilt probes change each axis without racing the browser clock', async () => {
      const r = await run('numeric', { inputs: [{ name: 'tiltX', default: 0 }, { name: 'tiltY', default: 0 }] });
      assert.equal(r.responds.pass, true, r.responds.detail);
    });
    await t.test('time changes cannot stand in for pointer input', async () => {
      // This shader keeps ticking but ignores pointer input. Its time is held fixed for the probe.
      const r = await run('gl-animate', { inputs: ['pointer'] }); assert.equal(r.responds.pass, false);
    });
    await t.test('conditional clock stays still off and animates on', async () => {
      for (const clockOn of [false, true]) {
        const url = new URL(`${server.url}/live.html?mode=conditional`);
        url.searchParams.set('knobs', JSON.stringify({ enabled: clockOn ? 1 : 0 }));
        const r = await checkPage({ browser, url: url.href, spec: { redraw: { clockWhile: 'enabled' } }, clockOn, posterLuminance: 21 / 255 });
        assert.equal(r.plays.pass, true, r.plays.detail);
      }
    });
    await t.test('attract pages may replay while installed one-shots must settle', async () => {
      const spec = { settleAt: 1.2 };
      const attract = await run('animate', spec); assert.equal(attract.plays.pass, true, attract.plays.detail);
      const settled = await checkPage({ browser, url: `${server.url}/live.html?mode=oneshot`, spec, installed: true });
      assert.equal(settled.plays.pass, true, settled.plays.detail);
      const replaying = await checkPage({ browser, url: `${server.url}/live.html?mode=animate`, spec, installed: true });
      assert.equal(replaying.plays.pass, false, replaying.plays.detail);
    });
    await t.test('isolated installation plays and missing shipped imports fail', async () => {
      const folder = mkdtempSync(join(tmpdir(), 'isomer-installed-browser-'));
      let installation;
      try {
        const fixture = fileURLToPath(new URL('fixtures/', import.meta.url));
        const item = { files: ['installed.js', 'shade.js'].map(name => ({ path: `isomer/${name}`, content: readFileSync(join(fixture, name), 'utf8') })) };
        writeInstalled(item, folder, 'installed', {});
        installation = await serve(folder);
        const r = await checkPage({ browser, url: installation.url + '/index.html', spec: {}, installed: true });
        assert.equal(r.plays.pass, true, r.plays.detail); assert.equal(r.clean.pass, true, r.clean.detail);
        rmSync(join(folder, 'isomer/shade.js'));
        const broken = await checkPage({ browser, url: installation.url + '/index.html', spec: {}, installed: true });
        assert.equal(broken.plays.pass, false); assert.equal(broken.clean.pass, false); assert.match(broken.clean.detail, /HTTP 404/);
      } finally { if (installation) await installation.close(); rmSync(folder, { recursive: true, force: true }); }
    });
    await t.test('installed input policies prove stillness and input response; live sensors can rest', async () => {
      const folder = mkdtempSync(join(tmpdir(), 'isomer-installed-input-'));
      let installation;
      try {
        const content = `export const DEFAULTS = { tiltX: 0, drift: 0 }; export function mount(canvas) { const ctx=canvas.getContext('2d'); return (t,k={})=>{ctx.fillStyle='rgb('+Math.round(80+(k.tiltX||0)*60)+',21,21)';ctx.fillRect(0,0,canvas.width,canvas.height);}; }`;
        installation = await serve(folder);
        for (const spec of [
          { redraw: 'inputs', inputs: [{ name: 'tiltX', default: 0 }] },
          { redraw: { clockWhile: 'drift' }, knobs: { drift: { default: 0 }, tiltX: { default: 0, min: -1, max: 1 } }, inputs: ['time', 'size'] },
          { live: { inputs: { tiltX: 'tilt.x' } }, inputs: [{ name: 'tiltX', default: 0 }] },
        ]) {
          writeInstalled({ files: [{ path: 'isomer/static.js', content }] }, folder, 'static', spec);
          const r = await checkPage({ browser, url: installation.url + '/index.html', spec, installed: true, clockOn: typeof spec.redraw === 'object' ? false : undefined });
          assert.equal(r.plays.pass, true, r.plays.detail); assert.match(r.plays.detail, /input: tiltX: pixels change/);
        }
        const spec = { redraw: 'inputs', inputs: [{ name: 'tiltX', default: 0 }] };
        writeInstalled({ files: [{ path: 'isomer/static.js', content: content.replace('(k.tiltX||0)*60', '0') }] }, folder, 'static', spec);
        const dead = await checkPage({ browser, url: installation.url + '/index.html', spec, installed: true });
        assert.equal(dead.plays.pass, false); assert.match(dead.plays.detail, /unchanged/);
      } finally { if (installation) await installation.close(); rmSync(folder, { recursive: true, force: true }); }
    });
    await t.test('context exhaustion warnings and a lost context fail clean', async () => {
      const warning = await run('warning'); assert.equal(warning.clean.pass, false); assert.match(warning.clean.detail, /Too many active WebGL contexts/);
      const lost = await run('gl-lost'); assert.equal(lost.clean.pass, false); assert.match(lost.clean.detail, /isContextLost/);
    });
    await t.test('page, console and failed request errors fail clean', async () => {
      const r = await run('error'); assert.equal(r.clean.pass, false); assert.match(r.clean.detail, /fixture console failure/); assert.match(r.clean.detail, /fixture page failure/); assert.match(r.clean.detail, /HTTP 404/);
    });
  } finally { await browser.close(); await server.close(); }
});
