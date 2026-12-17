// Parallax demo: the home screen of a night-train app. Hand-written, not generated; index.html (generated from
// specs/parallax.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas is the headline; everything round it is plain HTML.
// Desktop: the pointer tips the page. It goes through one critically damped spring and never overshoots.
// Phones: tap once to allow motion (iOS), then the phone's own tilt slides the lights behind the letters.
// Attract: until the first real input the page sways slowly on its own, so a card shows the lights moving behind
// the cut. The first pointer move, press, key or tilt ends it for good.
// Reduced motion: the poster frame, level, no clock; the preference is re-read when it changes.
// ?light gives the light treatment: white paper cut onto a cool field.
// ?t=<s>&demo renders that one frame with the screen and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');
  font-weight: 200 900; font-stretch: 75% 125%; font-display: block; }
.px-screen, .px-screen * { box-sizing: border-box; }
.px-screen { position: fixed; inset: 0; overflow: auto; display: grid; place-items: center; padding: 28px 24px;
  background: radial-gradient(80% 60% at 50% 38%, #0E0D0D 0%, #090909 55%, #070708 100%); color: #F3F1EC;
  font: 15px/1.6 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased; word-spacing: 0.05em; }
.px-col { width: min(780px, 100%); }
.px-bar { display: flex; align-items: center; justify-content: space-between; color: #A6A29B; font-size: 13.5px; }
.px-brand { display: flex; align-items: center; gap: 9px; color: #F3F1EC; font-weight: 600; font-stretch: 108%; letter-spacing: -0.01em; }
.px-brand i { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 12px var(--accent); }
.px-eyebrow { margin: 44px 0 10px; color: #A6A29B; font-size: 14px; }
.px-head { position: relative; width: 100%; aspect-ratio: 6.4; touch-action: none; margin-left: -0.6%; }
.px-head canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
.px-sub { margin: 18px 0 0; max-width: 520px; color: #A6A29B; font-size: 16px; line-height: 1.55; }
.px-sub b { color: #F3F1EC; font-weight: 560; }
.px-search { margin-top: 30px; display: flex; gap: 8px; padding: 7px; border-radius: 18px; background: #121214;
  box-shadow: inset 0 0 0 1px rgba(243, 241, 236, 0.05); }
.px-field { flex: 1; display: grid; padding: 6px 12px; min-width: 0; }
.px-field + .px-field { border-left: 1px solid rgba(243, 241, 236, 0.06); }
.px-field span { font-size: 12px; color: #6F6C67; }
.px-field b { font-size: 15px; font-weight: 540; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.px-go { border: 0; border-radius: 12px; padding: 0 20px; font: inherit; font-size: 15px; font-weight: 600; word-spacing: 0.1em;
  background: var(--accent); color: #140A05; cursor: pointer; transition: transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.px-go:hover { transform: translateY(-1px); }
.px-go:active { transform: translateY(1px) scale(0.99); }
.px-routes { margin: 26px 0 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.px-routes li { padding: 14px 16px 15px; border-radius: 16px; background: #0F0F11; box-shadow: inset 0 0 0 1px rgba(243, 241, 236, 0.04); }
.px-routes b { display: block; font-size: 15px; font-weight: 560; letter-spacing: -0.01em; }
.px-routes span { display: flex; justify-content: space-between; gap: 8px; margin-top: 2px; font-size: 13px; color: #6F6C67; }
.px-routes em { font-style: normal; color: #A6A29B; }
.px-hint { margin: 22px 0 0; min-height: 34px; color: #6F6C67; font-size: 13px; text-align: center; display: grid; place-items: center; }
.px-allow { font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F3F1EC; background: #19191C; border: 0;
  border-radius: 999px; padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); }
.px-screen[data-light] { background: #F3F1EC; color: #141311; }
.px-screen[data-light] .px-brand, .px-screen[data-light] .px-sub b { color: #141311; }
.px-screen[data-light] .px-bar, .px-screen[data-light] .px-eyebrow, .px-screen[data-light] .px-sub,
.px-screen[data-light] .px-routes em { color: #57534E; }
.px-screen[data-light] .px-field span, .px-screen[data-light] .px-routes span, .px-screen[data-light] .px-hint { color: #8B8780; }
.px-screen[data-light] .px-search, .px-screen[data-light] .px-routes li { background: #FFFFFF; box-shadow: 0 1px 0 rgba(20, 19, 17, 0.04), inset 0 0 0 1px rgba(20, 19, 17, 0.06); }
.px-screen[data-light] .px-field + .px-field { border-color: rgba(20, 19, 17, 0.08); }
.px-screen[data-light] .px-go { background: #141311; color: #F3F1EC; }
.px-screen[data-light] .px-brand i { background: #4F6B82; box-shadow: none; }
.px-screen[data-light] .px-allow { background: #FFFFFF; color: #141311; box-shadow: inset 0 0 0 1px rgba(20, 19, 17, 0.08); }
@media (max-width: 600px) {
  .px-screen { padding: 20px; align-items: start; }
  .px-eyebrow { margin-top: 36px; }
  .px-sub { font-size: 15px; }
  .px-search { flex-wrap: wrap; }
  .px-field { flex: 1 1 40%; }
  .px-go { flex: 1 1 100%; padding: 13px 18px; }
  .px-routes { grid-template-columns: 1fr; }
}
`;

const SCREEN = `<div class="px-col">
  <header class="px-bar"><span class="px-brand"><i></i>Nightline</span><span>Trips · Account</span></header>
  <p class="px-eyebrow">Sleeper trains, winter timetable</p>
  <div class="px-head" role="img" aria-label="Go further"></div>
  <p class="px-sub">Board in Paris at 19:40 and <b>wake up in Vienna, Rome or Barcelona.</b> Private cabins, breakfast at the window.</p>
  <form class="px-search" onsubmit="return false">
    <label class="px-field"><span>From</span><b>Paris Gare de l’Est</b></label>
    <label class="px-field"><span>To</span><b>Anywhere overnight</b></label>
    <button class="px-go" type="button" data-done="Showing tonight\u2019s sleepers">Find a sleeper</button>
  </form>
  <ul class="px-routes">
    <li><b>Vienna</b><span>13 h 40 m <em>from €69</em></span></li>
    <li><b>Rome</b><span>15 h 05 m <em>from €84</em></span></li>
    <li><b>Barcelona</b><span>11 h 20 m <em>from €59</em></span></li>
  </ul>
  <p class="px-hint"></p>
</div>`;

const clamp1 = v => Math.max(-1, Math.min(1, v));

// Pointer follow, the same in every Isomer demo: an exact critically damped spring per axis (stiffness 1200,
// mass 1), within 2% of a move in about 170 ms and never past it. Moves pos and vel toward target over dt seconds.
const OMEGA = Math.sqrt(1200);
function follow(pos, vel, target, dt) {
  const decay = Math.exp(-OMEGA * dt);
  for (const a of ['x', 'y']) {
    const offset = pos[a] - target[a], b = vel[a] + OMEGA * offset;
    pos[a] = target[a] + (offset + b * dt) * decay;
    vel[a] = (vel[a] - OMEGA * b * dt) * decay;
  }
}

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const page = document.createElement('main');
  page.className = 'px-screen';
  const light = new URLSearchParams(location.search).has('light');
  if (light) page.dataset.light = '';
  const palette = { ...knobs, accent: knobs.accent ?? (light ? '#E6EAEE' : '#FF7A3D') };
  page.style.setProperty('--accent', palette.accent);
  page.innerHTML = SCREEN;
  document.body.appendChild(page);
  // An example page inside a site: each of its buttons does one small, real thing, and a second press undoes it.
  for (const b of document.querySelectorAll('[data-done]')) {
    const label = b.innerHTML;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.innerHTML = on ? b.dataset.done : label; });
  }
  const head = page.querySelector('.px-head'), hint = page.querySelector('.px-hint');
  head.appendChild(canvas);

  // The canvas is the headline: size its buffer to the headline's box.
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(head.clientWidth * dpr); canvas.height = Math.round(head.clientHeight * dpr);
  };
  fit();

  if (t !== null) {
    render(t, palette);
    addEventListener('resize', () => { fit(); render(t, palette); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Target tilt in -1..1, y up: the pointer's offset from the headline's centre over half the window, the same
  // sense as the installed component (pointer right tips the right edge away).
  const target = { x: 0, y: 0 }, pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  let motion = false, attract = true;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const idleHint = coarse ? 'Drag across the page to tip it' : 'Move the pointer to tip the page';
  hint.textContent = idleHint;
  const stopAttract = () => { attract = false; };
  addEventListener('pointerdown', stopAttract);
  addEventListener('keydown', stopAttract);
  addEventListener('pointermove', e => {
    stopAttract();
    if (motion) return;
    const r = head.getBoundingClientRect();
    target.x = clamp1((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.5));
    target.y = clamp1(-(e.clientY - (r.top + r.height / 2)) / (innerHeight * 0.5));
  });
  const home = () => { if (!motion) { target.x = 0; target.y = 0; } };
  document.documentElement.addEventListener('pointerleave', home);
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') home(); });

  // Phones: the device's own tilt, 30 degrees to the full range, measured from where the phone was held when
  // motion started, so any comfortable grip is level.
  let restBeta = null;
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    stopAttract();
    if (!motion) { motion = true; hint.textContent = 'Tip your phone'; }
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
    allow.className = 'px-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    hint.replaceChildren(allow);
    allow.addEventListener('click', async () => {
      try {
        if (await DOE.requestPermission() === 'granted') { addEventListener('deviceorientation', onTilt); hint.textContent = 'Tip your phone'; }
        else hint.textContent = idleHint;
      } catch { hint.textContent = idleHint; }
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the spec's poster frame (t = 3), level, and nothing follows.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); render(3, { ...palette, tiltX: 0, tiltY: 0 }); };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      // An ellipse round level, about nine seconds a lap, eased in over the first two seconds so the page leaves
      // rest without a jump. It drives the same target the pointer does, through the same spring.
      const s = (now - t0) / 1000, ease = Math.min(1, s / 2), grow = ease * ease * (3 - 2 * ease);
      const a = s * (Math.PI * 2 / 9);
      target.x = 0.62 * Math.sin(a) * grow;
      target.y = 0.38 * Math.sin(a * 2 + 0.6) * grow;
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    render((now - t0) / 1000, { ...palette, tiltX: pos.x, tiltY: pos.y });
    raf = requestAnimationFrame(loop);
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { still(); return; }
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { if (reduce.matches) still(); else fit(); });
  addEventListener('pagehide', () => cancelAnimationFrame(raf));
  apply();
}
