// Vendored with live scenes. Frozen render(t, knobs) never calls this controller.
// Scroll velocity is points/second, y down, measured on the nearest scrolling ancestor.
export function playScene(root, render, { defaults, input, knobs = {}, loop = 0, poster = 0, onKick = () => {} }) {
  let k = { ...defaults, ...knobs }, initial = {}, epoch = performance.now(), raf = 0, disposed = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let host = root.parentElement;
  while (host && host !== document.body && host !== document.documentElement) {
    if (/^(auto|scroll|overlay)$/.test(getComputedStyle(host).overflowY)) break;
    host = host.parentElement;
  }
  if (host === document.body || host === document.documentElement) host = null;
  const target = host ?? window;
  const offset = () => host ? host.scrollTop : (document.scrollingElement?.scrollTop ?? window.scrollY);
  let lastY = offset(), lastAt = performance.now(), scrolling = false;
  const elapsed = now => Math.max(0, (now - epoch) / 1000);
  const time = now => loop > 0 ? elapsed(now) % loop : elapsed(now);
  const draw = now => render(reduced.matches ? poster : time(now), k, reduced.matches ? {} : initial);
  const frame = now => {
    if (disposed) return;
    draw(now);
    if (!reduced.matches) raf = requestAnimationFrame(frame);
  };
  const kick = amount => {
    if (disposed || reduced.matches || !Number.isFinite(amount)) return false;
    const now = performance.now();
    const current = render.sample(time(now), k, initial);
    const impulse = render.sample(0, { ...k, [input]: amount });
    // Restart at the current position, adding the new impulse to the carried velocity.
    initial = Object.fromEntries(Object.entries(current).map(([name, state]) => [name, {
      value: state.value, velocity: state.velocity + impulse[name].velocity,
    }]));
    epoch = now;
    onKick(amount);
    return true;
  };
  const scroll = () => {
    const now = performance.now(), y = offset(), delta = y - lastY;
    const first = !scrolling || now - lastAt > 120;
    const dt = Math.min(0.1, Math.max(1 / 60, (now - lastAt) / 1000));
    lastY = y; lastAt = now;
    // One impulse per scroll burst, not one per momentum event. Otherwise a flick adds
    // energy every frame and spins the sign indefinitely. 120 ms idle starts a new burst.
    if (delta !== 0) { scrolling = true; if (first) kick(Math.max(-2000, Math.min(2000, delta / dt))); }
  };
  const changedMotion = () => {
    cancelAnimationFrame(raf);
    target.removeEventListener('scroll', scroll);
    if (!reduced.matches) { scrolling = false; lastY = offset(); lastAt = performance.now(); target.addEventListener('scroll', scroll, { passive: true }); }
    frame(performance.now());
  };
  reduced.addEventListener('change', changedMotion);
  changedMotion();
  return {
    kick,
    // A deliberate replay starts from the authored first frame; a live kick carries motion.
    replay() { if (!disposed && !reduced.matches) { initial = {}; epoch = performance.now(); } },
    setKnobs(next) { k = { ...defaults, ...next }; if (!disposed && reduced.matches) draw(performance.now()); },
    status: () => ({ time: time(performance.now()), reduced: reduced.matches, disposed }),
    dispose() { disposed = true; cancelAnimationFrame(raf); target.removeEventListener('scroll', scroll); reduced.removeEventListener('change', changedMotion); },
  };
}
