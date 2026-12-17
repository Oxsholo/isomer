// Fireflies demo: the "Wind down" screen of a sleep app. Hand-written, not generated; index.html (generated from
// specs/fireflies.yaml) imports it when there is no ?t, or when ?demo is set.
// The effect fills the page; the title sits high in the dusk sky, where no firefly flies, and tonight's routine sits
// on its own dark panel over the grass, so no text is ever over a moving light without a scrim.
// Live: the pointer (or the phone's tilt) shifts the meadow's layers against each other through one critically
// damped spring, the same in every Isomer demo. Phones: iOS asks for motion only from a tap, so a "Tilt with your
// phone" button appears there. Attract: until the first real input the view drifts slowly to and fro on its own;
// the first pointer move, press, key or tilt ends it for good.
// The length chips and the Begin button are real: a chip changes the length shown on the button, Begin toggles to
// Pause and back. Nothing navigates.
// Reduced motion: the poster frame (t=6, level), no clock, no follow; re-read when the preference changes.
// ?t=<s>&demo renders that one frame with the page and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #0A1226; }
.ff-page { position: fixed; inset: 0; z-index: 0; isolation: isolate; display: flex; flex-direction: column; box-sizing: border-box;
  padding: max(20px, env(safe-area-inset-top)) clamp(20px, 5vw, 64px) max(20px, env(safe-area-inset-bottom));
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F1F0E8;
  -webkit-font-smoothing: antialiased; pointer-events: none; }
.ff-page > * { pointer-events: auto; }
.ff-page::before { content: ''; position: fixed; inset: 0 0 auto 0; height: 42%; pointer-events: none; z-index: -1;
  background: linear-gradient(180deg, rgba(3, 5, 14, 0.5) 0%, rgba(3, 5, 14, 0.2) 60%, rgba(3, 5, 14, 0) 100%); }
.ff-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ff-when { font-size: 13px; font-weight: 520; color: rgba(241, 240, 232, 0.66); word-spacing: 0.05em; }
.ff-icon { width: 40px; height: 40px; border-radius: 999px; border: 0; display: grid; place-items: center; cursor: pointer;
  background: rgba(8, 12, 26, 0.42); color: #F1F0E8; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); transition: background 120ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.ff-icon:hover { background: rgba(8, 12, 26, 0.62); }
.ff-icon[aria-pressed="true"] { color: var(--accent); }
.ff-icon svg { width: 18px; height: 18px; }
.ff-head { margin-top: clamp(22px, 6vh, 64px); max-width: 560px; }
.ff-eyebrow { margin: 0 0 10px; font-size: 14px; font-weight: 500; color: rgba(241, 240, 232, 0.6); word-spacing: 0.05em; }
.ff-title { margin: 0; font-size: clamp(44px, 7vw, 76px); line-height: 0.97; font-weight: 570; font-stretch: 114%; letter-spacing: -0.04em; }
.ff-sub { margin: 14px 0 0; font-size: 15px; line-height: 1.6; color: rgba(241, 240, 232, 0.74); word-spacing: 0.05em; max-width: 30ch; }
.ff-spacer { flex: 1; }
.ff-sheet { align-self: center; width: min(400px, 100%); box-sizing: border-box; padding: 12px 12px 12px; border-radius: 20px;
  background: rgba(6, 8, 16, 0.7); -webkit-backdrop-filter: blur(18px) saturate(1.2); backdrop-filter: blur(18px) saturate(1.2);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), inset 0 0 0 1px rgba(255, 255, 255, 0.06), 0 30px 60px -30px rgba(0, 0, 0, 0.8); }
.ff-steps { list-style: none; margin: 22px 0 0; padding: 16px 0 0; max-width: 330px; border-top: 1px solid rgba(255, 255, 255, 0.075);
  display: grid; gap: 10px; font-size: 14px; color: rgba(241, 240, 232, 0.82); }
.ff-steps li { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 10px; }
.ff-steps i { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 10px color-mix(in srgb, var(--accent) 70%, transparent); }
.ff-steps em { font-style: normal; font-size: 13px; color: rgba(241, 240, 232, 0.5); }
.ff-len { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin: 0 0 12px; padding: 4px; border-radius: 12px; background: rgba(255, 255, 255, 0.05); }
.ff-len button { border: 0; border-radius: 8px; padding: 8px 0; font: inherit; font-size: 13.5px; font-weight: 560; word-spacing: 0.1em;
  color: rgba(241, 240, 232, 0.66); background: transparent; cursor: pointer; transition: background 120ms cubic-bezier(0.2, 0.8, 0.2, 1), color 120ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.ff-len button:hover { color: #F1F0E8; }
.ff-len button[aria-pressed="true"] { background: rgba(255, 255, 255, 0.1); color: #F1F0E8; }
.ff-cta { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; border: 0; border-radius: 12px; padding: 14px 16px;
  font: inherit; font-size: 15.5px; font-weight: 620; word-spacing: 0.1em; color: #10140A; background: var(--accent); cursor: pointer;
  box-shadow: 0 10px 28px -12px color-mix(in srgb, var(--accent) 70%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.45);
  transition: transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 200ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.ff-cta svg { width: 16px; height: 16px; }
.ff-cta:hover { transform: translateY(-1px); }
.ff-cta:active { transform: translateY(1px) scale(0.99); }
.ff-note { margin: 10px 0 2px; font-size: 12.5px; color: rgba(241, 240, 232, 0.5); text-align: center; }
.ff-allow { position: fixed; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 72px); transform: translateX(-50%);
  font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F1F0E8; background: rgba(8, 12, 26, 0.55); border: 0;
  border-radius: 999px; padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); }
@media (max-width: 560px) { .ff-sheet { align-self: stretch; width: auto; } }
@media (min-width: 900px) { .ff-sheet { align-self: flex-end; } }
@media (max-height: 700px) { .ff-steps { display: none; } }
@media (max-height: 600px) and (min-width: 561px) {
  .ff-head { margin-top: 10px; }
  .ff-title { font-size: 46px; }
}
`;

const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';

const PAGE = `
<header class="ff-bar">
  <span class="ff-when">Tuesday · lights out 22:45</span>
  <button class="ff-icon" type="button" aria-label="Do not disturb" aria-pressed="true">${MOON}</button>
</header>
<section class="ff-head">
  <p class="ff-eyebrow">Tonight</p>
  <h1 class="ff-title">Wind down</h1>
  <p class="ff-sub">A meadow at dusk. Breathe slower than the fireflies blink.</p>
  <ul class="ff-steps" aria-label="Tonight's routine">
    <li><i></i>Screen dims to warm light<em>now</em></li>
    <li><i></i>4-7-8 breathing, four rounds<em>2 min</em></li>
    <li><i></i>Crickets and a far stream<em>until asleep</em></li>
  </ul>
</section>
<div class="ff-spacer"></div>
<article class="ff-sheet" aria-label="Start">
  <div class="ff-len" role="group" aria-label="Length">
    <button type="button" aria-pressed="false" data-min="15">15 min</button>
    <button type="button" aria-pressed="true" data-min="25">25 min</button>
    <button type="button" aria-pressed="false" data-min="45">45 min</button>
  </div>
  <button class="ff-cta" type="button" aria-pressed="false"></button>
  <p class="ff-note">Sounds fade out on their own</p>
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
  page.className = 'ff-page';
  page.style.setProperty('--accent', knobs.firefly ?? '#D2EE6A');
  page.innerHTML = PAGE;
  document.body.appendChild(page);
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Fireflies over a meadow at dusk');

  // The honest controls: the length chips set the length on the button; Begin toggles to Pause and back.
  const cta = page.querySelector('.ff-cta');
  let minutes = 25, running = false;
  const label = () => {
    cta.innerHTML = running ? `${PAUSE}<span>Pause · ${minutes} min</span>` : `${PLAY}<span>Begin · ${minutes} min</span>`;
    cta.setAttribute('aria-pressed', String(running));
  };
  label();
  cta.addEventListener('click', () => { running = !running; label(); });
  for (const chip of page.querySelectorAll('.ff-len button')) {
    chip.addEventListener('click', () => {
      for (const c of page.querySelectorAll('.ff-len button')) c.setAttribute('aria-pressed', String(c === chip));
      minutes = Number(chip.dataset.min); label();
    });
  }
  const dnd = page.querySelector('.ff-icon');
  dnd.addEventListener('click', () => dnd.setAttribute('aria-pressed', String(dnd.getAttribute('aria-pressed') !== 'true')));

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

  // Target tilt in -1..1, y up. The pointer on desktop; the phone's tilt once the sensor reports, after which the
  // pointer no longer writes the target.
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
    allow.className = 'ff-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    page.appendChild(allow);
    allow.addEventListener('click', async () => {
      stopAttract();
      try { if (await DOE.requestPermission() === 'granted') addEventListener('deviceorientation', onTilt); } catch { /* denied */ }
      allow.remove();
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the poster frame, level, and nothing follows.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); render(6, { ...knobs, tiltX: 0, tiltY: 0 }); };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      // The view drifts slowly across and back, about fourteen seconds a cycle, eased in from rest over two seconds.
      const s = (now - t0) / 1000, ease = Math.min(1, s / 2), grow = ease * ease * (3 - 2 * ease);
      target.x = 0.7 * Math.sin(s * Math.PI * 2 / 14) * grow;
      target.y = 0.25 * Math.sin(s * Math.PI * 2 / 9) * grow;
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    // The clock starts at the poster moment, so the first frame is the one reduced motion shows.
    render(6 + (now - t0) / 1000, { ...knobs, tiltX: pos.x, tiltY: pos.y });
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
