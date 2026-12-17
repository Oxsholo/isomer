// The deploy step refuses a release whose site is missing any proof picture: each base pair and thumbnail the records
// call for, each wrong-setting frame a page offers, and anything a page names under /captures/. Each case doctors a
// small release, writes its manifest again (so only the proof check can catch it) and runs deploy.mjs --dry-run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { writeManifest } from '../../../scripts/release/manifest.mjs';

const REPO = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../..');
const DEPLOY = join(REPO, 'apps/site/scripts/deploy.mjs');
// Real, tiny pictures: a 4 x 3 RGB PNG and a JPEG whose markers are whole (frame 4 x 3, scan, end marker).
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const head = Buffer.alloc(8); head.writeUInt32BE(data.length); head.write(type, 4, 'latin1'); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data]))); return Buffer.concat([head, data, crc]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(4, 0); ihdr.writeUInt32BE(3, 4); ihdr[8] = 8; ihdr[9] = 2;
const rows = Buffer.concat(Array.from({ length: 3 }, (_, y) => Buffer.from([0, ...Array.from({ length: 12 }, (_, i) => (i * 20 + y * 40) & 255)])));
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0,
  0xff, 0xc0, 0, 11, 8, 0, 3, 0, 4, 1, 1, 0x11, 0, 0xff, 0xda, 0, 8, 1, 1, 0, 0, 0x3f, 0, 0x12, 0x34, 0x56, 0xff, 0xd9]);
const TIMES = { ember: [0, 1, 3.4, 7], gilt: [0, 2] };

function release() {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-deploy-proof-'));
  const put = (rel, data) => { mkdirSync(join(dir, rel, '..'), { recursive: true }); writeFileSync(join(dir, rel), data); };
  put('site/r/index.json', JSON.stringify({ items: Object.keys(TIMES).map((name) => ({ name })) }));
  put('holding/_worker.js', 'export default {}');
  const method = '<main><section data-proof-stage>';
  for (const [name, times] of Object.entries(TIMES)) {
    const frames = times.map((t) => ({ t, variant: 'base', files: { web: 'a', ios: 'b' } }));
    put(`ios/effects/${name}/parity.json`, JSON.stringify({ effect: name, frames }));
    let page = `<main>${name}`;
    for (const t of times) for (const side of ['web', 'ios']) {
      put(`site/captures/${name}/${side}-t${t}.png`, PNG); put(`site/captures/${name}/${side}-t${t}.jpg`, JPG);
      page += `<img src="/captures/${name}/${side}-t${t}.png"><img src="/captures/${name}/${side}-t${t}.jpg">`;
    }
    put(`site/effects/${name}.html`, page + '</main>');
  }
  // the parity page's selectable wrong setting for Ember, named in the page payload only (as the real site does)
  for (const t of TIMES.ember) put(`site/captures/ember/horizon-raised-t${t}.png`, PNG);
  put('site/method.html', method + '</section></main>');
  put('site/__next.__PAGE__.txt', JSON.stringify({ variants: { 'horizon-raised': Object.fromEntries(TIMES.ember.map((t) => [t, `/captures/ember/horizon-raised-t${t}.png`])) } }));
  return dir;
}

function deploy(dir) {
  writeManifest(dir, { commit: 'a'.repeat(40), parts: ['site', 'ios', 'holding'] });
  try {
    const out = execFileSync(process.execPath, [DEPLOY, dir, '--cloudflare', '--dry-run'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { code: 0, out };
  } catch (e) { return { code: e.status, out: `${e.stdout}${e.stderr}` }; }
}

const cases = [
  ['Ember\'s browser frame and thumbnail at t=3.4 removed', (d) => { rmSync(join(d, 'site/captures/ember/web-t3.4.png')); rmSync(join(d, 'site/captures/ember/web-t3.4.jpg')); }, /captures\/ember\/web-t3\.4\.png is missing/],
  ['only a thumbnail removed', (d) => rmSync(join(d, 'site/captures/gilt/ios-t2.jpg')), /captures\/gilt\/ios-t2\.jpg is missing/],
  ['one wrong-setting frame removed', (d) => rmSync(join(d, 'site/captures/ember/horizon-raised-t1.png')), /horizon-raised-t1\.png is missing/],
  ['a frame removed and the page built without it', (d) => {
    rmSync(join(d, 'site/captures/ember/ios-t7.png'));
    const p = join(d, 'site/effects/ember.html');
    writeFileSync(p, readFileSync(p, 'utf8').replace('<img src="/captures/ember/ios-t7.png">', ''));
  }, /ember\/ios-t7\.png/],
  ['a frame replaced by an empty file', (d) => writeFileSync(join(d, 'site/captures/gilt/web-t0.png'), ''), /gilt\/web-t0\.png is not a PNG/],
  ['a frame cut to its first 12 bytes', (d) => writeFileSync(join(d, 'site/captures/ember/ios-t1.png'), PNG.subarray(0, 12)), /ember\/ios-t1\.png (is cut off|has no image header)/],
  ['a frame cut off before its end chunk', (d) => writeFileSync(join(d, 'site/captures/ember/web-t0.png'), PNG.subarray(0, PNG.length - 12)), /ember\/web-t0\.png is cut off/],
  ['a frame with damaged pixel data', (d) => { const b = Buffer.from(PNG); b[45] ^= 0xff; writeFileSync(join(d, 'site/captures/gilt/ios-t0.png'), b); }, /gilt\/ios-t0\.png has a damaged IDAT chunk/],
  ['a thumbnail cut off', (d) => writeFileSync(join(d, 'site/captures/ember/web-t7.jpg'), JPG.subarray(0, JPG.length - 4)), /ember\/web-t7\.jpg is cut off/],
  ['an effect with no record in the release', (d) => rmSync(join(d, 'ios/effects/gilt'), { recursive: true }), /gilt has no readable record/],
  ['the method page without its proof section', (d) => writeFileSync(join(d, 'site/method.html'), '<main></main>'), /no proof section/],
  ['a page naming a capture the release does not hold', (d) => {
    const p = join(d, 'site/effects/gilt.html');
    writeFileSync(p, readFileSync(p, 'utf8') + '<img src="/captures/gilt/web-t9.png">');
  }, /gilt\/web-t9\.png is missing/],
];

test('the intact release passes the deploy check', () => {
  const d = release();
  try { const r = deploy(d); assert.equal(r.code, 0, r.out); assert.match(r.out, /verified/); }
  finally { rmSync(d, { recursive: true, force: true }); }
});

for (const [name, doctor, why] of cases) {
  test(`refused: ${name}`, () => {
    const d = release();
    try {
      doctor(d);
      const r = deploy(d);
      assert.equal(r.code, 2, r.out);
      assert.match(r.out, why);
    } finally { rmSync(d, { recursive: true, force: true }); }
  });
}
