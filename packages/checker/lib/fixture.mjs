// Fixture loading and the frame plan. Pure apart from the file read.
import { readFileSync, existsSync } from 'node:fs';

export const DEFAULTS = {
  times: [0, 0.5, 1, 2, 4, 8],
  knobs: {},
  variants: [],
  mask: { top: 420, bottom: 102 },
};

export function loadFixture(path) {
  if (!path || !existsSync(path)) return structuredClone(DEFAULTS);
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  return normalizeFixture(raw);
}

export function normalizeFixture(raw) {
  const f = {
    ...raw,
    times: (raw.times ?? DEFAULTS.times).map(Number),
    knobs: raw.knobs ?? {},
    variants: raw.variants ?? [],
    mask: { ...DEFAULTS.mask, ...(raw.mask ?? {}) },
  };
  if (f.times.some(t => !Number.isFinite(t) || t < 0)) throw new Error(`fixture times must be non-negative numbers: ${JSON.stringify(raw.times)}`);
  const names = new Set();
  for (const v of f.variants) {
    if (!v.name || v.name === 'base') throw new Error('fixture variants need a name other than "base"');
    if (!/^[A-Za-z0-9._-]+$/.test(v.name)) throw new Error(`variant name has unsafe characters: ${v.name}`);
    if (names.has(v.name)) throw new Error(`duplicate variant name: ${v.name}`);
    names.add(v.name);
  }
  return f;
}

// Variant knobs are merged over the base knobs.
export function variantKnobs(fixture, variant) {
  if (variant === 'base') return { ...fixture.knobs };
  const v = fixture.variants.find(x => x.name === variant);
  if (!v) throw new Error(`unknown variant "${variant}"`);
  return { ...fixture.knobs, ...(v.knobs ?? {}) };
}

// which variants to run: undefined -> none, 'all' -> every fixture variant, else one named variant
export function selectVariants(fixture, flag) {
  if (flag === undefined) return [];
  if (flag === 'all') return fixture.variants.map(v => v.name);
  if (!fixture.variants.some(v => v.name === flag)) {
    throw new Error(`unknown variant "${flag}" (fixture has: ${fixture.variants.map(v => v.name).join(', ') || 'none'})`);
  }
  return [flag];
}

// Every (variant, t) frame to score. Base always runs first.
export function framePlan(fixture, times, variants) {
  const plan = [];
  for (const variant of ['base', ...variants]) {
    for (const t of times) plan.push({ variant, t });
  }
  return plan;
}

export const webName = (effect, variant, t) => `${effect}-${variant}-t${t}.png`;
// iOS is always captured with base knobs; variants are web-only controls scored against it.
export const iosName = (effect, t) => `${effect}-base-t${t}.png`;
