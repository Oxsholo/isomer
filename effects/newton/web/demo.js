// Newton demo: a dark-glass lock screen. Hand-written, not generated; index.html (generated from specs/newton.yaml)
// imports it when there is no ?t, or when ?demo is set.
// Press and hold anywhere: the pointer sets px, py and starts the shader's clock (t is seconds since the press), so
// the rings bloom on the shader's own spring and keep spreading while you hold. Release runs the spring back: t
// freezes and pressure falls from 1 to 0 on the same unit-step spring at a sixth of the stiffness, because air has
// to flow back between the panes before they part. A press during the release picks up where the rings are, so
// nothing jumps. Holding 1.4 seconds unlocks.
// Keyboard: hold Space or Enter on the lock button to press there.
// Reduced motion: a fixed pressed state, no clock, and the rings do not follow the finger; unlocking still works.
// The preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the lock screen and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.nw-stage { position: fixed; inset: 0; z-index: 1; display: flex; flex-direction: column; align-items: center; justify-content: space-between;
  padding: max(64px, 10vh) 24px max(36px, 6vh); box-sizing: border-box;
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
  touch-action: none; -webkit-tap-highlight-color: transparent; }
.nw-clock { margin: 0; text-align: center; pointer-events: none; }
.nw-date { margin: 0 0 4px; font-size: 17px; font-weight: 500; letter-spacing: -0.01em; color: rgba(243, 241, 236, 0.6); }
.nw-time { margin: 0; font-size: clamp(88px, 9vw, 124px); font-weight: 300; letter-spacing: -0.045em; line-height: 1;
  color: rgba(243, 241, 236, 0.94); }
.nw-foot { display: flex; flex-direction: column; align-items: center; gap: 14px; }
.nw-hold { position: relative; width: 64px; height: 64px; padding: 0; border: 0; border-radius: 50%; cursor: pointer;
  color: rgba(243, 241, 236, 0.9); background: rgba(243, 241, 236, 0.045); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.nw-hold:hover { background: rgba(243, 241, 236, 0.07); }
.nw-hold:focus-visible { outline: 2px solid rgba(243, 241, 236, 0.7); outline-offset: 4px; }
.nw-hold svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.nw-track { fill: none; stroke: rgba(243, 241, 236, 0.08); stroke-width: 1.5; }
.nw-fill { fill: none; stroke: rgba(243, 241, 236, 0.86); stroke-width: 1.5; stroke-linecap: round; stroke-dasharray: 182.21;
  stroke-dashoffset: 182.21; transform: rotate(-90deg); transform-origin: 32px 32px; }
.nw-back .nw-fill { transition: stroke-dashoffset 420ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.nw-shackle { transition: transform 360ms cubic-bezier(0.3, 1.4, 0.5, 1); transform-origin: 37px 27px; }
.nw-open .nw-shackle { transform: translateY(-2.5px) rotate(28deg); }
.nw-label { margin: 0; min-height: 20px; font-size: 14px; font-weight: 450; letter-spacing: 0.005em; word-spacing: 0.05em;
  color: rgba(243, 241, 236, 0.5); text-align: center; pointer-events: none; transition: color 180ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.nw-armed .nw-label, .nw-open .nw-label { color: rgba(243, 241, 236, 0.86); }
.nw-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 480px) { .nw-time { font-size: 88px; } .nw-date { font-size: 16px; } }
`;

const LOCK = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <circle class="nw-track" cx="32" cy="32" r="29"/>
  <circle class="nw-fill" cx="32" cy="32" r="29"/>
  <rect x="24" y="30" width="16" height="12.5" rx="3" fill="currentColor"/>
  <path class="nw-shackle" d="M27 30.5v-3.2a5 5 0 0 1 10 0v3.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
</svg>`;

const SCREEN = `
<header class="nw-clock"><p class="nw-date"></p><p class="nw-time"></p></header>
<div class="nw-foot">
  <button class="nw-hold" type="button" aria-label="Hold to unlock">${LOCK}</button>
  <p class="nw-label" aria-hidden="true"></p>
  <span class="nw-live" role="status" aria-live="polite"></span>
</div>`;

const HOLD = 1.4;               // seconds of holding that unlock
const RING = 182.21;            // 2 pi 29, the progress circle's length
const LABEL = { idle: 'Press and hold to unlock', press: 'Keep holding', armed: 'Release to unlock', open: 'Unlocked' };

// The shader's isomer_spring in JS: unit-step position from 0 to 1, mass 1, starting at rest. The same closed form
// and constants as packages/runtime-web/spring.js with from 0, to 1 and no initial velocity.
function unitSpring(t, k, z) {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(k), q = z > 1 ? Math.sqrt(z * z - 1) : 0;
  const rate = z > 1 ? w0 / (z + q) : z * w0;
  if (Math.exp(-rate * t) === 0) return 1;
  const x0 = -1;
  let x;
  if (Math.abs(z - 1) < 1e-9) {
    const e = Math.exp(-w0 * t);
    x = e * (x0 + w0 * x0 * t);
  } else if (z < 1) {
    const a = z * w0, wd = w0 * Math.sqrt(1 - z * z);
    x = Math.exp(-a * t) * (x0 * Math.cos(wd * t) + ((a * x0) / wd) * Math.sin(wd * t));
  } else {
    const r1 = -w0 / (z + q), r2 = -w0 * (z + q);
    const c2 = (-r1 * x0) / (r2 - r1), c1 = x0 - c2;
    x = c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
  }
  return 1 + x;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('main');
  stage.className = 'nw-stage';
  stage.setAttribute('aria-label', 'Lock screen');
  stage.innerHTML = SCREEN;
  document.body.appendChild(stage);
  const $ = s => stage.querySelector(s);
  const button = $('.nw-hold'), fill = $('.nw-fill'), label = $('.nw-label'), live = $('.nw-live');

  // The press spring, exactly as the shader clamps it: heavier divides stiffness.
  const k = 110 / clamp(knobs.weight ?? 1, 0.4, 3);
  const z = clamp(knobs.dampingRatio ?? 0.72, 0.35, 1.2);

  const show = (state, progress) => {
    stage.classList.toggle('nw-armed', state === 'armed');
    stage.classList.toggle('nw-open', state === 'open');
    label.textContent = LABEL[state];
    fill.style.strokeDashoffset = (RING * (1 - progress)).toFixed(2);
  };
  const setClock = date => {
    const parts = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).formatToParts(date);
    $('.nw-time').textContent = parts.filter(p => p.type !== 'dayPeriod').map(p => p.value).join('').trim();
    $('.nw-date').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(date);
  };

  // Frozen frame for screenshots: the press began t seconds ago at the knobs' contact point.
  if (t !== null) {
    $('.nw-time').textContent = '9:41';
    $('.nw-date').textContent = 'Tuesday, October 14';
    const held = clamp(t / HOLD, 0, 1);
    show(t <= 0 ? 'idle' : held >= 1 ? 'armed' : 'press', held);
    render(t, knobs);
    addEventListener('resize', () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
      render(t, knobs);
    });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  setClock(new Date());
  setInterval(() => setClock(new Date()), 10000);
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  };

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // The reduced-motion poster: pressed at the knobs' contact point, two seconds in.
  const poster = { ...knobs, px: knobs.px ?? 0.5, py: knobs.py ?? 0.5, pressure: 1 };
  let px = knobs.px ?? 0.5, py = knobs.py ?? 0.5;
  let phase = 'idle';           // idle, press, release
  let tStart = 0, pressAt = 0, releaseAt = 0, tFrozen = 0;
  let armed = false, openTimer = 0, raf = 0;

  // Pressure during the release: the same spring, softer, settled once its envelope is under a thousandth.
  const kr = k / 6;
  const settle = 7 / (z * Math.sqrt(kr));
  const releasePressure = tau => clamp(1 - unitSpring(tau, kr, z), 0, 1);
  // The press clock time at which the press spring reaches p on its first rise, so a re-press continues smoothly.
  const rise = p => {
    const top = z < 1 ? Math.PI / (Math.sqrt(k) * Math.sqrt(1 - z * z)) : 3;
    if (p >= unitSpring(top, k, z)) return top;
    let lo = 0, hi = top;
    for (let i = 0; i < 32; i++) { const mid = (lo + hi) / 2; if (unitSpring(mid, k, z) < p) lo = mid; else hi = mid; }
    return lo;
  };

  const frame = now => {
    raf = 0;
    if (phase === 'press') {
      const held = (now - pressAt) / 1000;
      render(tStart + held, { ...knobs, px, py, pressure: 1 });
      if (!armed && held >= HOLD) { armed = true; if (pointer !== null) navigator.vibrate?.(8); }
      show(armed ? 'armed' : 'press', clamp(held / HOLD, 0, 1));
    } else if (phase === 'release') {
      const tau = (now - releaseAt) / 1000;
      if (tau >= settle) { phase = 'idle'; render(0, { ...knobs, px, py, pressure: 0 }); return; }
      render(tFrozen, { ...knobs, px, py, pressure: releasePressure(tau) });
    }
    raf = requestAnimationFrame(frame);
  };
  const reset = () => { stage.classList.add('nw-back'); show('idle', 0); };

  const press = (x, y) => {
    if (phase === 'press') return;
    const now = performance.now();
    clearTimeout(openTimer);
    stage.classList.remove('nw-back');
    live.textContent = '';
    armed = false;
    px = x; py = y;
    if (reduce.matches) {
      phase = 'press'; pressAt = now;
      render(2, poster);
      show('press', 0);
      const tick = () => {
        if (phase !== 'press') return;
        const held = (performance.now() - pressAt) / 1000;
        if (!armed && held >= HOLD) armed = true;
        show(armed ? 'armed' : 'press', clamp(held / HOLD, 0, 1));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      return;
    }
    // Picking up a release in progress: start the clock where the spring already is.
    tStart = 0;
    if (phase === 'release') {
      const tau = (now - releaseAt) / 1000;
      tStart = rise(releasePressure(tau) * unitSpring(tFrozen, k, z));
    }
    phase = 'press'; pressAt = now;
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const release = () => {
    if (phase !== 'press') return;
    const now = performance.now();
    if (armed) {
      show('open', 1);
      live.textContent = 'Unlocked';
      openTimer = setTimeout(reset, 2400);
    } else reset();
    if (reduce.matches) { phase = 'idle'; render(2, poster); return; }
    tFrozen = tStart + (now - pressAt) / 1000;
    phase = 'release'; releaseAt = now;
    if (!raf) raf = requestAnimationFrame(frame);
  };

  // Pointer: anywhere on the glass. px, py are 0..1 with y up, like the shader's uv.
  let pointer = null;
  // Attract: until the first real press, a scripted press blooms at the centre every few seconds, so a card
  // or a first visit shows the effect instead of plain glass. Any pointer or key press ends it for good.
  let attract = 0, attracted = false;
  const stopAttract = () => { attracted = true; clearTimeout(attract); };
  const attractOnce = () => {
    if (attracted || reduce.matches) return;
    press(0.5, 0.42);
    attract = setTimeout(() => { if (!attracted && phase === 'press' && pointer === null) release(); attract = setTimeout(attractOnce, 4200); }, 1700);
  };
  attract = setTimeout(attractOnce, 900);
  stage.addEventListener('pointerdown', e => {
    if (pointer !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    stopAttract();
    if (phase === 'press') release();
    pointer = e.pointerId;
    stage.setPointerCapture(e.pointerId);
    e.preventDefault();
    press(e.clientX / innerWidth, 1 - e.clientY / innerHeight);
  });
  stage.addEventListener('pointermove', e => {
    if (e.pointerId !== pointer || phase !== 'press') return;
    px = e.clientX / innerWidth; py = 1 - e.clientY / innerHeight;
  });
  const lift = e => { if (e.pointerId === pointer) { pointer = null; release(); } };
  stage.addEventListener('pointerup', lift);
  stage.addEventListener('pointercancel', lift);
  stage.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', () => { pointer = null; release(); });

  // Keyboard: holding Space or Enter on the lock button presses the glass under it.
  const keys = new Set([' ', 'Enter']);
  button.addEventListener('keydown', e => {
    if (!keys.has(e.key)) return;
    e.preventDefault();
    if (e.repeat) return;
    stopAttract();
    const r = button.getBoundingClientRect();
    press((r.left + r.width / 2) / innerWidth, 1 - (r.top + r.height / 2) / innerHeight);
  });
  button.addEventListener('keyup', e => { if (keys.has(e.key)) { e.preventDefault(); release(); } });
  button.addEventListener('click', e => e.preventDefault());

  // Only idle frames (and every reduced-motion frame) are drawn outside the animation loop.
  const still = () => reduce.matches ? render(2, poster) : render(0, { ...knobs, px, py, pressure: 0 });
  addEventListener('resize', () => { fit(); if (!raf) still(); });
  // Turning reduced motion on mid-press or mid-release drops to the still; turning it off waits for the next press.
  reduce.addEventListener('change', () => {
    if (reduce.matches) {
      cancelAnimationFrame(raf); raf = 0;
      if (phase !== 'idle') { phase = 'idle'; reset(); }
    }
    if (!raf) still();
  });
  show('idle', 0);
  still();
}
