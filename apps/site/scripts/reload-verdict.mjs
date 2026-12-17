// The verdict on one recorded reload of the catalogue (scripts/catalogue-check.mjs). Its inputs:
//   frames    every film frame of the catalogue band (reload-frames.mjs): whether it is empty, and which cards are where
//             (`cells`, an 8 by 8 grid of the band's mean grey levels); frames[0] shows the old row, before any reload.
//             Newer films also say which page load is on screen (`load`, from a corner square each
//             load paints in its own shade);
//   restored  the first frame showing the last page load: the restored page's first paint;
//   row       the same grid taken from a still picture of the settled page: the cards the restored row must show;
//   y         the scroll position the new page settled at;
//   concurrent, leave  whether a wheel movement was sent in the same instant as the reload, and the frame it was sent.
// Returns a line for the log, or { note } for the one known, accepted shape; throws (assert) for anything else.
// Its fixed cases: scripts/reload-verdict.test.mjs.
import assert from 'node:assert/strict';
import { cellsApart } from './reload-frames.mjs';

export const OLD_ROW = 675, NEW_ROW = 1375;
// Two pictures show the same cards when no block of the grid differs by more than this many grey levels. Measured
// over 80 recorded films: frames of one settled row, and the frames either side of a blank, differ by
// at most 8; the old and new rows differ by 204; a single frame of other cards (a swap frame) by 77.
export const SAME_CARDS = 24;
// The departure as the test's clock sees it, against the film's: they agreed within 3 frames in every recorded case.
// Half a second either way.
export const LEAVE_FRAMES = 12;

const apart = (f, cells) => cellsApart(f.cells, cells);

// The known shape: a wheel that reaches the departing page
// before it knows it is leaving scrolls the old surface to rows it never painted, until the new page first paints.
// Measured: about 1 in 9 when a wheel movement and a reload land in the same instant (8 of 73 runs), 1 or 2 frames.
// Only exactly that is noted:
//   - a wheel and a reload in the same instant, and one run of at most 2 empty frames, starting within LEAVE_FRAMES of
//     the departure;
//   - every frame before it shows the old row's cards;
//   - the frame right after it is the restored page's first paint. So nothing of the restored page showed before the
//     blank, and (with the rules below) every frame from there shows the restored row's cards, with no further blank.
function knownGap({ frames, y, leave, restored, concurrent }) {
  const empty = frames.filter((f) => f.empty);
  if (!concurrent || !empty.length || empty.length > 2) return null;
  const at = frames.indexOf(empty[0]);
  if (!empty.every((f, i) => frames[at + i] === f)) return null;
  if (!(Math.abs(empty[0].frame - leave) <= LEAVE_FRAMES)) return null;
  const old = frames[0].cells, before = frames.slice(0, at), after = frames[at + empty.length];
  if (!after || after.frame !== restored || !before.every((f) => apart(f, old) <= SAME_CARDS)) return null;
  return `known, about 1 in 9 when a wheel movement and a reload land in the same instant (8 of 73 runs), 1 or 2 frames: ${empty.length} empty frame(s) at the departure (frame ${empty[0].frame}, leaving at about ${leave}), then the restored page's first paint (frame ${restored}), ${y === OLD_ROW ? 'wheel dropped, old row kept' : 'wheel applied, new row kept'}`;
}

// Every reload, with or without the known gap:
//   - the page settles at the new row (1375), or keeps the old row (675) only when a racing wheel was dropped with the
//     departing page; the still of the settled page shows the old row's cards at 675 and other cards at 1375, and the
//     film ends on the same cards as that still;
//   - once the restored page has shown, every later frame is the restored page (never the departing one again);
//   - no empty frame, except the known gap above, which ends exactly where the restored page first shows; so once any
//     restored artwork has painted, no blank is accepted;
//   - from the restored page's first paint on, every frame shows the restored row's cards (compared block by block,
//     so other cards fail even where the frame's average matches).
// Before the restored page shows, the departing page is on screen and the visitor's wheel may still be scrolling it:
// those frames are only held to the blank rule (and, for the known gap, to the old row).
export function reloadVerdict({ frames, y, concurrent = false, leave = Infinity, restored = null, row = null }) {
  assert.ok(frames.length >= 65, 'recording too short');
  assert.ok(Array.isArray(row) && row.length === 64, 'no still of the settled row');
  assert.ok(frames.some((f) => f.frame === restored), 'the restored page never showed');
  if (!(concurrent && y === OLD_ROW)) assert.equal(y, NEW_ROW, 'wheel position was not restored');
  const old = frames[0].cells;
  if (y === OLD_ROW) assert.ok(cellsApart(row, old) <= SAME_CARDS, 'the settled page shows other cards than the old row');
  else assert.ok(cellsApart(row, old) > SAME_CARDS, 'the settled page still shows the old row');
  assert.ok(apart(frames.at(-1), row) <= SAME_CARDS, 'the film ends on other cards than the settled page shows');
  const last = frames.at(-1).load;
  if (last !== undefined) {
    assert.ok(last > 0, 'the film ends without a page load showing');
    for (const f of frames) {
      if (f.frame >= restored) assert.equal(f.load, last, `frame ${f.frame}: the departing page came back after the restored page showed`);
      else assert.notEqual(f.load, last, `frame ${f.frame}: the restored page showed before frame ${restored}`);
    }
  }
  const note = knownGap({ frames, y, leave, restored, concurrent });
  if (!note) assert.deepEqual(frames.filter((f) => f.empty).map((f) => f.frame), [], 'empty catalogue during restoration');
  for (const f of frames) {
    if (f.frame >= restored) assert.ok(!f.empty && apart(f, row) <= SAME_CARDS, `frame ${f.frame}, after the restored page's first paint (${restored}), does not show the restored row's cards`);
  }
  return note ? { note } : frames.length + ' frames, y=' + y;
}
