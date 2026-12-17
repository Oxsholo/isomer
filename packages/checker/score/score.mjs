#!/usr/bin/env node
// Layered parity score between two captures of the same frame.
//   node score.mjs a.png b.png [--mask-top px] [--mask-bottom px] [--grid 4x8] [--json] [--motion [--scale 3]]
// Layer 1: pixelmatch (YIQ perceptual, anti-aliasing ignored), ratio of differing pixels.
// Layer 2: per-region mean colour in CIE Lab, CIEDE2000 distance, max and mean over the grid.
// Layer 3 (--motion): tracked element position and size, reported next to the headline, not part of it yet.
// Headline: 0..100. The pass line is set by the caller (calibrated with wrong-knob controls that must fail), not here.
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { trackFrame, compareFrame } from './motion.mjs';

const args = process.argv.slice(2);
const files = args.filter(a => !a.startsWith('--'));
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const maskTop = Number(opt('--mask-top', 0)), maskBottom = Number(opt('--mask-bottom', 0));
const [gx, gy] = opt('--grid', '4x8').split('x').map(Number);
const asJson = args.includes('--json');
const withMotion = args.includes('--motion');
const scale = Number(opt('--scale', 3));

const A = PNG.sync.read(readFileSync(files[0]));
const B = PNG.sync.read(readFileSync(files[1]));
if (A.width !== B.width || A.height !== B.height) { console.error(`size mismatch ${A.width}x${A.height} vs ${B.width}x${B.height}`); process.exit(2); }
const W = A.width, H = A.height, y0 = maskTop, y1 = H - maskBottom;
// crop to the unmasked band so masked rows never count
function crop(p) { const out = new PNG({ width: W, height: y1 - y0 }); p.data.copy(out.data, 0, y0 * W * 4, y1 * W * 4); return out; }
const a = crop(A), b = crop(B), h = y1 - y0;
const diff = new PNG({ width: W, height: h });
const differing = pixelmatch(a.data, b.data, diff.data, W, h, { threshold: 0.05, includeAA: false });
const pixelRatio = differing / (W * h);
// Layer 1b: max channel difference per pixel, p99 and max (catches localized errors pixelmatch forgives)
const chan = new Uint8Array(W * h);
for (let i = 0; i < W * h; i++) { const j = i * 4; chan[i] = Math.max(Math.abs(a.data[j] - b.data[j]), Math.abs(a.data[j + 1] - b.data[j + 1]), Math.abs(a.data[j + 2] - b.data[j + 2])); }
const counts = new Uint32Array(256); for (const v of chan) counts[v]++;
let acc = 0, p99 = 0; for (let v = 0; v < 256; v++) { acc += counts[v]; if (acc >= 0.99 * W * h) { p99 = v; break; } }
let chanMax = 255; while (chanMax > 0 && counts[chanMax] === 0) chanMax--;

// Lab helpers (sRGB D65)
function srgbToLab(r, g, bl) {
  const f = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = f(r), G = f(g), Bc = f(bl);
  let x = (R * 0.4124 + G * 0.3576 + Bc * 0.1805) / 0.95047, y = (R * 0.2126 + G * 0.7152 + Bc * 0.0722), z = (R * 0.0193 + G * 0.1192 + Bc * 0.9505) / 1.08883;
  const g2 = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  x = g2(x); y = g2(y); z = g2(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
function ciede2000([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180, deg = 180 / Math.PI;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1p = a1 * (1 + G), a2p = a2 * (1 + G);
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const hp = (a, b) => { if (a === 0 && b === 0) return 0; let hh = Math.atan2(b, a) * deg; return hh < 0 ? hh + 360 : hh; };
  const h1p = hp(a1p, b1), h2p = hp(a2p, b2);
  const dLp = L2 - L1, dCp = C2p - C1p;
  let dhp = 0; if (C1p * C2p !== 0) { dhp = h2p - h1p; if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360; }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(dhp / 2 * rad);
  const Lbp = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
  let hbp = h1p + h2p; if (C1p * C2p !== 0) { if (Math.abs(h1p - h2p) > 180) hbp += hbp < 360 ? 360 : -360; hbp /= 2; }
  const T = 1 - 0.17 * Math.cos((hbp - 30) * rad) + 0.24 * Math.cos(2 * hbp * rad) + 0.32 * Math.cos((3 * hbp + 6) * rad) - 0.20 * Math.cos((4 * hbp - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hbp - 275) / 25) ** 2));
  const RC = 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7));
  const SL = 1 + 0.015 * (Lbp - 50) ** 2 / Math.sqrt(20 + (Lbp - 50) ** 2), SC = 1 + 0.045 * Cbp, SH = 1 + 0.015 * Cbp * T;
  const RT = -Math.sin(2 * dTheta * rad) * RC;
  return Math.sqrt((dLp / SL) ** 2 + (dCp / SC) ** 2 + (dHp / SH) ** 2 + RT * (dCp / SC) * (dHp / SH));
}
function regionMean(p, x0, x1, ry0, ry1) {
  let r = 0, g = 0, bl = 0, n = 0;
  for (let y = ry0; y < ry1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; r += p.data[i]; g += p.data[i + 1]; bl += p.data[i + 2]; n++; }
  return srgbToLab(r / n, g / n, bl / n);
}
const regions = [];
for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
  const x0 = Math.floor(i * W / gx), x1 = Math.floor((i + 1) * W / gx), ry0 = Math.floor(j * h / gy), ry1 = Math.floor((j + 1) * h / gy);
  regions.push(ciede2000(regionMean(a, x0, x1, ry0, ry1), regionMean(b, x0, x1, ry0, ry1)));
}
const dEmax = Math.max(...regions), dEmean = regions.reduce((s, v) => s + v, 0) / regions.length;
// headline: 100 minus penalties. 1% differing pixels costs 10; dE2000 of 1 (just noticeable ~2.3) costs 8; each p99 channel step above 2 costs 2.
const headline = Math.max(0, Math.round((100 - pixelRatio * 1000 - dEmax * 8 - Math.max(0, p99 - 2) * 2) * 10) / 10);
const result = { a: files[0], b: files[1], width: W, height: h, maskTop, maskBottom, pixelRatio: +pixelRatio.toFixed(5), differing, chanP99: p99, chanMax, regionDEmax: +dEmax.toFixed(3), regionDEmean: +dEmean.toFixed(3), headline };
if (withMotion) {
  const m = compareFrame(trackFrame(A, { maskTop, maskBottom, scale }), trackFrame(B, { maskTop, maskBottom, scale }));
  result.motion = { posErrMax: +Math.max(m.cx, m.cy).toFixed(3), sizeErrMax: +Math.max(m.w, m.h).toFixed(3), cx: +m.cx.toFixed(3), cy: +m.cy.toFixed(3), w: +m.w.toFixed(3), h: +m.h.toFixed(3), scaleRatio: m.scaleRatio === null ? null : +m.scaleRatio.toFixed(4), pairs: m.pairs, unpaired: m.unpaired, scale };
}
if (asJson) console.log(JSON.stringify(result));
else {
  console.log(`${files[0]} vs ${files[1]}: pixels differing ${(pixelRatio * 100).toFixed(2)}%  channel p99 ${p99} max ${chanMax}  region dE2000 max ${dEmax.toFixed(2)} mean ${dEmean.toFixed(2)}  headline ${headline}`);
  if (result.motion) console.log(`motion: pos err max ${result.motion.posErrMax.toFixed(2)} pt, size err max ${result.motion.sizeErrMax.toFixed(2)} pt`);
}
