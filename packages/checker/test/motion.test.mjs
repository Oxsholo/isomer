import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { trackFrame, pairComponents, compareFrame, compareMotion, timeToRest } from '../score/motion.mjs';
import { motionLine, renderMarkdown, aggregate, toFrame } from '../lib/aggregate.mjs';

// pngjs is a dev dependency of score/, so resolve it from there
const { PNG } = createRequire(new URL('../score/package.json', import.meta.url))('pngjs');

const W = 120, H = 240;
function canvas() { return new PNG({ width: W, height: H }); }
function rect(png, x, y, w, h, [r, g, b]) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const k = (j * W + i) * 4; png.data[k] = r; png.data[k + 1] = g; png.data[k + 2] = b; png.data[k + 3] = 255; }
  return png;
}
const blank = () => { const p = canvas(); for (let i = 0; i < W * H; i++) p.data[i * 4 + 3] = 255; return p; };
const PURPLE = [124, 77, 255], WHITE = [255, 255, 255], GREEN = [52, 199, 89];

test('trackFrame finds one rectangle: centre and size in points', () => {
  const p = rect(blank(), 30, 90, 60, 30, PURPLE);
  const [c, ...rest] = trackFrame(p, { scale: 3 });
  assert.equal(rest.length, 0);
  assert.equal(c.cx, 60 / 3); assert.equal(c.cy, 105 / 3);
  assert.equal(c.w, 20); assert.equal(c.h, 10);
  assert.equal(c.area, 1800 / 9);
  assert.deepEqual(c.meanColor, PURPLE);
});

test('trackFrame keeps a white knob and its green track apart, largest first', () => {
  let p = rect(blank(), 20, 100, 80, 30, GREEN);
  p = rect(p, 60, 103, 24, 24, WHITE);
  const comps = trackFrame(p, { scale: 1 });
  assert.equal(comps.length, 2);
  assert.deepEqual(comps[0].meanColor, GREEN);
  assert.deepEqual(comps[1].meanColor, WHITE);
  assert.equal(comps[0].w, 80); assert.equal(comps[1].cx, 72);
});

test('trackFrame ignores the dark background, masked rows, specks and thin edge lines', () => {
  let p = rect(blank(), 10, 10, 40, 40, PURPLE);        // inside the top mask
  p = rect(p, 30, 120, 50, 40, PURPLE);                  // real element
  p = rect(p, 100, 200, 3, 3, WHITE);                    // speck
  p = rect(p, 5, 170, 100, 1, [80, 50, 160]);            // 1 px line
  p = rect(p, 5, 225, 40, 15, WHITE);                    // inside the bottom mask
  const comps = trackFrame(p, { maskTop: 60, maskBottom: 20, scale: 1 });
  assert.equal(comps.length, 1);
  assert.equal(comps[0].cx, 55);
});

test('trackFrame returns at most maxComponents (default 4)', () => {
  let p = blank();
  for (let i = 0; i < 6; i++) p = rect(p, 5 + i * 18, 100, 14, 14 + i, PURPLE.map(v => Math.max(0, v - i * 40)));
  assert.equal(trackFrame(p, { scale: 1 }).length <= 4, true);
  assert.equal(trackFrame(p, { scale: 1, maxComponents: 2 }).length, 2);
});

test('trackFrame honours a different background', () => {
  const p = blank();
  for (let i = 0; i < W * H; i++) { p.data[i * 4] = 20; p.data[i * 4 + 1] = 20; p.data[i * 4 + 2] = 30; }
  rect(p, 30, 100, 40, 40, [40, 40, 50]);               // 20 above bg: below threshold
  assert.equal(trackFrame(p, { scale: 1, bg: [20, 20, 30] }).length, 0);
  rect(p, 30, 100, 40, 40, [60, 40, 50]);
  assert.equal(trackFrame(p, { scale: 1, bg: [20, 20, 30] }).length, 1);
});

test('pairing is by nearest centre, not by order', () => {
  const a = [{ cx: 10, cy: 10, w: 5, h: 5, area: 25 }, { cx: 90, cy: 10, w: 5, h: 5, area: 25 }];
  const b = [{ cx: 91, cy: 10, w: 5, h: 5, area: 25 }, { cx: 11, cy: 10, w: 5, h: 5, area: 25 }];
  const { pairs, unpaired } = pairComponents(a, b);
  assert.equal(unpaired, 0);
  for (const [p, q] of pairs) assert.equal(Math.abs(p.cx - q.cx), 1);
});

test('compareFrame: position, size, scale ratio and unpaired count', () => {
  const a = [{ cx: 50, cy: 50, w: 40, h: 20, area: 800 }, { cx: 70, cy: 50, w: 8, h: 8, area: 64 }];
  const b = [{ cx: 50.5, cy: 49, w: 39, h: 20.25, area: 790 }];
  const f = compareFrame(a, b);
  assert.equal(f.cx, 0.5); assert.equal(f.cy, 1); assert.equal(f.w, 1); assert.equal(f.h, 0.25);
  assert.equal(f.unpaired, 1); assert.equal(f.pairs, 1);
  assert.ok(Math.abs(f.scaleRatio - Math.sqrt(800 / 790)) < 1e-12);
});

test('the same drawing on both sides gives zero error; a 3 px shift gives 1 pt at scale 3', () => {
  const left = rect(blank(), 30, 90, 60, 30, PURPLE), same = rect(blank(), 30, 90, 60, 30, PURPLE), moved = rect(blank(), 33, 90, 60, 30, PURPLE);
  const t = p => trackFrame(p, { scale: 3 });
  assert.equal(compareFrame(t(left), t(same)).cx, 0);
  const m = compareFrame(t(left), t(moved));
  assert.equal(m.cx, 1); assert.equal(m.cy, 0); assert.equal(m.w, 0);
});

test('timeToRest: first time after which size changes stay under 0.5 pt', () => {
  const sz = w => [{ w, h: w }];
  const times = [0, 0.1, 0.2, 0.3, 0.4];
  assert.equal(timeToRest([sz(10), sz(20), sz(21), sz(21.2), sz(21.3)].map(x => x), times), 0.2);
  assert.equal(timeToRest([sz(10), sz(20), sz(30), sz(40), sz(50)], times), null);
  assert.equal(timeToRest([sz(10), sz(10), sz(10), sz(10), sz(10)], times), 0);
  assert.equal(timeToRest([sz(10), sz(20)], [0, 1]), 'n/a');
});

test('compareMotion reports max errors across frames and rest on each side', () => {
  const el = (cx, w) => [{ cx, cy: 0, w, h: w, area: w * w }];
  const A = [el(0, 10), el(5, 20), el(5, 20.1)], B = [el(0.2, 10), el(5.6, 19.4), el(5, 19.7)];
  const r = compareMotion(A, B, { times: [0, 0.5, 1] });
  assert.ok(Math.abs(r.maxPositionError - 0.6) < 1e-9);
  assert.ok(Math.abs(r.maxSizeError - 0.6) < 1e-9);
  assert.equal(r.timeToRest.a, 0.5); assert.equal(r.timeToRest.b, 0.5);
  assert.throws(() => compareMotion(A, B.slice(1)), /frames/);
});

test('PARITY.md gets the motion line only when a motion summary exists', () => {
  const frames = [toFrame({ pixelRatio: 0, chanP99: 0, chanMax: 1, regionDEmax: 0, headline: 100 }, { t: 0, variant: 'base' })];
  const agg = aggregate(frames);
  const parity = { effect: 'x', date: 'd', device: 'dev', web: 'web', frames, summary: agg.summary, variants: agg.variants };
  const without = renderMarkdown(parity, agg);
  assert.doesNotMatch(without, /Motion/);
  parity.summary = { ...agg.summary, motionSummary: { maxPositionError: 0.3, maxSizeError: 0.7, timeToRest: { web: 0.6, ios: 0.6 } } };
  assert.match(renderMarkdown(parity, agg), /- Motion: max position error 0.3 pt, max size error 0.7 pt, time to rest web 0.6 s, iOS 0.6 s/);
  assert.match(motionLine({ maxPositionError: 0, maxSizeError: 0, timeToRest: { web: 'n/a', ios: null } }), /web n\/a, iOS not reached/);
});
