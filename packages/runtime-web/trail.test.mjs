// node --test packages/runtime-web/: the recorder rules of trail.js on their own. The copies in effects/*/web, live.ts
// and IsomerTrail.swift are held to it by packages/compiler/test/trail.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { trailRecord, trailArrays, trailFrozen, TRAIL_MIN_SECONDS, TRAIL_MIN_PIXELS, TRAIL_PAD_AGE } from './trail.js';

test('the rules: 16 ms, 2 pixels, unused slots are (-1, -1) and 1e9 seconds', () => {
  assert.equal(TRAIL_MIN_SECONDS, 0.016);
  assert.equal(TRAIL_MIN_PIXELS, 2);
  assert.equal(TRAIL_PAD_AGE, 1e9);
});

test('a sample is kept when both the time and the distance are enough, measured in pixels', () => {
  const buf = [];
  assert.equal(trailRecord(buf, 8, 0.5, 0.5, 1, 200, 400), true);
  assert.equal(trailRecord(buf, 8, 0.52, 0.5, 1.005, 200, 400), false, '5 ms');
  assert.equal(trailRecord(buf, 8, 0.505, 0.5, 2, 200, 400), false, '1 px right');
  assert.equal(trailRecord(buf, 8, 0.5, 0.502, 2, 200, 400), false, '0.8 px up: the view is 400 px high');
  assert.equal(trailRecord(buf, 8, 0.5, 0.51, 2, 200, 400), true, '4 px up');
  assert.equal(buf.length, 2);
});

test('only the newest samples are kept, and the arrays read newest first', () => {
  const buf = [];
  for (let i = 0; i < 6; i++) trailRecord(buf, 4, i / 10, 0.5, i, 1000, 1000);
  assert.deepEqual(buf.map(s => s.at), [5, 4, 3, 2]);
  const { xy, age } = trailArrays(buf, 4, 5.5);
  assert.deepEqual([...age], [0.5, 1.5, 2.5, 3.5]);
  assert.deepEqual([...xy].filter((_, i) => i % 2 === 0).map(v => Math.round(v * 10) / 10), [0.5, 0.4, 0.3, 0.2]);
});

test('a frozen literal trail: samples appear at their stamp and age from there', () => {
  const literal = [[0.1, 0.1, 1], [0.9, 0.9, 2]];
  assert.deepEqual([...trailFrozen(literal, 2, 0.5).age], [1e9, 1e9]);
  assert.deepEqual([...trailFrozen(literal, 2, 1.5).age], [0.5, 1e9]);
  assert.deepEqual([...trailFrozen(literal, 2, 3).age], [1, 2]);
});

test('every vendored effects/*/web/trail.js is byte-identical to this one', () => {
  const root = fileURLToPath(new URL('../../effects/', import.meta.url));
  const mine = readFileSync(fileURLToPath(new URL('./trail.js', import.meta.url)), 'utf8');
  for (const name of readdirSync(root)) {
    const copy = `${root}${name}/web/trail.js`;
    if (existsSync(copy)) assert.equal(readFileSync(copy, 'utf8'), mine, `${name}/web/trail.js drifted: rebuild the spec`);
  }
});
