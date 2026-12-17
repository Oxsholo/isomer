// Capture an effect at fixed times. node capture.mjs <effect> <t1,t2,...> <outdir> [knobsJSON] [WxH] [dpr]
import { chromium, webkit } from 'playwright';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, extname } from 'node:path';
const [effect, tlist, out, knobsJson = '{}', size = '402x874', dprS = '3'] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number); const dpr = Number(dprS);
mkdirSync(out, { recursive: true });
const gpu = process.env.ISOMER_GPU === '1';
const browser = await (process.env.ISOMER_BROWSER === 'webkit' ? webkit : chromium).launch({ headless: !gpu, args: gpu ? [] : ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
const page = await ctx.newPage();
page.on('pageerror', e => { console.error('pageerror', e.message); process.exitCode = 1; });
page.on('console', m => { if (m.type() === 'error') console.error('console', m.text()); });
// ES modules do not load over file://, so serve effects/ on a loopback port
const root = fileURLToPath(new URL('../../../effects/', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const server = createServer((req, res) => {
  const f = join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/${effect}/web/index.html?t=0&knobs=${encodeURIComponent(knobsJson)}`;
await page.goto(url);
await page.waitForFunction(() => document.title === 'ready');
// what drew these frames, for the parity record: the browser, and the WebGL renderer it reports
const renderer = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2'); const e = gl?.getExtension('WEBGL_debug_renderer_info');
  return gl ? (e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : 'no WebGL2';
});
writeFileSync(`${out}/renderer.json`, JSON.stringify({ browser: `${process.env.ISOMER_BROWSER === 'webkit' ? 'WebKit' : 'Chromium'} ${browser.version()}`, gpu, renderer }) + '\n');
for (const t of tlist.split(',').map(Number)) {
  await page.evaluate(t => window.__isomer.render(t), t);
  await page.screenshot({ path: `${out}/web-${effect}-t${t}.png`, scale: 'device' });
  console.log(`${out}/web-${effect}-t${t}.png`);
}
await browser.close();
server.close();
