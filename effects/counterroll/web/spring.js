// Closed-form damped spring, zero deps, no clock. Solves m x'' + c x' + k x = 0 for the
// displacement x = value - to, with x(0) = from - to and x'(0) = v0, then reads it at t.
//   w0 = sqrt(k/m), zeta = dampingRatio, c = 2 zeta sqrt(k m) (what SwiftUI's Spring calls `damping`)
// Velocity is in value units per second, the same convention as SwiftUI's
// Spring.value/velocity(target:initialVelocity:time:). Every effect vendors a byte-identical copy
// (effects/<name>/web/spring.js); the test in this folder fails if a copy drifts.

const CRITICAL_EPS = 1e-9;

export function dampingFromRatio({ stiffness, dampingRatio, mass = 1 }) {
  return 2 * dampingRatio * Math.sqrt(stiffness * mass);
}

export function springValue({ stiffness, dampingRatio, mass = 1 }, from, to, v0, t) {
  if (!(stiffness > 0) || !(mass > 0) || !(dampingRatio >= 0)) throw new Error('spring: stiffness and mass must be > 0, dampingRatio >= 0');
  if (t <= 0) return { value: from, velocity: v0 };
  const x0 = from - to;
  const w0 = Math.sqrt(stiffness / mass);
  const z = dampingRatio;
  // Slowest decay rate of the three cases. Once exp(-rate * t) underflows to 0 the spring is at rest;
  // evaluating further only multiplies 0 by overflowing terms or takes trig of a huge phase (NaN).
  const q = z > 1 ? Math.sqrt(z * z - 1) : 0;
  const rate = z > 1 ? w0 / (z + q) : z * w0;
  if (t === Infinity || Math.exp(-rate * t) === 0) return { value: to, velocity: 0 };
  let x, v;
  if (Math.abs(z - 1) < CRITICAL_EPS) {
    // critical: x = e^(-w0 t) (x0 + (v0 + w0 x0) t)
    const e = Math.exp(-w0 * t), b = v0 + w0 * x0;
    x = e * (x0 + b * t);
    v = e * (v0 - w0 * b * t);
  } else if (z < 1) {
    // under: x = e^(-a t) (x0 cos wd t + (v0 + a x0)/wd sin wd t), a = zeta w0, wd = w0 sqrt(1 - zeta^2)
    const a = z * w0, wd = w0 * Math.sqrt(1 - z * z);
    const e = Math.exp(-a * t), c = Math.cos(wd * t), s = Math.sin(wd * t);
    x = e * (x0 * c + ((v0 + a * x0) / wd) * s);
    v = e * (v0 * c - ((a * v0 + w0 * w0 * x0) / wd) * s);
  } else {
    // over: x = c1 e^(r1 t) + c2 e^(r2 t), r = -w0 (zeta -/+ sqrt(zeta^2 - 1))
    // The slow root zeta - q cancels for huge zeta; (zeta - q)(zeta + q) = 1 gives it without subtraction.
    const r1 = -w0 / (z + q), r2 = -w0 * (z + q);
    const c2 = (v0 - r1 * x0) / (r2 - r1), c1 = x0 - c2;
    const e1 = Math.exp(r1 * t), e2 = Math.exp(r2 * t);
    x = c1 * e1 + c2 * e2;
    v = c1 * r1 * e1 + c2 * r2 * e2;
  }
  return { value: to + x, velocity: v };
}
