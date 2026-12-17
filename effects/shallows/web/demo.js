// Shallows demo: a travel booking confirmation over the effect. Hand-written, not generated; index.html
// (generated from specs/shallows.yaml) imports it when there is no ?t, or when ?demo is set.
// Live: the pointer (or the phone's tilt) drives tiltX and tiltY through the shared critically damped pointer
// spring, and the card leans a little the other way, so the net slides under it like the floor of a pool.
// Phones: iOS asks for motion only from a tap, so a "Tilt with your phone" button appears there; once the
// sensor reports, the pointer stops steering. Tilt is read in screen axes, so landscape maps like portrait.
// Reduced motion: the poster frame (t=2, level), no clock, no follow; the preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the card and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.sh-stage { position: fixed; inset: 0; display: grid; place-items: center; padding: 24px; perspective: 1400px;
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #EEF6F7;
  -webkit-font-smoothing: antialiased; }
.sh-card { width: min(408px, 100%); box-sizing: border-box; padding: 26px 26px 22px; border-radius: 30px;
  background: linear-gradient(180deg, rgba(14, 22, 25, 0.5), rgba(6, 11, 13, 0.66));
  -webkit-backdrop-filter: blur(18px) saturate(1.4); backdrop-filter: blur(18px) saturate(1.4);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07), inset 0 0 0 1px color-mix(in srgb, var(--accent) 5%, transparent), 0 40px 80px -24px rgba(0, 0, 0, 0.75);
  transform-style: preserve-3d; will-change: transform; }
.sh-top { display: flex; align-items: center; justify-content: space-between; font-size: 12.5px; color: rgba(238, 246, 247, 0.5); letter-spacing: 0.01em; }
.sh-pill { display: inline-flex; align-items: center; gap: 8px; padding: 6px 11px 6px 9px; border-radius: 99px;
  background: color-mix(in srgb, var(--accent) 10%, transparent); color: var(--accent); font-weight: 550; }
.sh-pill i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; box-shadow: 0 0 10px currentColor; }
.sh-eyebrow { margin: 26px 0 4px; font-size: 14px; color: rgba(238, 246, 247, 0.55); }
.sh-title { margin: 0; font-size: 38px; line-height: 1.05; font-weight: 640; letter-spacing: -0.035em; }
.sh-dates { margin: 10px 0 0; font-size: 15px; color: rgba(238, 246, 247, 0.72); }
.sh-route { margin: 26px 0 0; padding: 18px 0 20px; border-top: 1px solid rgba(255, 255, 255, 0.06); border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  display: grid; grid-template-columns: auto 1fr auto; align-items: center; column-gap: 16px; row-gap: 4px; }
.sh-code { font-size: 30px; font-weight: 600; letter-spacing: -0.02em; }
.sh-time { font-size: 13px; color: rgba(238, 246, 247, 0.55); }
.sh-right { text-align: right; }
.sh-line { position: relative; height: 1px; background: linear-gradient(90deg, color-mix(in srgb, var(--accent) 0%, transparent), color-mix(in srgb, var(--accent) 45%, transparent), color-mix(in srgb, var(--accent) 0%, transparent)); }
.sh-line svg { position: absolute; left: 50%; top: 50%; width: 18px; height: 18px; transform: translate(-50%, -50%) rotate(90deg); color: var(--accent); }
.sh-meta { grid-column: 1 / -1; margin-top: 10px; font-size: 13px; color: rgba(238, 246, 247, 0.5); text-align: center; }
.sh-facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 18px 0 22px; }
.sh-facts dt { font-size: 12px; color: rgba(238, 246, 247, 0.45); margin-bottom: 4px; }
.sh-facts dd { margin: 0; font-size: 15px; font-weight: 550; }
.sh-btn { display: block; width: 100%; border: 0; border-radius: 16px; padding: 15px 18px; font: inherit; font-size: 15.5px; font-weight: 600;
  cursor: pointer; transition: transform 160ms cubic-bezier(.2, .8, .2, 1), box-shadow 160ms; }
.sh-primary { background: var(--accent); color: #031012; box-shadow: 0 10px 30px -10px color-mix(in srgb, var(--accent) 55%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.5); }
.sh-primary:hover { transform: translateY(-1px); box-shadow: 0 14px 34px -10px color-mix(in srgb, var(--accent) 70%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.5); }
.sh-primary:active { transform: translateY(1px) scale(0.99); }
.sh-ghost { margin-top: 8px; background: transparent; color: rgba(238, 246, 247, 0.72); }
.sh-ghost:hover { color: #EEF6F7; }
.sh-allow { position: fixed; left: 50%; bottom: calc(env(safe-area-inset-bottom, 0px) + 20px); transform: translateX(-50%);
  font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #EEF6F7; background: rgba(14, 22, 25, 0.6); border: 0;
  border-radius: 999px; padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); }
@media (max-width: 480px) { .sh-stage { padding: 16px; } .sh-card { padding: 22px 20px 18px; border-radius: 28px; } .sh-title { font-size: 34px; } }
`;

const PLANE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>';

const CARD = `
<article class="sh-card" aria-label="Booking confirmation">
  <div class="sh-top"><span class="sh-pill"><i></i>Confirmed</span><span>Booking K7QM24</span></div>
  <p class="sh-eyebrow">Your trip is booked</p>
  <h1 class="sh-title">Lisbon</h1>
  <p class="sh-dates">Thu 12 Jun → Sun 22 Jun · 2 travellers</p>
  <div class="sh-route">
    <span class="sh-code">SFO</span><span class="sh-line">${PLANE}</span><span class="sh-code sh-right">LIS</span>
    <span class="sh-time">10:45 San Francisco</span><span></span><span class="sh-time sh-right">07:20 +1 Lisbon</span>
    <span class="sh-meta">TP 238 · Nonstop · 11h 35m</span>
  </div>
  <dl class="sh-facts">
    <div><dt>Seats</dt><dd>14A, 14B</dd></div>
    <div><dt>Cabin</dt><dd>Economy</dd></div>
    <div><dt>Bags</dt><dd>2 × 23 kg</dd></div>
  </dl>
  <button class="sh-btn sh-primary" type="button" data-done="Passes added to Wallet">View boarding passes</button>
  <button class="sh-btn sh-ghost" type="button" data-done="Added to calendar">Add to calendar</button>
</article>`;

// Pointer follow, the same in every Isomer demo: an exact critically damped spring per axis (omega 35, mass 1),
// settled in about 170 ms and never past its target. Moves pos and vel toward target over dt seconds.
const OMEGA = 35;
function follow(pos, vel, target, dt) {
  const decay = Math.exp(-OMEGA * dt);
  for (const a in target) {
    const offset = pos[a] - target[a], b = vel[a] + OMEGA * offset;
    pos[a] = target[a] + (offset + b * dt) * decay;
    vel[a] = (vel[a] - OMEGA * b * dt) * decay;
  }
}
// Phone tilt in screen axes, the same in every Isomer demo that reads it: gravity from beta and gamma, turned by
// the screen angle as Rain Pane does, then read back as degrees. In portrait these are the event's own beta and
// gamma; in landscape they are what beta and gamma would read on an upright phone, so one mapping serves both.
function screenTilt(e) {
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
  const dx = Math.cos(b) * Math.sin(g), dy = -Math.sin(b);
  const a = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180;
  const x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
  const beta = Math.asin(Math.max(-1, Math.min(1, -y)));
  const gamma = Math.asin(Math.max(-1, Math.min(1, x / Math.max(Math.cos(beta), 0.001))));
  return { beta: beta * 180 / Math.PI, gamma: gamma * 180 / Math.PI };
}

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('div');
  stage.className = 'sh-stage';
  stage.style.setProperty('--accent', knobs.accent ?? '#8EE8F2');
  stage.innerHTML = CARD;
  document.body.appendChild(stage);
  // An example page inside a site: each of its buttons does one small, real thing, and a second press undoes it.
  for (const b of document.querySelectorAll('[data-done]')) {
    const label = b.innerHTML;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.innerHTML = on ? b.dataset.done : label; });
  }
  const card = stage.firstElementChild;

  // Card lean: the card is nearer than the floor, so it turns a little against the tilt.
  const lean = (x, y) => { card.style.transform = `rotateY(${(x * 3.5).toFixed(3)}deg) rotateX(${(y * 3.5).toFixed(3)}deg)`; };
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  };

  if (t !== null) {
    const tx = knobs.tiltX ?? 0, ty = knobs.tiltY ?? 0;
    render(t, knobs);
    lean(tx, ty);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Target tilt in -1..1, y up. The pointer on desktop; the phone's tilt once the sensor reports, after which
  // the pointer no longer writes the target.
  const target = { x: 0, y: 0 };
  let motion = false;
  addEventListener('pointermove', e => {
    if (motion) return;
    target.x = (e.clientX / innerWidth - 0.5) * 2;
    target.y = -(e.clientY / innerHeight - 0.5) * 2;
  });
  document.documentElement.addEventListener('pointerleave', () => { if (!motion) { target.x = 0; target.y = 0; } });
  // Level is the phone held 45 degrees back; 30 degrees either way is full tilt.
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    motion = true;
    const { beta, gamma } = screenTilt(e);
    target.x = Math.max(-1, Math.min(1, gamma / 30));
    target.y = Math.max(-1, Math.min(1, (45 - beta) / 30));
  };
  const coarse = matchMedia('(pointer: coarse)').matches;
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    // iOS Safari asks for motion only from a tap. Whatever the answer, the button goes; the pointer still steers.
    const allow = document.createElement('button');
    allow.className = 'sh-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    stage.appendChild(allow);
    allow.addEventListener('click', async () => {
      try { if (await DOE.requestPermission() === 'granted') addEventListener('deviceorientation', onTilt); } catch { /* denied */ }
      allow.remove();
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the poster frame, level, and nothing follows. Re-read whenever the preference changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); render(2, { ...knobs, tiltX: 0, tiltY: 0 }); lean(0, 0); };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    render((now - t0) / 1000, { ...knobs, tiltX: pos.x, tiltY: pos.y });
    lean(pos.x, pos.y);
    raf = requestAnimationFrame(loop);
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { still(); return; }
    last = performance.now();
    loop(last);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { if (reduce.matches) still(); else fit(); });
  apply();
}
