// Every proof picture a release's site must carry, and what is wrong with the ones it has.
//
// Expected, from the release's own records (its copy of each effect's record under <release>/ios, read with the proof
// module's readRecord(); the run the scores come from):
//   for every registry effect and every base frame time t, captures/<name>/web-t<t>.png and ios-t<t>.png (the pair)
//   and their thumbnails web-t<t>.jpg and ios-t<t>.jpg.
// Expected, from the pages: every wrong-setting set a page offers (captures/<name>/<variant>-t<t>.png) at every base
// time of that effect, and every file any page, page payload or script names under /captures/.
// Each expected file must exist and decode as a PNG (to its pixel rows) or a JPEG (to its end marker), and the base pair must be named by the effect's own page.
// deploy.mjs refuses the release when this returns any problem.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { inflateSync } from 'node:zlib';
import { readRecord } from '../../../packages/checker/lib/proof.mjs';

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPG = [0xff, 0xd8, 0xff];
const TEXT = /\.(html|txt|js|json|rsc)$/;
const REF = /\/captures\/([a-z0-9-]+)\/([A-Za-z0-9.-]+\.(?:png|jpg))/g;

function walk(dir, root = dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (!(dir === root && name === 'captures')) walk(p, root, out); }
    else if (TEXT.test(name)) out.push(p);
  }
  return out;
}

const startsWith = (buf, sig) => buf.length > sig.length && sig.every((b, i) => buf[i] === b);

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

// What is wrong with a PNG, or null. It is decoded as far as its pixels: every chunk whole and its checksum right, a
// header, an end chunk, and image data that decompresses to exactly the rows the header's size calls for.
export function pngProblem(buf) {
  if (!startsWith(buf, PNG)) return 'is not a PNG file';
  let o = 8, w = 0, h = 0, depth = 0, colour = -1, interlace = 0, end = false;
  const idat = [];
  while (o + 12 <= buf.length) {
    const len = buf.readUInt32BE(o), type = buf.toString('latin1', o + 4, o + 8);
    if (o + 12 + len > buf.length) return `is cut off inside its ${type} chunk`;
    if (crc32(buf.subarray(o + 4, o + 8 + len)) !== buf.readUInt32BE(o + 8 + len)) return `has a damaged ${type} chunk (its checksum is wrong)`;
    const data = buf.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; colour = data[9]; interlace = data[12]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') { end = true; break; }
    o += 12 + len;
  }
  if (!w || !h) return 'has no image header';
  if (!end) return 'is cut off (it has no end chunk)';
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colour];
  if (!channels) return `has an unknown colour type (${colour})`;
  let raw;
  try { raw = inflateSync(Buffer.concat(idat)); } catch { return 'has image data that does not decompress'; }
  const need = h * (1 + Math.ceil((w * channels * depth) / 8));
  if (!interlace && raw.length !== need) return `has ${raw.length} bytes of pixel rows where ${w} x ${h} needs ${need}`;
  return null;
}

// What is wrong with a JPEG, or null: its markers are whole up to the image data, it has a frame header with a
// non-zero size, and the file ends with the end-of-image marker (a cut-off file does not).
export function jpegProblem(buf) {
  if (!startsWith(buf, JPG)) return 'is not a JPEG file';
  let o = 2, frame = false;
  while (o + 4 <= buf.length) {
    if (buf[o] !== 0xff) return 'has a damaged marker';
    const m = buf[o + 1];
    if (m === 0xff) { o += 1; continue; }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { o += 2; continue; }
    const len = buf.readUInt16BE(o + 2);
    if (o + 2 + len > buf.length) return 'is cut off inside a header';
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      if (!buf.readUInt16BE(o + 5) || !buf.readUInt16BE(o + 7)) return 'has a frame of size zero';
      frame = true;
    }
    if (m === 0xda) {
      if (!frame) return 'has no frame header before its image data';
      const ended = buf.length > o + 2 + len + 2 && buf[buf.length - 2] === 0xff && buf[buf.length - 1] === 0xd9;
      return ended ? null : 'is cut off (it does not end with the end-of-image marker)';
    }
    o += 2 + len;
  }
  return 'is cut off before its image data';
}

// Problems with the proof pictures of <release>/site, as plain sentences; [] when everything is there.
export function proofProblems(release) {
  const site = join(release, 'site');
  const problems = [];
  const index = join(site, 'r', 'index.json');
  if (!existsSync(index)) return ['the site has no r/index.json'];
  const names = JSON.parse(readFileSync(index, 'utf8')).items.map((i) => i.name);
  if (!names.length) return ['the registry lists no effects'];

  // What the pages name.
  const refs = new Map(); // "name/file" -> first page that names it
  const pageRefs = new Map(); // effect page -> Set of "name/file"
  for (const file of walk(site)) {
    const text = readFileSync(file, 'utf8');
    const rel = relative(site, file);
    for (const [, name, f] of text.matchAll(REF)) {
      const key = `${name}/${f}`;
      if (!refs.has(key)) refs.set(key, rel);
      if (/^effects\/[^/]+\.html$/.test(rel)) {
        if (!pageRefs.has(rel)) pageRefs.set(rel, new Set());
        pageRefs.get(rel).add(key);
      }
    }
  }

  const expected = new Map(); // "name/file" -> why it is expected
  for (const name of names) {
    const record = readRecord(join(release, 'ios'), name);
    if (!record) { problems.push(`${name} has no readable record in this release (under ios/effects/${name}/)`); continue; }
    const times = [...new Set((record.frames ?? []).filter((f) => f.variant === 'base').map((f) => String(f.t)))];
    if (!times.length) { problems.push(`${name}'s record has no base frames`); continue; }
    const page = `effects/${name}.html`;
    if (!existsSync(join(site, page))) problems.push(`${name} has no page (${page})`);
    for (const t of times) {
      for (const side of ['web', 'ios']) {
        for (const ext of ['png', 'jpg']) {
          const key = `${name}/${side}-t${t}.${ext}`;
          expected.set(key, `${side === 'web' ? 'browser' : 'simulator'} ${ext === 'png' ? 'frame' : 'thumbnail'} at t=${t} in ${name}'s record`);
          if (existsSync(join(site, page)) && !pageRefs.get(page)?.has(key)) problems.push(`${page} does not show ${key}`);
        }
      }
    }
    // The wrong-setting sets the pages offer for this effect: each one at every base time.
    const variants = new Set([...refs.keys()].filter((k) => k.startsWith(`${name}/`)).map((k) => k.slice(name.length + 1))
      .filter((f) => !/^(web|ios)-t/.test(f)).map((f) => f.replace(/-t[\d.]+\.(png|jpg)$/, '')));
    for (const v of variants) for (const t of times) expected.set(`${name}/${v}-t${t}.png`, `wrong-setting frame "${v}" at t=${t}, offered by ${refs.get([...refs.keys()].find((k) => k.startsWith(`${name}/${v}-t`)))}`);
  }
  for (const [key, page] of refs) if (!expected.has(key)) expected.set(key, `named by ${page}`);

  for (const [key, why] of expected) {
    const p = join(site, 'captures', key);
    if (!existsSync(p)) { problems.push(`captures/${key} is missing (${why})`); continue; }
    const bad = (key.endsWith('.png') ? pngProblem : jpegProblem)(readFileSync(p));
    if (bad) problems.push(`captures/${key} ${bad}`);
  }
  if (!existsSync(join(site, 'method.html')) || !readFileSync(join(site, 'method.html'), 'utf8').includes('data-proof-stage')) problems.push('the method page has no proof section');
  return problems;
}
