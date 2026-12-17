// effects/<name>/fixture.json: the checker's input vector (format: packages/checker/lib/fixture.mjs).
// The spec's `fixture` gives the times, the base knobs and control variants. Without one: FIXTURE_TIMES and one control
// variant that shifts the first colour knob's hue by 30 degrees; the checker must see it.

export const FIXTURE_TIMES = [0, 0.5, 1, 2, 4, 8];

export function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

export function hslToHex([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function shiftHue(hex, degrees) {
  const [h, s, l] = hexToHsl(hex);
  return hslToHex([(((h + degrees) % 360) + 360) % 360, s, l]);
}

export function emitFixture(spec) {
  const variants = [];
  const color = spec.knobs.find(k => k.type === 'color');
  if (spec.fixture) variants.push(...spec.fixture.variants);
  else if (color) variants.push({ name: `${color.name}-hue30`, knobs: { [color.name]: shiftHue(color.default, 30) } });
  const pairs = knobs => Object.entries(knobs).map(([k, x]) => `${JSON.stringify(k)}: ${JSON.stringify(x)}`).join(', ');
  const lines = variants.map(v => `    { "name": ${JSON.stringify(v.name)}, "knobs": { ${pairs(v.knobs)} } }`);
  const base = spec.fixture?.knobs ?? {};
  return `{
${spec.shapes?.some(s => s.shape === 'text') || spec.fixture?.parity === 'geometry' ? '  "parity": "geometry",\n' : ''}${spec.shapes?.some(s => s.shape === 'text') ? '  "parityNote": "Native text: compare geometry and colour. Glyph rasterisation differs across platforms; no text mask or frame-identical claim.",\n  "web": "Chromium headless + SwiftShader; parity: geometry and colour only. Native glyph rasterisation differs; no frame-identical claim.",\n' : ''}  "times": [${(spec.fixture?.times ?? FIXTURE_TIMES).join(', ')}],
  "knobs": {${Object.keys(base).length ? ` ${pairs(base)} ` : ''}},
  "variants": [${lines.length ? '\n' + lines.join(',\n') + '\n  ' : ''}]
}
`;
}
