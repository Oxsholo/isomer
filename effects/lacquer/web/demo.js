// Lacquer demo: a black membership card out of a wallet. Hand-written, not generated; index.html (generated from
// specs/lacquer.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas is the card itself (the shader draws the lacquer, the gold and the rounded corners); the member's
// details are hot-stamped on top in HTML, and two plainer cards sit behind it, as in a wallet.
// Desktop: the pointer is the light. It follows through a critically damped spring and never overshoots, and the
// card leans toward it a few degrees. Phones: tap once to allow motion, then the phone's own tilt moves the light.
// Attract: until the first real input, the light sweeps slowly round the card on its own, so a card shows the gold
// catching light. The first pointer move, press, key or tilt ends it for good.
// Reduced motion: one fixed light, no clock, no lean.
// ?t=<s>&demo renders that one frame with the card and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.lq-stage { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 56px; padding: 24px 20px;
  background: radial-gradient(70% 58% at 50% 38%, #141315 0%, #0A0A0B 56%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; perspective: 1500px; }
.lq-wallet { position: relative; width: min(440px, calc(100vw - 40px)); aspect-ratio: 1.586; --r: 18px; margin-bottom: 30px; }
/* Two plainer cards behind, stacked toward the bottom of the wallet. */
.lq-slab { position: absolute; inset: 0; border-radius: var(--r); background: #17171A;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 18px 30px -18px rgba(0, 0, 0, 0.8); }
.lq-slab.s1 { transform: translateY(15px) scale(0.955); background: #19191D; }
.lq-slab.s2 { transform: translateY(30px) scale(0.91); background: #121215; }
.lq-slab b { position: absolute; left: 7%; bottom: 7px; font-size: 11.5px; font-weight: 560; letter-spacing: 0.01em; color: rgba(243, 241, 236, 0.34); }
.lq-card { position: absolute; inset: 0; border-radius: var(--r); transform-style: preserve-3d; will-change: transform; touch-action: none;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.04), 0 36px 70px -26px rgba(0, 0, 0, 0.95), 0 14px 26px -14px rgba(0, 0, 0, 0.8); }
.lq-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; border-radius: var(--r); }
/* Hot-stamped gold: the colour of the leaf on the card, a hair of shadow so it sits in the lacquer. */
.lq-face { position: absolute; inset: 0; padding: clamp(18px, 5.6vw, 28px); display: flex; flex-direction: column; justify-content: space-between;
  color: #E7CF9A; text-shadow: 0 1px 0 rgba(0, 0, 0, 0.5), 0 0 12px rgba(0, 0, 0, 0.35); pointer-events: none; }
.lq-top { display: flex; align-items: center; justify-content: space-between; }
.lq-brand { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 600; font-stretch: 112%; letter-spacing: -0.015em; }
.lq-brand svg { width: 24px; height: 24px; flex: none; }
.lq-tier { font-size: 13.5px; font-weight: 480; letter-spacing: 0.01em; color: rgba(231, 207, 154, 0.72); }
.lq-bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
.lq-name { margin: 0 0 5px; font-size: 21px; font-weight: 520; letter-spacing: -0.02em; line-height: 1.1; }
.lq-since { margin: 0; font-size: 13px; font-weight: 440; letter-spacing: 0.01em; color: rgba(231, 207, 154, 0.68); }
.lq-number { margin: 0; font-size: 14.5px; font-weight: 440; letter-spacing: 0.08em; word-spacing: 0.2em; color: rgba(231, 207, 154, 0.82); text-align: right; }
.lq-hint { margin: 0; font-size: 13.5px; color: #6F6C67; letter-spacing: 0.005em; text-align: center; min-height: 34px; display: grid; place-items: center; }
.lq-allow { font: inherit; font-size: 14px; font-weight: 550; color: #F3F1EC; background: #19191C; border: 0; border-radius: 999px;
  padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); word-spacing: 0.1em; }
.lq-allow:hover { background: #222226; }
@media (max-width: 480px) {
  .lq-brand { font-size: 16px; } .lq-brand svg { width: 21px; height: 21px; }
  .lq-name { font-size: 18.5px; } .lq-number { font-size: 13px; } .lq-since { font-size: 12.5px; } .lq-tier { font-size: 12.5px; }
}
`;

// The mark: a ring with a single drop of gold inside, drawn in the text colour.
const MARK = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <circle cx="12" cy="12" r="10.2" stroke="currentColor" stroke-width="1.5"/>
  <circle cx="12" cy="12" r="3.6" fill="currentColor"/>
</svg>`;

const FACE = `
<div class="lq-face">
  <div class="lq-top"><span class="lq-brand">${MARK}Kuro</span><span class="lq-tier">Black membership</span></div>
  <div class="lq-bottom">
    <div><p class="lq-name">Mara Ellison</p><p class="lq-since">Member since 2019</p></div>
    <p class="lq-number">0412 8830</p>
  </div>
</div>`;

const clamp1 = v => Math.max(-1, Math.min(1, v));

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('div');
  stage.className = 'lq-stage';
  const wallet = document.createElement('div');
  wallet.className = 'lq-wallet';
  wallet.innerHTML = '<div class="lq-slab s2" aria-hidden="true"><b>Library</b></div><div class="lq-slab s1" aria-hidden="true"><b>Transit</b></div>';
  const card = document.createElement('article');
  card.className = 'lq-card';
  card.setAttribute('aria-label', 'Kuro black membership card, Mara Ellison, member since 2019, number 0412 8830');
  canvas.setAttribute('aria-hidden', 'true');
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  wallet.appendChild(card);
  const hint = document.createElement('p');
  hint.className = 'lq-hint';
  stage.append(wallet, hint);
  document.body.appendChild(stage);

  // The canvas is the card: size its buffer to the card's layout box, and give the CSS the shader's own corner
  // radius (specs/lacquer.yaml: the smaller of 7 percent of the short side and 4.5 percent of the long side).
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

  // Reduced motion: the light parked a little right of centre, where the window sits clear of the stamped text, and no
  // lean. Re-read whenever the preference changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = { ...knobs, tiltX: 0.1, tiltY: -0.05 };
  const drawStill = () => { fit(); render(2, still); lean(0, 0); };

  // Target light in -1..1, y up: the pointer's offset from the card's centre over half the window.
  const target = { x: 0, y: 0 };
  let motion = false;
  const coarse = matchMedia('(pointer: coarse)').matches;
  hint.textContent = coarse ? 'Drag across the card to move the light' : 'Move the pointer to tilt the card';
  // Attract: an ellipse round the card's centre, about seven seconds a lap, eased in over the first second and a
  // half so the light leaves its rest without a jump. It drives the same target the pointer does, so the follow
  // spring smooths it the same way.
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
    allow.className = 'lq-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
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

  // A critically damped spring per axis (stiffness 1200, damping ratio 1, mass 1): within 2% of a move in about
  // 170 ms, never past it. Integrated in small fixed steps.
  const k = 1200, c = 2 * Math.sqrt(k);
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (attract) {
      const s = (now - t0) / 1000, ease = Math.min(1, s / 1.5), grow = ease * ease * (3 - 2 * ease);
      const a = s * (Math.PI * 2 / 7) + Math.PI;
      target.x = 0.7 * Math.cos(a) * grow;
      target.y = 0.5 * Math.sin(a) * grow;
    }
    while (dt > 0) {
      const h = Math.min(dt, 1 / 480); dt -= h;
      for (const a of ['x', 'y']) { vel[a] += (k * (target[a] - pos[a]) - c * vel[a]) * h; pos[a] += vel[a] * h; }
    }
    render(2 + (now - t0) / 1000, { ...knobs, tiltX: pos.x, tiltY: pos.y });
    lean(pos.x, pos.y);
    raf = requestAnimationFrame(loop);
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { drawStill(); return; }
    fit();
    last = performance.now();
    loop(last);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { fit(); if (reduce.matches) drawStill(); });
  apply();
}
