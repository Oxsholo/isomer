import { readFile, readdir, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { root, chromium, launchOptions, argumentsFor, identifier } from './common.mjs';
import { shownScore } from '../checker/lib/proof.mjs';
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
try {
  const { options, positional } = argumentsFor({ variant: 'base', out: 'clips/sidebyside' }, ['no-crop']);
  if (positional.length !== 1) throw new Error('Usage: node packages/clips/sidebyside.mjs <name> [--variant base] [--out clips/sidebyside] [--no-crop]');
  const name = identifier(positional[0]), variant = identifier(options.variant);
  const effect = join(root, 'effects', name);
  // a score only where shownScore() gives one (lib/proof.mjs); otherwise the frames carry no score at all
  const parity = shownScore(root, name)?.record ?? null;
  const web = join(effect, 'captures/web'), ios = join(effect, 'captures/ios');
  const iosFiles = new Set(await readdir(ios));
  const prefix = `${name}-${variant}-t`;
  const files = (await readdir(web)).filter(f => f.startsWith(prefix) && f.endsWith('.png') && iosFiles.has(f)).sort((a, b) => Number(a.slice(prefix.length, -4)) - Number(b.slice(prefix.length, -4)));
  if (!files.length) throw new Error(`No matching web/iOS PNG pairs for ${name}/${variant}`);
  const out = resolve(root, options.out);
  await mkdir(out, { recursive: true });
  const top = options['no-crop'] ? 0 : 420, bottom = options['no-crop'] ? 0 : 102;
  const w = 1206, h = 2622, gap = 36, header = 150, visible = h - top - bottom;
  const width = w * 2 + gap, height = visible + header;
  const browser = await chromium.launch(launchOptions);
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    for (const file of files) {
      const time = file.slice(prefix.length, -4);
      const frame = parity?.frames.find(f => f.variant === variant && Number(f.t) === Number(time));
      const buffers = await Promise.all([readFile(join(web, file)), readFile(join(ios, file))]);
      for (const buffer of buffers) {
        if (buffer.toString('hex', 0, 8) !== '89504e470d0a1a0a' || buffer.readUInt32BE(16) !== w || buffer.readUInt32BE(20) !== h) throw new Error(`${file}: expected 1206x2622 PNG captures`);
      }
      const images = buffers.map((b, i) => `<svg x="${i * (w + gap)}" y="${header}" width="${w}" height="${visible}" viewBox="0 ${top} ${w} ${visible}" overflow="hidden"><image width="${w}" height="${h}" href="data:image/png;base64,${b.toString('base64')}"/></svg>`).join('');
      const detail = `t = ${Number(time).toFixed(Math.max(1, (time.split('.')[1] ?? '').length))} s${frame && Number.isFinite(frame.headline) ? `   parity ${frame.headline} / 100` : ''}`;
      await page.setContent(`<html><body style="margin:0;background:#111"><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" style="display:block;background:#111" font-family="sans-serif" fill="white"><text x="30" y="55" font-size="36">Web (Chromium)</text><text x="${w + gap + 30}" y="55" font-size="36">iOS (SwiftUI simulator)</text><text x="30" y="112" font-size="30">${escape(detail)}</text>${images}</svg></body></html>`);
      await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.querySelectorAll('image')].map(el => new Promise((resolve, reject) => { const img = new Image(); img.onload = resolve; img.onerror = () => reject(new Error('PNG decode failed')); img.src = el.getAttribute('href'); }))); });
      const path = join(out, `${name}-${variant}-t${time}.png`);
      await page.screenshot({ path, scale: 'css' });
      console.log(path);
    }
  } finally { await browser.close(); }
} catch (e) { console.error(e.message); process.exitCode = 1; }
