// The load probe counts a block that is still going on when the measurement stops (an older probe
// dropped any interval that crossed its 6-second cutoff, and reported a 300 ms freeze at 5.85 s as 5.6 ms).
// Headless Chromium, software rendering is enough: this is about the bookkeeping, not the speed.
//   node --test packages/react/test/hardware/probe.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const { PROBE, STOP } = await import(process.env.PROBE_MODULE ?? './probe.mjs');

test('a 300 ms block that crosses the stop is counted whole, in the heartbeat and in the frames', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.addInitScript(PROBE);
    await page.goto('data:text/html,<!doctype html><title>probe</title><p>probe');
    // the block starts 150 ms before the stop and goes on 150 ms after it
    await page.evaluate(() => new Promise((ok) => setTimeout(() => { setTimeout(() => { const s = performance.now(); while (performance.now() - s < 300) {} }, 0); ok(); }, 5850)));
    await page.waitForTimeout(150);
    const m = await page.evaluate(STOP); // runs once the block is over
    const longest = (xs) => Math.max(...xs.map(([, ms]) => ms));
    // Well short of 300 so nothing hangs on a few milliseconds of scheduling; the old probe saw 6 ms and 17 ms.
    assert.ok(longest(m.beats) >= 200, `heartbeat counts the block (${longest(m.beats).toFixed(1)} ms)`);
    assert.ok(longest(m.frames) >= 200, `frames count the block (${longest(m.frames).toFixed(1)} ms)`);
    // and nothing before it is lost: the heartbeat covers the whole time since the page opened
    const covered = m.beats.reduce((a, [, ms]) => a + ms, 0);
    assert.ok(covered >= 6000, `the heartbeat covers the whole time (${covered.toFixed(0)} ms)`);
  } finally { await browser.close(); }
});
