// Obsidian demo: a premium credit card in a wallet. Hand-written, not generated; index.html (generated from
// specs/obsidian.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas is the card itself (the shader draws the glass, its scars and the rounded corners); the card's details
// are laser-etched on top in HTML in a pale silver, and two plainer cards sit behind it, as in a wallet.
// Live: the pointer (or the phone's tilt) moves the light through one critically damped spring, the same in every
// Isomer demo, and the card leans toward it a few degrees. Phones: iOS asks for motion only from a tap, so a "Tilt
// with your phone" button appears there. Attract: until the first real input the light circles the card slowly on
// its own, so the ripples catch it; the first pointer move, press, key or tilt ends it for good.
// The card number is real: a tap shows or hides the full number. Nothing navigates.
// Reduced motion: the poster frame (t=2) with the light at rest, no clock, no lean; re-read when it changes.
// ?t=<s>&demo renders that one frame with the card and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.ob-stage { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 52px; padding: 24px 20px;
  background: radial-gradient(70% 58% at 50% 38%, #151416 0%, #0A0A0B 56%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; perspective: 1500px; }
.ob-wallet { position: relative; width: min(440px, calc(100vw - 40px)); aspect-ratio: 1.586; --r: 18px; margin-bottom: 30px; }
.ob-slab { position: absolute; inset: 0; border-radius: var(--r); background: #17171A;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 18px 30px -18px rgba(0, 0, 0, 0.8); }
.ob-slab.s1 { transform: translateY(15px) scale(0.955); background: #1A191C; }
.ob-slab.s2 { transform: translateY(30px) scale(0.91); background: #121215; }
.ob-slab b { position: absolute; left: 7%; bottom: 7px; font-size: 11.5px; font-weight: 560; letter-spacing: 0.01em; color: rgba(243, 241, 236, 0.34); }
.ob-card { position: absolute; inset: 0; border-radius: var(--r); transform-style: preserve-3d; will-change: transform; touch-action: none;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.04), 0 36px 70px -26px rgba(0, 0, 0, 0.95), 0 14px 26px -14px rgba(0, 0, 0, 0.8); }
.ob-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; border-radius: var(--r); }
/* Laser-etched silver: pale, a hair of shadow so it sits on the glass. */
.ob-face { position: absolute; inset: 0; padding: clamp(18px, 5.6vw, 28px); display: flex; flex-direction: column; justify-content: space-between;
  color: #D9DCE2; text-shadow: 0 1px 0 rgba(0, 0, 0, 0.6), 0 0 14px rgba(0, 0, 0, 0.5); pointer-events: none; }
.ob-top { display: flex; align-items: flex-start; justify-content: space-between; }
.ob-brand { font-size: 19px; font-weight: 600; font-stretch: 116%; letter-spacing: -0.02em; }
.ob-tier { display: block; margin-top: 2px; font-size: 12.5px; font-weight: 460; font-stretch: 100%; letter-spacing: 0.01em; color: rgba(217, 220, 226, 0.62); }
.ob-wave { width: 22px; height: 22px; color: rgba(217, 220, 226, 0.7); }
.ob-mid { display: flex; align-items: center; gap: 14px; }
.ob-chip { width: 40px; height: 30px; border-radius: 6px; position: relative; overflow: hidden;
  background: linear-gradient(135deg, #8E8A80 0%, #CFC9BA 38%, #7C786F 62%, #B3AE9F 100%); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.35); }
.ob-chip::before, .ob-chip::after { content: ''; position: absolute; background: rgba(40, 38, 34, 0.45); }
.ob-chip::before { left: 0; right: 0; top: 50%; height: 1px; }
.ob-chip::after { top: 0; bottom: 0; left: 38%; width: 1px; box-shadow: 9px 0 0 rgba(40, 38, 34, 0.45); }
.ob-number { pointer-events: auto; cursor: pointer; border: 0; background: none; padding: 4px 6px; margin: -4px -6px; border-radius: 8px; font: inherit;
  color: inherit; font-size: 15px; font-weight: 460; letter-spacing: 0.08em; word-spacing: 0.25em; text-shadow: inherit;
  transition: background 120ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.ob-number:hover { background: rgba(255, 255, 255, 0.06); }
.ob-bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
.ob-name { margin: 0 0 4px; font-size: 16px; font-weight: 520; letter-spacing: 0.01em; }
.ob-exp { margin: 0; font-size: 12.5px; font-weight: 440; letter-spacing: 0.04em; color: rgba(217, 220, 226, 0.66); }
.ob-net { width: 46px; height: 28px; color: rgba(217, 220, 226, 0.78); }
.ob-hint { margin: 0; font-size: 13.5px; color: #6F6C67; letter-spacing: 0.005em; text-align: center; min-height: 34px; display: grid; place-items: center; }
.ob-allow { font: inherit; font-size: 14px; font-weight: 550; color: #F3F1EC; background: #19191C; border: 0; border-radius: 999px;
  padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  transition: background 200ms cubic-bezier(0.2, 0.8, 0.2, 1); word-spacing: 0.1em; }
.ob-allow:hover { background: #222226; }
@media (max-width: 480px) {
  .ob-brand { font-size: 17px; } .ob-number { font-size: 13.5px; } .ob-name { font-size: 14.5px; }
  .ob-chip { width: 34px; height: 26px; }
}
`;

const WAVE = '<svg class="ob-wave" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M8.5 7.5a6.5 6.5 0 0 1 0 9M12 5a10 10 0 0 1 0 14M5 10a2.5 2.5 0 0 1 0 4"/></svg>';
const NET = '<svg class="ob-net" viewBox="0 0 46 28" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="16" cy="14" r="11"/><circle cx="30" cy="14" r="11"/></svg>';

const FACE = `
<div class="ob-face">
  <div class="ob-top"><div class="ob-brand">Basalt<span class="ob-tier">Reserve credit</span></div>${WAVE}</div>
  <div class="ob-mid"><span class="ob-chip" aria-hidden="true"></span><button class="ob-number" type="button" aria-pressed="false" aria-label="Show card number">•••• 4821</button></div>
  <div class="ob-bottom">
    <div><p class="ob-name">Noor Haddad</p><p class="ob-exp">Valid thru 09/29</p></div>
    ${NET}
  </div>
</div>`;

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
// the screen angle, then read back as degrees, so one mapping serves portrait and landscape.
function screenTilt(e) {
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
  const dx = Math.cos(b) * Math.sin(g), dy = -Math.sin(b);
  const a = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180;
  const x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
  const beta = Math.asin(Math.max(-1, Math.min(1, -y)));
  const gamma = Math.asin(Math.max(-1, Math.min(1, x / Math.max(Math.cos(beta), 0.001))));
  return { beta: beta * 180 / Math.PI, gamma: gamma * 180 / Math.PI };
}
const clamp1 = v => Math.max(-1, Math.min(1, v));

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('div');
  stage.className = 'ob-stage';
  const wallet = document.createElement('div');
  wallet.className = 'ob-wallet';
  wallet.innerHTML = '<div class="ob-slab s2" aria-hidden="true"><b>Library</b></div><div class="ob-slab s1" aria-hidden="true"><b>Transit</b></div>';
  const card = document.createElement('article');
  card.className = 'ob-card';
  card.setAttribute('aria-label', 'Basalt Reserve credit card, Noor Haddad, ending 4821, valid through September 2029');
  canvas.setAttribute('aria-hidden', 'true');
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  wallet.appendChild(card);
  const hint = document.createElement('p');
  hint.className = 'ob-hint';
  stage.append(wallet, hint);
  document.body.appendChild(stage);

  // The honest control: the number shows in full on a tap and hides again on the next.
  const num = card.querySelector('.ob-number');
  num.addEventListener('click', () => {
    const on = num.getAttribute('aria-pressed') !== 'true';
    num.setAttribute('aria-pressed', String(on));
    num.textContent = on ? '5412 7590 3318 4821' : '•••• 4821';
    num.setAttribute('aria-label', on ? 'Hide card number' : 'Show card number');
  });

  // The canvas is the card: size its buffer to the card's layout box, and give the CSS the shader's own corner
  // radius (specs/obsidian.yaml: the smaller of 7 percent of the short side and 4.5 percent of the long side).
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    const w = card.offsetWidth, h = card.offsetHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    wallet.style.setProperty('--r', `${Math.min(0.07 * Math.min(w, h), 0.045 * Math.max(w, h)).toFixed(2)}px`);
  };
  fit();
  const lean = (x, y) => { card.style.transform = `rotateY(${(x * 6).toFixed(3)}deg) rotateX(${(y * 5).toFixed(3)}deg)`; };

  if (t !== null) {
    render(t, knobs);
    lean(knobs.tiltX ?? 0, knobs.tiltY ?? 0);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Target light in -1..1, y up: the pointer's offset from the card's centre over half the window.
  const target = { x: 0, y: 0 };
  let motion = false, attract = true;
  const coarse = matchMedia('(pointer: coarse)').matches;
  hint.textContent = coarse ? 'Drag across the card to move the light' : 'Move the pointer to tilt the card';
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
  // Level is the phone held 45 degrees back; 30 degrees either way is full tilt.
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    stopAttract();
    if (!motion) { motion = true; hint.textContent = 'Turn your phone'; }
    const { beta, gamma } = screenTilt(e);
    target.x = clamp1(gamma / 30);
    target.y = clamp1((45 - beta) / 30);
  };
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    const allow = document.createElement('button');
    allow.className = 'ob-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    hint.replaceChildren(allow);
    allow.addEventListener('click', async () => {
      stopAttract();
      try {
        if (await DOE.requestPermission() === 'granted') { addEventListener('deviceorientation', onTilt); hint.textContent = 'Turn your phone'; }
        else hint.textContent = 'Drag across the card to move the light';
      } catch { hint.textContent = 'Drag across the card to move the light'; }
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the poster frame with the light at rest, and no lean.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); render(2, { ...knobs, tiltX: 0, tiltY: 0 }); lean(0, 0); };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      // The light circles the card, about nine seconds a lap, eased in from rest over a second and a half.
      const s = (now - t0) / 1000, ease = Math.min(1, s / 1.5), grow = ease * ease * (3 - 2 * ease);
      const a = s * (Math.PI * 2 / 9) + Math.PI;
      target.x = 0.55 * Math.cos(a) * grow;
      target.y = 0.4 * Math.sin(a) * grow;
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    // The clock starts at the poster moment, so the first frame is the one reduced motion shows.
    render(2 + (now - t0) / 1000, { ...knobs, tiltX: pos.x, tiltY: pos.y });
    lean(pos.x, pos.y);
    raf = requestAnimationFrame(loop);
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { still(); return; }
    fit();
    last = performance.now();
    loop(last);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { if (reduce.matches) still(); else fit(); });
  apply();
}
