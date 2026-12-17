import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { build } from '../../compiler/src/build.mjs';
import { validateSpec } from '../../compiler/src/spec.mjs';
import { emitDomRuntime } from '../../compiler/src/emit-dom.mjs';
import { checkPage, serve, runLive, runKnobs, instrumentation, SWIFTSHADER_FLAGS } from '../live/runner.mjs';
import { waitForScene, advanceScene, sceneScroll, restoreSceneScroll } from '../live/scene.mjs';
import { writeInstalled } from '../live/installed.mjs';
const { chromium } = createRequire(new URL('../web/package.json', import.meta.url))('playwright');
const { parse, stringify } = createRequire(new URL('../../compiler/package.json', import.meta.url))('yaml');
const fixture = new URL('../../compiler/test/fixtures/hangingText.yaml', import.meta.url);

test('DOM live checks measure the scene, wait for fonts, drive bursts and check knob endpoints', { timeout: 180000 }, async t => {
  const folder = mkdtempSync(join(tmpdir(), 'isomer-dom-live-'));
  const spec = parse(readFileSync(fixture, 'utf8'));
  spec.platforms.web.background = '#111815';
  spec.knobs.influence = { type: 'float', default: 1, min: 0.2, max: 2 };
  spec.knobs.ignored = { type: 'float', default: 1, min: 0, max: 2 };
  spec.animations.angle[0].initialVelocity = 'kick * 0.3 * influence';
  const files = build(fixture.pathname).files.filter(f => f.path.includes('/web/'));
  const put = (path, content) => { const full = join(folder, path); mkdirSync(dirname(full), { recursive: true }); writeFileSync(full, content); };
  for (const file of files) put(file.path, file.content);
  const runtime = emitDomRuntime(validateSpec(spec));
  put('effects/hangingText/web/hangingText.js', runtime.replace('const angle = hangingTextAngle(t, k, initial.angle);', "const angle = new URLSearchParams(location.search).has('dead') ? { value: 0 } : hangingTextAngle(t, k, initial.angle);"));
  put('effects/hangingText/web/index.html', `<!doctype html><style>html,body{margin:0;height:100%;background:#111815}#root{position:relative;width:100%;height:100%;overflow:hidden}#label{position:absolute;left:20px;top:20px;background:red;width:80px;height:40px}</style><div id="root"><span id="label">DEMO</span></div>
<script type="module">
import { mount } from './hangingText.js';
const q = new URLSearchParams(location.search);
if (!q.has('raw') && !q.has('demo') && !q.has('t')) throw new Error('runtime must use the raw route');
if (q.has('nested')) {
  const scroller = document.createElement('div');scroller.style.cssText='overflow-y:auto;height:874px';
  document.body.append(scroller);scroller.append(document.querySelector('#root'));
}
const root=document.querySelector('#root'), render=mount(root);
document.title='ready'; // A stale title cannot replace font-ready scene detection.
await render.ready;
const knobs=JSON.parse(q.get('knobs') || '{}');
window.__isomer={render:(t,k=knobs)=>render(t,k)};
window.kicks=[];
if(q.has('t')) render(Number(q.get('t')),knobs);
else {
  const player=window.__isomer.player=render.play({knobs,onKick:amount=>window.kicks.push(amount)});
  if(q.has('ignore')) player.kick=()=>false;
  let x=0;const label=()=>{document.querySelector('#label').style.transform='translateX('+ (++x%200)+'px)';requestAnimationFrame(label)};label();
  if(q.has('flash')){document.body.style.background='#ffffff';setTimeout(()=>document.body.style.background='#111815',900)}
  if(q.has('error'))console.error('DOM fixture error');
  addEventListener('pagehide',()=>{player.dispose();render.dispose()},{once:true});
}
</script>`);
  put('specs/hangingText.yaml', stringify(spec));
  put('registry/hangingText.json', JSON.stringify({ files: files.filter(f => f.path.endsWith('.js')).map(f => ({ path: `isomer/${f.path.split('/').pop()}`, content: f.path.endsWith('/hangingText.js') ? runtime : f.content })) }));
  // the live check assembles its item with the registry builder (--only <name> --out <dir>); this one hands over the item above
  put('registry/build.mjs', `import { copyFileSync } from 'node:fs'; import { join } from 'node:path';
const a = process.argv, only = a[a.indexOf('--only') + 1], out = a[a.indexOf('--out') + 1];
copyFileSync(join('registry', only + '.json'), join(out, only + '.json'));`);
  const server = await serve(folder, { dom: true });
  const browser = await chromium.launch({ args: SWIFTSHADER_FLAGS });
  const base = `${server.url}/effects/hangingText/web/index.html`;
  const run = (query = '', extra = {}) => checkPage({ browser, url: base + '?raw' + query, spec, posterLuminance: 0.1, ...extra });
  try {
    await t.test('moving shapes pass plays, inputs, flash and clean', async () => {
      const r = await run();
      for (const key of ['plays', 'responds', 'flash', 'clean']) assert.equal(r[key].pass, true, `${key}: ${r[key].detail}`);
      assert.match(r.responds.detail, /two scroll bursts/);
      assert.match(r.responds.detail, /kick: pixels change at t=/);
    });
    await t.test('a dead scene fails motion and inputs even with an animated label in its root', async () => {
      const r = await run('&dead');
      assert.equal(r.plays.pass, false, r.plays.detail);
      assert.equal(r.responds.pass, false, r.responds.detail);
      assert.equal(r.clean.pass, true, r.clean.detail);
    });
    await t.test('ordinary animation cannot pass an ignored live kick', async () => {
      const r = await run('&ignore');
      assert.equal(r.plays.pass, true, r.plays.detail);
      assert.equal(r.responds.pass, false, r.responds.detail);
      assert.match(r.responds.detail, /scene ignored live kick/);
    });
    await t.test('DOM startup flashes and console failures remain failures', async () => {
      const r = await run('&flash&error');
      assert.equal(r.flash.pass, false, r.flash.detail);
      assert.equal(r.clean.pass, false, r.clean.detail);
      assert.match(r.clean.detail, /DOM fixture error/);
    });
    await t.test('font readiness and the first rendered frame are required despite a ready title', async () => {
      const page = await browser.newPage();
      try {
        await page.addInitScript(instrumentation, { dom: true });
        await page.addInitScript(() => {
          const load = FontFace.prototype.load;
          FontFace.prototype.load = function () { return new Promise(resolve => { window.releaseFont = () => load.call(this).then(resolve); }); };
        });
        await page.goto(base + '?raw');
        await page.waitForFunction(() => window.releaseFont);
        assert.equal(await page.title(), 'ready');
        assert.deepEqual(await page.locator('#root').evaluate(root => root.__isomerScene), { ready: false, frames: 0 });
        let ready = false;
        const waiting = waitForScene(page).then(() => { ready = true; });
        await page.waitForTimeout(150);
        assert.equal(ready, false);
        await page.evaluate(() => window.releaseFont());
        await waiting;
        assert.equal(await page.evaluate(() => document.fonts.check('600 48px "Mona Sans"')), true);
      } finally { await page.close(); }
    });
    await t.test('page and nearest-ancestor scrolling deliver one impulse per burst and rearm after idle', async () => {
      for (const nested of [false, true]) {
        const page = await browser.newPage();
        try {
          await page.addInitScript(instrumentation, { dom: true });
          await page.goto(base + '?raw' + (nested ? '&nested' : ''));
          await waitForScene(page);
          await advanceScene(page);
          await sceneScroll(page, 24); await advanceScene(page, 16); await sceneScroll(page, 24);
          assert.equal(await page.evaluate(() => window.kicks.length), 1);
          await advanceScene(page, 140); await sceneScroll(page, 24);
          assert.equal(await page.evaluate(() => window.kicks.length), 2);
          await restoreSceneScroll(page);
        } finally { await page.close(); }
      }
    });
    await t.test('DOM knob endpoints include fixed-time kick and retry dead-at-rest knobs under driven inputs', async () => {
      const atRest = structuredClone(spec); atRest.knobs.kick.default = 0;
      const r = await runKnobs('hangingText', { browser, url: base + '?t=0.25', spec: atRest });
      assert.equal(r.pass, false);
      assert.deepEqual(r.dead, ['ignored']);
      for (const name of ['kick', 'fontSize', 'influence']) {
        assert.equal(r.knobs[name].pass, true, name);
        assert.ok(r.knobs[name].endpoints.every(e => e.changed), name);
      }
      assert.ok(r.knobs.influence.endpoints.every(e => e.driven?.kick), 'influence is checked while kick is driven');
    });
    await t.test('fixed-time scenes ignore clock and scroll while accepting an explicit kick knob', async () => {
      const page = await browser.newPage();
      try {
        await page.addInitScript(instrumentation, { dom: true });
        await page.goto(base + '?t=0.25'); await waitForScene(page);
        const frame = () => page.locator('#root > div:last-child').getAttribute('style');
        const before = await frame();
        await sceneScroll(page, 24); await advanceScene(page, 400);
        assert.equal(await frame(), before);
        await page.evaluate(() => window.__isomer.render(0.25, { kick: -360 }));
        assert.notEqual(await frame(), before);
        await restoreSceneScroll(page);
      } finally { await page.close(); }
    });
    await t.test('installed DOM hosts retain input-only, conditional and settling clock policies', async () => {
      const plain = structuredClone(spec); delete plain.live;
      plain.inputs = ['time'];
      plain.knobs.on = { type: 'float', default: 0, min: 0, max: 1 };
      const source = emitDomRuntime(validateSpec(plain));
      const item = { files: files.filter(f => f.path.endsWith('.js')).map(f => ({ path: `isomer/${f.path.split('/').pop()}`, content: f.path.endsWith('/hangingText.js') ? source : f.content })) };
      for (const [redraw, clockOn, settleAt] of [['inputs'], [{ clockWhile: 'on' }, false], [{ clockWhile: 'on' }, true], [undefined, undefined, 0.4]]) {
        const policy = { ...plain, redraw, settleAt };
        const install = join(folder, 'clock'); writeInstalled(item, install, 'hangingText', policy);
        const query = clockOn === undefined ? '' : '?knobs=' + encodeURIComponent(JSON.stringify({ on: Number(clockOn) }));
        const r = await checkPage({ browser, url: server.url + '/clock/index.html' + query, spec: policy, clockOn, installed: true });
        assert.equal(r.plays.pass, true, r.plays.detail); assert.equal(r.clean.pass, true, r.clean.detail);
      }
    });
    await t.test('installed DOM assets are self-contained and missing runtime assets fail clean', async () => {
      const install = join(folder, 'installed');
      writeInstalled(JSON.parse(readFileSync(join(folder, 'registry/hangingText.json'))), install, 'hangingText', spec);
      const r = await checkPage({ browser, url: server.url + '/installed/index.html', spec, installed: true });
      assert.equal(r.plays.pass, true, r.plays.detail); assert.equal(r.clean.pass, true, r.clean.detail);
      rmSync(join(install, 'isomer/scene-font.js'));
      const broken = await checkPage({ browser, url: server.url + '/installed/index.html', spec, installed: true });
      assert.equal(broken.plays.pass, false); assert.equal(broken.clean.pass, false);
      assert.match(broken.clean.detail, /HTTP 404/);
    });
    await t.test('the complete runner selects raw runtime and demo routes independently', async () => {
      const live = await runLive('hangingText', { repo: folder });
      assert.equal(live.checks.plays.pass, true, live.checks.plays.detail);
      assert.equal(live.checks.responds.pass, true, live.checks.responds.detail);
      assert.equal(live.checks.installed.pass, true, live.checks.installed.detail);
      assert.equal(live.checks.clean.pass, true, live.checks.clean.detail);
      assert.equal(live.checks.knobs.pass, false, 'the unused knob is still rejected');
    });
  } finally { await browser.close(); await server.close(); rmSync(folder, { recursive: true, force: true }); }
});
