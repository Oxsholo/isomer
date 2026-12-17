// The image input (G8) and shader text (G4) on every side: the GLSL helpers both platforms compile, and the
// pieces the web runtime, the test page and the SwiftUI view add when a spec has an image.
//
// One RGBA image per effect, read texel by texel: texelFetch on WebGL2 and read() on Metal, with the bilinear
// blend written out in shader code, so neither GPU's filtering hardware decides a pixel. The GLSL entry takes
// it as `sampler2D image` right after t; Metal gets `texture2d<half> image` (what SwiftUI's
// Shader.Argument.image converts to). Image pixel (0, 0) is the top-left of the PNG on both sides.
import { bakeText } from './text-atlas.mjs';

// shortest decimal that parses to the same float32, so GLSL and Metal start from one value
export function f32(v) {
  const f = Math.fround(v);
  if (Number.isInteger(f) && Math.abs(f) < 1e7) return `${f}.0`;
  for (let p = 1; p <= 9; p++) {
    const s = f.toPrecision(p);
    if (Math.fround(Number(s)) === f) return /[.e]/.test(s) ? s : `${s}.0`;
  }
  return String(f);
}
const vec4 = a => `vec4(${a.map(f32).join(', ')})`;

export function imageHelper({ width, height }) {
  return `// isomer image: one ${width} x ${height} RGBA image, pixel (0, 0) at the top left, read texel by texel.
const ivec2 isomer_image_size = ivec2(${width}, ${height});
// The texel at p, clamped to the image and snapped to its 8-bit value (Metal reads the texture as half).
highp vec4 isomer_texel(sampler2D image, ivec2 p) {
    highp vec4 c = texelFetch(image, clamp(p, ivec2(0), isomer_image_size - 1), 0);
    return floor(c * 255.0 + 0.5) / 255.0;
}
// Bilinear between the four texels round p (image pixels, texel centres at + 0.5), in shader code.
highp vec4 isomer_image(sampler2D image, highp vec2 p) {
    highp vec2 f = p - 0.5;
    highp vec2 c = floor(f);
    highp vec2 w = f - c;
    ivec2 q = ivec2(clamp(c, vec2(-1.0), vec2(isomer_image_size)));
    highp vec4 lo = mix(isomer_texel(image, q), isomer_texel(image, q + ivec2(1, 0)), w.x);
    highp vec4 hi = mix(isomer_texel(image, q + ivec2(0, 1)), isomer_texel(image, q + ivec2(1, 1)), w.x);
    return mix(lo, hi, w.y);
}

`;
}

export function textHelper(spec, atlas) {
  const { text } = spec;
  const n = atlas.glyphs.length;
  return `// isomer text: ${JSON.stringify(text.string)} in ${text.font} ${text.weight} at ${text.sizePts} pt, laid out by isomer build.
// Points, origin at the start of the baseline, y up. The image is its ${atlas.width} x ${atlas.height} signed distance atlas.
const int isomer_text_count = ${n};
const float isomer_text_scale = ${f32(atlas.scale)}; // atlas pixels per point
const float isomer_text_spread = ${f32(atlas.spread)}; // isomer_text clamps at plus or minus this many points
const vec3 isomer_text_metrics = vec3(${[atlas.metrics.advance, atlas.metrics.ascent, atlas.metrics.descent].map(f32).join(', ')}); // advance, ascent, descent
const vec4 isomer_text_bounds = ${vec4(atlas.bounds)}; // ink: left, bottom, right, top
// per glyph: its atlas cell placed in points (left, bottom, right, top), and the cell in the atlas (x, y, w, h)
const vec4 isomer_text_box[${n}] = vec4[${n}](${atlas.glyphs.map(g => `\n    ${vec4(g.box)}`).join(',')});
const vec4 isomer_text_rect[${n}] = vec4[${n}](${atlas.glyphs.map(g => `\n    ${vec4(g.rect)}`).join(',')});
// Signed distance in points from p to the nearest glyph edge: negative inside the letters.
// The loop's bound is isomer_text_count plus a zero the compiler cannot see is zero (-1e30 + 1e30 for any point
// nearer than 1e30), so Direct3D's compiler keeps it a loop instead of unrolling every glyph at every call: same
// glyphs, same answer, a far cheaper compile (an effect calling this many times per pixel took tens of seconds to
// compile on Windows). It folds min(abs(p.x), 0.0) to zero, so that simpler form does not work.
highp float isomer_text(sampler2D image, highp vec2 p) {
    highp float d = isomer_text_spread;
    int n = isomer_text_count + clamp(int(min(-abs(p.x), -1e30) + 1e30), -1, 0);
    for (int i = 0; i < n; i++) {
        highp vec4 b = isomer_text_box[i];
        if (p.x > b.x && p.x < b.z && p.y > b.y && p.y < b.w) {
            highp vec4 r = isomer_text_rect[i];
            highp vec2 q = vec2(r.x + (p.x - b.x) * isomer_text_scale, r.y + (b.w - p.y) * isomer_text_scale);
            d = min(d, (0.5 - isomer_image(image, q).r) * 2.0 * isomer_text_spread);
        }
    }
    return d;
}

`;
}

// The image the spec draws with: { width, height, png, file } with png the bytes both platforms load, or null.
// A text spec bakes its atlas; any other image spec copies its fixture PNG. Fills spec.image and spec.atlas.
export function prepareImage(spec, readFixture) {
  if (!spec.image && !spec.text) return null;
  if (spec.text) {
    const atlas = bakeText(spec.text);
    spec.atlas = atlas;
    spec.image = { width: atlas.width, height: atlas.height, file: `${spec.name}-atlas.png` };
    return { ...spec.image, png: atlas.png };
  }
  spec.image.file = `${spec.name}-image.png`;
  return { ...spec.image, png: readFixture() };
}

export const imageHelpers = spec => (spec.image ? imageHelper(spec.image) + (spec.atlas ? textHelper(spec, spec.atlas) : '') : '');

// ---------------------------------------------------------------- web

export const webImageExports = spec => [
  `// The image this effect reads: ${spec.text ? 'its baked glyph atlas' : 'a host image'}, ${spec.image.width} x ${spec.image.height}. Test pages load ../${spec.image.file}.`,
  `export const IMAGE = { width: ${spec.image.width}, height: ${spec.image.height}, file: '${spec.image.file}' };`,
  `// Decode an image URL into the exact bytes the shader reads: no colour conversion, premultiplied alpha.`,
  `export async function loadImage(url) {`,
  `  const blob = await (await fetch(url)).blob();`,
  `  return createImageBitmap(blob, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });`,
  `}`,
];

// after the uniform locations: one RGBA8 texture on unit 0, nearest, no mipmaps, zero until render.image()
export const webImageMount = () => [
  `  const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);`,
  `  for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);`,
  `  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, IMAGE.width, IMAGE.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);`,
  `  gl.uniform1i(u.isomer_sampler, 0);`,
];

export const webImageRender = () => [`    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);`];

// render.image(source): upload an ImageBitmap (loadImage), image element, canvas or ImageData of exactly IMAGE's size.
// An <img> is measured by its decoded pixels (naturalWidth): its width and height are the size it is displayed at.
export const webImageSetter = () => [
  `  render.image = source => {`,
  `    const w = 'naturalWidth' in source ? source.naturalWidth : source.width, h = 'naturalHeight' in source ? source.naturalHeight : source.height;`,
  `    if (w !== IMAGE.width || h !== IMAGE.height) throw new Error(\`image is \${w} x \${h}, the effect reads \${IMAGE.width} x \${IMAGE.height}\`);`,
  `    gl.bindTexture(gl.TEXTURE_2D, tex);`,
  `    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);`,
  `    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);`,
  `  };`,
];

export const webImageDispose = () => ' gl.deleteTexture(tex);';

// ---------------------------------------------------------------- SwiftUI

// The image argument: SwiftUI rasterises an Image for the shader. Giving the CGImage the display's scale makes
// its size in pixels the PNG's whether SwiftUI draws at points times scale or at the image's own pixels.
export const swiftImageArg = () => '.image(Image(decorative: image, scale: displayScale))';

export const swiftImageLoader = spec => `
    /// A PNG from the main bundle, as the shader's image, or nil when it is not there. isomer build copies
    /// ${spec.image.file} into the showcase; isomer add writes it next to this view for the app target.
    static func bundleImage(_ name: String) -> CGImage? {
        UIImage(named: name)?.cgImage
    }

    /// Drawn instead of the effect when there is no image: a readable note, not a crash.
    private var missingImage: some View {
        Text("${spec.text
    ? `${spec.view}: ${spec.image.file} is missing from the app bundle. Add it to the app target's resources (isomer add writes it to Isomer/).`
    : `${spec.view}: no image. Pass image: a ${spec.image.width} x ${spec.image.height} CGImage.`}")
            .font(.footnote.monospaced())
            .foregroundStyle(.white)
            .multilineTextAlignment(.center)
            .padding()
            .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
`;
