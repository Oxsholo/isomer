// The image input (G8) and shader text (G4): spec fields, the rewriter, the font, the atlas and the build.
// The browser render is in image-text-browser.test.mjs.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { inflateSync } from 'node:zlib';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { build } from '../src/build.mjs';
import { validateSpec } from '../src/spec.mjs';
import { glslToMsl, GlslError } from '../src/glsl-to-msl.mjs';
import { layoutLine, bakeText, FONT_DIR, PX_PER_EM } from '../src/text-atlas.mjs';
import { woff2ToSfnt } from '../src/woff2.mjs';
import { encodePngRgb, deflateRle, pngInfo } from '../src/png.mjs';
import { main } from '../bin/isomer.mjs';

const require = createRequire(import.meta.url);
const fontkit = require('fontkit');
const { PNG } = createRequire(new URL('../../checker/score/package.json', import.meta.url))('pngjs');
const FIXTURE = fileURLToPath(new URL('./fixtures/isomerText.yaml', import.meta.url));
const TEXT = { string: 'Isomer', font: 'Mona Sans', sizePts: 96, weight: 700 };
const quiet = fn => { const [log, err] = [console.log, console.error]; console.log = console.error = () => {}; try { return fn(); } finally { console.log = log; console.error = err; } };
// every temporary folder a test here makes is removed when the file's tests finish
const madeDirs = [];
const tempDir = () => { const d = mkdtempSync(join(tmpdir(), 'isomer-image-')); madeDirs.push(d); return d; };
after(() => { for (const d of madeDirs) rmSync(d, { recursive: true, force: true }); });

// ---------------------------------------------------------------- the rewriter

const imageEntry = (body, extra = '') => `${extra}vec4 fx(vec2 uv, float t, sampler2D image, float k) {\n${body}\n    return vec4(k);\n}\n`;
const imageMsl = src => glslToMsl(src, { name: 'fx', image: true });
const rejects = (src, options, pattern) => assert.throws(() => glslToMsl(src, { name: 'fx', ...options }), e => e instanceof GlslError && pattern.test(e.message));

test('rewriter: texelFetch becomes read() at the same integer texel, sampler2D becomes texture2d<half>', () => {
  const out = imageMsl(imageEntry('    vec4 c = texelFetch(image, ivec2(3, 4), 0);', 'vec4 g(sampler2D im, ivec2 p) { return texelFetch(im, p, 0); }\n'));
  assert.match(out.msl, /static float4 fx_g\(texture2d<half> im, int2 p\) \{ return \(floor\(float4\(im\.read\(uint2\(p\)\)\) \* 255\.0 \+ 0\.5\) \/ 255\.0\); \}/);
  assert.match(out.msl, /float4 c = \(floor\(float4\(image\.read\(uint2\(int2\(3, 4\)\)\)\) \* 255\.0 \+ 0\.5\) \/ 255\.0\);/);
  assert.match(out.msl, /\[\[ stitchable \]\] half4 fx\(float2 position, half4 color, float2 size, float t, texture2d<half> image,\n\s+float k\)/);
  assert.equal(out.image, 'image');
  assert.deepEqual(out.params, [{ type: 'float', name: 'k' }]);
});

// float16 rounding as Metal's texture2d<half> read does it (round to nearest even, 11 significant bits)
const toHalf = x => {
  const e = Math.floor(Math.log2(Math.abs(x)));
  const step = 2 ** (e - 10);
  const q = x / step, f = Math.floor(q);
  return (q - f > 0.5 || (q - f === 0.5 && f % 2) ? f + 1 : f) * step;
};

test('rewriter: a direct texelFetch returns the 8-bit value WebGL does, not the half the texture holds', () => {
  // every 8-bit level: WebGL hands the shader c / 255 in float32; Metal reads half(c / 255). The translated
  // snap floor(x * 255 + 0.5) / 255 in float32 gets the WebGL number back; the bare half does not.
  const f = Math.fround;
  let bare = 0;
  for (let c = 1; c < 255; c++) {
    const web = f(c / 255);
    const half = toHalf(c / 255);
    if (f(half) !== web) bare++;
    assert.equal(f(f(Math.floor(f(f(half) * 255) + 0.5)) / 255), web, `level ${c}`);
  }
  assert.ok(bare > 200, `only ${bare} levels differ as bare half`);
  // step(0.50196, red) is 1 on the web for red 128 and was 0 on Metal
  assert.equal(toHalf(128 / 255), 0.501953125);
  assert.ok(f(128 / 255) >= f(0.50196) && toHalf(128 / 255) < f(0.50196));
  const out = imageMsl(imageEntry('    float s = step(0.50196, texelFetch(image, ivec2(0), 0).r);'));
  assert.match(out.msl, /step\(0\.50196, \(floor\(float4\(image\.read\(uint2\(int2\(0\)\)\)\) \* 255\.0 \+ 0\.5\) \/ 255\.0\)\.r\)/);
  assert.doesNotMatch(out.msl, /[^(]float4\(image\.read/);
});

test('rewriter: the image is only for specs that declare it, sits right after t, and reads level 0', () => {
  rejects(imageEntry('    vec4 c = texelFetch(image, ivec2(0), 0);'), {}, /sampler2D: textures are not in the v1 subset/);
  rejects(entryWithout('    vec4 c = texelFetch(image, ivec2(0), 0);'), {}, /texelFetch: textures are not in the v1 subset/);
  rejects('vec4 fx(vec2 uv, float t, float k) { return vec4(k); }\n', { image: true }, /takes sampler2D image right after t/);
  rejects('vec4 fx(vec2 uv, float t, float k, sampler2D image) { return vec4(k); }\n', { image: true }, /takes sampler2D image right after t/);
  rejects(imageEntry('    vec4 c = texelFetch(image, ivec2(0), 1);'), { image: true }, /level 0 only/);
  rejects(imageEntry('    vec4 c = texture(image, uv);'), { image: true }, /texture: textures are not in the v1 subset/);
  // pixel geometry: displayScale first, then the image
  const px = glslToMsl('vec4 fx(vec2 uv, vec2 pixel, float t, sampler2D image) { return texelFetch(image, ivec2(pixel), 0); }\n', { name: 'fx', image: true });
  assert.match(px.msl, /float t, float displayScale, texture2d<half> image\)/);
});
const entryWithout = body => `vec4 fx(vec2 uv, float t) {\n${body}\n    return vec4(0.0);\n}\n`;

test('rewriter: a const array initialiser becomes a brace list; array constructors elsewhere are refused', () => {
  const src = 'const vec4 box[2] = vec4[2](\n    vec4(1.0), // first\n    vec4(2.0));\nconst int n[] = int[](1, 2);\n' + entryWithout('    float a = box[1].x + float(n[0]);');
  const out = glslToMsl(src, { name: 'fx' }).msl;
  assert.match(out, /constant float4 fx_box\[2\] = \{\n    float4\(1\.0\), \/\/ first\n    float4\(2\.0\)\};/);
  assert.match(out, /constant int fx_n\[\] = \{1, 2\};/);
  assert.match(out, /float a = fx_box\[1\]\.x \+ float\(fx_n\[0\]\);/);
  rejects('float g(vec2 a[2]) { return a[0].x; }\n' + entryWithout('    float b = g(vec2[2](vec2(0.0), vec2(1.0)));'), {}, /array constructor may only initialise an array declaration/);
});

test('rewriter: an element of a const int array keeps its range, so int arithmetic on it is accepted', () => {
  const src = 'const int sizes[3] = int[3](4, 8, 16);\n' + entryWithout('    int a = sizes[1] * 1000 + 1;');
  assert.doesNotThrow(() => glslToMsl(src, { name: 'fx' }));
});

// ---------------------------------------------------------------- spec fields

const fixtureRaw = () => parse(readFileSync(FIXTURE, 'utf8'));

test('spec: text and image need the image input, one or the other, and valid values', () => {
  const raw = fixtureRaw();
  const spec = validateSpec(raw, 'isomerText.yaml', 'isomerText');
  assert.deepEqual(spec.text, TEXT);
  assert.equal(spec.image, undefined);
  const bad = (patch, pattern) => assert.throws(() => validateSpec({ ...raw, ...patch }, 'x.yaml'), pattern);
  bad({ inputs: ['time', 'size'] }, /need "image" in inputs/);
  bad({ image: { width: 4, height: 4 } }, /image or text, not both/);
  bad({ text: { ...TEXT, font: 'Helvetica' } }, /text.font must be "Mona Sans"/);
  bad({ text: { ...TEXT, weight: 1000 } }, /from 200 to 900/);
  bad({ text: { ...TEXT, string: 'two\nlines' } }, /one line/);
  bad({ text: { ...TEXT, sizePts: 0 } }, /sizePts/);
  bad({ text: { ...TEXT, colour: 'red' } }, /unknown field "colour"/);
  bad({ knobs: { image: { type: 'float', default: 0 } } }, /knob cannot be called image/);
  bad({ fixture: { times: [0], image: 'a.png' } }, /fixture.image is for host images/);
  const { text, ...hostRaw } = raw;
  const host = patch => validateSpec({ ...hostRaw, ...patch }, 'x.yaml');
  assert.throws(() => host({}), /needs image: \{ width, height \}/);
  assert.throws(() => host({ image: { width: 4, height: 2.5 } }), /image.height must be a whole number/);
  assert.throws(() => host({ image: { width: 4, height: 4 } }), /needs fixture.image/);
  assert.deepEqual(host({ image: { width: 4, height: 3 }, fixture: { times: [0], image: 'pic.png' } }).image, { width: 4, height: 3 });
});

test('spec: a character the font lacks fails the build with the character named', () => {
  const dir = tempDir();
  try {
    const path = join(dir, 'isomerText.yaml');
    writeFileSync(path, readFileSync(FIXTURE, 'utf8').replace('string: Isomer', 'string: "Isomer ☃"'));
    assert.throws(() => build(path, { root: dir }), /text: Mona Sans has no glyph for "☃"/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ---------------------------------------------------------------- font and layout

test('woff2: the decoded TrueType outlines equal fontkit\'s own WOFF2 reading, glyph for glyph', () => {
  for (const file of ['MonaSans-latin.woff2', 'MonaSans-latin-ext.woff2']) {
    const buf = readFileSync(FONT_DIR + file);
    const ttf = fontkit.create(woff2ToSfnt(buf)), w2 = fontkit.create(buf);
    assert.equal(ttf.numGlyphs, w2.numGlyphs);
    for (let i = 0; i < w2.numGlyphs; i++) assert.deepEqual(ttf.getGlyph(i).path.commands, w2.getGlyph(i).path.commands, `${file} glyph ${i}`);
  }
});

test('layout: advances are the font\'s at the weight, and the A-V pair is kerned by GPOS', () => {
  const font = fontkit.create(woff2ToSfnt(readFileSync(FONT_DIR + 'MonaSans-latin.woff2'))).getVariation({ wght: 700 });
  const [a, v] = ['A', 'V'].map(ch => font.glyphForCodePoint(ch.codePointAt(0)));
  const av = layoutLine({ string: 'AV', font: 'Mona Sans', weight: 700 });
  assert.deepEqual(av.glyphs.map(g => g.name), ['A', 'V']);
  // the pen moves by A's advance (hmtx with HVAR at wght 700) plus the pair kerning; V ends the line on its own advance
  const kern = av.glyphs[1].x - a.advanceWidth;
  assert.ok(Math.abs(av.advance - av.glyphs[1].x - v.advanceWidth) < 1e-9);
  assert.ok(kern < -50, `A-V kerning at 700 should be strongly negative, got ${kern}`);
  // the same pair at the lightest weight kerns harder: the GPOS value varies with wght
  const light = layoutLine({ string: 'AV', font: 'Mona Sans', weight: 200 });
  assert.ok(light.glyphs[1].x - fontkit.create(woff2ToSfnt(readFileSync(FONT_DIR + 'MonaSans-latin.woff2'))).getVariation({ wght: 200 }).glyphForCodePoint(65).advanceWidth < kern);
  // a pair with no kerning is plain advances
  const hh = layoutLine({ string: 'HH', font: 'Mona Sans', weight: 700 });
  assert.equal(hh.glyphs[1].x, font.glyphForCodePoint(72).advanceWidth);
  // a spec at 96 pt places glyphs at the layout's font units times 96 / unitsPerEm
  const atlas = bakeText(TEXT);
  const iso = layoutLine(TEXT);
  assert.equal(atlas.metrics.advance, iso.advance * 96 / iso.unitsPerEm);
  assert.equal(atlas.scale, PX_PER_EM / 96);
});

test('atlas: baking the same text in two separate processes gives the same PNG bytes', () => {
  const script = `import { bakeText } from ${JSON.stringify(new URL('../src/text-atlas.mjs', import.meta.url).href)};
process.stdout.write((await import('node:crypto')).createHash('sha256').update(bakeText(${JSON.stringify(TEXT)}).png).digest('hex'));`;
  const run = () => spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' });
  const [a, b] = [run(), run()];
  assert.equal(a.status, 0, a.stderr);
  assert.match(a.stdout, /^[0-9a-f]{64}$/);
  assert.equal(a.stdout, b.stdout);
  assert.equal(createHash('sha256').update(bakeText(TEXT).png).digest('hex'), a.stdout);
});

test('atlas: an 8-bit RGB PNG with R = G = B, inside the letters bright, far outside black', () => {
  const atlas = bakeText(TEXT);
  assert.deepEqual(pngInfo(atlas.png), { width: atlas.width, height: atlas.height, bitDepth: 8, colorType: 2 });
  const png = PNG.sync.read(atlas.png);
  let inside = 0;
  for (let i = 0; i < png.width * png.height; i++) {
    const [r, g, b] = png.data.subarray(i * 4, i * 4 + 3);
    assert.ok(r === g && g === b);
    if (r > 128) inside++;
  }
  assert.ok(inside > 0.15 * png.width * png.height && inside < 0.6 * png.width * png.height, `inside share ${inside / (png.width * png.height)}`);
  assert.equal(png.data[0], 0); // the corner of the I's cell is far outside
  // the I is a plain bar: the middle of its cell is inside, its top-left padding is outside
  const [x, y, w, h] = atlas.glyphs[0].rect;
  assert.ok(png.data[((y + (h >> 1)) * png.width + x + (w >> 1)) * 4] > 200);
  assert.equal(atlas.glyphs.length, 6);
});

test('png: the run-length deflate round-trips through zlib and pngjs', () => {
  for (const data of [Buffer.alloc(0), Buffer.from([7]), Buffer.alloc(70000, 3), Buffer.from(Array.from({ length: 5000 }, (_, i) => (i % 300 < 100 ? 0 : (i * 37) & 255)))]) {
    assert.ok(inflateSync(deflateRle(data)).equals(data));
  }
  const rgb = Buffer.from(Array.from({ length: 5 * 3 * 3 }, (_, i) => (i * 29) & 255));
  const png = PNG.sync.read(encodePngRgb(5, 3, rgb));
  for (let i = 0; i < 15; i++) assert.deepEqual([...png.data.subarray(i * 4, i * 4 + 4)], [...rgb.subarray(i * 3, i * 3 + 3), 255]);
});

// ---------------------------------------------------------------- the build

test('build --check: the text fixture builds into a temp root and then matches; a changed atlas byte is caught', () => {
  const root = tempDir();
  try {
    assert.equal(quiet(() => main(['build', FIXTURE], { root })), 0);
    assert.equal(quiet(() => main(['build', '--check', FIXTURE], { root })), 0);
    const atlas = join(root, 'effects/isomerText/isomerText-atlas.png');
    const bytes = readFileSync(atlas);
    assert.ok(bytes.equals(readFileSync(join(root, 'apps/showcase-ios/Sources/Generated/isomerText-atlas.png'))));
    bytes[bytes.length - 20] ^= 1;
    writeFileSync(atlas, bytes);
    const errors = [];
    const err = console.error;
    console.error = m => errors.push(m);
    try { assert.equal(main(['build', '--check', FIXTURE], { root }), 1); } finally { console.error = err; }
    assert.match(errors.join('\n'), /differs {2}effects\/isomerText\/isomerText-atlas\.png: binary content differs/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('build: the text fixture emits the image on both sides, the helper constants, and an atlas default in Swift', () => {
  const { files } = build(FIXTURE, { root: tempDir() });
  const get = suffix => files.find(f => f.path.endsWith(suffix)).content;
  const glsl = get('isomerText.glsl'), metal = get('isomerText.metal');
  assert.match(glsl, /const vec4 isomer_text_box\[6\] = vec4\[6\]\(/);
  assert.match(glsl, /vec4 isomerText\(vec2 uv, vec2 size, float t, sampler2D image, vec3 fill\)/);
  assert.match(metal, /constant float4 isomerText_isomer_text_box\[6\] = \{/);
  assert.match(metal, /static float isomerText_isomer_text\(texture2d<half> image, float2 p\)/);
  assert.match(metal, /float t, texture2d<half> image,\n\s+float3 fill\)/);
  const js = get('web/isomerText.js');
  assert.match(js, /export const IMAGE = \{ width: \d+, height: \d+, file: 'isomerText-atlas.png' \};/);
  assert.match(js, /gl\.TEXTURE_MIN_FILTER, gl\.NEAREST\]/);
  assert.match(js, /o = isomerText\(uv, r \/ dpr, t, isomer_sampler, fill\);/);
  assert.match(get('web/index.html'), /render\.image\(await loadImage\(`\.\.\/\$\{IMAGE\.file\}`\)\);/);
  const swift = get('IsomerTextView.swift');
  assert.match(swift, /var image: CGImage\?\n/);
  assert.match(swift, /image: CGImage\? = IsomerTextView\.bundleImage\("isomerText-atlas\.png"\),/);
  // an atlas missing from the bundle draws a readable note instead of crashing in init
  assert.doesNotMatch(swift, /fatalError/);
  assert.match(swift, /static func bundleImage\(_ name: String\) -> CGImage\? \{\n\s+UIImage\(named: name\)\?\.cgImage\n\s+\}/);
  assert.match(swift, /if let image \{\n\s+Rectangle\(\)[\s\S]*\} else \{\n\s+missingImage\n\s+\}/);
  assert.match(swift, /Text\("IsomerTextView: isomerText-atlas\.png is missing from the app bundle\./);
  assert.match(swift, /\.float2\(geo\.size\), \.float\(t\), \.image\(Image\(decorative: image, scale: displayScale\)\),\n\s+\.float3\(fill\.x, fill\.y, fill\.z\)/);
  assert.match(swift, /@Environment\(\\\.displayScale\) private var displayScale/);
  assert.doesNotMatch(get('IsomerTextView+TestMode.swift'), /image:/);
  const item = JSON.parse(get('registry-item.json'));
  const atlas = get('effects/isomerText/isomerText-atlas.png');
  const { png, ...facts } = item.isomer.image;
  assert.deepEqual(facts, { width: bakeText(TEXT).width, height: bakeText(TEXT).height, file: 'isomerText-atlas.png', path: 'effects/isomerText/isomerText-atlas.png', module: 'isomerText.image.js', text: TEXT });
  assert.equal(png.encoding, 'base64');
  assert.ok(Buffer.from(png.content, 'base64').equals(atlas), 'the item carries the atlas bytes for the app bundle');
  // the web files carry the atlas as a data URL module, the React component's default image
  assert.ok(!item.files.some(f => f.path.endsWith('.png')));
  const module = item.files.find(f => f.path === 'effects/isomerText/web/isomerText.image.js');
  assert.ok(module, 'the image module is a web file');
  assert.equal(module.content, get('web/isomerText.image.js'));
  const url = /export default 'data:image\/png;base64,([A-Za-z0-9+/=]+)';/.exec(module.content)[1];
  assert.ok(Buffer.from(url, 'base64').equals(atlas), 'the data URL decodes to the atlas');
});

test('build: a host image spec copies its fixture PNG, takes the image without a default, and the shim passes the fixture', () => {
  const dir = tempDir();
  try {
    writeFileSync(join(dir, 'pic.png'), encodePngRgb(4, 3, Buffer.alloc(36, 90)));
    const yaml = `name: picture
kind: background
inputs: [time, size, image]
image: { width: 4, height: 3 }
shader:
  lang: glsl
  source: |
    vec4 picture(vec2 uv, float t, sampler2D image) {
        return isomer_image(image, uv * vec2(isomer_image_size));
    }
platforms:
  ios: { effect: colorEffect }
  web: { mount: canvas }
fixture:
  times: [0]
  image: pic.png
`;
    writeFileSync(join(dir, 'picture.yaml'), yaml);
    const { files } = build(join(dir, 'picture.yaml'), { root: dir });
    const get = suffix => files.find(f => f.path.endsWith(suffix)).content;
    assert.ok(get('effects/picture/picture-image.png').equals(readFileSync(join(dir, 'pic.png'))));
    assert.ok(get('Generated/picture-image.png').equals(readFileSync(join(dir, 'pic.png'))));
    assert.match(get('PictureView.swift'), /init\(t: Float\? = nil,\n\s+image: CGImage\?\) \{/);
    assert.match(get('PictureView.swift'), /Text\("PictureView: no image\. Pass image: a 4 x 3 CGImage\."\)/);
    assert.match(get('PictureView+TestMode.swift'), /self\.init\(t: Optional\(t\),\n\s+image: PictureView\.bundleImage\("picture-image\.png"\)\)/);
    assert.doesNotMatch(get('picture.glsl'), /isomer_text/);
    // the fixture travels as a data URL module too: the registry's sample image
    const url = /export default 'data:image\/png;base64,([A-Za-z0-9+/=]+)';/.exec(get('web/picture.image.js'))[1];
    assert.ok(Buffer.from(url, 'base64').equals(readFileSync(join(dir, 'pic.png'))));
    assert.match(get('web/picture.image.js'), /A sample host image \(the test fixture\): 4 x 3 PNG/);
    writeFileSync(join(dir, 'picture.yaml'), yaml.replace('{ width: 4, height: 3 }', '{ width: 4, height: 4 }'));
    assert.throws(() => build(join(dir, 'picture.yaml'), { root: dir }), /fixture.image is 4 x 3, image says 4 x 4/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
