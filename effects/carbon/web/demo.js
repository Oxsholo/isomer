// Carbon demo: a vehicle card from a car app's garage. Hand-written, not generated; index.html (generated from
// specs/carbon.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas is the card itself (the shader draws the weave, the coat and the rounded corners); the car's name and
// range are printed on top in HTML over a dark band so they stay readable while the light moves.
// Desktop: the pointer moves the lamp through a critically damped spring that never overshoots, and the card leans
// toward it a few degrees. Phones: tap once to allow motion, then the phone's own tilt moves the lamp.
// Attract: until the first real input, the lamp sweeps slowly round the card on its own, so a card shows the twill
// swapping warp and weft. The first pointer move, press, key or tilt ends it for good.
// Reduced motion: one fixed lamp, no clock, no lean; the preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the card and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
html, body { background: #070708; }
.cb-room { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 30px; padding: 24px;
  background: radial-gradient(64% 56% at 50% 42%, #121314 0%, #0A0A0B 56%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; perspective: 1400px; }
.cb-card { position: relative; width: min(480px, calc(100vw - 40px)); aspect-ratio: 1.586; touch-action: none; border-radius: var(--radius);
  transform-style: preserve-3d; will-change: transform;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.04), 0 34px 70px -26px rgba(0, 0, 0, 0.95), 0 12px 24px -12px rgba(0, 0, 0, 0.8); }
.cb-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
/* A dark band under the lettering, so it reads over the weave wherever the light is: part of the printed card. */
.cb-face { position: absolute; inset: 0; border-radius: var(--radius); pointer-events: none; color: #ECEFF4; padding: var(--m);
  display: flex; flex-direction: column; justify-content: space-between;
  background: linear-gradient(180deg, rgba(4, 5, 6, 0.82) 0%, rgba(4, 5, 6, 0.5) 12%, rgba(4, 5, 6, 0) 32%, rgba(4, 5, 6, 0) 44%, rgba(4, 5, 6, 0.8) 100%);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6); }
.cb-top { display: flex; align-items: center; justify-content: space-between; }
.cb-brand { display: flex; align-items: center; gap: 9px; margin: 0; font-size: 17px; font-weight: 600; font-stretch: 112%; letter-spacing: -0.015em; }
.cb-brand svg { width: 20px; height: 20px; flex: none; }
.cb-slot { margin: 0; font-size: 13px; font-weight: 480; color: rgba(236, 239, 244, 0.82); }
.cb-bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
.cb-name { margin: 0 0 4px; font-size: 22px; font-weight: 580; font-stretch: 106%; letter-spacing: -0.02em; }
.cb-sub { margin: 0; font-size: 13.5px; font-weight: 450; color: rgba(236, 239, 244, 0.72); word-spacing: 0.05em; }
.cb-range { margin: 0; text-align: right; font-size: 12.5px; line-height: 1.4; color: rgba(236, 239, 244, 0.68); }
.cb-range b { display: block; font-size: 22px; font-weight: 560; font-stretch: 106%; letter-spacing: -0.02em; color: #F3F5F9; }
.cb-hint { margin: 0; font-size: 13.5px; color: #6F6C67; letter-spacing: 0.005em; text-align: center; min-height: 34px; display: grid; place-items: center; }
.cb-allow { font: inherit; font-size: 14px; font-weight: 550; color: #F3F1EC; background: #19191C; border: 0; border-radius: 999px;
  padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); word-spacing: 0.1em; }
.cb-allow:hover { background: #222226; }
@media (max-width: 480px) {
  .cb-brand { font-size: 15.5px; } .cb-slot { font-size: 12px; }
  .cb-name { font-size: 18px; } .cb-sub { font-size: 12.5px; }
  .cb-range { font-size: 11.5px; } .cb-range b { font-size: 18px; }
}
`;

const FACE = `
<div class="cb-face">
  <div class="cb-top">
    <p class="cb-brand"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M2 14.5V9l2.4-4.2A1.5 1.5 0 0 1 5.7 4h8.6a1.5 1.5 0 0 1 1.3.8L18 9v5.5M2 11h16" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="5.5" cy="14.5" r="1.6" fill="currentColor"/><circle cx="14.5" cy="14.5" r="1.6" fill="currentColor"/></svg>Garage</p>
    <p class="cb-slot">Car 2 of 3</p>
  </div>
  <div class="cb-bottom">
    <div><p class="cb-name">Meridian GT</p><p class="cb-sub">Parked at home, 82% charged</p></div>
    <p class="cb-range">Range<b>412 km</b></p>
  </div>
</div>`;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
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
  room.className = 'cb-room';
  const card = document.createElement('article');
  card.className = 'cb-card';
  card.setAttribute('aria-label', 'Garage card for the Meridian GT, parked at home, 82% charged, range 412 km');
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  const hint = document.createElement('p');
  hint.className = 'cb-hint';
  room.append(card, hint);
  document.body.appendChild(room);

  // The canvas is the card: size its buffer to the card's box, and match the shader's corner radius and the
  // lettering's margin, all in points.
  const fit = () => {
    const w = card.offsetWidth, h = card.offsetHeight, s = Math.min(w, h);
    card.style.setProperty('--radius', `${clamp(0.06 * s, 10, 22)}px`);
    card.style.setProperty('--m', `${clamp(0.07 * s, 12, 28)}px`);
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
    allow.className = 'cb-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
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

  // Reduced motion: the lamp parked up and to the right, where the coat shows its studio light over the weave, then
  // nothing moves and the card does not lean. Re-read whenever the preference changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const poster = { ...knobs, tiltX: 0.25, tiltY: 0.12 };
  const still = () => { fit(); card.style.transform = ''; render(2, poster); };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      const s = (now - t0) / 1000, ease = Math.min(1, s / 1.5), grow = ease * ease * (3 - 2 * ease);
      const a = s * (Math.PI * 2 / 7) + Math.PI * 0.75;
      target.x = 0.62 * Math.cos(a) * grow;
      target.y = 0.46 * Math.sin(a) * grow;
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    card.style.transform = `rotateY(${(pos.x * 4).toFixed(3)}deg) rotateX(${(-pos.y * 3.2).toFixed(3)}deg)`;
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
