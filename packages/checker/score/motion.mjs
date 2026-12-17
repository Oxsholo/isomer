// Motion layer (layer 3 of the score): track the foreground elements of a frame and compare their
// geometry across web and iOS. Positions and sizes only, never pixels.
//   trackFrame(png, { maskTop, maskBottom, bg, scale, threshold, maxComponents }) -> [{ cx, cy, w, h, area, meanColor }]
//   compareMotion(framesA, framesB, { times, restPt }) -> { frames, maxPositionError, maxSizeError, timeToRest }
// Units are points (pixels / scale). Pure functions: no files, no process state.

import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const DEFAULT_THRESHOLD = 24;
const DEFAULT_MAX_COMPONENTS = 4;
const MIN_AREA_PX = 64; // anti-aliasing slivers and noise stay below this
const MIN_AREA_FRACTION = 0.01; // of the largest component: edge slivers of a big shape stay below this
const MIN_THICKNESS_PX = 4; // a real element is thicker than an anti-aliased edge line

// A pixel is foreground when its max channel is more than `threshold` above the background's.
// Components are 4-connected runs of foreground pixels of the same colour class (each channel
// quantised to 8 levels), so a white knob on a green track, or a thumb on a fill, stay separate
// elements even though they touch. Edge pixels land in other classes and form slivers that the
// area floor drops; both sides lose them the same way.
export function trackFrame(png, { maskTop = 0, maskBottom = 0, bg = [0, 0, 0], scale = 1, threshold = DEFAULT_THRESHOLD, maxComponents = DEFAULT_MAX_COMPONENTS } = {}) {
  const { width: W, height: H, data } = png;
  const y0 = Math.max(0, maskTop), y1 = Math.min(H, H - maskBottom);
  const bgMax = Math.max(...bg);
  const cls = new Int16Array(W * H).fill(-1); // colour class, or -1 for background / masked
  for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
    const j = (y * W + x) * 4, r = data[j], g = data[j + 1], b = data[j + 2];
    if (Math.max(r, g, b) > bgMax + threshold) cls[y * W + x] = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
  }
  const seen = new Uint8Array(W * H);
  const stack = new Int32Array(W * H);
  const comps = [];
  for (let start = y0 * W; start < y1 * W; start++) {
    if (cls[start] < 0 || seen[start]) continue;
    const k = cls[start];
    let sp = 0, area = 0, minX = W, maxX = -1, minY = H, maxY = -1, sx = 0, sy = 0, r = 0, g = 0, b = 0;
    stack[sp++] = start; seen[start] = 1;
    while (sp) {
      const p = stack[--sp], x = p % W, y = (p - x) / W;
      area++; sx += x; sy += y;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      const j = p * 4; r += data[j]; g += data[j + 1]; b += data[j + 2];
      if (x > 0 && cls[p - 1] === k && !seen[p - 1]) { seen[p - 1] = 1; stack[sp++] = p - 1; }
      if (x < W - 1 && cls[p + 1] === k && !seen[p + 1]) { seen[p + 1] = 1; stack[sp++] = p + 1; }
      if (y > y0 && cls[p - W] === k && !seen[p - W]) { seen[p - W] = 1; stack[sp++] = p - W; }
      if (y < y1 - 1 && cls[p + W] === k && !seen[p + W]) { seen[p + W] = 1; stack[sp++] = p + W; }
    }
    if (area < MIN_AREA_PX || Math.min(maxX - minX + 1, maxY - minY + 1) < MIN_THICKNESS_PX) continue;
    comps.push({
      // bounding box edges are pixel edges, so width is max - min + 1; the centre is the box centre
      cx: (minX + maxX + 1) / 2 / scale,
      cy: (minY + maxY + 1) / 2 / scale,
      w: (maxX - minX + 1) / scale,
      h: (maxY - minY + 1) / scale,
      area: area / (scale * scale),
      meanColor: [Math.round(r / area), Math.round(g / area), Math.round(b / area)],
    });
  }
  comps.sort((p, q) => q.area - p.area);
  const floor = comps.length ? comps[0].area * MIN_AREA_FRACTION : 0;
  return comps.filter(c => c.area >= floor).slice(0, maxComponents);
}

// Same as trackFrame, from a PNG file (pngjs resolves from this folder, so callers elsewhere use this).
export const trackFile = (path, opts) => trackFrame(PNG.sync.read(readFileSync(path)), opts);

// Pair components of one frame by nearest centre, closest pairs first, each used once.
export function pairComponents(a, b) {
  const cand = [];
  a.forEach((p, i) => b.forEach((q, j) => cand.push({ i, j, d: Math.hypot(p.cx - q.cx, p.cy - q.cy) })));
  cand.sort((u, v) => u.d - v.d);
  const usedA = new Set(), usedB = new Set(), pairs = [];
  for (const c of cand) {
    if (usedA.has(c.i) || usedB.has(c.j)) continue;
    usedA.add(c.i); usedB.add(c.j);
    pairs.push([a[c.i], b[c.j]]);
  }
  return { pairs, unpaired: Math.abs(a.length - b.length) };
}

export function compareFrame(a, b) {
  const { pairs, unpaired } = pairComponents(a, b);
  let dCx = 0, dCy = 0, dW = 0, dH = 0, scaleRatio = null;
  for (const [p, q] of pairs) {
    dCx = Math.max(dCx, Math.abs(p.cx - q.cx));
    dCy = Math.max(dCy, Math.abs(p.cy - q.cy));
    dW = Math.max(dW, Math.abs(p.w - q.w));
    dH = Math.max(dH, Math.abs(p.h - q.h));
  }
  // scale ratio of the largest element: sqrt of the area ratio, 1 means the same scale
  const [big] = [...pairs].sort((u, v) => v[0].area - u[0].area);
  if (big && big[1].area > 0) scaleRatio = Math.sqrt(big[0].area / big[1].area);
  return { cx: dCx, cy: dCy, w: dW, h: dH, scaleRatio, pairs: pairs.length, unpaired };
}

// First fixture time from which the largest element's size (w, h) never again changes by
// restPt or more between consecutive frames. "n/a" with fewer than 3 frames; null when it never settles.
export function timeToRest(frames, times, restPt = 0.5) {
  if (frames.length < 3 || !times || times.length !== frames.length) return 'n/a';
  const size = frames.map(f => f[0] ? [f[0].w, f[0].h] : null);
  const moving = i => { // does the step from frame i to i + 1 still move?
    const p = size[i], q = size[i + 1];
    if (!p || !q) return true;
    return Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])) >= restPt;
  };
  let lastMoving = -1;
  for (let i = 0; i < frames.length - 1; i++) if (moving(i)) lastMoving = i;
  const first = lastMoving + 1; // first frame after the last step that still moved
  return first >= frames.length - 1 ? null : times[first];
}

// framesA / framesB: one component list per fixture time, same order as `times`.
export function compareMotion(framesA, framesB, { times, restPt = 0.5 } = {}) {
  if (framesA.length !== framesB.length) throw new Error(`motion: ${framesA.length} frames vs ${framesB.length}`);
  const frames = framesA.map((a, i) => compareFrame(a, framesB[i]));
  const posErr = f => Math.max(f.cx, f.cy), sizeErr = f => Math.max(f.w, f.h);
  return {
    frames,
    maxPositionError: frames.length ? Math.max(...frames.map(posErr)) : 0,
    maxSizeError: frames.length ? Math.max(...frames.map(sizeErr)) : 0,
    timeToRest: { a: timeToRest(framesA, times, restPt), b: timeToRest(framesB, times, restPt) },
  };
}
