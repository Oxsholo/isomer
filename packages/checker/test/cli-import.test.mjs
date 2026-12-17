import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, existsSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { importIos, motionApplies } from '../cli.mjs';
import { iosName } from '../lib/fixture.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), 'isomer-import-'));

test('--only-ios-from matches ios-x-t1.0.png for time 1', () => {
  const from = tmp(), out = tmp();
  try {
    writeFileSync(join(from, 'ios-x-t1.0.png'), 'a');
    writeFileSync(join(from, 'ios-x-t0.5.png'), 'b');
    importIos({ effect: 'x', from, times: [1, 0.5], outDir: out });
    assert.ok(existsSync(join(out, iosName('x', 1))));
    assert.ok(existsSync(join(out, iosName('x', 0.5))));
  } finally { rmSync(from, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});

test('--only-ios-from errors on two files with the same numeric time', () => {
  const from = tmp(), out = tmp();
  try {
    writeFileSync(join(from, 'ios-x-t1.png'), 'a');
    writeFileSync(join(from, 'ios-x-t1.0.png'), 'b');
    assert.throws(() => importIos({ effect: 'x', from, times: [1], outDir: out }), /both t=1/);
  } finally { rmSync(from, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});

test('--only-ios-from errors when a time has no file', () => {
  const from = tmp(), out = tmp();
  try {
    writeFileSync(join(from, 'ios-x-t1.0.png'), 'a');
    assert.throws(() => importIos({ effect: 'x', from, times: [2], outDir: out }), /no ios-x-t2/);
  } finally { rmSync(from, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});

test('--only-ios-from also takes the stored <effect>-base-t<t>.png names', () => {
  const from = tmp(), out = tmp();
  try {
    writeFileSync(join(from, 'x-base-t0.3.png'), 'a');
    writeFileSync(join(from, 'x-base-t1.png'), 'b');
    importIos({ effect: 'x', from, times: [0.3, 1], outDir: out });
    assert.ok(existsSync(join(out, iosName('x', 0.3))));
    assert.ok(existsSync(join(out, iosName('x', 1))));
  } finally { rmSync(from, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});

test('motion applies for "motion": true or a micro kind; "motion": false opts out', () => {
  const repo = tmp();
  try {
    mkdirSync(join(repo, 'effects', 'm'), { recursive: true });
    writeFileSync(join(repo, 'effects', 'm', 'registry-item.json'), JSON.stringify({ isomer: { kind: 'micro' } }));
    mkdirSync(join(repo, 'effects', 'b'), { recursive: true });
    writeFileSync(join(repo, 'effects', 'b', 'registry-item.json'), JSON.stringify({ isomer: { kind: 'background' } }));
    assert.equal(motionApplies({}, 'm', repo), true);
    assert.equal(motionApplies({ motion: false }, 'm', repo), false);
    assert.equal(motionApplies({}, 'b', repo), false);
    assert.equal(motionApplies({ motion: true }, 'b', repo), true);
    mkdirSync(join(repo, 'specs'));
    writeFileSync(join(repo, 'specs', 's.yaml'), 'name: s\nkind: micro\n');
    assert.equal(motionApplies({}, 's', repo), true);
  } finally { rmSync(repo, { recursive: true, force: true }); }
});
