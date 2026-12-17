// The catalog as the pages see it: src/generated/site.json (written by scripts/sync-effects.mjs from
// /catalog.json, the specs, the parity records and the captures) merged with the site's own notes.
import data from '@/generated/site.json';
import notesJson from './effect-notes.json';

export type KnobValue = string | number;
export type Knobs = Record<string, KnobValue>;

export const knobGroups = ['Colour', 'Light', 'Shape', 'Motion', 'Texture', 'Interaction'] as const;
export type KnobGroup = typeof knobGroups[number];
export type KnobDef = { name: string; type: 'color' | 'float'; default: KnobValue; min?: number; max?: number; step?: number; group?: KnobGroup; core?: boolean };
export function groupOf(k: KnobDef): KnobGroup {
  if (k.group) return k.group;
  if (k.type === 'color') return 'Colour';
  if (/speed|drift|rate|weight|damping/i.test(k.name)) return 'Motion';
  if (/grain|noise|wear/i.test(k.name)) return 'Texture';
  if (/follow|tilt|depth|reach/i.test(k.name)) return 'Interaction';
  if (/light|sheen|glow|gloss|intensity|exposure/i.test(k.name)) return 'Light';
  return 'Shape';
}

export function isCore(knobs: KnobDef[], k: KnobDef): boolean {
  return knobs.some((knob) => knob.core !== undefined) ? k.core === true : knobs.indexOf(k) < 4;
}

export type Preset = { name: string; knobs: Knobs };
export type Note = { posterT?: number; startT?: number; cardKnobs?: Knobs; demoMinHeight?: number; presets?: Preset[]; knobNotes?: Record<string, string>; ranges?: Record<string, [number, number]> };

export type ParityFrame = { t: number; variant: string; pixelRatio: number; chanP99: number; chanMax: number; regionDEmax: number; headline: number };
export type Parity = {
  effect: string;
  date: string;
  device: string;
  web: string;
  frames: ParityFrame[];
  summary: { minHeadline: number; meanHeadline: number; pass: boolean; passLine: number };
  variants?: Record<string, { minHeadline: number; expectedToFail?: boolean; fails?: boolean }>;
};

export type SourceFile = { file: string; content: string };
export type FileFact = { path: string; note: string; bytes: number };

export type Effect = {
  name: string;
  title: string;
  category: string;
  demoCaption: string;
  description: string;
  kind: string;
  geometry: string;
  mount: 'canvas' | 'dom';
  knobs: KnobDef[];
  inputs: { name: string; default: number }[];
  pointer: { x: string; y: string; range: 'unit' | 'signed' } | null;
  posterT: number;
  // Knobs its catalogue card plays with, over its defaults (scripts/sync-effects.mjs, effect-notes.json cardKnobs).
  cardKnobs?: Knobs | null;
  poster: string | null;
  // Captures of the live demo at its pinned first frame, per view shape (r0..r10 by width over height, p the phone
  // frame, n a natural phone slot): [Chromium poster, its layout width, height, WebKit poster, width, height]
  // (scripts/capture-posters.mjs, scripts/poster-shapes.mjs). plainPosters: the same for the effect alone.
  demoPosters?: Posters | null;
  plainPosters?: Posters | null;
  // A 32 px blurred copy of its card poster, as a data URL, under every poster of it (scripts/capture-posters.mjs).
  placeholder?: string | null;
  // The colour under the effect before its first frame: the poster's mean colour (scripts/sync-effects.mjs).
  bg: string;
  fixture: { times: number[]; variants: { name: string; knobs: Knobs }[] } | null;
  demo: boolean;
  parity: Parity | null;
  // Base captures (PNG, 1.5x), small JPEG copies for the badge's sheet, and the parity page's wrong-knob captures.
  captures: { web: Record<string, string>; ios: Record<string, string>; thumbs?: { web: Record<string, string>; ios: Record<string, string> }; variants?: Record<string, Record<string, string>> };
  iosClip: string | null;
  specFile: string | null;
  swiftView: string;
  // The React component's name as the registry ships it (Rainpane, not Rain Pane).
  reactName: string;
  files: { web: FileFact[]; ios: FileFact[] };
  registry: boolean;
  note: Note;
};

type SiteData = {
  hero: { name: string; requested: string; fallback: boolean };
  categories: string[];
  skipped: string[];
  effects: Omit<Effect, 'note'>[];
  // The home page's lettering: Gilt compiled with the section's own line, or null when that build failed.
  lettering?: { name: string | null; text: string; plainPosters?: Posters | null };
  posterShapes?: PosterShapes;
};
// [Chromium base, layout width, height, WebKit base, width, height, extension]; files: posterFile(base, density, ext).
export type Posters = Record<string, [string, number, number, string, number, number, string]>;
// The densities posters are captured at (scripts/poster-shapes.mjs DENSITIES; the first is the default before script).
export const POSTER_DENSITIES = [1.2, 2, 0.7];
export const posterFile = (base: string, d: number, ext: string) => `${base}${d === 2 ? '' : `-d${String(d).replace('.', '')}`}.${ext}`;
export type PosterShapes = { shapes: { key: string; aspect: number; from: number; to: number | null }[]; phone: string };
const site = data as unknown as SiteData;
const notes = notesJson as unknown as Record<string, Note>;

// A parity record without a simulator score yet (a web-only run) counts as not checked.
export const effects: Effect[] = site.effects.map((e) => ({ ...e, parity: typeof e.parity?.summary?.minHeadline === 'number' ? e.parity : null, note: notes[e.name] ?? {} }));
export const heroName = site.hero.name;
export const lettering = site.lettering ?? { name: null, text: 'Even the type.', plainPosters: null };
export const posterShapes: PosterShapes = site.posterShapes ?? { shapes: [], phone: 'p' };
// The shape a view of this width over height shows (as the container queries in poster-shapes.css pick it).
export const shapeFor = (aspect: number): string => posterShapes.shapes.find((s) => aspect >= s.from && (s.to === null || aspect < s.to))?.key ?? posterShapes.phone;
export const hero = effects.find((e) => e.name === heroName)!;
// Categories that hold at least one built effect, in catalog order.
export const categories = site.categories.filter((c) => effects.some((e) => e.category === c));

export const getEffect = (name: string) => effects.find((e) => e.name === name);

// The home page's nine: a hand-picked spread across the categories, in this order, none of them an effect the
// page already shows full bleed (Ember, Shallows, Glasscast, Gilt). Any that is not built
// is skipped, and the list is topped up from the catalog so the home grid is always nine cards.
const FEATURED = ['localsky', 'marble', 'komorebi', 'aurora', 'silk', 'oxide', 'waxseal', 'lantern', 'letterpress'];
export const featured: Effect[] = (() => {
  const picked = FEATURED.map(getEffect).filter((e): e is Effect => !!e);
  for (const e of effects) { if (picked.length >= 9) break; if (e.name !== heroName && !picked.includes(e)) picked.push(e); }
  return picked.slice(0, 9);
})();

// A card's caption is one sentence: the spec description's first.
export const firstSentence = (s: string) => s.split(/(?<=[.!?])\s+/)[0] ?? s;

// "Backgrounds" is the filter label; a card says "Background".
export const singular = (category: string) => (category.endsWith('s') ? category.slice(0, -1) : category);

export const reactName = (e: Effect) => e.reactName;

export function defaultKnobs(e: Effect): Knobs {
  return Object.fromEntries(e.knobs.map((k) => [k.name, k.default]));
}

// Slider range: the spec's min and max, then the site's notes, then a range derived from the default.
export function rangeOf(e: Effect, k: KnobDef): { min: number; max: number; step: number } {
  const def = Number(k.default);
  let [min, max] = e.note.ranges?.[k.name] ?? (def === 0 ? [-1, 1] : def > 0 ? [0, Math.max(1, def * 2)] : [def * 2, -def * 2]);
  if (typeof k.min === 'number') min = k.min;
  if (typeof k.max === 'number') max = k.max;
  const span = max - min;
  const step = k.step ?? (span >= 100 ? 1 : span >= 10 ? 0.1 : 0.01);
  return { min, max, step };
}

export const firstColour = (e: Effect) => e.knobs.find((k) => k.type === 'color')?.default as string | undefined;

// Relative luminance of #RRGGBB, 0..1.
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

// ---------------------------------------------------------------- parity, from the parity record only
export const baseFrames = (p: Parity) => p.frames.filter((f) => f.variant === 'base');

// One decimal, split for the big number: 100 -> ["100", ".0"].
export function scoreParts(n: number): [string, string] {
  const s = n.toFixed(1);
  const i = s.indexOf('.');
  return [s.slice(0, i), s.slice(i)];
}
export const scoreText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// The three raw numbers in plain words, worst over the base frames (or one frame).
export function rawNumbers(frames: ParityFrame[]) {
  const max = (f: (x: ParityFrame) => number) => Math.max(...frames.map(f));
  return {
    differ: `${(max((f) => f.pixelRatio) * 100).toFixed(2)}%`,
    gap: `${max((f) => f.chanMax)} of 255`,
    shift: max((f) => f.regionDEmax).toFixed(2),
  };
}

export function frameAt(p: Parity, t: number, variant = 'base') {
  return p.frames.find((f) => f.variant === variant && f.t === t);
}

// A control is caught when some frame scores below the pass line while the base frame at the same t passes
// (packages/checker/lib/aggregate.mjs). Without frames, the stored verdict.
export function controls(p: Parity) {
  const line = p.summary.passLine;
  return Object.entries(p.variants ?? {})
    .filter(([, v]) => v.expectedToFail !== false)
    .map(([name, v]) => {
      const frames = p.frames.filter((f) => f.variant === name);
      const caught = frames.length
        ? frames.some((f) => f.headline < line && (frameAt(p, f.t)?.headline ?? 0) >= line)
        : !!v.fails;
      return { name, minHeadline: v.minHeadline, caught };
    });
}

// The rig line the doctrine asks for: simulator model, iOS version, browser and date.
export function rigLine(p: Parity): string {
  const date = new Date(p.date + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const n = baseFrames(p).length;
  return `${p.device} against ${p.web}. 402 by 874 points at 3x, ${n} moment${n === 1 ? '' : 's'}, checked ${date}.`;
}

// Words for a fixture variant name: "accent-replaced" -> "Accent replaced".
export function variantWords(e: Effect, name: string): string {
  const v = e.fixture?.variants.find((x) => x.name === name);
  const what = v ? Object.entries(v.knobs).map(([k, val]) => `${k} ${typeof val === 'number' ? val : String(val).toUpperCase()}`).join(', ') : '';
  const words = name.replace(/-/g, ' ');
  return (words.charAt(0).toUpperCase() + words.slice(1)) + (what ? ` (${what})` : '');
}

export const fmtT = (t: number) => `${Number.isInteger(t) ? t : t.toString()} s`;
export const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

// The displayed number is rounded. Only the pass line determines the verdict.
export type Verdict = 'pass' | 'fail' | 'pending';
export function verdictOf(score: number | null, passLine = 95): Verdict {
  if (score === null) return 'pending';
  return score >= passLine ? 'pass' : 'fail';
}
export const VERDICT_WORD: Record<Verdict, string> = { pass: 'Passed', fail: 'Failed', pending: 'Pending' };

// The moment a proof shows by default: the poster moment if it was captured, else the middle capture.
export function proofMoment(e: Effect): number | null {
  const ios = Object.keys(e.captures.ios).map(Number).sort((a, b) => a - b);
  if (!ios.length) return null;
  return ios.includes(e.posterT) ? e.posterT : ios[Math.floor(ios.length / 2)];
}

export const shortDate = (p: Parity) => new Date(p.date + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
