// The shapes posters are captured in (scripts/capture-posters.mjs), and how a view picks one (sync-effects.mjs writes
// them into src/generated/poster-shapes.css and site.json for EffectView).
// A view takes the shape (width over height) nearest its own: eleven, 15% apart from 0.6 to 2.43, each laid out at the
// demo's own height (taller if its content needs it, wider in proportion), and the phone frame's page (p), 402 by 793
// points. A natural slot on a phone (Bands.tsx, Glasscast's band) is one of NATURAL_SHAPES, each as tall as its content. The view
// lays its live demo (or canvas) out at that shape's exact size, scaled to cover it, and its poster is a capture of
// that very layout (EffectView), so the two are one picture whatever the view's size.
export const RATIO = 1.15;
export const DEMO_SHAPES = Array.from({ length: 11 }, (_, i) => [`r${i}`, +(0.6 * RATIO ** i).toFixed(4)]);
// The phone frame's page: 402 points wide, below its status bar (globals.css .phone-page: the screen's 472 less 34, at
// 402 / 222 points per pixel of the frame).
export const PHONE_SHAPE = { key: 'p', width: 402, height: 793, aspect: 402 / 793 };
// A natural slot on a phone: its page laid out at one of these widths (keys n<width>), at most 1.95% apart, from 300 to
// past NATURAL_MAX (500), and scaled to the slot's width: the slot takes the narrowest at or above its own width, so it
// shows its page at 98% of its size or more (the text and buttons a phone needs), and its poster is that layout.
export const NATURAL_SHAPES = (() => { const out = [300]; while (out[out.length - 1] < 500) out.push(Math.floor(out[out.length - 1] * 1.0195)); return out.map((width) => ({ key: `n${width}`, width })); })();
// Shape boundaries: halfway (geometrically) between neighbours; below the first, the phone frame.
export const SHAPE_BOUNDS = DEMO_SHAPES.map(([key, a], i) => ({ key, aspect: a, from: i === 0 ? +Math.sqrt(PHONE_SHAPE.aspect * a).toFixed(4) : +Math.sqrt(DEMO_SHAPES[i - 1][1] * a).toFixed(4), to: i === DEMO_SHAPES.length - 1 ? null : +Math.sqrt(a * DEMO_SHAPES[i + 1][1]).toFixed(4) }));
// Captured in each browser engine ('' Chromium, wk WebKit): the two lay text out a little differently.
export const ENGINES = ['', 'wk'];
export const DEFAULT_DEMO_HEIGHT = 560;
// Where each kind of view is used, and so which posters exist:
//   every demo effect: the catalogue card and the effect page's browser frame (the eleven shapes), the phone frame (p);
//   NATURAL: a natural slot on a phone (n);
//   PLAIN: the effect alone in a full-bleed band (the eleven shapes and p).
export const NATURAL = ['glasscast'];
// (with what the band passes its view: Bands.tsx ShallowsBand uses its first preset, Closing an offset of 11 s)
export const PLAIN = { shallows: { preset: 0 }, ember: { offset: 11 } };
// The resolution each kind of view draws its effect at, at most (EffectView maxDpr where it is used): captured the same.
export const DPR = { card: 1.5, phone: 2, natural: 1.25, plain: 1.25 };
// Each poster at three pixel densities (device pixels per layout pixel), each drawn by the browser at that density (as
// the live view's text and edges are drawn at the size they are shown): a view takes the smallest one at or above the
// density it shows its layout at, so the browser never shrinks a poster more than 1.7 times (shrinking a large image
// further loses fine text and one-pixel rules). The first is the default before the page's script knows the view.
export const DENSITIES = [1.2, 2, 0.7];
export const densityFile = (base, d) => `${base}${d === 2 ? '' : `-d${String(d).replace('.', '')}`}`;
