// Snowfall demo: a hotel booking, "Chalet Edelweiss, 3 nights". Hand-written, not generated; index.html (generated
// from specs/snowfall.yaml) imports it when there is no ?t, or when ?demo is set.
// The effect fills the page; the title sits in the dark sky above the lamp's wire, over a scrim, and the booking
// sheet sits on its own dark panel over the snowfield, so no text is ever over falling snow without one.
// Live: the pointer (or the phone's tilt) leans the wind through one critically damped spring, the same in every
// Isomer demo: right of the middle blows the snow right. Phones: iOS asks for motion only from a tap, so a "Tilt
// with your phone" button appears there. Attract: until the first real input the wind veers slowly to and fro on its
// own; the first pointer move, press, key or tilt ends it for good.
// The heart and the Reserve button are real: the heart saves and unsaves, Reserve toggles to Reserved and back.
// Nothing navigates.
// Reduced motion: the poster frame (t=4, still air), no clock, no follow; re-read when the preference changes.
// ?t=<s>&demo renders that one frame with the page and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070A12; }
.sn-page { position: fixed; inset: 0; z-index: 0; isolation: isolate; display: flex; flex-direction: column; box-sizing: border-box;
  padding: max(20px, env(safe-area-inset-top)) clamp(20px, 5vw, 64px) max(20px, env(safe-area-inset-bottom));
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F2F1EC;
  -webkit-font-smoothing: antialiased; pointer-events: none; }
.sn-page > * { pointer-events: auto; }
.sn-page::before { content: ''; position: fixed; inset: 0 0 auto 0; height: 30%; pointer-events: none; z-index: -1;
  background: linear-gradient(180deg, rgba(3, 4, 9, 0.62) 0%, rgba(3, 4, 9, 0.35) 60%, rgba(3, 4, 9, 0) 100%); }
.sn-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.sn-icon { width: 40px; height: 40px; border-radius: 999px; border: 0; display: grid; place-items: center; cursor: pointer;
  background: rgba(8, 10, 18, 0.45); color: #F2F1EC; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); transition: background 120ms cubic-bezier(0.2, 0.8, 0.2, 1), color 120ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.sn-icon:hover { background: rgba(8, 10, 18, 0.65); }
.sn-icon[aria-pressed="true"] { color: var(--lamp); }
.sn-icon[aria-pressed="true"] path { fill: currentColor; }
.sn-icon svg { width: 18px; height: 18px; }
.sn-place { font-size: 13px; font-weight: 520; color: rgba(242, 241, 236, 0.7); }
.sn-head { margin-top: 14px; max-width: 520px; }
.sn-eyebrow { margin: 0 0 6px; font-size: 14px; font-weight: 500; color: rgba(242, 241, 236, 0.62); word-spacing: 0.05em; }
.sn-title { margin: 0; font-size: clamp(36px, 6vw, 64px); line-height: 0.98; font-weight: 580; font-stretch: 112%; letter-spacing: -0.04em; }
.sn-dates { margin: 10px 0 0; font-size: 15px; color: rgba(242, 241, 236, 0.76); word-spacing: 0.05em; }
.sn-spacer { flex: 1; }
.sn-sheet { align-self: center; width: min(380px, 100%); box-sizing: border-box; padding: 20px 20px 18px; border-radius: 20px;
  background: rgba(7, 8, 14, 0.74); -webkit-backdrop-filter: blur(18px) saturate(1.2); backdrop-filter: blur(18px) saturate(1.2);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), inset 0 0 0 1px rgba(255, 255, 255, 0.06), 0 30px 60px -30px rgba(0, 0, 0, 0.8); }
.sn-room { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.sn-room h2 { margin: 0; font-size: 17px; font-weight: 600; letter-spacing: -0.01em; }
.sn-room span { font-size: 13px; color: rgba(242, 241, 236, 0.55); white-space: nowrap; }
.sn-list { list-style: none; margin: 14px 0 16px; padding: 14px 0 0; border-top: 1px solid rgba(255, 255, 255, 0.075);
  display: grid; gap: 9px; font-size: 14px; color: rgba(242, 241, 236, 0.8); }
.sn-list li { display: flex; align-items: center; gap: 10px; }
.sn-list i { width: 6px; height: 6px; border-radius: 50%; background: var(--lamp); box-shadow: 0 0 10px color-mix(in srgb, var(--lamp) 60%, transparent); flex: none; }
.sn-price { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 14px; }
.sn-price b { font-size: 26px; font-weight: 600; letter-spacing: -0.02em; }
.sn-price span { font-size: 13px; color: rgba(242, 241, 236, 0.55); }
.sn-cta { display: block; width: 100%; border: 0; border-radius: 12px; padding: 14px 16px; font: inherit; font-size: 15.5px; font-weight: 620;
  word-spacing: 0.1em; color: #1C1206; background: var(--lamp); cursor: pointer;
  box-shadow: 0 10px 28px -12px color-mix(in srgb, var(--lamp) 70%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.45);
  transition: transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 200ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.sn-cta:hover { transform: translateY(-1px); }
.sn-cta:active { transform: translateY(1px) scale(0.99); }
.sn-cta[aria-pressed="true"] { background: rgba(255, 255, 255, 0.1); color: #F2F1EC; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12); }
.sn-note { margin: 10px 0 0; font-size: 12.5px; color: rgba(242, 241, 236, 0.5); text-align: center; }
.sn-allow { position: fixed; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 72px); transform: translateX(-50%);
  font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F2F1EC; background: rgba(8, 10, 18, 0.6); border: 0;
  border-radius: 999px; padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); }
@media (max-width: 560px) { .sn-sheet { align-self: stretch; width: auto; } }
@media (min-width: 900px) { .sn-sheet { align-self: flex-start; } }
@media (max-height: 640px) { .sn-list { display: none; } }
`;

const HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

const PAGE = `
<header class="sn-bar">
  <span class="sn-place">Saas-Fee, Switzerland</span>
  <button class="sn-icon sn-save" type="button" aria-label="Save" aria-pressed="false">${HEART}</button>
</header>
<section class="sn-head">
  <p class="sn-eyebrow">3 nights · 2 guests</p>
  <h1 class="sn-title">Chalet Edelweiss</h1>
  <p class="sn-dates">Fri 9 Jan → Mon 12 Jan</p>
</section>
<div class="sn-spacer"></div>
<article class="sn-sheet" aria-label="Booking">
  <div class="sn-room"><h2>Pine suite</h2><span>Wood stove, valley view</span></div>
  <ul class="sn-list">
    <li><i></i>Sledge run from the front door</li>
    <li><i></i>Cheese fondue on the first night</li>
    <li><i></i>Ski room with boot warmers</li>
  </ul>
  <div class="sn-price"><b>CHF 1,140</b><span>CHF 380 a night · taxes included</span></div>
  <button class="sn-cta" type="button" aria-pressed="false">Reserve</button>
  <p class="sn-note">Free cancellation until 2 January</p>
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
  page.className = 'sn-page';
  page.style.setProperty('--lamp', knobs.lamp ?? '#FFBE73');
  page.innerHTML = PAGE;
  document.body.appendChild(page);
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Snow falling under a street lamp at night');

  // The honest controls: the heart saves and unsaves; Reserve toggles to Reserved and back.
  const save = page.querySelector('.sn-save');
  save.addEventListener('click', () => save.setAttribute('aria-pressed', String(save.getAttribute('aria-pressed') !== 'true')));
  const cta = page.querySelector('.sn-cta');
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

  // Target wind lean in -1..1. The pointer across the page on desktop; the phone's sideways tilt once the sensor
  // reports, after which the pointer no longer writes the target. px = 0.5 + lean / 2.
  const target = { x: 0 };
  let motion = false, attract = true;
  const stopAttract = () => { attract = false; };
  addEventListener('pointerdown', stopAttract);
  addEventListener('keydown', stopAttract);
  addEventListener('pointermove', e => {
    stopAttract();
    if (motion) return;
    target.x = clamp1((e.clientX / innerWidth - 0.5) * 2);
  });
  document.documentElement.addEventListener('pointerleave', () => { if (!motion) target.x = 0; });
  // 30 degrees of sideways tilt is a full lean.
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    stopAttract();
    motion = true;
    target.x = clamp1(screenTilt(e).gamma / 30);
  };
  const coarse = matchMedia('(pointer: coarse)').matches;
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    const allow = document.createElement('button');
    allow.className = 'sn-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    page.appendChild(allow);
    allow.addEventListener('click', async () => {
      stopAttract();
      try { if (await DOE.requestPermission() === 'granted') addEventListener('deviceorientation', onTilt); } catch { /* denied */ }
      allow.remove();
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the poster frame in still air, and nothing follows.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); render(4, { ...knobs, px: 0.5 }); };
  const pos = { x: 0 }, vel = { x: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      // The wind veers slowly from one side to the other, about sixteen seconds a cycle, eased in from rest.
      const s = (now - t0) / 1000, ease = Math.min(1, s / 2), grow = ease * ease * (3 - 2 * ease);
      target.x = 0.8 * Math.sin(s * Math.PI * 2 / 16) * grow;
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    // The clock starts at the poster moment, so the first frame is the one reduced motion shows.
    render(4 + (now - t0) / 1000, { ...knobs, px: 0.5 + 0.5 * pos.x });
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
