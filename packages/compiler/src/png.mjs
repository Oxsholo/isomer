// PNG in and out for the image input. Writing is deterministic by construction: no zlib. node:zlib's deflate
// output depends on the zlib build (Chromium's fork hashes differently on x86 and ARM), and isomer build --check
// compares bytes, so the encoder here uses fixed Huffman codes with run-length matches only (distance 1).
// The same pixels give the same bytes on every machine and Node version.

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function adler32(buf) {
  let a = 1, b = 0;
  for (const x of buf) { a = (a + x) % 65521; b = (b + a) % 65521; }
  return ((b << 16) | a) >>> 0;
}

class Bits {
  constructor() { this.out = []; this.acc = 0; this.n = 0; }
  // value's low `count` bits, least significant first
  put(value, count) {
    for (let i = 0; i < count; i++) {
      this.acc |= ((value >> i) & 1) << this.n;
      if (++this.n === 8) { this.out.push(this.acc); this.acc = 0; this.n = 0; }
    }
  }
  // a Huffman code, most significant bit first
  code(value, count) { for (let i = count - 1; i >= 0; i--) this.put((value >> i) & 1, 1); }
  bytes() { if (this.n) this.out.push(this.acc); return Buffer.from(this.out); }
}

// RFC 1951 3.2.6 fixed literal/length codes
function symbol(bits, s) {
  if (s < 144) bits.code(0x30 + s, 8);
  else if (s < 256) bits.code(0x190 + s - 144, 9);
  else if (s < 280) bits.code(s - 256, 7);
  else bits.code(0xc0 + s - 280, 8);
}
const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];

// zlib stream: one fixed-Huffman block; a run of a repeated byte is a match at distance 1
export function deflateRle(data) {
  const bits = new Bits();
  bits.put(1, 1); bits.put(1, 2); // BFINAL, BTYPE = fixed
  for (let i = 0; i < data.length;) {
    let run = 0;
    if (i > 0) while (run < 258 && i + run < data.length && data[i + run] === data[i - 1]) run++;
    if (run >= 3) {
      let k = LEN_BASE.length - 1;
      while (LEN_BASE[k] > run) k--;
      symbol(bits, 257 + k);
      bits.put(run - LEN_BASE[k], LEN_EXTRA[k]);
      bits.code(0, 5); // distance code 0: distance 1
      i += run;
    } else {
      symbol(bits, data[i]);
      i++;
    }
  }
  symbol(bits, 256);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(adler32(data));
  return Buffer.concat([Buffer.from([0x78, 0x01]), bits.bytes(), tail]);
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])));
  return Buffer.concat([head, data, crc]);
}

/** An 8-bit RGB PNG tagged sRGB, from width * height * 3 bytes, rows top to bottom. */
export function encodePngRgb(width, height, rgb) {
  if (rgb.length !== width * height * 3) throw new Error('png: pixel data does not match the size');
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * width * 3, width * 3).copy(raw, y * (width * 3 + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolour
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('sRGB', Buffer.from([0])),
    chunk('IDAT', deflateRle(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Size and format from a PNG's header: { width, height, bitDepth, colorType }. */
export function pngInfo(buf) {
  const sig = '89504e470d0a1a0a';
  if (buf.length < 33 || buf.subarray(0, 8).toString('hex') !== sig || buf.toString('latin1', 12, 16) !== 'IHDR') throw new Error('not a PNG file');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bitDepth: buf[24], colorType: buf[25] };
}
