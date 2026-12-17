// Rain Pane demo: a weather app's current conditions over the effect. Hand-written, not generated; index.html
// (generated from specs/rainpane.yaml) imports it when there is no ?t, or when ?demo is set.
// Live: gravity is a spring with mass. On a desktop the pointer nudges it sideways; on a phone the real
// tilt drives it (after a permission tap where the browser asks for one), so turning the phone sideways
// sends the runs toward the new floor.
// ?t=<s>&demo renders that one frame with the page and sets the title to 'ready' (for screenshots).
// Reduced motion: the poster frame, still, and nothing follows; the preference is re-read when it changes.
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const POSTER = 6;

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.rp-app, .rp-app * { box-sizing: border-box; }
.rp-app { position: fixed; inset: 0; display: flex; flex-direction: column; justify-content: space-between;
  padding: calc(env(safe-area-inset-top, 0px) + 60px) 24px calc(env(safe-area-inset-bottom, 0px) + 24px);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; pointer-events: none; }
.rp-app::before { content: ''; position: absolute; inset: 0 0 auto; height: 58%; pointer-events: none;
  background: linear-gradient(180deg, rgba(4, 6, 8, 0.62), rgba(4, 6, 8, 0.32) 50%, rgba(4, 6, 8, 0)); }
.rp-app > * { position: relative; }
.rp-app p, .rp-app h1, .rp-app ol { margin: 0; }
.rp-place { display: flex; align-items: center; gap: 7px; font-size: 17px; font-weight: 560; letter-spacing: -0.01em; }
.rp-place svg { width: 15px; height: 15px; color: var(--accent); }
.rp-when { margin-top: 3px; font-size: 13.5px; color: rgba(243, 241, 236, 0.56); }
.rp-temp { margin: 20px 0 0 -6px; font-size: 132px; line-height: 0.86; font-weight: 180; letter-spacing: -0.06em; }
.rp-temp span { font-weight: 160; color: rgba(243, 241, 236, 0.5); }
.rp-cond { margin-top: 14px; font-size: 21px; font-weight: 520; letter-spacing: -0.015em; }
.rp-range { margin-top: 4px; font-size: 14.5px; color: rgba(243, 241, 236, 0.6); word-spacing: 0.04em; }
.rp-card { width: min(520px, 100%); padding: 18px 18px 16px; border-radius: 22px; pointer-events: auto;
  background: linear-gradient(180deg, rgba(14, 17, 21, 0.66), rgba(8, 10, 13, 0.76));
  -webkit-backdrop-filter: blur(22px) saturate(1.25); backdrop-filter: blur(22px) saturate(1.25);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07), inset 0 0 0 1px rgba(255, 255, 255, 0.04), 0 30px 60px -30px rgba(0, 0, 0, 0.8); }
.rp-note { display: flex; align-items: center; gap: 9px; padding: 0 2px 14px; font-size: 14px; color: rgba(243, 241, 236, 0.78);
  border-bottom: 1px solid rgba(255, 255, 255, 0.07); }
.rp-note i { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 10px var(--accent); }
.rp-hours { list-style: none; padding: 14px 0 0; display: grid; grid-template-columns: repeat(6, 1fr); text-align: center; }
.rp-hours li { display: flex; flex-direction: column; align-items: center; gap: 9px; font-size: 13px; color: rgba(243, 241, 236, 0.58); }
.rp-hours li:first-child { color: #F3F1EC; font-weight: 600; }
.rp-hours svg { width: 24px; height: 24px; color: rgba(243, 241, 236, 0.86); }
.rp-hours b { font-size: 17px; font-weight: 520; color: #F3F1EC; letter-spacing: -0.01em; }
.rp-hours em { font-style: normal; font-size: 12px; font-weight: 560; color: var(--accent); min-height: 15px; }
.rp-tilt { position: absolute; top: calc(env(safe-area-inset-top, 0px) + 58px); right: 20px; pointer-events: auto;
  display: inline-flex; align-items: center; gap: 7px; height: 32px; padding: 0 13px 0 11px; border: 0; border-radius: 999px;
  font: inherit; font-size: 13px; font-weight: 560; color: #F3F1EC; cursor: pointer;
  background: rgba(14, 17, 21, 0.6); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1);
  -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.rp-tilt:hover { background: rgba(24, 28, 33, 0.7); }
.rp-tilt svg { width: 15px; height: 15px; color: var(--accent); }
.rp-tilt[hidden] { display: none; }
@media (min-width: 900px) {
  .rp-app { padding: 72px 80px 64px; }
  .rp-app::before { height: 70%; width: 62%; background: radial-gradient(120% 100% at 0% 0%, rgba(4, 6, 8, 0.66), rgba(4, 6, 8, 0.3) 45%, rgba(4, 6, 8, 0) 75%); }
  .rp-place { font-size: 19px; }
  .rp-temp { font-size: 176px; }
  .rp-cond { font-size: 24px; }
  .rp-range { font-size: 15.5px; }
}
@media (max-height: 700px) { .rp-app { padding-top: 36px; } .rp-temp { font-size: 104px; margin-top: 12px; } }
`;

const RAIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 15.5h9.5a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 6.4 9 3.3 3.3 0 0 0 7 15.5Z"/><path d="M9 18.5 8.2 20.5M12.5 18.5l-.8 2M16 18.5l-.8 2"/></svg>';
const CLOUD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18h9.5a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 6.4 11.5 3.3 3.3 0 0 0 7 18Z"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 4.5a6.5 6.5 0 1 0 4 11.6A7.5 7.5 0 0 1 15.5 4.5Z"/></svg>';
const PIN = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5a7 7 0 0 0-7 7c0 5 7 12 7 12s7-7 7-12a7 7 0 0 0-7-7Zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z"/></svg>';
const TILT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2.5" transform="rotate(-18 12 12)"/><path d="M3 8a10 10 0 0 0 1 8M21 16a10 10 0 0 0-1-8"/></svg>';

const HOURS = [['Now', RAIN, '11°', '80%'], ['21', RAIN, '11°', '70%'], ['22', RAIN, '10°', '45%'], ['23', CLOUD, '9°', '20%'], ['00', MOON, '8°', ''], ['01', MOON, '8°', '']];

const PAGE = `
<header>
  <p class="rp-place">${PIN}Amsterdam</p>
  <p class="rp-when">Tuesday evening, 20:42</p>
  <h1 class="rp-temp" aria-label="11 degrees">11<span>°</span></h1>
  <p class="rp-cond">Light rain</p>
  <p class="rp-range">H 13°&nbsp; L 8°&nbsp; · &nbsp;Feels like 9°</p>
</header>
<button class="rp-tilt" type="button" hidden>${TILT}Tilt to steer the rain</button>
<section class="rp-card" aria-label="Next hours">
  <p class="rp-note"><i aria-hidden="true"></i>Rain eases after 22:00. Dry by midnight.</p>
  <ol class="rp-hours">${HOURS.map(([h, icon, temp, p]) => `<li><span>${h}</span>${icon}<b>${temp}</b><em>${p}</em></li>`).join('')}</ol>
</section>`;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const app = document.createElement('main');
  app.className = 'rp-app';
  app.style.setProperty('--accent', knobs.light ?? '#FF8A4C');
  app.innerHTML = PAGE;
  document.body.appendChild(app);
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  };
  const ready = async () => { await document.fonts.load('180 132px "Mona Sans"'); await document.fonts.ready; document.title = 'ready'; };

  // One frame for screenshots: the page over the frame at t, gravity from the knobs.
  if (t !== null) {
    render(t, knobs);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await ready();
    return;
  }

  // Target gravity along the glass, screen axes, y up. Upright is (0, -1).
  const rest = { x: knobs.tiltX ?? 0, y: knobs.tiltY ?? -1 };
  const target = { ...rest };
  let tilting = false;
  addEventListener('pointermove', e => {
    if (tilting || e.pointerType === 'touch') return;
    // The pointer only nudges: about 30 degrees at the window's edge.
    target.x = rest.x + (e.clientX / innerWidth - 0.5) * 1.1;
    target.y = rest.y;
  });
  document.documentElement.addEventListener('pointerleave', () => { if (!tilting) Object.assign(target, rest); });
  // Gravity in the device frame from beta and gamma, turned into the page's frame by the screen angle.
  const onTilt = e => {
    if (e.beta == null || e.gamma == null) return;
    tilting = true;
    const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
    const dx = Math.cos(b) * Math.sin(g), dy = -Math.sin(b);
    const a = ((screen.orientation && screen.orientation.angle) || 0) * Math.PI / 180;
    target.x = dx * Math.cos(a) - dy * Math.sin(a);
    target.y = dx * Math.sin(a) + dy * Math.cos(a);
  };
  const needsAsk = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
  if (needsAsk) {
    const button = app.querySelector('.rp-tilt');
    button.hidden = false;
    button.addEventListener('click', async () => {
      try {
        if (await DeviceOrientationEvent.requestPermission() === 'granted') addEventListener('deviceorientation', onTilt);
      } catch { /* the browser said no; the pointer still works */ }
      button.hidden = true;
    });
  } else {
    addEventListener('deviceorientation', onTilt);
  }

  // Gravity is a spring with mass (stiffness 40, damping ratio 0.9, mass 1), integrated in small fixed steps:
  // a nudge settles in about half a second, like water deciding which way to go. This is deliberately heavier
  // than the shared 170 ms pointer follow the other demos use: it is the water's response to gravity, a material
  // choice, not a pointer convention.
  const k = 40, c = 2 * 0.9 * Math.sqrt(k);
  const pos = { ...target }, vel = { x: 0, y: 0 };

  // Reduced motion: the poster frame, still. Nothing follows the pointer or the tilt. Re-read whenever the
  // preference changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); render(POSTER, knobs); };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    while (dt > 0) {
      const h = Math.min(dt, 1 / 240); dt -= h;
      for (const a of ['x', 'y']) { vel[a] += (k * (target[a] - pos[a]) - c * vel[a]) * h; pos[a] += vel[a] * h; }
    }
    render(POSTER + (now - t0) / 1000, { ...knobs, tiltX: pos.x, tiltY: pos.y });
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
  await ready();
  apply();
}
