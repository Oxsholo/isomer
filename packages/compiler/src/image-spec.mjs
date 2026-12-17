// Spec fields for the image input (G8) and shader text (G4). Shader kinds only.
//   inputs: [time, size, image]         the entry takes `sampler2D image` right after t
//   image: { width, height }            a host image of this size; fixture.image is the PNG test mode uses
//   text: { string, font, sizePts, weight }   instead of image: the build lays out the line and bakes the atlas
import { TEXT_FONTS, MAX_TEXT_LENGTH } from './text-atlas.mjs';

const MAX_IMAGE = 4096;

export function validateImageFields(raw, { scene, knobs, fixture, fail }) {
  const hasInput = Array.isArray(raw.inputs) && raw.inputs.includes('image');
  if (scene) {
    if (raw.image !== undefined || raw.text !== undefined) fail('image and text belong to the shader kinds');
    return {};
  }
  if (!hasInput) {
    if (raw.image !== undefined || raw.text !== undefined) fail('image and text need "image" in inputs');
    if (fixture?.image !== undefined) fail('fixture.image needs "image" in inputs');
    return {};
  }
  if (knobs.some(k => k.name === 'image')) fail('a knob cannot be called image when the spec has the image input');
  if (raw.image !== undefined && raw.text !== undefined) fail('give image or text, not both: text bakes its own image');
  if (raw.text !== undefined) {
    if (fixture?.image !== undefined) fail('fixture.image is for host images; a text spec bakes its atlas');
    return { text: validateText(raw.text, fail) };
  }
  const im = raw.image;
  if (!im || typeof im !== 'object' || Array.isArray(im)) fail('the image input needs image: { width, height } (or text: { ... })');
  for (const key of Object.keys(im)) if (!['width', 'height'].includes(key)) fail(`image: unknown field "${key}" (width, height)`);
  for (const key of ['width', 'height']) {
    if (!Number.isInteger(im[key]) || im[key] < 1 || im[key] > MAX_IMAGE) fail(`image.${key} must be a whole number of pixels from 1 to ${MAX_IMAGE}`);
  }
  if (typeof fixture?.image !== 'string' || !/\.png$/i.test(fixture.image)) fail('an image spec needs fixture.image: the path of a PNG, relative to the spec, that test mode draws with');
  return { image: { width: im.width, height: im.height } };
}

function validateText(text, fail) {
  if (!text || typeof text !== 'object' || Array.isArray(text)) fail('text must be { string, font, sizePts, weight }');
  for (const key of Object.keys(text)) if (!['string', 'font', 'sizePts', 'weight'].includes(key)) fail(`text: unknown field "${key}" (string, font, sizePts, weight)`);
  const { string, font, sizePts, weight = 400 } = text;
  if (typeof string !== 'string' || !string.trim()) fail('text.string must be a non-empty string');
  if (/[\n\r\t]/.test(string)) fail('text.string is one line: no newlines or tabs');
  if ([...string].length > MAX_TEXT_LENGTH) fail(`text.string is at most ${MAX_TEXT_LENGTH} characters`);
  if (!TEXT_FONTS[font]) fail(`text.font must be ${Object.keys(TEXT_FONTS).map(f => JSON.stringify(f)).join(' or ')}, the bundled font`);
  if (typeof sizePts !== 'number' || !Number.isFinite(sizePts) || sizePts <= 0 || sizePts > 1024) fail('text.sizePts must be a number of points above 0 and at most 1024');
  if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 200 || weight > 900) fail('text.weight must be from 200 to 900 (Mona Sans is variable)');
  return { string, font, sizePts, weight };
}
