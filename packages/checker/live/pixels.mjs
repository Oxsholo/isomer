import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../score/package.json', import.meta.url));
const { PNG } = require('pngjs');

// Hash decoded pixels, never PNG encoder metadata. Luminance is normalized Rec. 709 RGB.
export function pixels(buffer) {
  const png = PNG.sync.read(buffer);
  let sum = 0;
  for (let i = 0; i < png.data.length; i += 4) {
    sum += (0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]) / 255;
  }
  return { hash: createHash('sha256').update(png.data).digest('hex'), luminance: sum / (png.width * png.height) };
}
export function flashVerdict(poster, frames) {
  const bad = frames.find(f => poster < 0.35 ? f.luminance > 0.8
    : (poster < 0.98 && f.luminance >= 0.98) || (poster > 0.02 && f.luminance <= 0.02));
  return { pass: !bad, detail: bad
    ? `flash at ${Math.round(bad.ms)} ms: luminance ${bad.luminance.toFixed(3)} (poster ${poster.toFixed(3)})`
    : `${frames.length} startup screenshots; poster luminance ${poster.toFixed(3)}, no white or black flash` };
}

export function cropHashes(buffer, boxes) {
  const png = PNG.sync.read(buffer);
  return boxes.map(box => {
    const x = Math.max(0, Math.floor(box.x)), y = Math.max(0, Math.floor(box.y));
    const w = Math.min(png.width - x, Math.ceil(box.width)), h = Math.min(png.height - y, Math.ceil(box.height));
    const hash = createHash('sha256');
    for (let row = y; row < y + h; row++) hash.update(png.data.subarray((row * png.width + x) * 4, (row * png.width + x + w) * 4));
    return hash.digest('hex');
  }).join(':');
}
