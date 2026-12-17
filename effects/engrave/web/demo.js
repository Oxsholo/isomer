// Engrave demo: the door sign of a hotel suite, in the hotel app's digital key screen. Hand-written, not generated;
// index.html (generated from specs/engrave.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas is the brass plate (the shader draws its corners and screws and is transparent outside them), mounted
// on a dark lacquered door drawn in CSS; the key details and the unlock button sit on the page below it.
// Live: the pointer (or the phone's tilt) moves the lamp through one critically damped spring, the same in every
// Isomer demo. Phones: iOS asks for motion only from a tap, so a "Tilt with your phone" button appears there.
// Attract: until the first real input the lamp sweeps slowly across the plate on its own, so the cut walls catch
// the light letter by letter; the first pointer move, press, key or tilt ends it for good.
// Reduced motion: the poster frame (t=2, level), no clock, no follow; re-read when the preference changes.
// ?t=<s>&demo renders that one frame with the page and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.eg-page { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 22px; padding: 24px; box-sizing: border-box;
  background: radial-gradient(80% 60% at 50% 38%, #131210 0%, #0A0A0B 62%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; }
.eg-top { text-align: center; }
.eg-hotel { margin: 0; font-size: 13px; font-weight: 520; color: #A6A29B; word-spacing: 0.05em; }
.eg-head { margin: 8px 0 0; font-size: clamp(24px, 3.2vw, 30px); font-weight: 560; font-stretch: 110%; letter-spacing: -0.03em; line-height: 1.1; }
.eg-door { position: relative; width: min(440px, calc(100vw - 48px)); aspect-ratio: 1.25; border-radius: 20px; display: grid; place-items: center;
  background:
    radial-gradient(70% 55% at var(--lx, 35%) var(--ly, 30%), rgba(255, 210, 150, 0.07), rgba(255, 210, 150, 0) 70%),
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.012) 0 1px, rgba(0, 0, 0, 0) 1px 7px),
    linear-gradient(180deg, #1B1714 0%, #120F0D 100%);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.05), inset 0 0 0 14px rgba(0, 0, 0, 0.18), inset 0 0 0 15px rgba(255, 255, 255, 0.03),
    0 40px 80px -40px rgba(0, 0, 0, 0.9); }
.eg-plate { position: relative; width: 74%; aspect-ratio: 2.15; border-radius: 10px; touch-action: none;
  box-shadow: 0 2px 2px rgba(0, 0, 0, 0.5), 0 14px 26px -12px rgba(0, 0, 0, 0.85); }
.eg-plate canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
.eg-info { width: min(440px, calc(100vw - 48px)); display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 0; }
.eg-info div { padding: 12px 14px; border-radius: 12px; background: #121214; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); }
.eg-info dt { font-size: 12.5px; color: #6F6C67; margin-bottom: 3px; }
.eg-info dd { margin: 0; font-size: 15px; font-weight: 550; word-spacing: 0.05em; }
.eg-btn { width: min(440px, calc(100vw - 48px)); border: 0; border-radius: 12px; padding: 14px 16px; font: inherit; font-size: 15.5px;
  font-weight: 620; word-spacing: 0.1em; color: #1A1206; background: var(--metal); cursor: pointer;
  box-shadow: 0 10px 28px -14px color-mix(in srgb, var(--metal) 70%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.45);
  transition: transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.eg-btn:active { transform: translateY(1px) scale(0.99); }
.eg-allow { position: fixed; left: 50%; bottom: calc(env(safe-area-inset-bottom, 0px) + 20px); transform: translateX(-50%);
  font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F3F1EC; background: #19191C; border: 0;
  border-radius: 999px; padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08); }
@media (max-height: 700px) { .eg-door { aspect-ratio: 1.6; } .eg-info { display: none; } }
`;

const PAGE = `
<div class="eg-top">
  <p class="eg-hotel">Hotel Aldine · Digital key</p>
  <h1 class="eg-head">Your suite is ready</h1>
</div>
<div class="eg-door">
  <div class="eg-plate" role="img" aria-label="Door sign: Suite 12"></div>
</div>
<dl class="eg-info">
  <div><dt>Where</dt><dd>First floor, east wing</dd></div>
  <div><dt>Stay</dt><dd>Fri 6 → Sun 8 Mar</dd></div>
</dl>
<button class="eg-btn" type="button">Hold near the door to unlock</button>`;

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

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const page = document.createElement('div');
  page.className = 'eg-page';
  page.style.setProperty('--metal', knobs.accent ?? '#C9A35C');
  page.innerHTML = PAGE;
  document.body.appendChild(page);
  const plate = page.querySelector('.eg-plate');
  const door = page.querySelector('.eg-door');
  plate.appendChild(canvas);

  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(plate.offsetWidth * dpr); canvas.height = Math.round(plate.offsetHeight * dpr);
  };
  // A faint pool of the lamp's light on the door round the plate, where the lamp sits (same sense as the shader).
  const spill = (x, y) => {
    door.style.setProperty('--lx', `${(35 + x * 30).toFixed(2)}%`);
    door.style.setProperty('--ly', `${(30 - y * 22).toFixed(2)}%`);
  };
  fit();

  if (t !== null) {
    render(t, knobs);
    spill(knobs.tiltX ?? 0, knobs.tiltY ?? 0);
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
    const r = plate.getBoundingClientRect();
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
    allow.className = 'eg-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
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
  const still = () => { fit(); render(2, { ...knobs, tiltX: 0, tiltY: 0 }); spill(0, 0); };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      // The lamp sweeps from left to right and back across the plate, about ten seconds a lap, eased in from rest.
      const s = (now - t0) / 1000, ease = Math.min(1, s / 2), grow = ease * ease * (3 - 2 * ease);
      target.x = 0.85 * Math.sin(s * Math.PI * 2 / 10) * grow;
      target.y = -0.2 * (1 - Math.cos(s * Math.PI * 4 / 10)) * grow;
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    render((now - t0) / 1000, { ...knobs, tiltX: pos.x, tiltY: pos.y });
    spill(pos.x, pos.y);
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
