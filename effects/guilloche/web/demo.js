// Guilloche demo: a limited-edition membership card in black stock. Hand-written, not generated; index.html
// (generated from specs/guilloche.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas becomes the card itself (the shader draws the rounded stock and its emboss); the card text sits on top.
// Desktop: the pointer is the lamp. Its position against the card sets where the light comes from, through the
// shared critically damped pointer spring, so moving across the card rakes the light over the rosette. Phones: tap once to allow
// motion, then the phone's own tilt moves the light, as turning a real card under a ceiling lamp would.
// Attract: until the first real input (a pointer move, press, key or tilt) the lamp circles slowly on its own,
// raking the rosette into view, so a card played with no pointer move (a tap, a key) shows it. The first input ends it.
// Reduced motion: one fixed raking angle that shows the rosette, no clock, no follow; the preference is re-read
// when it changes.
// ?t=<s>&demo renders that one frame with the card and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.gu-stage { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 30px; padding: 24px;
  background: radial-gradient(60% 55% at 50% 46%, #121214 0%, #0A0A0B 55%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; }
.gu-card { position: relative; width: min(500px, calc(100vw - 40px)); aspect-ratio: 1.586; border-radius: var(--radius);
  touch-action: none;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.035), 0 34px 70px -28px rgba(0, 0, 0, 0.95), 0 12px 24px -12px rgba(0, 0, 0, 0.75); }
.gu-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; border-radius: var(--radius); }
.gu-face { position: absolute; inset: 0; padding: clamp(20px, 5.6vw, 28px); display: flex; flex-direction: column; justify-content: space-between;
  color: rgba(243, 238, 230, 0.9); pointer-events: none; }
.gu-top { display: flex; align-items: center; justify-content: space-between; }
.gu-brand { display: flex; align-items: center; gap: 10px; font-size: 15.5px; font-weight: 580; letter-spacing: -0.01em; }
.gu-brand svg { width: 24px; height: 24px; color: rgba(243, 238, 230, 0.82); }
.gu-tier { font-size: 13px; font-weight: 500; color: rgba(243, 238, 230, 0.5); word-spacing: 0.05em; }
.gu-bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
.gu-label { margin: 0 0 5px; font-size: 12px; font-weight: 500; color: rgba(243, 238, 230, 0.46); word-spacing: 0.05em; }
.gu-name { margin: 0; font-size: 18px; font-weight: 540; letter-spacing: -0.015em; }
.gu-serial { text-align: right; font-size: 12px; line-height: 1.45; color: rgba(243, 238, 230, 0.46); }
.gu-serial b { display: block; font-size: 15px; font-weight: 520; letter-spacing: 0.01em; color: rgba(243, 238, 230, 0.86); }
.gu-hint { margin: 0; font-size: 13.5px; color: #6F6C67; letter-spacing: 0.005em; text-align: center; min-height: 34px; display: grid; place-items: center; }
.gu-allow { font: inherit; font-size: 14px; font-weight: 550; color: #F3F1EC; background: #19191C; border: 0; border-radius: 999px;
  padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); word-spacing: 0.1em; }
.gu-allow:hover { background: #222226; }
@media (max-width: 480px) {
  .gu-brand { font-size: 14.5px; } .gu-brand svg { width: 22px; height: 22px; }
  .gu-name { font-size: 16.5px; } .gu-tier { font-size: 12px; }
  .gu-label, .gu-serial { font-size: 11px; } .gu-serial b { font-size: 14px; }
}
`;

// The mark: a five-lobed rose, the rosette's own curve, inside a ring. Drawn in the text colour.
const rose = Array.from({ length: 121 }, (_, i) => {
  const a = (i / 120) * Math.PI * 2, r = 6.1 + 2.1 * Math.cos(5 * a);
  return `${i ? 'L' : 'M'}${(12 + r * Math.sin(a)).toFixed(2)} ${(12 - r * Math.cos(a)).toFixed(2)}`;
}).join('') + 'Z';
const MARK = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <circle cx="12" cy="12" r="11" stroke="currentColor" stroke-width="1.3"/>
  <path d="${rose}" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/>
</svg>`;

const FACE = `
<div class="gu-face">
  <div class="gu-top">
    <span class="gu-brand">${MARK}Aldermoor</span>
    <span class="gu-tier">Founding member</span>
  </div>
  <div class="gu-bottom">
    <div>
      <p class="gu-label">Issued to</p>
      <p class="gu-name">Theo Marlowe</p>
    </div>
    <div class="gu-serial">No.<b>0417 of 1200</b></div>
  </div>
</div>`;

const clamp1 = v => Math.max(-1, Math.min(1, v));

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
  const stage = document.createElement('div');
  stage.className = 'gu-stage';
  const card = document.createElement('article');
  card.className = 'gu-card';
  card.setAttribute('aria-label', 'Aldermoor founding member card, issued to Theo Marlowe, number 0417 of 1200');
  card.style.setProperty('--radius', `${knobs.cornerRadius ?? 22}px`);
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  const hint = document.createElement('p');
  hint.className = 'gu-hint';
  stage.append(card, hint);
  document.body.appendChild(stage);

  // The canvas is the card: size its buffer to the card's layout box.
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(card.offsetWidth * dpr); canvas.height = Math.round(card.offsetHeight * dpr);
  };
  fit();

  if (t !== null) {
    render(t, knobs);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Target light direction in -1..1, y up: the light comes from the pointer. Measured against the card, so a
  // pointer at the card's edge is already a low, raking lamp and a pointer over its centre is a lamp overhead.
  const target = { x: 0, y: 0 };
  let motion = false;
  const coarse = matchMedia('(pointer: coarse)').matches;
  hint.textContent = coarse ? 'Drag across the card to move the light' : 'Move the pointer to rake the light across the card';
  // Attract (see the top): an ellipse round the rest, about seven seconds a lap, eased in over the first second and a
  // half so it leaves its rest without a jump. It drives the same target the pointer does.
  let attract = true;
  const stopAttract = () => { attract = false; };
  addEventListener('pointerdown', stopAttract);
  addEventListener('keydown', stopAttract);
  addEventListener('pointermove', e => {
    stopAttract();
    if (motion) return;
    const r = card.getBoundingClientRect();
    target.x = clamp1((e.clientX - (r.left + r.width / 2)) / (r.width * 0.6));
    target.y = clamp1(-(e.clientY - (r.top + r.height / 2)) / (r.height * 0.75));
  });
  const home = () => { if (!motion) { target.x = 0; target.y = 0; } };
  document.documentElement.addEventListener('pointerleave', home);
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') home(); });

  // Phones: the device's own tilt under a lamp overhead. Turning the card one way swings the light, in the
  // card's own frame, the other way. Beta is measured from where the phone was held when motion started, so any
  // comfortable grip starts with the lamp overhead and the card blank.
  let restBeta = null;
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    stopAttract();
    if (!motion) { motion = true; hint.textContent = 'Tilt your phone'; }
    if (restBeta === null) restBeta = e.beta;
    const angle = (screen.orientation && screen.orientation.angle) || 0;
    let gx = e.gamma, by = restBeta - e.beta;
    if (angle === 90) [gx, by] = [-(restBeta - e.beta), e.gamma];
    else if (angle === 270 || angle === -90) [gx, by] = [restBeta - e.beta, -e.gamma];
    target.x = clamp1(-gx / 24);
    target.y = clamp1(-by / 24);
  };
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    // iOS Safari asks for motion only from a tap.
    const allow = document.createElement('button');
    allow.className = 'gu-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    hint.replaceChildren(allow);
    allow.addEventListener('click', async () => {
      try {
        if (await DOE.requestPermission() === 'granted') { addEventListener('deviceorientation', onTilt); hint.textContent = 'Tilt your phone'; }
        else hint.textContent = 'Drag across the card to move the light';
      } catch { hint.textContent = 'Drag across the card to move the light'; }
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the lamp low on the upper left, so the rosette shows, then nothing moves or follows.
  // Re-read whenever the preference changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const poster = { ...knobs, tiltX: -0.65, tiltY: 0.4 };
  const still = () => { fit(); render(0, poster); };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      const s = (now - t0) / 1000, ease = Math.min(1, s / 1.5), grow = ease * ease * (3 - 2 * ease);
      const a = s * (Math.PI * 2 / 7) + Math.PI * 0.75;
      target.x = 0.72 * Math.cos(a) * grow;
      target.y = 0.5 * Math.sin(a) * grow;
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
