// Leather demo: a members' club card. Hand-written, not generated; index.html (generated from specs/leather.yaml)
// imports it when there is no ?t, or when ?demo is set.
// The canvas is the card itself (the shader draws the leather and the pressed panel, clear round its corners); the
// club's name sits on the grain and the member's name and tier sit inside the panel, placed with the same margins
// the shader uses.
// Desktop: the pointer moves the lamp through a critically damped spring that never overshoots.
// Phones: tap once to allow motion, then the phone's own tilt moves the lamp.
// Attract: until the first real input, the lamp sweeps slowly round the card on its own, so a card shows the grain
// and the panel catching it. The first pointer move, press, key or tilt ends it for good.
// Reduced motion: one fixed lamp, no clock; the preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the card and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
html, body { background: #070708; }
.lt-room { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 30px; padding: 24px;
  background: radial-gradient(62% 56% at 50% 44%, #131112 0%, #0A0A0B 56%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; }
.lt-card { position: relative; width: min(480px, calc(100vw - 40px)); aspect-ratio: 1.586; touch-action: none;
  border-radius: var(--radius); box-shadow: 0 1px 0 rgba(255, 255, 255, 0.03), 0 34px 70px -28px rgba(0, 0, 0, 0.9), 0 12px 24px -12px rgba(0, 0, 0, 0.7); }
.lt-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
/* Blind-stamped lettering: a shade lighter than the hide, pressed in, so a dark edge above and a faint lit edge below. */
.lt-face { position: absolute; inset: 0; pointer-events: none; color: rgba(236, 214, 190, 0.8);
  text-shadow: 0 -1px 0 rgba(0, 0, 0, 0.55), 0 1px 0 rgba(255, 214, 170, 0.07); }
.lt-top { position: absolute; left: var(--m); right: var(--m); top: calc(var(--m) + 2px); display: flex; align-items: baseline; justify-content: space-between; }
.lt-club { margin: 0; font-size: 19px; font-weight: 600; font-stretch: 112%; letter-spacing: -0.015em; }
.lt-est { margin: 0; font-size: 13px; font-weight: 480; color: rgba(236, 214, 190, 0.6); }
.lt-panel { position: absolute; left: var(--m); right: var(--m); bottom: var(--m); height: var(--ph); box-sizing: border-box;
  padding: 0 calc(var(--m) * 0.9); display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.lt-name { margin: 0 0 4px; font-size: 20px; font-weight: 540; letter-spacing: -0.015em; color: rgba(240, 222, 200, 0.88); }
.lt-tier { margin: 0; font-size: 13.5px; font-weight: 460; color: rgba(236, 214, 190, 0.62); word-spacing: 0.05em; }
.lt-no { margin: 0; text-align: right; font-size: 12.5px; line-height: 1.45; color: rgba(236, 214, 190, 0.55); }
.lt-no b { display: block; font-size: 15px; font-weight: 520; color: rgba(240, 222, 200, 0.82); }
.lt-pale .lt-face { color: rgba(48, 26, 12, 0.82); text-shadow: 0 1px 0 rgba(255, 236, 210, 0.28), 0 -1px 0 rgba(40, 20, 8, 0.25); }
.lt-pale .lt-est, .lt-pale .lt-tier, .lt-pale .lt-no { color: rgba(48, 26, 12, 0.62); }
.lt-pale .lt-name, .lt-pale .lt-no b { color: rgba(44, 24, 10, 0.86); }
.lt-hint { margin: 0; font-size: 13.5px; color: #6F6C67; letter-spacing: 0.005em; text-align: center; min-height: 34px; display: grid; place-items: center; }
.lt-allow { font: inherit; font-size: 14px; font-weight: 550; color: #F3F1EC; background: #19191C; border: 0; border-radius: 999px;
  padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); word-spacing: 0.1em; }
.lt-allow:hover { background: #222226; }
@media (max-width: 480px) {
  .lt-club { font-size: 16.5px; } .lt-est { font-size: 12px; }
  .lt-name { font-size: 17px; margin-bottom: 2px; } .lt-tier { font-size: 12.5px; }
  .lt-no { font-size: 11.5px; } .lt-no b { font-size: 13.5px; }
}
`;

const FACE = `
<div class="lt-face">
  <div class="lt-top"><p class="lt-club">Wexley House</p><p class="lt-est">Est. 1894</p></div>
  <div class="lt-panel">
    <div><p class="lt-name">Eleanor Vance</p><p class="lt-tier">Reserve member</p></div>
    <p class="lt-no">Member<b>No. 0417</b></p>
  </div>
</div>`;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// Relative luminance of a "#RRGGBB" knob, so a pale hide (the tan light treatment) gets dark stamped lettering.
const luma = hex => {
  const n = parseInt(String(hex ?? '#46161A').slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const clamp1 = v => clamp(v, -1, 1);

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

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const room = document.createElement('main');
  room.className = 'lt-room';
  const card = document.createElement('article');
  card.className = luma(knobs.accent) > 0.12 ? 'lt-card lt-pale' : 'lt-card';
  card.setAttribute('aria-label', 'Wexley House membership card, Eleanor Vance, Reserve member');
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  const hint = document.createElement('p');
  hint.className = 'lt-hint';
  room.append(card, hint);
  document.body.appendChild(room);

  // The canvas is the card: size its buffer to the card's box, and place the lettering with the shader's own
  // geometry (corner radius, margin, panel height), all in points.
  const fit = () => {
    const w = card.offsetWidth, h = card.offsetHeight, s = Math.min(w, h);
    card.style.setProperty('--radius', `${clamp(0.06 * s, 10, 24)}px`);
    card.style.setProperty('--m', `${clamp(0.07 * s, 12, 28)}px`);
    card.style.setProperty('--ph', `${0.42 * h}px`);
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  };
  fit();

  if (t !== null) {
    render(t, knobs);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Target lamp offset in -1..1, y up: the pointer's offset from the card's centre over half the window.
  const target = { x: 0, y: 0 };
  let motion = false;
  const coarse = matchMedia('(pointer: coarse)').matches;
  hint.textContent = coarse ? 'Drag across the card to move the light' : 'Move the pointer to move the light';
  // Attract: an ellipse round the card's centre, about seven seconds a lap, eased in over the first second and a
  // half so the lamp leaves its rest without a jump. It drives the same target the pointer does.
  let attract = true;
  const stopAttract = () => { attract = false; };
  addEventListener('pointerdown', stopAttract);
  addEventListener('keydown', stopAttract);
  addEventListener('pointermove', e => {
    stopAttract();
    if (motion) return;
    const r = card.getBoundingClientRect();
    target.x = clamp1((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.5));
    target.y = clamp1(-(e.clientY - (r.top + r.height / 2)) / (innerHeight * 0.5));
  });
  const home = () => { if (!motion) { target.x = 0; target.y = 0; } };
  document.documentElement.addEventListener('pointerleave', home);
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') home(); });

  // Phones: the device's own tilt, 30 degrees to the full range, as the installed component does. Beta is
  // measured from where the phone was held when motion started, so any comfortable grip is flat.
  let restBeta = null;
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    stopAttract();
    if (!motion) { motion = true; hint.textContent = 'Turn your phone'; }
    if (restBeta === null) restBeta = e.beta;
    const angle = (screen.orientation && screen.orientation.angle) || 0;
    let gx = e.gamma, by = restBeta - e.beta;
    if (angle === 90) [gx, by] = [-(restBeta - e.beta), e.gamma];
    else if (angle === 270 || angle === -90) [gx, by] = [restBeta - e.beta, -e.gamma];
    target.x = clamp1(gx / 30);
    target.y = clamp1(by / 30);
  };
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    // iOS Safari asks for motion only from a tap.
    const allow = document.createElement('button');
    allow.className = 'lt-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    hint.replaceChildren(allow);
    allow.addEventListener('click', async () => {
      try {
        if (await DOE.requestPermission() === 'granted') { addEventListener('deviceorientation', onTilt); hint.textContent = 'Turn your phone'; }
        else hint.textContent = 'Drag across the card to move the light';
      } catch { hint.textContent = 'Drag across the card to move the light'; }
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the lamp parked a little right of its rest, raking across the grain and lighting the panel's
  // far walls, then nothing moves. Re-read whenever the preference changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const poster = { ...knobs, tiltX: 0.15, tiltY: 0.1 };
  const still = () => { fit(); render(2, poster); };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      const s = (now - t0) / 1000, ease = Math.min(1, s / 1.5), grow = ease * ease * (3 - 2 * ease);
      const a = s * (Math.PI * 2 / 7) + Math.PI * 0.75;
      target.x = 0.6 * Math.cos(a) * grow;
      target.y = 0.45 * Math.sin(a) * grow;
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    render((now - t0) / 1000, { ...knobs, tiltX: pos.x, tiltY: pos.y });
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
