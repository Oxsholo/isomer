import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { checkKnobs, hue120 } from '../../checker/live/knobs.mjs';
import { SWIFTSHADER_FLAGS, instrumentation } from '../../checker/live/runner.mjs';
const { chromium } = createRequire(new URL('../../checker/web/package.json', import.meta.url))('playwright');

test('knob pixels require both endpoints, keep other knobs default, and detect dead colours', async () => {
  assert.equal(hue120('#FF0000'), '#00FF00');
  const browser = await chromium.launch({ args: SWIFTSHADER_FLAGS });
  try {
    const page = await browser.newPage({ viewport: { width: 64, height: 64 } });
    await page.addInitScript(instrumentation);
    await page.goto('data:text/html,<canvas width="64" height="64"></canvas>');
    await page.evaluate(() => {
      const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
      window.__isomer = { render(t, k) {
        ctx.fillStyle = k.tint; ctx.fillRect(0, 0, 64, 64);
        ctx.fillStyle = `rgb(${Math.round(40 + k.gain * 100 + (t === 0.3 ? k.speed * 10 : 0) + Math.max(0, k.oneSided - 0.5) * 60)},0,0)`;
        ctx.fillRect(0, 0, 32, 64);
      } };
    });
    const spec = { poster: { t: 2 }, fixture: { times: [0.3] }, knobs: {
      gain: { type: 'float', default: 0, min: 0, max: 1 },
      speed: { type: 'float', default: 1, min: 0, max: 2 },
      oneSided: { type: 'float', default: 0.5, min: 0, max: 1 },
      unused: { type: 'float', default: 0, min: -1, max: 1 },
      tint: { type: 'color', default: '#FF0000' },
      grey: { type: 'color', default: '#888888' },
    } };
    const result = await checkKnobs(page, spec, () => page.evaluate(() => document.querySelector('canvas').toDataURL()));
    assert.equal(result.pass, false);
    assert.equal(result.knobs.gain.pass, true);
    assert.equal(result.knobs.speed.pass, true);
    assert.equal(result.knobs.speed.endpoints[0].t, 0.3);
    assert.equal(result.knobs.oneSided.pass, false);
    assert.equal(result.knobs.oneSided.dead, false);
    assert.equal(result.knobs.tint.pass, true);
    assert.deepEqual(result.dead, ['unused', 'grey']);
    assert.match(result.detail, /oneSided: pixels unchanged at min/);
    assert.match(result.detail, /unused: pixels unchanged everywhere/);
  } finally { await browser.close(); }
});
