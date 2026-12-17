// Closed-form damped spring (same maths as packages/runtime-web/spring.js), for the page's own chrome:
// the segmented pill, presses. Effects start from rest (spec rule); chrome can be retargeted mid-flight.
export type SpringCfg = { stiffness: number; dampingRatio: number; mass?: number };

export function spring({ stiffness, dampingRatio, mass = 1 }: SpringCfg, from: number, to: number, v0: number, t: number) {
  if (t <= 0) return { value: from, velocity: v0 };
  const x0 = from - to, w0 = Math.sqrt(stiffness / mass), z = dampingRatio;
  if (Math.abs(z - 1) < 1e-9) { const e = Math.exp(-w0 * t), b = v0 + w0 * x0; return { value: to + e * (x0 + b * t), velocity: e * (v0 - w0 * b * t) }; }
  if (z < 1) {
    const a = z * w0, wd = w0 * Math.sqrt(1 - z * z), e = Math.exp(-a * t), c = Math.cos(wd * t), s = Math.sin(wd * t);
    return { value: to + e * (x0 * c + ((v0 + a * x0) / wd) * s), velocity: e * (v0 * c - ((a * v0 + w0 * w0 * x0) / wd) * s) };
  }
  const q = Math.sqrt(z * z - 1), r1 = -w0 / (z + q), r2 = -w0 * (z + q), c2 = (v0 - r1 * x0) / (r2 - r1), c1 = x0 - c2;
  return { value: to + c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t), velocity: c1 * r1 * Math.exp(r1 * t) + c2 * r2 * Math.exp(r2 * t) };
}

// A retargetable value on a spring. set() starts a new leg from the current position and velocity.
export function springValue(cfg: SpringCfg, initial: number) {
  const s = { from: initial, to: initial, v0: 0, t0: 0 };
  return {
    jump(v: number) { s.from = s.to = v; s.v0 = 0; },
    set(to: number, t: number) { const cur = spring(cfg, s.from, s.to, s.v0, t - s.t0); s.from = cur.value; s.v0 = cur.velocity; s.to = to; s.t0 = t; },
    at(t: number) { return spring(cfg, s.from, s.to, s.v0, t - s.t0); },
    settled(t: number) { const c = spring(cfg, s.from, s.to, s.v0, t - s.t0); return Math.abs(c.value - s.to) < 0.05 && Math.abs(c.velocity) < 0.05; },
  };
}
