// Lathe demo: the output level of a studio monitor, set with a machined aluminium knob. Hand-written, not
// generated; index.html (generated from specs/lathe.yaml) imports it when there is no ?t, or when ?demo is set.
// The knob is an endless encoder with `detents` clicks per turn, one decibel each, from -60 to 0 dB; a ring of
// light around it shows the level. Drag turns it directly (circular drag about its centre); release with speed
// and it coasts down under friction, heavier for a larger `weight`; once it is slow the shader's detent spring
// settles it from where it was (fromAngle) into the nearest detent (angle), t seconds after the hand-off.
// The coast lives here, not in the shader: the shader only draws an angle. Arrow keys step one detent, Page Up
// and Page Down six, Home and End go to the ends. Reduced motion: no coast, a release jumps to the detent.
// ?t=<s>&demo renders the knob's fixture state (fromAngle settling to angle, t seconds in) inside the panel,
// then sets the title to 'ready' (for screenshots).
// Knobs can change while it runs (a host's knob panel sends an `isomer:knobs` event with the new values): the
// ring, the hit area, the detent spacing and the physics are rebuilt from them, keeping the level it is on.
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).
import { DEFAULTS } from './lathe.js';

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.lt-screen, .lt-screen * { box-sizing: border-box; }
.lt-screen { position: fixed; inset: 0; overflow: auto; display: grid; place-items: center; align-content: center; gap: 22px;
  padding: 32px 20px; background: radial-gradient(70% 60% at 50% 42%, #101012 0%, #0A0A0B 55%, #070708 100%);
  font-family: 'Mona Sans', ui-sans-serif, system-ui, sans-serif; color: #F3F1EC; -webkit-font-smoothing: antialiased;
  font-size: 15px; line-height: 1.5; }
.lt-panel { width: min(100%, 380px); border-radius: 20px; background: #121214; padding: 22px 24px 26px;
  box-shadow: inset 0 1px 0 rgba(243, 241, 236, 0.045), 0 30px 70px -36px rgba(0, 0, 0, 0.85); }
.lt-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.lt-kicker { margin: 0; font-size: 13px; color: #6F6C67; word-spacing: 0.05em; }
.lt-title { margin: 1px 0 0; font-size: 17px; font-weight: 560; letter-spacing: -0.015em; word-spacing: 0.05em; }
.lt-status { display: inline-flex; align-items: center; gap: 7px; margin-top: 3px; padding: 3px 10px 3px 9px;
  border-radius: 999px; background: rgba(255, 122, 61, 0.13); color: var(--accent); font-size: 12.5px; font-weight: 520; }
.lt-status i { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 8px var(--accent); }
.lt-readout { display: flex; align-items: baseline; justify-content: center; gap: 6px; margin: 18px 0 4px; }
.lt-num { display: inline-block; width: 1.7em; text-align: right; font-size: 60px; font-weight: 300; line-height: 1;
  letter-spacing: -0.045em; }
.lt-unit { font-size: 17px; font-weight: 450; color: #A6A29B; }
.lt-stage { position: relative; width: var(--box); height: var(--box); margin: 0 auto; }
.lt-ring { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.lt-ring .track { stroke: rgba(243, 241, 236, 0.08); }
.lt-ring .fill { stroke: var(--accent); filter: drop-shadow(0 0 5px rgba(255, 122, 61, 0.55)); }
.lt-ring text { fill: #6F6C67; font-size: 12px; font-family: inherit; }
.lt-knob { position: absolute; inset: 0; border-radius: 50%; touch-action: none; cursor: grab; outline: none;
  -webkit-tap-highlight-color: transparent; }
.lt-knob.held { cursor: grabbing; }
.lt-knob canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; pointer-events: none; }
.lt-knob:focus-visible::after { content: ''; position: absolute; left: 50%; top: 50%; width: calc(var(--d) + 12px);
  height: calc(var(--d) + 12px); transform: translate(-50%, -50%); border-radius: 50%; box-shadow: 0 0 0 2px var(--accent); }
.lt-hint { margin: 0; font-size: 13px; color: #6F6C67; text-align: center; word-spacing: 0.05em; }
@media (max-width: 480px) {
  .lt-screen { align-content: start; padding-top: 72px; }
  .lt-panel { padding: 20px 20px 24px; }
}
`;

const STEPS = 60;       // -60 dB to 0 dB, one decibel per detent
const START = 42;       // the detent at angle 0: -18 dB
const SETTLED = 3;      // seconds; even the heaviest, loosest supported knob has stopped by then
const NOTCH = 0.45;     // how much a dragged knob dwells at each detent (0 is smooth, below 1 stays monotonic)
const HANDOFF = 1.0;    // rad/s; below this the coast hands over to the detent spring

// The shader's isomer_spring: unit step, mass 1, initial velocity 0 (packages/runtime-web/spring.js).
function springStep(t, stiffness, z) {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(stiffness);
  const q = z > 1 ? Math.sqrt(z * z - 1) : 0;
  const rate = z > 1 ? w0 / (z + q) : z * w0;
  if (Math.exp(-rate * t) === 0) return 1;
  let x;
  if (Math.abs(z - 1) < 1e-9) {
    x = Math.exp(-w0 * t) * (-1 - w0 * t);
  } else if (z < 1) {
    const a = z * w0, wd = w0 * Math.sqrt(1 - z * z);
    x = Math.exp(-a * t) * (-Math.cos(wd * t) - (a / wd) * Math.sin(wd * t));
  } else {
    const r1 = -w0 / (z + q), r2 = -w0 * (z + q);
    const c2 = r1 / (r2 - r1), c1 = -1 - c2;
    x = c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
  }
  return 1 + x;
}

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  // Everything the knobs decide: detent spacing, the physics, and the size of the knob and its ring.
  let k, n, step, lo, hi, zeta, stiffness, drag, rub, diameter, box, ringR, arc;
  const configure = (values) => {
    k = { ...DEFAULTS, ...values };
    n = clamp(Math.floor(k.detents + 0.5), 4, 48);
    step = (2 * Math.PI) / n;
    lo = -START * step; hi = (STEPS - START) * step;
    const weight = clamp(k.weight, 0.5, 3);
    zeta = clamp(k.dampingRatio, 0.3, 1.2);
    stiffness = 420 / weight;
    // Friction: a drag that grows with speed plus a constant rub, both lighter for a heavier knob.
    drag = 1.6 / weight; rub = 6 / weight;
    diameter = clamp(k.diameter, 48, 240);
    box = Math.round(diameter * 1.6);
    ringR = diameter / 2 + Math.max(12, diameter * 0.13);
    arc = 2 * Math.PI * ringR;
  };
  configure(knobs);

  const screen = document.createElement('main');
  screen.className = 'lt-screen';
  screen.style.setProperty('--accent', '#FF7A3D');
  const label = (deg, text) => {
    const a = (deg * Math.PI) / 180, d = ringR + 4, c = box / 2;
    return `<text x="${c + Math.sin(a) * d}" y="${c - Math.cos(a) * d + 16}" text-anchor="middle">${text}</text>`;
  };
  const ringSvg = () => {
    const c = box / 2;
    return `<circle class="track" cx="${c}" cy="${c}" r="${ringR}" fill="none" stroke-width="3" stroke-linecap="round"
            stroke-dasharray="${0.75 * arc} ${arc}" transform="rotate(135 ${c} ${c})"/>
          <circle class="fill" cx="${c}" cy="${c}" r="${ringR}" fill="none" stroke-width="3" stroke-linecap="round"
            stroke-dasharray="0 ${arc}" transform="rotate(135 ${c} ${c})"/>
          ${label(-135, '−60')}${label(135, '0')}`;
  };
  screen.innerHTML = `
    <section class="lt-panel" aria-labelledby="lt-title">
      <header class="lt-head">
        <div><p class="lt-kicker">Output</p><h1 class="lt-title" id="lt-title">Studio monitors</h1></div>
        <span class="lt-status"><i></i>Playing</span>
      </header>
      <div class="lt-readout" aria-hidden="true"><span class="lt-num"></span><span class="lt-unit">dB</span></div>
      <div class="lt-stage">
        <svg class="lt-ring" aria-hidden="true"></svg>
        <div class="lt-knob" role="slider" tabindex="0" aria-label="Output level" aria-valuemin="-60" aria-valuemax="0"></div>
      </div>
    </section>
    <p class="lt-hint"></p>`;
  const knob = screen.querySelector('.lt-knob');
  const num = screen.querySelector('.lt-num');
  const ring = screen.querySelector('.lt-ring');
  let fill;
  // The knob's box, its ring and the hit area, sized from the diameter.
  const layout = () => {
    screen.style.setProperty('--box', `${box}px`);
    screen.style.setProperty('--d', `${diameter}px`);
    ring.setAttribute('viewBox', `0 0 ${box} ${box}`);
    ring.innerHTML = ringSvg();
    fill = ring.querySelector('.fill');
  };
  layout();
  screen.querySelector('.lt-hint').textContent = matchMedia('(pointer: coarse)').matches
    ? 'Drag to turn it, flick to spin it'
    : 'Drag to turn, flick to spin, arrow keys to step';
  document.body.appendChild(screen);
  knob.appendChild(canvas);

  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(box * dpr);
    canvas.height = Math.round(box * dpr);
  };
  fit();

  // The level a given angle sits on, and the readout and ring for it. Each detent passed is one click.
  let shownLevel = null;
  const level = a => clamp(START + Math.round(a / step), 0, STEPS);
  const show = a => {
    const l = level(a);
    if (l === shownLevel) return;
    shownLevel = l;
    const db = l - STEPS;
    num.textContent = db === 0 ? '0' : `−${-db}`;
    fill.setAttribute('stroke-dasharray', `${Math.max(0.75 * arc * (l / STEPS), 0.001)} ${arc}`);
    knob.setAttribute('aria-valuenow', String(db));
    knob.setAttribute('aria-valuetext', `${db} dB`);
  };

  if (t !== null) {
    // Frozen preview: the fixture's settle, t seconds after the knob was let go at fromAngle.
    render(t, k);
    show(k.angle);
    addEventListener('isomer:knobs', (e) => { configure(e.detail); layout(); fit(); shownLevel = null; render(t, k); show(k.angle); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // mode: rest, drag, coast or settle. shown is the angle on screen; from and target drive the settle.
  const s = { mode: 'rest', shown: 0, from: 0, target: 0, start: 0, omega: 0, last: 0, raw: 0, prev: 0, samples: [] };
  let raf = 0;

  const draw = now => {
    if (s.mode === 'settle') {
      const e = Math.min((now - s.start) / 1000, SETTLED);
      s.shown = s.from + (s.target - s.from) * springStep(e, stiffness, zeta);
      render(e, { ...k, angle: s.target, fromAngle: s.from });
      if (e >= SETTLED) { s.mode = 'rest'; s.shown = s.target; }
    } else {
      render(SETTLED, { ...k, angle: s.shown, fromAngle: s.shown });
    }
    show(s.mode === 'settle' || s.mode === 'rest' ? s.target : s.shown);
  };
  const frame = now => {
    raf = 0;
    if (s.mode === 'coast') coast(now);
    draw(now);
    if (s.mode === 'coast' || s.mode === 'settle') raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  const settleTo = (target, now) => {
    s.target = clamp(target, lo, hi);
    if (motion.matches) { s.mode = 'rest'; s.shown = s.target; draw(now); return; }
    s.from = s.shown;
    s.start = now;
    s.mode = 'settle';
    kick();
  };
  const nearest = a => Math.round(a / step) * step;

  function coast(now) {
    const dt = Math.min((now - s.last) / 1000, 1 / 30);
    s.last = now;
    const dir = Math.sign(s.omega);
    s.omega = (s.omega + dir * rub / drag) * Math.exp(-drag * dt) - dir * rub / drag;
    if (Math.sign(s.omega) !== dir) s.omega = 0;
    s.shown += s.omega * dt;
    if (s.shown <= lo || s.shown >= hi) { s.shown = clamp(s.shown, lo, hi); settleTo(s.shown, now); return; }
    if (Math.abs(s.omega) < HANDOFF) {
      // Where the rub alone would stop it, then the detent nearest that.
      settleTo(nearest(s.shown + s.omega * Math.abs(s.omega) / (2 * rub)), now);
    }
  }

  // A dragged knob dwells at each detent: shown = raw - NOTCH sin(n raw) / n, whose slope is lowest there.
  const notch = raw => raw - (NOTCH / n) * Math.sin(n * raw);
  const unnotch = a => { let x = a; for (let i = 0; i < 4; i++) x -= (notch(x) - a) / (1 - NOTCH * Math.cos(n * x)); return x; };

  const centre = e => {
    const r = knob.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    return { dist: Math.hypot(dx, dy), theta: Math.atan2(dx, -dy) };
  };
  // Attract: until the first real touch, the knob is flicked one way, coasts and clicks into a detent, then the
  // other way, so a card or a Replay shows it turning instead of a knob at rest.
  let attract = 0, attracted = false, flickDir = 1;
  const stopAttract = () => { attracted = true; clearTimeout(attract); };
  const attractOnce = () => {
    if (attracted || motion.matches) return;
    // Wait out a settle still in progress, then flick and give the knob time to coast and click home.
    if (s.mode !== 'rest') { attract = setTimeout(attractOnce, 600); return; }
    s.mode = 'coast';
    s.omega = flickDir * 7;
    s.last = performance.now();
    flickDir = -flickDir;
    kick();
    attract = setTimeout(attractOnce, 4600);
  };
  let pointer = null;
  knob.addEventListener('pointerdown', e => {
    if (e.button !== 0 || pointer !== null) return;
    stopAttract();
    const p = centre(e);
    if (p.dist > diameter / 2 + 10) return;
    e.preventDefault();
    knob.focus({ preventScroll: true });
    knob.setPointerCapture(e.pointerId);
    knob.classList.add('held');
    pointer = e.pointerId;
    // Catch the knob wherever it is, mid-spin or mid-settle.
    draw(performance.now());
    s.mode = 'drag';
    s.raw = unnotch(s.shown);
    s.prev = p.theta;
    s.samples = [[e.timeStamp, s.raw]];
  });
  knob.addEventListener('pointermove', e => {
    if (e.pointerId !== pointer) return;
    const p = centre(e);
    // Near the centre the angle is meaningless; follow it again once the pointer is out.
    if (p.dist > diameter * 0.08) s.raw = clamp(s.raw + wrap(p.theta - s.prev), lo, hi);
    s.prev = p.theta;
    s.shown = clamp(notch(s.raw), lo, hi);
    s.samples.push([e.timeStamp, s.raw]);
    while (s.samples.length > 2 && e.timeStamp - s.samples[0][0] > 100) s.samples.shift();
    draw(performance.now());
  });
  const release = e => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    knob.classList.remove('held');
    const now = performance.now();
    const [t0, a0] = s.samples[0];
    const [t1, a1] = s.samples[s.samples.length - 1];
    // A pointer that stopped before letting go throws nothing.
    const omega = t1 - t0 > 8 && e.timeStamp - t1 < 80 ? ((a1 - a0) / (t1 - t0)) * 1000 : 0;
    if (!motion.matches && Math.abs(omega) > 2 * HANDOFF) {
      s.mode = 'coast';
      s.omega = clamp(omega, -40, 40);
      s.last = now;
      kick();
    } else {
      settleTo(nearest(s.shown), now);
    }
  };
  knob.addEventListener('pointerup', release);
  knob.addEventListener('pointercancel', release);

  const KEYS = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 6, PageDown: -6 };
  knob.addEventListener('keydown', e => {
    if (pointer !== null) return;
    stopAttract();
    const now = performance.now();
    let target;
    if (e.key in KEYS) target = (s.mode === 'settle' || s.mode === 'rest' ? s.target : nearest(s.shown)) + KEYS[e.key] * step;
    else if (e.key === 'Home') target = lo;
    else if (e.key === 'End') target = hi;
    else return;
    e.preventDefault();
    draw(now);
    settleTo(target, now);
  });
  motion.addEventListener('change', () => {
    if (!motion.matches || s.mode === 'rest' || s.mode === 'drag') return;
    cancelAnimationFrame(raf); raf = 0;
    s.shown = s.target = clamp(s.mode === 'settle' ? s.target : nearest(s.shown), lo, hi);
    s.mode = 'rest';
    draw(performance.now());
  });
  addEventListener('resize', () => { fit(); draw(performance.now()); });
  // New knobs: rebuild the knob, its ring and its physics, and stay on the same level at the new detent spacing.
  addEventListener('isomer:knobs', (e) => {
    const on = level(s.mode === 'settle' || s.mode === 'rest' ? s.target : s.shown);
    configure(e.detail);
    layout();
    fit();
    s.shown = s.target = s.from = (on - START) * step;
    if (s.mode !== 'drag') s.mode = 'rest';
    shownLevel = null;
    draw(performance.now());
  });

  draw(performance.now());
  attract = setTimeout(attractOnce, 700);
  await document.fonts.ready;
  document.title = 'ready';
}
