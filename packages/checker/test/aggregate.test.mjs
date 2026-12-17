import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toFrame, aggregate, verdictLine, renderMarkdown, renderTable } from '../lib/aggregate.mjs';
import { normalizeFixture, variantKnobs, selectVariants, framePlan, loadFixture, webName, iosName } from '../lib/fixture.mjs';

const score = (headline, extra = {}) => ({ a: 'x', b: 'y', pixelRatio: 0, chanP99: 0, chanMax: 1, regionDEmax: 0, headline, ...extra });
const frames = (variant, heads, times = heads.map((_, i) => i)) => heads.map((h, i) => toFrame(score(h), { t: times[i], variant }));

test('toFrame keeps published fields only and rejects a malformed score', () => {
  const f = toFrame(score(100, { width: 1206 }), { t: 2, variant: 'base' });
  assert.deepEqual(Object.keys(f).sort(), ['chanMax', 'chanP99', 'headline', 'pixelRatio', 'regionDEmax', 't', 'variant']);
  assert.throws(() => toFrame({ headline: 100 }, { t: 0, variant: 'base' }), /pixelRatio/);
});

test('base at 100 with a failing control passes', () => {
  const all = [...frames('base', [100, 100, 100]), ...frames('hue', [100, 38.3, 0])];
  const agg = aggregate(all, { variantsRun: ['hue'] });
  assert.equal(agg.pass, true);
  assert.equal(agg.summary.minHeadline, 100);
  assert.deepEqual(agg.variants.hue, { minHeadline: 0, expectedToFail: true, fails: true });
});

test('a base frame under the line fails the run', () => {
  const agg = aggregate(frames('base', [100, 94.9, 100]));
  assert.equal(agg.summary.pass, false);
  assert.equal(agg.pass, false);
  assert.match(verdictLine(agg), /^FAIL: base/);
});

test('pass line is inclusive at 95', () => {
  assert.equal(aggregate(frames('base', [95, 100])).pass, true);
});

test('a control that scores above the line is flagged and fails the run', () => {
  const all = [...frames('base', [100, 100]), ...frames('same', [100, 99.5])];
  const agg = aggregate(all, { variantsRun: ['same'] });
  assert.equal(agg.variants.same.fails, false);
  assert.equal(agg.pass, false);
  assert.match(verdictLine(agg), /not caught: same/);
});

test('a control only needs one frame under the line', () => {
  const all = [...frames('base', [100, 100]), ...frames('stiff', [100, 60])];
  assert.equal(aggregate(all, { variantsRun: ['stiff'] }).variants.stiff.fails, true);
});

test('no controls run: pass is on base only and says so', () => {
  const agg = aggregate(frames('base', [100, 100]));
  assert.equal(agg.pass, true);
  assert.equal(agg.controlsRun, false);
  assert.match(verdictLine(agg), /controls were not run/);
});

test('mean headline is rounded to one decimal; missing variant frames throw', () => {
  assert.equal(aggregate(frames('base', [100, 99, 99])).summary.meanHeadline, 99.3);
  assert.throws(() => aggregate(frames('base', [100]), { variantsRun: ['ghost'] }), /ghost/);
  assert.throws(() => aggregate([]), /no base frames/);
});

test('markdown and table carry every frame and the verdict', () => {
  const all = [...frames('base', [100, 100], [0, 1]), ...frames('hue', [38.3, 0], [0, 1])];
  const agg = aggregate(all, { variantsRun: ['hue'] });
  const parity = { effect: 'aurora', date: '2026-10-14', device: 'd', web: 'w', frames: all, summary: agg.summary, variants: agg.variants };
  const md = renderMarkdown(parity, agg);
  assert.match(md, /# aurora: parity/);
  assert.match(md, /\| base t=1 \| 100 \| 0\.00% \| 1 \| 0\.00 \|/);
  assert.match(md, /\| hue \| 0 \| yes \|/);
  assert.match(renderTable(parity, agg), /PASS/);
});

test('fixture defaults, mask merge and knob merge', () => {
  const d = loadFixture('/nonexistent/fixture.json');
  assert.deepEqual(d.times, [0, 0.5, 1, 2, 4, 8]);
  assert.deepEqual(d.mask, { top: 420, bottom: 102 });
  const f = normalizeFixture({ knobs: { a: 1, b: 2 }, mask: { top: 300 }, variants: [{ name: 'v', knobs: { b: 9 } }] });
  assert.deepEqual(f.mask, { top: 300, bottom: 102 });
  assert.deepEqual(variantKnobs(f, 'v'), { a: 1, b: 9 });
  assert.deepEqual(variantKnobs(f, 'base'), { a: 1, b: 2 });
});

test('variant selection and frame plan', () => {
  const f = normalizeFixture({ variants: [{ name: 'a' }, { name: 'b' }] });
  assert.deepEqual(selectVariants(f, undefined), []);
  assert.deepEqual(selectVariants(f, 'all'), ['a', 'b']);
  assert.deepEqual(selectVariants(f, 'b'), ['b']);
  assert.throws(() => selectVariants(f, 'zzz'), /unknown variant/);
  const plan = framePlan(f, [0, 1], ['a']);
  assert.deepEqual(plan.map(p => `${p.variant}:${p.t}`), ['base:0', 'base:1', 'a:0', 'a:1']);
});

test('fixture rejects bad variant names and times', () => {
  assert.throws(() => normalizeFixture({ variants: [{ name: 'base' }] }), /other than "base"/);
  assert.throws(() => normalizeFixture({ variants: [{ name: 'a' }, { name: 'a' }] }), /duplicate/);
  assert.throws(() => normalizeFixture({ variants: [{ name: '../x' }] }), /unsafe/);
  assert.throws(() => normalizeFixture({ times: [-1] }), /non-negative/);
});

test('capture file names pair web and iOS by t', () => {
  assert.equal(webName('aurora', 'hue', 0.5), 'aurora-hue-t0.5.png');
  assert.equal(iosName('aurora', 4), 'aurora-base-t4.png');
});

test('a variant named __proto__ identical to base is counted and fails the run', () => {
  const all = [...frames('base', [100, 100]), ...frames('__proto__', [100, 100])];
  const agg = aggregate(all, { variantsRun: ['__proto__'] });
  assert.deepEqual(Object.keys(agg.variants), ['__proto__']);
  assert.equal(agg.variants['__proto__'].fails, false);
  assert.equal(agg.pass, false);
});

test('a control is not caught when base is also under the line at that t', () => {
  const all = [...frames('base', [90, 90]), ...frames('stiff', [90, 90])];
  const agg = aggregate(all, { variantsRun: ['stiff'] });
  assert.equal(agg.variants.stiff.fails, false);
  assert.equal(agg.pass, false);
});

test('a control is caught only at a t where base passes', () => {
  const all = [...frames('base', [90, 100], [0, 1]), ...frames('stiff', [10, 90], [0, 1])];
  assert.equal(aggregate(all, { variantsRun: ['stiff'] }).variants.stiff.fails, true);
  const none = [...frames('base', [90, 100], [0, 1]), ...frames('stiff', [10, 99], [0, 1])];
  assert.equal(aggregate(none, { variantsRun: ['stiff'] }).variants.stiff.fails, false);
});
