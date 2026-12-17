// WOFF2 to a plain TrueType font in memory (W3C WOFF2, section 5), so fontkit reads it through its TTF path.
// fontkit 2.0.4 reads WOFF2 itself but ignores gvar (weight) on simple glyphs and crashes on composites when
// a variation is set, and Mona Sans is a variable font. Brotli is node:zlib; the glyf and loca transform is
// decoded here. The output is only ever parsed, never shipped.
import { brotliDecompressSync } from 'node:zlib';

const KNOWN_TAGS = ('cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG EBDT EBLC gasp hdmx ' +
  'kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG  sbix acnt avar bdat ' +
  'bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill')
  .match(/.{4}\s?/g).map(s => s.slice(0, 4));

class Reader {
  constructor(buf, pos = 0) { this.buf = buf; this.pos = pos; }
  u8() { return this.buf[this.pos++]; }
  u16() { const v = this.buf.readUInt16BE(this.pos); this.pos += 2; return v; }
  i16() { const v = this.buf.readInt16BE(this.pos); this.pos += 2; return v; }
  u32() { const v = this.buf.readUInt32BE(this.pos); this.pos += 4; return v; }
  bytes(n) { const v = this.buf.subarray(this.pos, this.pos + n); this.pos += n; return v; }
  base128() {
    let v = 0;
    for (let i = 0; i < 5; i++) {
      const b = this.u8();
      if (i === 0 && b === 0x80) throw new Error('woff2: UIntBase128 with a leading zero');
      v = v * 128 + (b & 0x7f);
      if (!(b & 0x80)) return v;
    }
    throw new Error('woff2: UIntBase128 longer than 5 bytes');
  }
  u255() {
    const code = this.u8();
    if (code === 253) return this.u16();
    if (code === 255) return this.u8() + 253;
    if (code === 254) return this.u8() + 506;
    return code;
  }
}

const withSign = (flag, v) => (flag & 1 ? v : -v);

// glyph point deltas, WOFF2 section 5.2 (the triplet table)
function triplets(flags, glyphs, n) {
  const pts = [];
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) {
    let flag = flags.u8();
    const on = !(flag >> 7);
    flag &= 0x7f;
    let dx, dy;
    if (flag < 10) { dx = 0; dy = withSign(flag, ((flag & 14) << 7) + glyphs.u8()); }
    else if (flag < 20) { dx = withSign(flag, (((flag - 10) & 14) << 7) + glyphs.u8()); dy = 0; }
    else if (flag < 84) {
      const b0 = flag - 20, b1 = glyphs.u8();
      dx = withSign(flag, 1 + (b0 & 0x30) + (b1 >> 4));
      dy = withSign(flag >> 1, 1 + ((b0 & 0x0c) << 2) + (b1 & 0x0f));
    } else if (flag < 120) {
      const b0 = flag - 84, b1 = glyphs.u8(), b2 = glyphs.u8();
      dx = withSign(flag, 1 + (Math.floor(b0 / 12) << 8) + b1);
      dy = withSign(flag >> 1, 1 + (((b0 % 12) >> 2) << 8) + b2);
    } else if (flag < 124) {
      const b1 = glyphs.u8(), b2 = glyphs.u8(), b3 = glyphs.u8();
      dx = withSign(flag, (b1 << 4) + (b2 >> 4));
      dy = withSign(flag >> 1, ((b2 & 0x0f) << 8) + b3);
    } else {
      const b1 = glyphs.u8(), b2 = glyphs.u8(), b3 = glyphs.u8(), b4 = glyphs.u8();
      dx = withSign(flag, (b1 << 8) + b2);
      dy = withSign(flag >> 1, (b3 << 8) + b4);
    }
    x += dx; y += dy;
    pts.push({ x, y, on });
  }
  return pts;
}

// composite glyph records, copied as they are; returns [bytes, hasInstructions]
function composite(stream) {
  const start = stream.pos;
  let more = true, instructions = false;
  while (more) {
    const flags = stream.u16();
    stream.u16(); // glyph index
    stream.pos += flags & 0x0001 ? 4 : 2;
    if (flags & 0x0008) stream.pos += 2;
    else if (flags & 0x0040) stream.pos += 4;
    else if (flags & 0x0080) stream.pos += 8;
    if (flags & 0x0100) instructions = true;
    more = !!(flags & 0x0020);
  }
  return [stream.buf.subarray(start, stream.pos), instructions];
}

function glyfTable(data, numGlyphsHint) {
  const h = new Reader(data);
  h.u16(); h.u16(); // reserved, option flags
  const numGlyphs = h.u16(), indexFormat = h.u16();
  const sizes = Array.from({ length: 7 }, () => h.u32());
  let pos = h.pos;
  const [nContour, nPoints, flags, glyphs, composites, bbox, instr] = sizes.map(n => { const r = new Reader(data, pos); pos += n; return r; });
  if (numGlyphsHint !== undefined && numGlyphsHint !== numGlyphs) throw new Error(`woff2: glyf (${numGlyphs}) and maxp (${numGlyphsHint}) disagree on the glyph count`);
  const bitmapLen = 4 * Math.floor((numGlyphs + 31) / 32);
  const bitmap = bbox.bytes(bitmapLen);
  const explicit = i => (bitmap[i >> 3] >> (7 - (i & 7))) & 1;
  const out = [];
  for (let i = 0; i < numGlyphs; i++) {
    const nc = nContour.i16();
    if (nc === 0) { out.push(Buffer.alloc(0)); continue; }
    if (nc < 0) {
      if (!explicit(i)) throw new Error(`woff2: composite glyph ${i} has no explicit bounding box`);
      const box = bbox.bytes(8);
      const [records, hasInstr] = composite(composites);
      const parts = [Buffer.from([0xff, 0xff]), box, records];
      if (hasInstr) {
        const n = glyphs.u255();
        const len = Buffer.alloc(2); len.writeUInt16BE(n);
        parts.push(len, instr.bytes(n));
      }
      out.push(Buffer.concat(parts));
      continue;
    }
    const ends = [];
    let total = 0;
    for (let c = 0; c < nc; c++) { total += nPoints.u255(); ends.push(total - 1); }
    const pts = triplets(flags, glyphs, total);
    const n = glyphs.u255();
    const code = instr.bytes(n);
    let xMin, yMin, xMax, yMax;
    if (explicit(i)) { xMin = bbox.i16(); yMin = bbox.i16(); xMax = bbox.i16(); yMax = bbox.i16(); }
    else {
      xMin = Math.min(...pts.map(p => p.x)); xMax = Math.max(...pts.map(p => p.x));
      yMin = Math.min(...pts.map(p => p.y)); yMax = Math.max(...pts.map(p => p.y));
    }
    // plain encoding: every flag one byte, every coordinate a 16-bit delta
    const b = Buffer.alloc(10 + 2 * nc + 2 + n + total * 5);
    let o = 0;
    o = b.writeInt16BE(nc, o); o = b.writeInt16BE(xMin, o); o = b.writeInt16BE(yMin, o); o = b.writeInt16BE(xMax, o); o = b.writeInt16BE(yMax, o);
    for (const e of ends) o = b.writeUInt16BE(e, o);
    o = b.writeUInt16BE(n, o);
    code.copy(b, o); o += n;
    for (const p of pts) b[o++] = p.on ? 1 : 0;
    let px = 0;
    for (const p of pts) { o = b.writeInt16BE(p.x - px, o); px = p.x; }
    let py = 0;
    for (const p of pts) { o = b.writeInt16BE(p.y - py, o); py = p.y; }
    out.push(b);
  }
  // glyf with every glyph padded to 4 bytes, and the loca that indexes it
  const padded = out.map(g => (g.length % 4 ? Buffer.concat([g, Buffer.alloc(4 - (g.length % 4))]) : g));
  const loca = Buffer.alloc((numGlyphs + 1) * (indexFormat ? 4 : 2));
  let off = 0;
  for (let i = 0; i <= numGlyphs; i++) {
    if (indexFormat) loca.writeUInt32BE(off, i * 4); else loca.writeUInt16BE(off / 2, i * 2);
    if (i < numGlyphs) off += padded[i].length;
  }
  return { glyf: Buffer.concat(padded), loca };
}

function checksum(buf) {
  let sum = 0;
  const b = buf.length % 4 ? Buffer.concat([buf, Buffer.alloc(4 - (buf.length % 4))]) : buf;
  for (let i = 0; i < b.length; i += 4) sum = (sum + b.readUInt32BE(i)) >>> 0;
  return sum;
}

/** WOFF2 bytes in, a TrueType (sfnt) Buffer out. */
export function woff2ToSfnt(input) {
  const r = new Reader(Buffer.from(input));
  if (r.u32() !== 0x774f4632) throw new Error('woff2: not a WOFF2 file');
  const flavor = r.u32();
  r.u32(); // length
  const numTables = r.u16();
  r.u16(); r.u32(); // reserved, totalSfntSize
  const compressedSize = r.u32();
  r.pos += 4 + 20; // version, metadata and private blocks
  if (flavor === 0x74746366) throw new Error('woff2: font collections are not supported');
  const tables = [];
  for (let i = 0; i < numTables; i++) {
    const flags = r.u8();
    const tag = (flags & 0x3f) === 63 ? r.bytes(4).toString('latin1') : KNOWN_TAGS[flags & 0x3f];
    const version = flags >> 6;
    const origLength = r.base128();
    const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0;
    if (transformed && tag !== 'glyf' && tag !== 'loca') throw new Error(`woff2: transformed ${tag} table is not supported`);
    const length = transformed ? r.base128() : origLength;
    tables.push({ tag, transformed, length });
  }
  const data = brotliDecompressSync(r.bytes(compressedSize));
  let pos = 0;
  for (const t of tables) { t.data = data.subarray(pos, pos + t.length); pos += t.length; }
  const glyf = tables.find(t => t.tag === 'glyf');
  if (glyf?.transformed) {
    const maxp = tables.find(t => t.tag === 'maxp');
    const out = glyfTable(glyf.data, maxp ? maxp.data.readUInt16BE(4) : undefined);
    glyf.data = out.glyf;
    tables.find(t => t.tag === 'loca').data = out.loca;
  }
  tables.sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
  const n = tables.length;
  const entrySelector = Math.floor(Math.log2(n));
  const head = Buffer.alloc(12 + 16 * n);
  head.writeUInt32BE(flavor, 0); head.writeUInt16BE(n, 4);
  head.writeUInt16BE(16 * 2 ** entrySelector, 6); head.writeUInt16BE(entrySelector, 8); head.writeUInt16BE(16 * n - 16 * 2 ** entrySelector, 10);
  const body = [];
  let offset = head.length;
  tables.forEach((t, i) => {
    head.write(t.tag, 12 + 16 * i, 'latin1');
    head.writeUInt32BE(checksum(t.data), 16 + 16 * i);
    head.writeUInt32BE(offset, 20 + 16 * i);
    head.writeUInt32BE(t.data.length, 24 + 16 * i);
    const pad = (4 - (t.data.length % 4)) % 4;
    body.push(t.data, Buffer.alloc(pad));
    offset += t.data.length + pad;
  });
  return Buffer.concat([head, ...body]);
}
