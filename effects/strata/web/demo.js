// Strata demo: the empty Trips screen of a hiking app, over a stack of cut paper. Hand-written, not generated;
// index.html (generated from specs/strata.yaml) imports it when there is no ?t, or when ?demo is set.
// Live: the pointer drives tiltX and tiltY through the shared critically damped pointer spring on desktop. On a
// phone the tilt comes from DeviceOrientation, read in screen axes so landscape maps like portrait; iOS asks for
// permission, so a quiet "Tilt to look around" button appears there and the listener starts on that tap (the
// button goes whatever the answer). Reduced motion: one still frame at a fixed tilt, no clock, no follow; the
// preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the page and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.st-app { position: fixed; inset: 0; display: flex; flex-direction: column; color: #F3F1EC;
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; font-size: 15px; line-height: 1.55;
  -webkit-font-smoothing: antialiased; }
.st-wrap { box-sizing: border-box; width: 100%; max-width: 1180px; margin: 0 auto; padding: 0 32px; }
.st-bar { display: flex; align-items: center; justify-content: space-between; height: 68px; }
.st-brand { display: flex; align-items: center; gap: 10px; font-weight: 620; font-size: 15.5px; letter-spacing: -0.01em; }
.st-brand svg { width: 22px; height: 22px; color: var(--ink); }
.st-links { display: flex; gap: 30px; font-size: 14px; color: #A6A29B; }
.st-links { cursor: default; }
.st-links .st-here { color: #F3F1EC; }
.st-avatar { width: 32px; height: 32px; border-radius: 50%; border: 0; padding: 0; cursor: default; font: inherit; font-size: 12px; font-weight: 600;
  color: #F3F1EC; background: color-mix(in srgb, var(--ink) 24%, #141414); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08); }
.st-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-top: 18px; }
.st-page { margin: 0; font-size: 34px; line-height: 1.05; font-weight: 640; letter-spacing: -0.035em; }
.st-seg { display: inline-flex; padding: 3px; border-radius: 12px; background: rgba(255, 255, 255, 0.045); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); }
.st-seg button { border: 0; background: transparent; color: #A6A29B; font: inherit; font-size: 13.5px; font-weight: 520; padding: 6px 14px; border-radius: 9px;
  cursor: pointer; transition: color 180ms cubic-bezier(.2, .8, .2, 1), background 180ms cubic-bezier(.2, .8, .2, 1); }
.st-seg button[aria-pressed='true'] { background: rgba(255, 255, 255, 0.09); color: #F3F1EC; }
.st-fill { flex: 1; }
.st-empty { display: flex; flex-direction: column; align-items: center; text-align: center; padding-bottom: 76px; }
.st-tilt { display: none; align-items: center; gap: 8px; margin-bottom: 18px; border: 0; border-radius: 10px; padding: 8px 12px; font: inherit; font-size: 13px;
  font-weight: 540; color: #CFCAC2; background: rgba(255, 255, 255, 0.06); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.07); cursor: pointer; }
.st-tilt svg { width: 16px; height: 16px; color: var(--ink); }
.st-tilt[data-show] { display: inline-flex; }
.st-title { margin: 0; font-size: 40px; line-height: 1.04; font-weight: 640; letter-spacing: -0.038em; }
.st-sub { margin: 12px 0 0; max-width: 430px; font-size: 16px; color: rgba(243, 241, 236, 0.64); word-spacing: 0.05em; }
.st-primary { margin-top: 28px; border: 0; border-radius: 12px; padding: 14px 24px; font: inherit; font-size: 15px; font-weight: 600; word-spacing: 0.1em;
  color: #07110F; background: color-mix(in srgb, var(--ink) 26%, #F3F1EC); cursor: pointer;
  box-shadow: inset 0 -1px 0 rgba(0, 0, 0, 0.14), 0 10px 28px -14px color-mix(in srgb, var(--ink) 80%, transparent);
  transition: transform 160ms cubic-bezier(.2, .8, .2, 1), background 180ms cubic-bezier(.2, .8, .2, 1); }
.st-primary:hover { background: color-mix(in srgb, var(--ink) 16%, #FBF9F4); }
.st-primary:active { transform: scale(0.975); }
@media (max-width: 860px) {
  .st-wrap { padding: 0 20px; }
  .st-bar { height: 60px; }
  .st-links { display: none; }
  .st-head { flex-direction: column; align-items: flex-start; gap: 14px; padding-top: 10px; }
  .st-empty { align-items: stretch; text-align: left; padding-bottom: 34px; }
  .st-tilt { align-self: flex-start; }
  .st-title { font-size: 28px; letter-spacing: -0.03em; }
  .st-sub { margin-top: 8px; font-size: 15px; max-width: 320px; }
  .st-primary { margin-top: 22px; padding: 15px 20px; }
}
`;

const MARK = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 19.5 8.6 9l3.6 5.6 2.6-3.9L22 19.5z" opacity=".45"/><path d="M2 19.5 8.6 9l6.6 10.5z"/></svg>';
const TILT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7.5" y="3" width="9" height="18" rx="2.4" transform="rotate(-14 12 12)"/><path d="M3 9.5c-.8 1.6-.8 3.4 0 5M21 9.5c.8 1.6.8 3.4 0 5"/></svg>';

const PAGE = `
<div class="st-wrap">
  <header class="st-bar">
    <span class="st-brand">${MARK}Switchback</span>
    <nav class="st-links" aria-label="Main"><span>Explore</span><span class="st-here">Trips</span><span>Saved</span><span>Gear</span></nav>
    <span class="st-avatar" role="img" aria-label="Account">AM</span>
  </header>
  <div class="st-head">
    <h1 class="st-page">Trips</h1>
    <div class="st-seg" role="group" aria-label="Show">
      <button type="button" aria-pressed="true">Upcoming</button><button type="button" aria-pressed="false">Past</button>
    </div>
  </div>
</div>
<div class="st-fill"></div>
<section class="st-wrap st-empty" aria-labelledby="st-empty-title">
  <button class="st-tilt" type="button">${TILT}Tilt to look around</button>
  <h2 class="st-title" id="st-empty-title">No trips yet</h2>
  <p class="st-sub">Save a trail or sketch a route, and your trips, permits and packing lists will wait for you here.</p>
  <button class="st-primary" type="button" data-done="Drafting your first trip">Plan your first trip</button>
</section>`;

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
// the screen angle as Rain Pane does, then read back as degrees. In portrait these are the event's own beta and
// gamma; in landscape they are what beta and gamma would read on an upright phone, so one mapping serves both.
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
  const app = document.createElement('div');
  app.className = 'st-app';
  app.style.setProperty('--ink', knobs.ink ?? '#68BFAE');
  app.innerHTML = PAGE;
  document.body.appendChild(app);
  // An example page inside a site: each of its buttons does one small, real thing, and a second press undoes it.
  for (const b of document.querySelectorAll('[data-done]')) {
    const label = b.innerHTML;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.innerHTML = on ? b.dataset.done : label; });
  }

  const seg = [...app.querySelectorAll('.st-seg button')];
  for (const b of seg) b.addEventListener('click', () => { for (const o of seg) o.setAttribute('aria-pressed', String(o === b)); });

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

  // Target tilt in -1..1, y up: the eye's position. Pointer right or up means looking from the right or from above.
  const target = { x: 0, y: 0 };
  let motion = false;
  addEventListener('pointermove', e => {
    if (motion || e.pointerType === 'touch') return;
    target.x = clamp1((e.clientX / innerWidth - 0.5) * 2);
    target.y = clamp1(-(e.clientY / innerHeight - 0.5) * 2);
  });
  document.documentElement.addEventListener('pointerleave', () => { if (!motion) { target.x = 0; target.y = 0; } });

  // Phone tilt, measured from a rest pose that slowly follows the hand (as the home screen does), so any way of
  // holding the phone reads as level. 20 degrees either way is full tilt.
  let rest = null, lastTilt = 0;
  const onTilt = e => {
    if (e.beta == null || e.gamma == null) return;
    motion = true;
    const { beta, gamma } = screenTilt(e);
    const now = performance.now();
    if (!rest) rest = { b: beta, g: gamma };
    const ease = 1 - Math.exp(-Math.min(0.2, (now - (lastTilt || now)) / 1000) / 3);
    lastTilt = now;
    rest.b += (beta - rest.b) * ease; rest.g += (gamma - rest.g) * ease;
    target.x = clamp1(-(gamma - rest.g) / 20);
    target.y = clamp1((beta - rest.b) / 20);
  };
  const coarse = matchMedia('(pointer: coarse)').matches;
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    const ask = app.querySelector('.st-tilt');
    ask.dataset.show = '';
    ask.addEventListener('click', async () => {
      try { if (await DOE.requestPermission() === 'granted') addEventListener('deviceorientation', onTilt); } catch { /* denied */ }
      ask.remove();
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the poster frame at a fixed, slightly turned tilt, and nothing follows the pointer or the
  // phone. Re-read whenever the preference changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const poster = { ...knobs, tiltX: knobs.tiltX ?? 0.3, tiltY: knobs.tiltY ?? 0.15 };
  const still = () => { fit(); render(2, poster); };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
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
  apply();
}
