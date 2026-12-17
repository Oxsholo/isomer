// Dunes demo: the header of a desert hotel booking, "Three nights in Merzouga". Hand-written, not generated;
// index.html (generated from specs/dunes.yaml) imports it when there is no ?t, or when ?demo is set.
// The effect fills the page; the title sits in the dark dusk sky and the booking sheet sits over the dunes on its
// own dark panel, so no text is ever over moving sand without a scrim.
// Live: the pointer (or the phone's tilt) swings the low sun through one critically damped spring, the same in
// every Isomer demo. Phones: iOS asks for motion only from a tap, so a "Tilt with your phone" button appears there.
// Attract: until the first real input the sun swings slowly to and fro on its own, so a card shows the shadows
// moving; the first pointer move, press, key or tilt ends it for good.
// Reduced motion: the poster frame (t=2, sun at rest), no clock, no follow; re-read when the preference changes.
// ?t=<s>&demo renders that one frame with the page and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #0B1020; }
.du-page { position: fixed; inset: 0; z-index: 0; isolation: isolate; display: flex; flex-direction: column; justify-content: space-between; box-sizing: border-box;
  padding: max(20px, env(safe-area-inset-top)) clamp(20px, 5vw, 64px) max(20px, env(safe-area-inset-bottom));
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F6EFE6;
  -webkit-font-smoothing: antialiased; pointer-events: none; }
.du-page > * { pointer-events: auto; }
/* The title sits in the dusk sky; this keeps the sky behind it dark when the sun swings the warm band up. */
.du-page::before { content: ''; position: fixed; inset: 0 0 auto 0; height: 46%; pointer-events: none; z-index: -1;
  background: linear-gradient(180deg, rgba(4, 6, 16, 0.55) 0%, rgba(4, 6, 16, 0.3) 55%, rgba(4, 6, 16, 0) 100%); }
.du-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.du-icon { width: 40px; height: 40px; border-radius: 999px; border: 0; display: grid; place-items: center; cursor: pointer;
  background: rgba(8, 10, 20, 0.42); color: #F6EFE6; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); transition: background 120ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.du-icon:hover { background: rgba(8, 10, 20, 0.6); }
.du-icon svg { width: 18px; height: 18px; }
.du-icon[aria-pressed="true"] { color: var(--sun); }
.du-icon[aria-pressed="true"] path { fill: currentColor; }
.du-place { font-size: 13px; font-weight: 520; letter-spacing: 0.005em; color: rgba(246, 239, 230, 0.72); }
.du-head { margin-top: clamp(18px, 4vh, 40px); max-width: 640px; }
.du-eyebrow { margin: 0 0 10px; font-size: 14px; font-weight: 500; color: rgba(246, 239, 230, 0.62); word-spacing: 0.05em; }
.du-title { margin: 0; font-size: clamp(38px, 6.4vw, 72px); line-height: 0.98; font-weight: 580; font-stretch: 112%; letter-spacing: -0.04em; }
.du-dates { margin: 14px 0 0; font-size: 15px; color: rgba(246, 239, 230, 0.78); word-spacing: 0.05em; }
.du-spacer { flex: 1; }
.du-sheet { align-self: flex-end; width: min(380px, 100%); box-sizing: border-box; padding: 20px 20px 18px; border-radius: 20px;
  background: rgba(9, 9, 14, 0.72); -webkit-backdrop-filter: blur(18px) saturate(1.2); backdrop-filter: blur(18px) saturate(1.2);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), inset 0 0 0 1px rgba(255, 255, 255, 0.06), 0 30px 60px -30px rgba(0, 0, 0, 0.8); }
.du-room { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.du-room h2 { margin: 0; font-size: 17px; font-weight: 600; letter-spacing: -0.01em; }
.du-room span { font-size: 13px; color: rgba(246, 239, 230, 0.55); white-space: nowrap; }
.du-list { list-style: none; margin: 14px 0 16px; padding: 14px 0 0; border-top: 1px solid rgba(255, 255, 255, 0.075);
  display: grid; gap: 9px; font-size: 14px; color: rgba(246, 239, 230, 0.8); }
.du-list li { display: flex; align-items: center; gap: 10px; }
.du-list i { width: 6px; height: 6px; border-radius: 50%; background: var(--sun); box-shadow: 0 0 10px color-mix(in srgb, var(--sun) 60%, transparent); flex: none; }
.du-price { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 14px; }
.du-price b { font-size: 26px; font-weight: 600; letter-spacing: -0.02em; }
.du-price span { font-size: 13px; color: rgba(246, 239, 230, 0.55); }
.du-cta { display: block; width: 100%; border: 0; border-radius: 12px; padding: 14px 16px; font: inherit; font-size: 15.5px; font-weight: 620;
  word-spacing: 0.1em; color: #1B0F05; background: var(--sun); cursor: pointer;
  box-shadow: 0 10px 28px -12px color-mix(in srgb, var(--sun) 70%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.45);
  transition: transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 200ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.du-cta:hover { transform: translateY(-1px); }
.du-cta:active { transform: translateY(1px) scale(0.99); }
.du-cta[aria-pressed="true"] { background: rgba(255, 255, 255, 0.1); color: #F6EFE6; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12); }
.du-note { margin: 10px 0 0; font-size: 12.5px; color: rgba(246, 239, 230, 0.5); text-align: center; }
.du-allow { position: fixed; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 72px); transform: translateX(-50%);
  font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F6EFE6; background: rgba(8, 10, 20, 0.55); border: 0;
  border-radius: 999px; padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); }
@media (max-width: 560px) {
  .du-sheet { align-self: stretch; width: auto; }
  .du-title { font-size: 40px; }
}
@media (max-height: 560px) and (min-width: 561px) {
  .du-head { margin-top: 10px; }
  .du-title { font-size: 44px; }
  .du-list { display: none; }
}
`;

const HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

const PAGE = `
<header class="du-bar">
  <span class="du-place">Erg Chebbi, Morocco</span>
  <button class="du-icon du-save" type="button" aria-label="Save" aria-pressed="false">${HEART}</button>
</header>
<section class="du-head">
  <p class="du-eyebrow">Dar Rimal desert camp</p>
  <h1 class="du-title">Three nights in Merzouga</h1>
  <p class="du-dates">Thu 12 Mar → Sun 15 Mar · 2 guests</p>
</section>
<div class="du-spacer"></div>
<article class="du-sheet" aria-label="Booking">
  <div class="du-room"><h2>Dune suite</h2><span>Private terrace</span></div>
  <ul class="du-list">
    <li><i></i>Dinner under the stars, each night</li>
    <li><i></i>Camel trek to the high dune at sunrise</li>
    <li><i></i>Transfer from Rissani included</li>
  </ul>
  <div class="du-price"><b>€645</b><span>€215 a night · taxes included</span></div>
  <button class="du-cta" type="button" aria-pressed="false">Reserve</button>
  <p class="du-note">Free cancellation until 5 March</p>
</article>`;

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
  const page = document.createElement('div');
  page.className = 'du-page';
  page.style.setProperty('--sun', knobs.sun ?? '#FFAA5E');
  page.innerHTML = PAGE;
  document.body.appendChild(page);
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Sand dunes at dusk');

  // The honest controls, as in Snowfall: the heart saves and unsaves; Reserve toggles to Reserved and back.
  const save = page.querySelector('.du-save');
  save.addEventListener('click', () => save.setAttribute('aria-pressed', String(save.getAttribute('aria-pressed') !== 'true')));
  const cta = page.querySelector('.du-cta');
  cta.addEventListener('click', () => {
    const on = cta.getAttribute('aria-pressed') !== 'true';
    cta.setAttribute('aria-pressed', String(on));
    cta.textContent = on ? 'Reserved · tap to undo' : 'Reserve';
  });

  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  };

  if (t !== null) {
    render(t, knobs);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Target sun swing in -1..1, y up. The pointer on desktop; the phone's tilt once the sensor reports, after which
  // the pointer no longer writes the target.
  const target = { x: 0, y: 0 };
  let motion = false, attract = true;
  const stopAttract = () => { attract = false; };
  addEventListener('pointerdown', stopAttract);
  addEventListener('keydown', stopAttract);
  addEventListener('pointermove', e => {
    stopAttract();
    if (motion) return;
    target.x = clamp1((e.clientX / innerWidth - 0.5) * 2);
    target.y = clamp1(-(e.clientY / innerHeight - 0.5) * 2);
  });
  document.documentElement.addEventListener('pointerleave', () => { if (!motion) { target.x = 0; target.y = 0; } });
  // Level is the phone held 45 degrees back; 30 degrees either way is full tilt.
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
    allow.className = 'du-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    page.appendChild(allow);
    allow.addEventListener('click', async () => {
      stopAttract();
      try { if (await DOE.requestPermission() === 'granted') addEventListener('deviceorientation', onTilt); } catch { /* denied */ }
      allow.remove();
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the poster frame with the sun at rest, and nothing follows.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); render(2, { ...knobs, tiltX: 0, tiltY: 0 }); };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      // The sun swings across and back, about eleven seconds a cycle, eased in from rest over two seconds.
      const s = (now - t0) / 1000, ease = Math.min(1, s / 2), grow = ease * ease * (3 - 2 * ease);
      target.x = -0.6 * Math.sin(s * Math.PI * 2 / 11) * grow;
      target.y = -0.25 * (1 - Math.cos(s * Math.PI * 2 / 11)) * grow;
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
  fit();
  apply();
}
