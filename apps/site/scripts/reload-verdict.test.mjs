// Fixed cases for the catalogue check's reload verdict (reload-verdict.mjs). node --test scripts/reload-verdict.test.mjs
// Real films of the known gap pass with the note: one with the wheel applied (the new page at 1375), two with the wheel
// dropped (the old row kept), and two filmed with each page load's corner square (wheel applied and dropped), plus an
// ordinary reload. Every altered sequence below must fail, including three that an earlier rule let through: a blank
// after restored artwork had painted, at the old row (two of them), and one frame of unrelated cards at 1375.
// The three films without load squares have their `restored` set to the frame right after their own gap.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { catalogueFrames } from './reload-frames.mjs';
import { reloadVerdict } from './reload-verdict.mjs';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/reload/${name}.json`, import.meta.url), 'utf8'));
const applied = fixture('chromium-390-wheel-applied'), dropped = fixture('chromium-390-wheel-dropped');
const droppedLate = fixture('chromium-390-wheel-dropped-late'), swap = fixture('chromium-390-swap-frame').frame;
const marked = fixture('chromium-390-marked-applied'), markedDropped = fixture('chromium-390-marked-dropped');
const ordinary = fixture('chromium-1440-marked-reload');
const verdict = (s, over = {}) => reloadVerdict({ concurrent: true, ...s, ...over });
const get = (s, n) => s.frames.find((f) => f.frame === n);
// A film with some frames replaced: edits maps a frame number to the frame shown there instead.
const edit = (s, edits, over = {}) => ({ ...s, frames: s.frames.map((f) => ({ ...(edits[f.frame] ?? f), frame: f.frame })), ...over });

test('a film with the wheel applied (2 empty frames at the departure) passes with the known note', () => {
  const r = verdict(applied);
  assert.ok(r.note, JSON.stringify(r));
  assert.match(r.note, /8 of 73/);
  assert.match(r.note, /wheel applied, new row kept/);
});

test('a film with the wheel dropped (1 empty frame at the departure) passes with the known note', () => {
  assert.match(verdict(dropped).note, /wheel dropped, old row kept/);
});

test('a film with the wheel dropped and a later departure (1 empty frame) passes with the known note', () => {
  assert.match(verdict(droppedLate).note, /wheel dropped, old row kept/);
});

test('marked films (wheel applied and dropped, 1 empty frame each) pass with the known note', () => {
  assert.match(verdict(marked).note, /wheel applied, new row kept$/);
  assert.match(verdict(markedDropped).note, /wheel dropped, old row kept$/);
});

test('an ordinary marked reload (the departing page mid-scroll before the restored page shows) passes', () => {
  assert.equal(typeof reloadVerdict({ ...ordinary, concurrent: false }), 'string');
});

const ffmpeg = (() => { try { execFileSync(process.env.ISOMER_FFMPEG || 'ffmpeg', ['-version'], { stdio: 'ignore' }); return false; } catch { return 'no ffmpeg'; } })();
for (const name of ['chromium-390-wheel-applied', 'chromium-390-wheel-dropped', 'chromium-390-wheel-dropped-late', 'chromium-390-marked-applied', 'chromium-390-marked-dropped']) {
  test(`${name}: the film decoded again from its recording gives the same frames`, { skip: ffmpeg }, () => {
    const loads = name.includes('marked');
    assert.deepEqual(catalogueFrames(new URL(`./fixtures/reload/${name}.webm`, import.meta.url).pathname, 50, Infinity, { loads }), fixture(name).frames);
  });
}

// Three sequences an earlier rule passed by mistake, built by substituting frames; films of each were decoded and
// compared frame for frame with these substitutions.
const failing = [
  ['one blank at 185 after restored frames 178-184 (675)', () => edit(dropped, { 177: get(dropped, 176), 185: get(dropped, 177) })],
  ['one blank at 199 after 12 restored frames 187-198 (675, the later departure)', () => edit(droppedLate, { 186: get(droppedLate, 185), 199: get(droppedLate, 186) })],
  ['one frame of unrelated cards (Light Leak) at 211 between restored rows (1375)', () => edit(applied, { 211: swap })],
  // Other sequences, which the earlier rule already failed.
  ['late gap at 216 (675)', () => edit(dropped, { 177: get(dropped, 176), 216: get(applied, 191) })],
  ['late gap at 222 (1375)', () => edit(applied, { 190: get(applied, 212), 191: get(applied, 212), 222: get(applied, 191) })],
  ['paint at 190 then a blank at 191 (1375)', () => edit(applied, { 190: get(applied, 212) })],
  ['the old row at 204, after the new row (1375)', () => edit(applied, { 204: get(applied, 184) })],
  ['the new row at 193 when the wheel was dropped (675)', () => edit(dropped, { 193: get(applied, 212) })],
  ['three empty frames 189-191', () => edit(applied, { 189: get(applied, 191) })],
  ['a blank before the departure window, at 179', () => edit(applied, { 179: get(applied, 191), 190: get(applied, 184), 191: get(applied, 184) })],
  // Further shapes.
  ['an empty frame about 1.3 s after the departure (frame 225), new row', () => edit(applied, { 225: get(applied, 190) })],
  ['an empty frame about 1.3 s after the departure (frame 225), old row', () => edit(dropped, { 210: get(dropped, 177) })],
  ['a frame back at the old row after the new row painted', () => edit(applied, { 225: get(applied, 185) })],
  ['three empty frames', () => edit(applied, { 192: get(applied, 191) })],
  ['an empty frame during the first reload', () => edit(applied, { 93: get(applied, 190) })],
  ['two empty frames apart', () => edit(applied, { 191: get(applied, 189), 193: get(applied, 190) })],
  ['a wrong final position (the top)', () => ({ ...applied, y: 0 })],
  ['the old row kept after the wheel was applied (the settled page at 1375, the film at 675 from 192 on)', () => ({ ...applied, frames: applied.frames.map((f) => (f.frame >= 192 ? { ...get(applied, 185), frame: f.frame } : f)) })],
  ['a settled still that does not match the film\'s end', () => ({ ...applied, row: dropped.row })],
  ['the restored page showing 10 frames before the gap', () => ({ ...applied, restored: applied.restored - 10 })],
  ['the restored page first showing a frame after the gap ends', () => ({ ...applied, restored: applied.restored + 1 })],
  ['the known gap in an ordinary reload (no wheel in the same instant)', () => ({ ...applied, concurrent: false })],
  ['the known gap when the departure time is not known', () => ({ ...applied, leave: Infinity })],
  ['the restored page never showing', () => ({ ...applied, restored: null })],
  // The same shapes on the marked films, where each frame also says which page load is on screen.
  ['marked: one blank after 3 restored frames (the departing page\'s square in the blank)', () => edit(marked, { 177: get(marked, 176), 181: get(marked, 177) })],
  ['marked: one blank after 3 restored frames (the restored page\'s square in the blank)', () => edit(marked, { 177: get(marked, 176), 181: { ...get(marked, 177), load: get(marked, 178).load } })],
  ['marked: one blank right at the restored page\'s first paint, with its square', () => edit(marked, { 177: get(marked, 176), 178: { ...get(marked, 177), load: get(marked, 178).load } })],
  ['marked: the departing page back for one frame after the restored page showed', () => edit(marked, { 185: get(marked, 176) })],
  ['marked: one frame of unrelated cards on the restored page', () => edit(marked, { 200: { ...swap, load: get(marked, 200).load } })],
  ['marked: the restored page said to show from a frame later than its square does', () => ({ ...marked, restored: 180 })],
  ['marked: the old row kept when the wheel was dropped, but one restored frame of other cards', () => edit(markedDropped, { 190: { ...get(marked, 200) } })],
  ['marked: an ordinary reload with one blank after the restored page showed', () => ({ ...edit(ordinary, { 100: { ...get(marked, 177), load: get(ordinary, 100).load } }), concurrent: false })],
  ['no still of the settled row', () => ({ ...applied, row: null })],
];
for (const [name, make] of failing) {
  test(`fails: ${name}`, () => {
    assert.throws(() => verdict(make()), assert.AssertionError);
  });
}
