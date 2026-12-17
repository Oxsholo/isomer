// Marble demo: a jeweller's appointment card in a confirmation screen. Hand-written, not generated; index.html
// (generated from specs/marble.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas is the card itself (the shader draws its corners and is transparent outside them); the name and time
// are set on it in HTML over a soft scrim, and the confirmation and buttons sit on the page round it.
// Live: the pointer (or the phone's tilt) moves the light through one critically damped spring, the same in every
// Isomer demo, and the card leans a few degrees with it. Phones: iOS asks for motion only from a tap, so a
// "Tilt with your phone" button appears there.
// Attract: until the first real input the card turns slowly on its own, so the window glint slides across the
// polish; the first pointer move, press, key or tilt ends it for good.
// Reduced motion: the poster frame (t=2, level), no clock, no follow; re-read when the preference changes.
// ?t=<s>&demo renders that one frame with the page and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.mb-page { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 26px; padding: 24px; box-sizing: border-box;
  background: radial-gradient(80% 60% at 50% 40%, #121112 0%, #0A0A0B 60%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; perspective: 1400px; }
.mb-top { text-align: center; }
.mb-check { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 550; color: var(--vein);
  padding: 6px 12px 6px 10px; border-radius: 999px; background: color-mix(in srgb, var(--vein) 12%, transparent); }
.mb-check svg { width: 14px; height: 14px; }
.mb-head { margin: 14px 0 0; font-size: clamp(24px, 3.2vw, 30px); font-weight: 560; font-stretch: 110%; letter-spacing: -0.03em; line-height: 1.1; }
.mb-card { position: relative; width: min(440px, calc(100vw - 48px)); aspect-ratio: 1.586; border-radius: 22px;
  box-shadow: 0 50px 90px -40px rgba(0, 0, 0, 0.95), 0 18px 36px -24px rgba(0, 0, 0, 0.8);
  transform-style: preserve-3d; will-change: transform; color: var(--ink); }
.mb-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; border-radius: 22px; }
.mb-face { position: absolute; inset: 0; border-radius: 22px; padding: 22px 24px; box-sizing: border-box; display: flex; flex-direction: column;
  justify-content: space-between; pointer-events: none;
  background: radial-gradient(120% 90% at 0% 100%, var(--scrim) 0%, rgba(0, 0, 0, 0) 70%); }
.mb-mark { display: flex; align-items: baseline; justify-content: space-between; }
.mb-mark b { font-size: 16px; font-weight: 600; font-stretch: 118%; letter-spacing: -0.02em; }
.mb-mark span { font-size: 12.5px; opacity: 0.66; }
.mb-who small { display: block; font-size: 12.5px; opacity: 0.7; margin-bottom: 4px; word-spacing: 0.05em; }
.mb-who strong { display: block; font-size: clamp(22px, 3vw, 27px); font-weight: 560; font-stretch: 108%; letter-spacing: -0.025em; line-height: 1.1; }
.mb-who p { margin: 6px 0 0; font-size: 14px; opacity: 0.86; word-spacing: 0.05em; }
.mb-actions { display: flex; gap: 10px; width: min(440px, calc(100vw - 48px)); }
.mb-btn { flex: 1; border: 0; border-radius: 12px; padding: 13px 14px; font: inherit; font-size: 15px; font-weight: 600; word-spacing: 0.1em;
  cursor: pointer; transition: transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1), background 120ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.mb-primary { background: var(--vein); color: #17120A; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.4); }
.mb-ghost { background: #19191C; color: #F3F1EC; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.075); }
.mb-ghost:hover { background: #222226; }
.mb-btn:active { transform: translateY(1px) scale(0.99); }
.mb-note { margin: -8px 0 0; font-size: 13px; color: #6F6C67; text-align: center; max-width: 440px; word-spacing: 0.05em; }
.mb-allow { position: fixed; left: 50%; bottom: calc(env(safe-area-inset-bottom, 0px) + 20px); transform: translateX(-50%);
  font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F3F1EC; background: #19191C; border: 0;
  border-radius: 999px; padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08); }
@media (max-width: 420px) { .mb-face { padding: 18px 18px; } .mb-mark span { display: none; } }
`;

const CHECK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';

const PAGE = `
<div class="mb-top">
  <span class="mb-check">${CHECK}Confirmed</span>
  <h1 class="mb-head">See you on Thursday</h1>
</div>
<div class="mb-card" role="img" aria-label="Appointment card: Vell and Orme, private viewing for Elena Marsh, Thursday 19 March at 4:30 pm">
  <div class="mb-face">
    <div class="mb-mark"><b>Vell &amp; Orme</b><span>Jewellers since 1894</span></div>
    <div class="mb-who">
      <small>Private viewing</small>
      <strong>Elena Marsh</strong>
      <p>Thursday 19 March · 4:30 pm</p>
    </div>
  </div>
</div>
<div class="mb-actions">
  <button class="mb-btn mb-primary" type="button">Add to Wallet</button>
  <button class="mb-btn mb-ghost" type="button">Directions</button>
</div>
<p class="mb-note">14 Burlington Arcade, London. The viewing room is on the first floor.</p>`;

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
// Phone tilt in screen axes, the same in every Isomer demo that reads it.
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
// Relative luminance of a "#RRGGBB" colour, to set the card's type dark on a pale stone.
function luma(hex) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => (v / 255) ** 2.2);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const page = document.createElement('div');
  page.className = 'mb-page';
  const vein = knobs.vein ?? '#D9AE62', stone = knobs.stone ?? '#0D0C0C';
  const pale = luma(stone) > 0.35;
  page.style.setProperty('--vein', pale ? '#2B2B2E' : vein);
  page.style.setProperty('--ink', pale ? '#1A1A1C' : '#F6F1E7');
  page.style.setProperty('--scrim', pale ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.72)');
  page.innerHTML = PAGE;
  document.body.appendChild(page);
  const card = page.querySelector('.mb-card');
  card.prepend(canvas);
  if (pale) page.querySelector('.mb-primary').style.color = '#F3F1EC';

  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(card.offsetWidth * dpr); canvas.height = Math.round(card.offsetHeight * dpr);
  };
  // The card leans with the light: tilting the phone right turns the card's right edge away.
  const lean = (x, y) => { card.style.transform = `rotateY(${(x * 6).toFixed(3)}deg) rotateX(${(y * 6).toFixed(3)}deg)`; };
  fit();

  if (t !== null) {
    render(t, knobs);
    lean(knobs.tiltX ?? 0, knobs.tiltY ?? 0);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  const target = { x: 0, y: 0 };
  let motion = false, attract = true;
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
  document.documentElement.addEventListener('pointerleave', () => { if (!motion) { target.x = 0; target.y = 0; } });
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    stopAttract();
    motion = true;
    const { beta, gamma } = screenTilt(e);
    target.x = clamp1(gamma / 30);
    target.y = clamp1((45 - beta) / 30);
  };
  const coarse = matchMedia('(pointer: coarse)').matches;
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    const allow = document.createElement('button');
    allow.className = 'mb-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    page.appendChild(allow);
    allow.addEventListener('click', async () => {
      stopAttract();
      try { if (await DOE.requestPermission() === 'granted') addEventListener('deviceorientation', onTilt); } catch { /* denied */ }
      allow.remove();
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); render(2, { ...knobs, tiltX: 0, tiltY: 0 }); lean(0, 0); };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      // A slow figure of eight, about nine seconds a lap, eased in from rest over two seconds.
      const s = (now - t0) / 1000, ease = Math.min(1, s / 2), grow = ease * ease * (3 - 2 * ease);
      target.x = 0.7 * Math.sin(s * Math.PI * 2 / 9) * grow;
      target.y = 0.35 * Math.sin(s * Math.PI * 4 / 9) * grow;
    }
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
