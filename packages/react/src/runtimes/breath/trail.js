// Pointer trail (live input `trail`): the last N pointer positions with their ages, as the two flat arrays a
// shader reads: xy (x0, y0, x1, y1, ...) and age (seconds since each was recorded). Newest first; unused slots
// hold (-1, -1) and 1e9 seconds. Positions are 0..1 of the view with y up, the convention of `uv`.
// Zero deps, no clock: callers pass the time. effects/<name>/web/trail.js is a byte-identical copy
// (the compiler vendors it into every effect with a trail), and packages/react/src/live.ts embeds the same
// three functions; the tests in packages/compiler/test/trail.test.mjs fail if a copy drifts.
// IsomerTrail.swift is the SwiftUI port of the same rules, line for line.

/** A sample is recorded only if this many seconds have passed since the last one... */
export const TRAIL_MIN_SECONDS = 0.016;
/** ...and the pointer has moved at least this many CSS pixels (points on iOS). */
export const TRAIL_MIN_PIXELS = 2;
/** The age of an unused slot. */
export const TRAIL_PAD_AGE = 1e9;

// buf: [{ x, y, at }], newest first, at in seconds. x, y: 0..1, y up. width, height: the view in pixels, so the
// distance rule is in pixels whatever the view's shape. Returns true when the sample was recorded.
export function trailRecord(buf, samples, x, y, at, width, height) {
  const last = buf[0];
  if (last) {
    const dx = (x - last.x) * width, dy = (y - last.y) * height;
    if (at - last.at < TRAIL_MIN_SECONDS || dx * dx + dy * dy < TRAIL_MIN_PIXELS * TRAIL_MIN_PIXELS) return false;
  }
  buf.unshift({ x, y, at });
  if (buf.length > samples) buf.length = samples;
  return true;
}

// The arrays the shader reads at time `now` (seconds, the clock the samples' `at` use).
export function trailArrays(buf, samples, now) {
  const xy = new Float32Array(2 * samples).fill(-1);
  const age = new Float32Array(samples).fill(TRAIL_PAD_AGE);
  const n = Math.min(buf.length, samples);
  for (let i = 0; i < n; i++) {
    xy[2 * i] = buf[i].x;
    xy[2 * i + 1] = buf[i].y;
    age[i] = Math.max(0, now - buf[i].at);
  }
  return { xy, age };
}

// A literal trail frozen at effect time t: literal is [[x, y, stamp], ...] oldest first, stamp the effect-clock
// second the sample was recorded at. A sample is on screen once t has reached its stamp; its age is t - stamp.
// This is what test mode draws, so a frame at a fixed t needs no pointer.
export function trailFrozen(literal, samples, t) {
  const buf = [];
  for (const [x, y, at] of literal) if (at <= t) buf.unshift({ x, y, at });
  return trailArrays(buf, samples, t);
}
