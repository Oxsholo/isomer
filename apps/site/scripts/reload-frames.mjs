// Decode every recorded frame below the sticky UI. A blank catalogue is the
// page colour throughout this band. Measure area, so a title or rule won't pass.
import { execFileSync } from 'node:child_process';

// The band, as a 96x64 grey picture: the same crop and scale for a film's frames and for a still of the page.
const BAND = ['-an', '-vf', 'crop=iw*0.8:ih*0.65:iw*0.1:ih*0.26,scale=96:64'];
const W = 96, H = 64, AREA = W * H;
// Which cards are where: the band cut into an 8 by 8 grid of 12x8 blocks, each block's mean grey level. A card
// swapped for another changes the blocks it covers even when the frame's average stays the same.
export const GRID = 8;
function cellsAt(bytes, pos) {
  const cw = W / GRID, ch = H / GRID, cells = [];
  for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
    let sum = 0;
    for (let y = r * ch; y < (r + 1) * ch; y++) for (let x = c * cw; x < (c + 1) * cw; x++) sum += bytes[pos + y * W + x];
    cells.push(Math.round(sum / (cw * ch)));
  }
  return cells;
}
// The largest block difference between two of those grids.
export const cellsApart = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

function grey(file, extra = []) {
  return execFileSync(process.env.ISOMER_FFMPEG || 'ffmpeg', [
    '-v', 'error', '-i', file, ...BAND, ...extra, '-pix_fmt', 'gray', '-f', 'rawvideo', '-',
  ], { maxBuffer: 64 << 20 });
}

// The band of a still picture of the page (the catalogue check's picture of the settled row), as the same grid.
export function bandCells(image) {
  const bytes = grey(image, ['-frames:v', '1']);
  if (bytes.length !== AREA) throw new Error('Unreadable picture ' + image);
  return cellsAt(bytes, 0);
}

// Which page load is on screen: the catalogue check paints a 32 px square in the top-left corner of each load, grey
// 80 for the first load, 150 for the second, 220 for the third (catalogue-check.mjs). Read from its middle 16 px; 0
// when no square shows.
export function LOADS(level) { return level > 185 ? 3 : level > 115 ? 2 : level > 45 ? 1 : 0; }
function loadsOf(video) {
  const bytes = execFileSync(process.env.ISOMER_FFMPEG || 'ffmpeg', [
    '-v', 'error', '-i', video, '-an', '-vf', 'crop=16:16:8:8', '-fps_mode', 'passthrough', '-enc_time_base', '1/60000',
    '-pix_fmt', 'gray', '-f', 'rawvideo', '-',
  ], { maxBuffer: 64 << 20 });
  const out = [];
  for (let pos = 0; pos < bytes.length; pos += 256) {
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += bytes[pos + i];
    out.push(sum / 256);
  }
  return out;
}

export function catalogueFrames(video, start = 0, end = Infinity, { loads = false } = {}) {
  // Preserve each source frame, including variable-rate Safari captures.
  const bytes = grey(video, ['-fps_mode', 'passthrough', '-enc_time_base', '1/60000']);
  const levels = loads ? loadsOf(video) : null;
  if (levels && levels.length * AREA !== bytes.length) throw new Error('Load squares and frames disagree in ' + video);
  const area = AREA;
  const frames = [];
  for (let pos = 0; pos < bytes.length; pos += area) {
    const frame = pos / area;
    if (frame < start || frame >= end) continue;
    // A single placeholder at the top can leave the rest of the field
    // blank. Both halves of these rows contain artwork at either width.
    // A late compositor scroll can show a different row even when both
    // halves contain artwork. Compare with the first retained frame too.
    let upper = 0, lower = 0, difference = 0;
    for (let i = 0; i < area; i++) {
      difference += Math.abs(bytes[pos + i] - bytes[start * area + i]);
      if (bytes[pos + i] <= 20) continue;
      if (i < area / 2) upper++;
      else lower++;
    }
    const f = { frame, difference: difference / area, lit: upper + lower, upper, lower, empty: Math.min(upper, lower) < area / 2 * 0.05, cells: cellsAt(bytes, pos) };
    if (levels) Object.assign(f, { load: LOADS(levels[frame]), square: Math.round(levels[frame]) });
    frames.push(f);
  }
  if (!frames.length || bytes.length % area) throw new Error('Incomplete recording');
  return frames;
}
