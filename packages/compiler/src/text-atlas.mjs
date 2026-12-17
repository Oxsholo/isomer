// Shader text (G4): lay out one line in the bundled font at build time and bake a signed distance atlas.
// Layout is fontkit on the font's own tables (advances with HVAR, GSUB ligatures, GPOS kerning, all at the
// requested weight). The distance field is computed here in plain float64 JavaScript (+ - * / and sqrt only),
// so the same spec gives the same atlas bytes on every machine. Both platforms then read the one atlas.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { woff2ToSfnt } from './woff2.mjs';
import { encodePngRgb } from './png.mjs';

export const FONT_DIR = fileURLToPath(new URL('../../../effects/_shared/fonts/', import.meta.url));
// The one font text may use, and its files in the order they are tried (the first that covers the string wins).
export const TEXT_FONTS = { 'Mona Sans': ['MonaSans-latin.woff2', 'MonaSans-latin-ext.woff2'] };
export const PX_PER_EM = 64;      // atlas resolution
export const SPREAD_PX = 8;       // distances are stored from -SPREAD_PX to +SPREAD_PX atlas pixels
export const MAX_TEXT_LENGTH = 64;
const GUTTER = 1;                 // empty atlas pixels between cells
const MAX_ATLAS_WIDTH = 1024;
const CURVE_STEPS = 16;           // line segments per curve
const PIECE_PX = 0.5;             // boundary pieces for the distance search, at most this long
const SIDE_PX = 1 / 64;           // how far either side of a piece the fill is tested

let fontkit;
const fonts = new Map();
const baked = new Map();

// fontkit is a compiler dev dependency (never a runtime one), loaded only when a spec has text
function openFont(file) {
  fontkit ??= createRequire(import.meta.url)('fontkit');
  if (!fonts.has(file)) fonts.set(file, fontkit.create(woff2ToSfnt(readFileSync(FONT_DIR + file))));
  return fonts.get(file);
}

/**
 * One line of text, laid out in font units: { file, unitsPerEm, glyphs: [{ id, name, x, y }], advance,
 * ascent, descent }. x and y are each glyph's origin (pen position plus GPOS offset). The caller checks the fields.
 */
export function layoutLine({ string, font, weight }) {
  const files = TEXT_FONTS[font];
  const file = files.find(f => [...string].every(ch => openFont(f).hasGlyphForCodePoint(ch.codePointAt(0))));
  if (!file) {
    const missing = [...string].filter(ch => !files.some(f => openFont(f).hasGlyphForCodePoint(ch.codePointAt(0))));
    throw new Error(missing.length ? `${font} has no glyph for ${missing.map(c => JSON.stringify(c)).join(', ')}` : `no single ${font} file covers the whole string; split it`);
  }
  const base = openFont(file);
  const instance = base.getVariation({ wght: weight });
  const run = instance.layout(string);
  const glyphs = [];
  let pen = 0;
  run.glyphs.forEach((g, i) => {
    const p = run.positions[i];
    glyphs.push({ id: g.id, name: g.name, glyph: g, x: pen + p.xOffset, y: p.yOffset });
    pen += p.xAdvance;
  });
  return { file, unitsPerEm: base.unitsPerEm, glyphs, advance: pen, ascent: base.ascent, descent: base.descent };
}

// outline as closed polygons in atlas pixels (font units * s)
function polygons(glyph, s) {
  const out = [];
  let cur = null, x = 0, y = 0;
  const close = () => { if (cur && cur.length > 2) out.push(cur); cur = null; };
  for (const { command, args } of glyph.path.commands) {
    if (command === 'moveTo') { close(); [x, y] = args; cur = [[x * s, y * s]]; }
    else if (command === 'lineTo') { [x, y] = args; cur.push([x * s, y * s]); }
    else if (command === 'quadraticCurveTo') {
      const [cx, cy, ex, ey] = args;
      for (let k = 1; k <= CURVE_STEPS; k++) {
        const t = k / CURVE_STEPS, u = 1 - t;
        cur.push([(u * u * x + 2 * u * t * cx + t * t * ex) * s, (u * u * y + 2 * u * t * cy + t * t * ey) * s]);
      }
      [x, y] = [ex, ey];
    } else if (command === 'bezierCurveTo') {
      const [ax, ay, bx, by, ex, ey] = args;
      for (let k = 1; k <= CURVE_STEPS; k++) {
        const t = k / CURVE_STEPS, u = 1 - t;
        cur.push([(u * u * u * x + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * ex) * s,
          (u * u * u * y + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * ey) * s]);
      }
      [x, y] = [ex, ey];
    } else if (command === 'closePath') close();
  }
  close();
  return out;
}

// nonzero winding number of the outline around (px, py)
function winding(segs, px, py) {
  let w = 0;
  for (const [ax, ay, bx, by] of segs) {
    const side = (bx - ax) * (py - ay) - (px - ax) * (by - ay);
    if (ay <= py) { if (by > py && side > 0) w++; }
    else if (by <= py && side < 0) w--;
  }
  return w;
}

// The distance field of one glyph: a cell of w x h atlas pixels whose bottom-left corner is (ox, oy) in glyph
// pixels. Rows are stored top first. Distances go to the edge of the filled area only: variable fonts overlap
// their contours, and an edge inside the fill is not an edge.
function bakeGlyph(glyph, s) {
  const polys = polygons(glyph, s);
  if (!polys.length) return null;
  const segs = [];
  for (const poly of polys) poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    if (a[0] !== b[0] || a[1] !== b[1]) segs.push([a[0], a[1], b[0], b[1]]);
  });
  const edge = [];
  for (const [ax, ay, bx, by] of segs) {
    const len = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
    const n = Math.max(1, Math.ceil(len / PIECE_PX));
    const nx = -(by - ay) / len * SIDE_PX, ny = (bx - ax) / len * SIDE_PX;
    for (let k = 0; k < n; k++) {
      const x0 = ax + (bx - ax) * k / n, y0 = ay + (by - ay) * k / n;
      const x1 = ax + (bx - ax) * (k + 1) / n, y1 = ay + (by - ay) * (k + 1) / n;
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      if ((winding(segs, mx + nx, my + ny) !== 0) !== (winding(segs, mx - nx, my - ny) !== 0)) edge.push([x0, y0, x1 - x0, y1 - y0]);
    }
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const poly of polys) for (const [x, y] of poly) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const ox = Math.floor(minX) - SPREAD_PX, oy = Math.floor(minY) - SPREAD_PX;
  const w = Math.ceil(maxX) - Math.floor(minX) + 2 * SPREAD_PX, h = Math.ceil(maxY) - Math.floor(minY) + 2 * SPREAD_PX;
  const values = new Uint8Array(w * h);
  const limit = (SPREAD_PX + 1) * (SPREAD_PX + 1);
  for (let j = 0; j < h; j++) {
    const py = oy + j + 0.5;
    for (let i = 0; i < w; i++) {
      const px = ox + i + 0.5;
      let best = limit;
      for (const [x0, y0, dx, dy] of edge) {
        const ex = px - x0, ey = py - y0;
        const dd = dx * dx + dy * dy;
        let t = dd > 0 ? (ex * dx + ey * dy) / dd : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = ex - t * dx, qy = ey - t * dy;
        const d2 = qx * qx + qy * qy;
        if (d2 < best) best = d2;
      }
      const d = Math.sqrt(best) * (winding(segs, px, py) !== 0 ? 1 : -1);
      const v = Math.floor((0.5 + d / (2 * SPREAD_PX)) * 255 + 0.5);
      values[(h - 1 - j) * w + i] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }
  return { ox, oy, w, h, values, ink: [minX, minY, maxX, maxY] };
}

/**
 * Lay out text = { string, font, sizePts, weight } and bake its atlas. Returns { width, height, png, layout,
 * glyphs: [{ name, box: [x0, y0, x1, y1] points, rect: [x, y, w, h] atlas pixels }], bounds, metrics, scale,
 * spread }. Points have the origin at the start of the baseline, y up; atlas pixels start at the top left.
 * Cached per process: the bake is deterministic, and a test builds one spec several times.
 */
export function bakeText(text) {
  const key = JSON.stringify([text.string, text.font, text.sizePts, text.weight]);
  if (!baked.has(key)) baked.set(key, bake(text));
  return baked.get(key);
}

function bake(text) {
  const layout = layoutLine(text);
  const s = PX_PER_EM / layout.unitsPerEm;       // atlas pixels per font unit
  const pt = text.sizePts / layout.unitsPerEm;   // points per font unit
  const scale = PX_PER_EM / text.sizePts;        // atlas pixels per point
  const cells = new Map();
  for (const g of layout.glyphs) if (!cells.has(g.id)) cells.set(g.id, bakeGlyph(g.glyph, s));
  // shelf packing in order of first appearance
  let x = 0, y = 0, shelf = 0, width = 0;
  for (const cell of cells.values()) {
    if (!cell) continue;
    if (x > 0 && x + cell.w > MAX_ATLAS_WIDTH) { y += shelf + GUTTER; x = 0; shelf = 0; }
    cell.ax = x; cell.ay = y;
    x += cell.w + GUTTER;
    shelf = Math.max(shelf, cell.h);
    width = Math.max(width, cell.ax + cell.w);
  }
  const height = y + shelf;
  if (!width) throw new Error(`"${text.string}" has no visible glyphs`);
  const rgb = Buffer.alloc(width * height * 3);
  for (const cell of cells.values()) {
    if (!cell) continue;
    for (let j = 0; j < cell.h; j++) for (let i = 0; i < cell.w; i++) {
      const o = ((cell.ay + j) * width + cell.ax + i) * 3;
      rgb[o] = rgb[o + 1] = rgb[o + 2] = cell.values[j * cell.w + i];
    }
  }
  const glyphs = [];
  let bounds = null;
  for (const g of layout.glyphs) {
    const cell = cells.get(g.id);
    if (!cell) continue;
    const gx = g.x * pt, gy = g.y * pt;
    glyphs.push({
      name: g.name,
      box: [gx + cell.ox / scale, gy + cell.oy / scale, gx + (cell.ox + cell.w) / scale, gy + (cell.oy + cell.h) / scale],
      rect: [cell.ax, cell.ay, cell.w, cell.h],
    });
    const ink = [gx + cell.ink[0] / scale, gy + cell.ink[1] / scale, gx + cell.ink[2] / scale, gy + cell.ink[3] / scale];
    bounds = bounds ? [Math.min(bounds[0], ink[0]), Math.min(bounds[1], ink[1]), Math.max(bounds[2], ink[2]), Math.max(bounds[3], ink[3])] : ink;
  }
  return {
    width, height, png: encodePngRgb(width, height, rgb), layout, glyphs, bounds, scale,
    spread: SPREAD_PX / scale,
    metrics: { advance: layout.advance * pt, ascent: layout.ascent * pt, descent: layout.descent * pt },
  };
}
