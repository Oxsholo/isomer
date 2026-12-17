// node --test packages/runtime-web/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { springValue, dampingFromRatio } from './spring.js';
import { pressScale, DEFAULTS } from '../../effects/press/web/press.js';

// Reference: integrate m x'' + c x' + k x = 0 with RK4 at a small step.
function rk4({ stiffness: k, dampingRatio: z, mass: m = 1 }, from, to, v0, t, steps = 20000) {
  const c = dampingFromRatio({ stiffness: k, dampingRatio: z, mass: m });
  const acc = (x, v) => (-k * x - c * v) / m;
  let x = from - to, v = v0;
  const h = t / steps;
  for (let i = 0; i < steps; i++) {
    const k1x = v, k1v = acc(x, v);
    const k2x = v + h / 2 * k1v, k2v = acc(x + h / 2 * k1x, v + h / 2 * k1v);
    const k3x = v + h / 2 * k2v, k3v = acc(x + h / 2 * k2x, v + h / 2 * k2v);
    const k4x = v + h * k3v, k4v = acc(x + h * k3x, v + h * k3v);
    x += h / 6 * (k1x + 2 * k2x + 2 * k3x + k4x);
    v += h / 6 * (k1v + 2 * k2v + 2 * k3v + k4v);
  }
  return { value: to + x, velocity: v };
}

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
const TIMES = [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2];

for (const [name, spring] of [
  ['under-damped', { stiffness: 220, dampingRatio: 0.55 }],
  ['critically damped', { stiffness: 300, dampingRatio: 1 }],
  ['over-damped', { stiffness: 150, dampingRatio: 2.5 }],
  ['over-damped, mass 2', { stiffness: 150, dampingRatio: 1.4, mass: 2 }],
  ['undamped', { stiffness: 100, dampingRatio: 0 }],
]) {
  test(`${name}: matches numerical integration, with and without initial velocity`, () => {
    for (const v0 of [0, -3.7, 5]) for (const t of TIMES) {
      const a = springValue(spring, 1, 0.92, v0, t), b = rk4(spring, 1, 0.92, v0, t);
      close(a.value, b.value, 1e-9, `value t=${t} v0=${v0}`);
      close(a.velocity, b.velocity, 1e-7, `velocity t=${t} v0=${v0}`);
    }
  });
  test(`${name}: velocity is the derivative of value`, () => {
    const h = 1e-6;
    for (const t of TIMES) {
      const d = (springValue(spring, 0, 1, 2, t + h).value - springValue(spring, 0, 1, 2, t - h).value) / (2 * h);
      close(springValue(spring, 0, 1, 2, t).velocity, d, 1e-5, `t=${t}`);
    }
  });
}

test('t <= 0 returns the start state', () => {
  assert.deepEqual(springValue({ stiffness: 600, dampingRatio: 0.9 }, 1, 0.92, 0.4, 0), { value: 1, velocity: 0.4 });
});

test('the three branches agree at their seams (no jump near dampingRatio 1)', () => {
  for (const t of TIMES) {
    const c = springValue({ stiffness: 300, dampingRatio: 1 }, 1, 0, 2, t);
    for (const z of [1 - 1e-6, 1 + 1e-6]) {
      const n = springValue({ stiffness: 300, dampingRatio: z }, 1, 0, 2, t);
      close(n.value, c.value, 1e-5, `value z=${z} t=${t}`);
      close(n.velocity, c.velocity, 1e-3, `velocity z=${z} t=${t}`);
    }
  }
});

test('under-damped settles, overshoots once for ratio 0.55, and rests at the target', () => {
  const s = { stiffness: 220, dampingRatio: 0.55 };
  let min = Infinity; for (let t = 0; t < 2; t += 0.001) min = Math.min(min, springValue(s, 1, 0.5, 0, t).value);
  assert.ok(min < 0.5, 'overshoots below target');
  close(springValue(s, 1, 0.5, 0, 10).value, 0.5, 1e-9, 'rests');
});

test('press: value and velocity are continuous across release (velocity carried)', () => {
  const P = DEFAULTS.pressDuration, e = 1e-9;
  const before = pressScale(P - e), at = pressScale(P);
  close(before.value, at.value, 1e-7, 'value');
  close(before.velocity, at.velocity, 1e-5, 'velocity');
  assert.ok(Math.abs(at.velocity) > 1e-3, 'release velocity is non-zero, so carrying it matters');
  // the up segment equals one spring started from the release state, checked against RK4
  const up = { stiffness: DEFAULTS.upStiffness, dampingRatio: DEFAULTS.upDamping };
  for (const dt of [0.05, 0.15, 0.75]) {
    const ref = rk4(up, at.value, 1, at.velocity, dt);
    close(pressScale(P + dt).value, ref.value, 1e-9, `up dt=${dt}`);
  }
});

test('press: shape of the default curve', () => {
  assert.equal(pressScale(0).value, 1);
  const s = pressScale(DEFAULTS.pressDuration).value;
  assert.ok(s < 0.93 && s > 0.919, `near pressedScale at release, got ${s}`);
  let max = 0; for (let t = 0.25; t < 1.5; t += 0.001) max = Math.max(max, pressScale(t).value);
  assert.ok(max > 1.01, `up spring overshoots past 1, got ${max}`);
  close(pressScale(5).value, 1, 1e-6, 'rests at 1');
  assert.notEqual(pressScale(0.4, { upStiffness: 440 }).value, pressScale(0.4).value, 'upStiffness knob is live');
});

test('every vendored effects/*/web/spring.js is byte-identical to this one', () => {
  const src = readFileSync(new URL('./spring.js', import.meta.url), 'utf8');
  const effects = fileURLToPath(new URL('../../effects/', import.meta.url));
  let n = 0;
  for (const e of readdirSync(effects)) {
    const p = `${effects}${e}/web/spring.js`;
    if (!existsSync(p)) continue;
    assert.equal(readFileSync(p, 'utf8'), src, `${p} drifted; copy packages/runtime-web/spring.js over it`);
    n++;
  }
  assert.ok(n >= 1, 'expected at least effects/press/web/spring.js');
});

test('over-damped slow root does not cancel for huge damping ratios', () => {
  const r = springValue({ stiffness: 1, dampingRatio: 1e9 }, 0, 1, 0, 2e9);
  close(r.value, 1 - Math.exp(-1), 1e-3, 'value');
  close(r.value, 0.6321, 1e-3, 'value (literal)');
});

test('very large t returns the settled state, never NaN', () => {
  for (const z of [1, 0.9, 2.5]) for (const t of [1e308, Infinity]) {
    assert.deepEqual(springValue({ stiffness: 300, dampingRatio: z }, 0, 1, 0, t), { value: 1, velocity: 0 }, `z=${z} t=${t}`);
  }
});
