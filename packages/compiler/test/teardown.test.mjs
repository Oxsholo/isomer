// A page that still holds a request open kept server.close waiting forever when the server's hook ran before the
// browser's (scene-text-live hung for minutes this way). closeAtEnd closes the browser first, then the server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { closeAtEnd } from './teardown.mjs';

const { chromium } = createRequire(new URL('../../checker/web/package.json', import.meta.url))('playwright');

test('a page with a request still open: the test ends, browser closed first, then the server', { timeout: 60000 }, async (t) => {
  const order = [];
  const started = Date.now();
  await t.test('inner', async (tt) => {
    const server = createServer((req, res) => { if (req.url === '/') res.end('<script>fetch("/never")</script>'); /* /never is never answered */ });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    closeAtEnd.server(tt, server);
    server.on('close', () => order.push('server'));
    const browser = closeAtEnd.browser(tt, await chromium.launch());
    browser.on('disconnected', () => order.push('browser'));
    const page = await browser.newPage();
    const pending = new Promise((r) => server.on('request', (req) => { if (req.url === '/never') r(); }));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await pending;
  });
  assert.deepEqual(order, ['browser', 'server']);
  assert.ok(Date.now() - started < 30000, `teardown took ${Date.now() - started} ms`);
});
