// Glitter gift card: hand-written example, shared Mona Sans and Carbon tilt rig.
// First real input ends the attract ellipse; reduced motion holds the finished poster.
const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
html, body { background: #070708; }
.gg-room { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 30px; padding: 24px;
  background: radial-gradient(64% 56% at 50% 42%, #121314 0%, #0A0A0B 56%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; perspective: 1400px; }
.gg-card { position: relative; width: min(520px, calc(100vw - 40px)); aspect-ratio: 1.586; touch-action: none; border-radius: var(--radius);
  transform-style: preserve-3d; will-change: transform;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.04), 0 34px 70px -26px rgba(0, 0, 0, 0.95), 0 12px 24px -12px rgba(0, 0, 0, 0.8); }
.gg-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
/* Printed dark zones keep the greeting readable while light crosses the coating. */
.gg-face { position: absolute; inset: 0; border-radius: var(--radius); pointer-events: none; color: #F5E9EE; padding: var(--m);
  display: flex; flex-direction: column; justify-content: space-between;
  background: linear-gradient(180deg, rgba(17, 9, 16, 0.38), transparent 28%, transparent 62%, rgba(17, 9, 16, 0.55)),
    radial-gradient(ellipse at 24% 49%, rgba(20, 11, 19, 0.5), transparent 66%);
  text-shadow: 0 1px 3px rgba(20, 11, 19, 0.6); }
.gg-top, .gg-bottom { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.gg-brand { margin: 0; font-size: 22px; font-weight: 580; font-stretch: 112%; letter-spacing: -0.04em; }
.gg-brand span { margin-left: 8px; font-size: 12px; font-weight: 420; letter-spacing: 0; color: rgba(245, 233, 238, 0.72); }
.gg-label { margin: 0; font-size: 12px; color: rgba(245, 233, 238, 0.72); }
.gg-greeting { margin: 12px 0; max-width: 300px; font-size: clamp(24px, 5.8vw, 34px); font-weight: 540; font-stretch: 112%; letter-spacing: -0.04em; line-height: 1.05; }
.gg-message { margin: 0; font-size: 12.5px; line-height: 1.5; word-spacing: 0.05em; color: rgba(245, 233, 238, 0.82); }
.gg-message b { display: block; font-weight: 550; color: #F5E9EE; }
.gg-amount { margin: 0; font-size: 28px; font-weight: 450; font-stretch: 112%; letter-spacing: -0.04em; }
.gg-hint { margin: 0; font-size: 13.5px; color: #6F6C67; letter-spacing: 0.005em; text-align: center; min-height: 34px; display: grid; place-items: center; }
.gg-allow { font: inherit; font-size: 14px; font-weight: 550; color: #F3F1EC; background: #19191C; border: 0; border-radius: 999px;
  padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); word-spacing: 0.1em; }
.gg-allow:hover { background: #222226; }
@media (max-width: 480px) {
  .gg-brand { font-size: 18px; } .gg-brand span { font-size: 10px; margin-left: 6px; }
  .gg-label { font-size: 11px; } .gg-message { font-size: 11px; } .gg-amount { font-size: 24px; }
}
`;

const FACE = `
<div class="gg-face">
  <div class="gg-top"><p class="gg-brand">Lune<span>Cosmetics</span></p><p class="gg-label">A gift for you</p></div>
  <h1 class="gg-greeting">A little sparkle,<br>from all of us</h1>
  <div class="gg-bottom"><p class="gg-message"><b>For Maya, with love.</b>A little something just for you.</p><p class="gg-amount">$100</p></div>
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
  room.className = 'gg-room';
  const card = document.createElement('article');
  card.className = 'gg-card';
  card.setAttribute('aria-label', 'Lune Cosmetics gift card, 100 dollars. A little sparkle, from all of us. For Maya, with love.');
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  const hint = document.createElement('p');
  hint.className = 'gg-hint';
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
    allow.className = 'gg-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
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

  // Reduced motion: the lamp parked at the fixture's poster position, then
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
