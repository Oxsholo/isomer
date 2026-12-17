// Oxide demo: a titanium membership pass. Hand-written, not generated; index.html (generated from
// specs/oxide.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas becomes the card itself (the shader draws the rounded metal); the pass text sits on top.
// Desktop: the pointer turns the card through the shared critically damped pointer spring, and the card leans to match the
// angle the shader lights it at. Phones: tap once to allow motion, then the phone's own tilt turns the card;
// the screen is already turning in the hand, so the card does not lean on top of that.
// Attract: until the first real input (a pointer move, press, key or tilt) the card turns slowly on its own, so a
// card played with no pointer move (a tap, a key) shows it turning. The first input ends it for good.
// Reduced motion: one fixed angle, no clock, no follow; the preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the pass and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.ox-stage { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 30px; padding: 24px;
  background: radial-gradient(60% 55% at 50% 46%, #121214 0%, #0A0A0B 55%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; perspective: 1600px; }
.ox-card { position: relative; width: min(500px, calc(100vw - 40px)); aspect-ratio: 1.586; border-radius: var(--radius);
  transform-style: preserve-3d; touch-action: none;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.04), 0 34px 70px -28px rgba(0, 0, 0, 0.9), 0 12px 24px -12px rgba(0, 0, 0, 0.7); }
.ox-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; border-radius: var(--radius); }
.ox-face { position: absolute; inset: 0; padding: clamp(18px, 5.4vw, 26px); display: flex; flex-direction: column; justify-content: space-between;
  color: rgba(255, 248, 238, 0.94);
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.42), 0 0 14px rgba(0, 0, 0, 0.22); pointer-events: none; }
.ox-top { display: flex; align-items: center; justify-content: space-between; }
.ox-brand { display: flex; align-items: center; gap: 10px; font-size: 16px; font-weight: 600; letter-spacing: -0.01em; }
.ox-brand svg { width: 26px; height: 26px; filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.4)); }
.ox-tier { font-size: 14px; font-weight: 500; color: rgba(255, 248, 238, 0.78); }
.ox-bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
.ox-name { margin: 0 0 6px; font-size: 19px; font-weight: 560; letter-spacing: -0.015em; }
.ox-number { margin: 0; font-size: 15px; font-weight: 450; letter-spacing: 0.06em; word-spacing: 0.2em; color: rgba(255, 248, 238, 0.82); }
.ox-since { text-align: right; font-size: 12.5px; line-height: 1.45; color: rgba(255, 248, 238, 0.66); }
.ox-since b { display: block; font-size: 14px; font-weight: 520; color: rgba(255, 248, 238, 0.86); }
.ox-hint { margin: 0; font-size: 13.5px; color: #6F6C67; letter-spacing: 0.005em; text-align: center; min-height: 34px; display: grid; place-items: center; }
.ox-allow { font: inherit; font-size: 14px; font-weight: 550; color: #F3F1EC; background: #19191C; border: 0; border-radius: 999px;
  padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); word-spacing: 0.1em; }
.ox-allow:hover { background: #222226; }
@media (max-width: 480px) {
  .ox-brand { font-size: 15px; } .ox-brand svg { width: 23px; height: 23px; }
  .ox-name { font-size: 17px; margin-bottom: 4px; } .ox-number { font-size: 13.5px; } .ox-tier { font-size: 13px; }
  .ox-since { font-size: 11.5px; } .ox-since b { font-size: 13px; }
}
`;

// The mark: a ring cut by a horizon line, drawn in the text colour.
const MARK = `<svg viewBox="0 0 26 26" fill="none" aria-hidden="true">
  <circle cx="13" cy="13" r="10.25" stroke="currentColor" stroke-width="1.6"/>
  <path d="M2.75 14.6h20.5" stroke="currentColor" stroke-width="1.6"/>
  <path d="M7.4 10.6a6.3 6.3 0 0 1 11.2 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

const FACE = `
<div class="ox-face">
  <div class="ox-top">
    <span class="ox-brand">${MARK}Northline</span>
    <span class="ox-tier">Titanium</span>
  </div>
  <div class="ox-bottom">
    <div>
      <p class="ox-name">Ines Calder</p>
      <p class="ox-number">7720 4815 0093</p>
    </div>
    <div class="ox-since">Member since<b>2021</b></div>
  </div>
</div>`;

// Card normal is normalize(tilt * 0.5, 1) in the shader, so a tilt of 1 is atan(0.5) = 26.6 degrees.
const deg = v => Math.atan(v * 0.5) * 180 / Math.PI;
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
  stage.className = 'ox-stage';
  const card = document.createElement('article');
  card.className = 'ox-card';
  card.setAttribute('aria-label', 'Northline Titanium membership, Ines Calder');
  card.style.setProperty('--radius', `${knobs.cornerRadius ?? 22}px`);
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  const hint = document.createElement('p');
  hint.className = 'ox-hint';
  stage.append(card, hint);
  document.body.appendChild(stage);

  // The canvas is the card: size its buffer to the card's layout box (transforms do not change offsetWidth).
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(card.offsetWidth * dpr); canvas.height = Math.round(card.offsetHeight * dpr);
  };
  fit();
  const lean = (x, y) => { card.style.transform = `rotateY(${deg(x).toFixed(3)}deg) rotateX(${deg(y).toFixed(3)}deg)`; };

  if (t !== null) {
    const tx = knobs.tiltX ?? 0, ty = knobs.tiltY ?? 0;
    render(t, knobs);
    lean(tx, ty);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Target tilt in -1..1, y up. The pointer pushes the side it is over away, so the card turns to face it.
  const target = { x: 0, y: 0 };
  let motion = false;
  const coarse = matchMedia('(pointer: coarse)').matches;
  hint.textContent = coarse ? 'Drag the card to turn it' : 'Move the pointer to turn the card';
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
    target.x = clamp1((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.5)) * 0.8;
    target.y = clamp1(-(e.clientY - (r.top + r.height / 2)) / (innerHeight * 0.5)) * 0.8;
  });
  const home = () => { if (!motion) { target.x = 0; target.y = 0; } };
  document.documentElement.addEventListener('pointerleave', home);
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') home(); });

  // Phones: the device's own tilt. Gamma turns it left and right; beta is measured from where the phone was
  // held when motion started, so any comfortable grip is flat.
  let restBeta = null;
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    stopAttract();
    if (!motion) { motion = true; hint.textContent = 'Turn your phone'; card.style.transform = ''; }
    if (restBeta === null) restBeta = e.beta;
    const angle = (screen.orientation && screen.orientation.angle) || 0;
    let gx = e.gamma, by = restBeta - e.beta;
    if (angle === 90) [gx, by] = [-(restBeta - e.beta), e.gamma];
    else if (angle === 270 || angle === -90) [gx, by] = [restBeta - e.beta, -e.gamma];
    target.x = clamp1(gx / 28);
    target.y = clamp1(by / 28);
  };
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    // iOS Safari asks for motion only from a tap.
    const allow = document.createElement('button');
    allow.className = 'ox-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    hint.replaceChildren(allow);
    allow.addEventListener('click', async () => {
      try {
        if (await DOE.requestPermission() === 'granted') { addEventListener('deviceorientation', onTilt); hint.textContent = 'Turn your phone'; }
        else hint.textContent = 'Drag the card to turn it';
      } catch { hint.textContent = 'Drag the card to turn it'; }
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: a fixed angle that shows the colour and the brushed band, then nothing moves or follows.
  // Re-read whenever the preference changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const poster = { ...knobs, tiltX: -0.15, tiltY: 0.1 };
  const still = () => { fit(); render(0, poster); lean(poster.tiltX, poster.tiltY); };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      const s = (now - t0) / 1000, ease = Math.min(1, s / 1.5), grow = ease * ease * (3 - 2 * ease);
      const a = s * (Math.PI * 2 / 7) + Math.PI * 0.75;
      target.x = 0.5 * Math.cos(a) * grow;
      target.y = 0.32 * Math.sin(a) * grow;
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    render((now - t0) / 1000, { ...knobs, tiltX: pos.x, tiltY: pos.y });
    if (motion) card.style.transform = ''; else lean(pos.x, pos.y);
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
