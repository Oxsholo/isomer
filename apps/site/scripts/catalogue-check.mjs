// Run against an export on loopback. Requires ffmpeg for reload recordings.
// node scripts/catalogue-check.mjs http://127.0.0.1:8080 [output directory]
// ONLY=input|reload|concurrent   BROWSERS=webkit,chromium   WIDTHS=390,1440   REPEAT=n (the concurrent case, n times)
import assert from 'node:assert/strict';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { bandCells, catalogueFrames } from './reload-frames.mjs';
import { reloadVerdict } from './reload-verdict.mjs';

const pw = createRequire(new URL('../../../packages/checker/web/package.json', import.meta.url))('playwright');
const url = new URL('/effects', process.argv[2]).href;
const root = process.argv[3] || 'scripts/shots/catalogue';
mkdirSync(root, { recursive: true });
let passed = 0, failed = 0;

async function reload(browser, viewport, label, concurrent = false) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, recordVideo: { dir: root, size: viewport } });
  // Each page load paints a small square of its own shade in the top-left corner, outside the measured band
  // (reload-frames.mjs LOADS), so the film itself shows which load is on screen, frame by frame. A style sheet adopted
  // by the document, so the page's own markup is untouched.
  await ctx.addInitScript(() => {
    const n = Number(sessionStorage.getItem('isomer-check-load') || 0) + 1;
    sessionStorage.setItem('isomer-check-load', String(n));
    const level = [80, 150, 220][Math.min(n, 3) - 1], sheet = new CSSStyleSheet();
    sheet.replaceSync(`html::after{content:"";position:fixed;left:0;top:0;width:32px;height:32px;z-index:2147483647;pointer-events:none;background:rgb(${level},${level},${level})}`);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  });
  const page = await ctx.newPage();
  // The recording starts with the page; Playwright films 25 frames a second. Where the departure falls, in frames.
  const t0 = Date.now();
  let y, leave = Infinity;
  try {
    await page.goto(url);
    await page.mouse.move(1, 1);
    await page.evaluate(() => scrollTo(0, 675));
    await page.waitForTimeout(3500);
    assert.equal(await page.evaluate(() => scrollY), 675);
    if (concurrent) {
      // The stale surface appeared on a second reload, while leaving a
      // restored page. Start navigation before waiting for the wheel.
      await page.reload();
      await page.waitForTimeout(3500);
      assert.equal(await page.evaluate(() => scrollY), 675);
      leave = Math.round((Date.now() - t0) / 40);
      await Promise.all([page.mouse.wheel(0, 700), page.reload({ waitUntil: 'commit' })]);
    } else {
      // Chromium acknowledges wheel dispatch before it applies the delta.
      // Reload on the first observed scroll, without a settling delay. Keep
      // WebKit's wheel and reload back to back to exercise the original race.
      await page.mouse.wheel(0, 700);
      if (browser.browserType().name() === 'chromium') {
        await page.waitForFunction(() => scrollY === 1375, null, { timeout: 1500 });
      }
      await page.reload({ waitUntil: 'commit' });
    }
    await page.waitForLoadState('load');
    await page.waitForTimeout(1500);
    y = await page.evaluate(() => scrollY);
    // A still of the settled page: the cards the row it restored to must show.
    await page.screenshot({ path: join(root, label + '-row.png') });
  } finally { await ctx.close(); }
  const video = join(root, label + '.webm');
  renameSync(await page.video().path(), video);
  // Skip only the initial navigation and entrance (2 s at Playwright's 25 fps).
  // At least 1.5 s at the old row precedes the wheel and immediate reload.
  const frames = catalogueFrames(video, 50, Infinity, { loads: true }), row = bandCells(join(root, label + '-row.png'));
  // The restored page: the first frame showing the last load's square.
  const restored = frames.find((f) => f.load === frames.at(-1).load)?.frame ?? null;
  writeFileSync(join(root, label + '.json'), JSON.stringify({ y, leave: Number.isFinite(leave) ? leave : null, restored, row, frames }));
  // The verdict, and the one known shape it notes: scripts/reload-verdict.mjs (its fixed cases: reload-verdict.test.mjs).
  return reloadVerdict({ frames, y, concurrent, leave, restored, row });
}

function orders(rest, prefix = '') {
  return [prefix, ...[...rest].flatMap((c) => orders(rest.replace(c, ''), prefix + c))];
}

async function inputs(browser, viewport, engine, label, order) {
  const record = order === 'page' || order === 'enter';
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true,
    ...(record ? { recordVideo: { dir: root, size: viewport } } : {}) });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  const tab = (back = false) => p.keyboard.press((engine === 'webkit' ? 'Alt+' : '') + (back ? 'Shift+' : '') + 'Tab');
  const link = (name) => p.locator('[data-card=' + name + ']');
  const active = () => p.locator('[data-card][data-live=true]').evaluateAll((cs) => cs.map((c) => c.dataset.card));
  const focus = async (name, back = false) => {
    for (let i = 0; i < 5; i++) {
      await tab(back);
      if (await link(name).evaluate((c) => c === document.activeElement)) break;
    }
    await p.waitForTimeout(150);
    assert.ok(await link(name).evaluate((c) => c === document.activeElement &&
      c.getBoundingClientRect().top >= document.querySelector('.filters').getBoundingClientRect().bottom &&
      c.getBoundingClientRect().bottom <= innerHeight), name + ' focus or occlusion');
    assert.deepEqual(await active(), [name]);
  };
  const first = async (name, point) => {
    if (point) await p.touchscreen.tap(...point);
    else await link(name).locator('.preview').tap();
    await p.waitForTimeout(150);
    assert.equal(p.url(), url, 'first tap opened ' + name);
    assert.deepEqual(await active(), [name]);
  };
  try {
    await p.goto(url);
    await p.locator('[data-card=ember].shown').waitFor();
    let target = 'shallows';
    if (['page', 'echo', 'wheel'].includes(order)) {
      const xy = viewport.width === 390 ? [195, 420] : [310, 385];
      await p.mouse.move(1, 1);
      await first('ember', xy);
      await link('ember').locator('.fxv[data-live]').waitFor();
      if (order !== 'wheel') await p.keyboard.press('PageDown');
      else await p.mouse.wheel(0, 700);
      await p.waitForTimeout(850);
      target = await p.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('[data-card]')?.dataset.card, xy);
      assert.ok(target && target !== 'ember');
      if (viewport.width === 390 && order === 'page' && engine === 'webkit') assert.equal(target, 'komorebi');
      if (order === 'echo') {
        // Safari may also report the parked mouse before WebKit's tap echo.
        await p.evaluate(([x, y]) => {
          for (const [clientX, clientY] of [[1, 1], [x, y]]) {
            document.elementFromPoint(clientX, clientY).dispatchEvent(new PointerEvent('pointermove',
              { bubbles: true, pointerType: 'mouse', clientX, clientY }));
          }
        }, xy);
        await p.waitForTimeout(150);
      }
      assert.deepEqual(await active(), [], 'parked pointer played a card');
      await first(target, xy);
    } else if (order === 'enter') {
      await first('ember');
      await first('shallows');
      await focus('ember', true);
      await p.keyboard.press('Enter');
      await p.waitForURL(url + '/ember');
      return 'Enter opened Ember';
    } else if (order === 'click') {
      await p.mouse.move(1, 1);
      await link('ember').locator('.preview').hover();
      await link('ember').locator('.fxv[data-live]').waitFor();
      await link('ember').locator('.preview').click();
      await p.waitForURL(url + '/ember');
      return 'mouse opened Ember';
    } else if (order === 'parked') {
      await p.mouse.move(viewport.width / 2, 500);
      await p.waitForTimeout(2700);
      for (let i = 0; i < 40; i++) {
        await p.mouse.wheel(0, 180);
        await p.waitForTimeout(100);
        assert.deepEqual(await active(), []);
        assert.equal(await p.locator('[data-sheet]').count(), 0);
      }
      return '40 wheel steps';
    } else {
      for (const c of order) {
        if (c === 'T') await first('ember');
        if (c === 'M') {
          await p.mouse.move(1, 1);
          await link(target).locator('.preview').hover();
          assert.deepEqual(await active(), [target]);
        }
        if (c === 'K') {
          await link('ember').focus();
          await focus(target);
        }
        if (c === 'S') {
          await p.mouse.wheel(0, 56);
          await p.waitForTimeout(150);
        }
      }
      await first(target);
    }
    await link(target).locator('.fxv[data-live]').waitFor();
    await link(target).locator('.preview').tap();
    await p.waitForURL(url + '/' + target);
    return 'second tap opened ' + target;
  } finally {
    await ctx.close();
    if (record) renameSync(await p.video().path(), join(root, label + '.webm'));
  }
}

let noted = 0;
async function check(label, run) {
  try {
    const r = await run();
    if (r?.note) { console.log('NOTE', label, r.note); noted++; } else console.log('ok', label, r);
    passed++;
  }
  catch (e) { console.error('FAIL', label, e.message); failed++; }
}
for (const engine of (process.env.BROWSERS || 'webkit,chromium').split(',')) {
  const browser = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu'] } : {});
  try {
    for (const width of (process.env.WIDTHS || '390,1440').split(',').map(Number)) {
      const viewport = { width, height: width === 390 ? 844 : 900 };
      const id = engine + '-' + width + '-';
      if (process.env.ONLY !== 'input' && process.env.ONLY !== 'concurrent') for (let i = 1; i <= 8; i++) {
        const label = id + 'reload-' + i;
        await check(label, () => reload(browser, viewport, label));
      }
      if (process.env.ONLY !== 'input' && engine === 'chromium' && width === 390) {
        for (let i = 1, n = Number(process.env.REPEAT) || 1; i <= n; i++) {
          const label = id + 'concurrent' + (n > 1 ? '-' + i : '');
          await check(label, () => reload(browser, viewport, label, true));
        }
      }
      if (process.env.ONLY !== 'reload' && process.env.ONLY !== 'concurrent') for (const order of ['page', 'wheel', 'echo', 'enter', 'click', 'parked', ...orders('MTKS')]) {
        if (process.env.CASES && !process.env.CASES.split(',').includes(order)) continue;
        const label = id + (order || 'touch');
        await check(label, () => inputs(browser, viewport, engine, label, order));
      }
    }
  } finally { await browser.close(); }
}
console.log(passed + ' passed, ' + failed + ' failed' + (noted ? ', ' + noted + ' of them with the known note above' : ''));
process.exitCode = failed ? 1 : 0;
