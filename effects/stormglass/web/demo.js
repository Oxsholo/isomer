// Storm Glass demo: the barometer card of a weather app over a storm glass. Hand-written, not generated; index.html
// (generated from specs/stormglass.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas fills the screen; the card is plain HTML on its own dark panel, so no text sits on the moving glass.
// Live: the reading falls over about forty seconds as a front comes in, holds, then recovers, and the crystals grow
// and settle with it. The card's number and trend line follow the same pressure the shader draws.
// Reduced motion: the poster frame (t = 8) at the knob's pressure, no clock; re-read when the preference changes.
// ?light gives the light treatment: pale liquid, grey-blue crystals.
// ?t=<s>&demo renders that one frame with the card and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');
  font-weight: 200 900; font-stretch: 75% 125%; font-display: block; }
.sg-screen, .sg-screen * { box-sizing: border-box; }
.sg-screen { position: fixed; inset: 0; overflow: auto; display: flex; flex-direction: column; align-items: center;
  padding: max(56px, 9vh) 24px 24px; font: 15px/1.6 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  color: #F3F1EC; -webkit-font-smoothing: antialiased; word-spacing: 0.05em; }
.sg-place { position: relative; isolation: isolate; text-align: center; margin-bottom: 26px; }
.sg-place:before { content: ""; position: absolute; inset: -22px -70px; z-index: -1;
  background: radial-gradient(closest-side, rgba(3, 8, 6, 0.82), rgba(3, 8, 6, 0.45) 60%, rgba(3, 8, 6, 0)); }
.sg-place p { margin: 0; color: #A6B3AD; font-size: 14px; }
.sg-place h1 { margin: 4px 0 0; font-size: 30px; font-weight: 540; font-stretch: 110%; letter-spacing: -0.032em; line-height: 1.15; }
.sg-card { width: min(372px, 100%); padding: 22px 22px 20px; border-radius: 22px; background: rgba(6, 12, 10, 0.9);
  box-shadow: inset 0 1px 0 rgba(220, 255, 236, 0.06), inset 0 0 0 1px rgba(220, 255, 236, 0.04), 0 30px 70px -30px #000;
  -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); }
.sg-head { display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: #8E9C96; }
.sg-head b { display: inline-flex; align-items: center; gap: 8px; color: var(--accent-text); font-weight: 560; }
.sg-head b i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
.sg-read { display: flex; align-items: baseline; gap: 8px; margin: 14px 0 2px; }
.sg-num { display: inline-block; min-width: 3.7ch; font-size: 64px; line-height: 1; font-weight: 300; font-stretch: 125%; letter-spacing: -0.05em; }
.sg-unit { font-size: 16px; color: #A6B3AD; }
.sg-trend { margin: 6px 0 0; font-size: 15px; color: #D7E0DB; }
.sg-trend span { color: #8E9C96; }
.sg-chart { display: block; width: 100%; height: 64px; margin: 18px 0 6px; overflow: visible; }
.sg-axis { display: flex; justify-content: space-between; font-size: 11.5px; color: #6F7A75; }
.sg-note { margin: 16px 0 0; padding-top: 16px; border-top: 1px solid rgba(220, 255, 236, 0.07); font-size: 14px; color: #A6B3AD; line-height: 1.55; }
.sg-note b { color: #F3F1EC; font-weight: 560; }
.sg-screen[data-light] { color: #141311; }
.sg-screen[data-light] .sg-place:before { background: radial-gradient(closest-side, rgba(236, 240, 241, 0.85), rgba(236, 240, 241, 0.4) 60%, rgba(236, 240, 241, 0)); }
.sg-screen[data-light] .sg-place p, .sg-screen[data-light] .sg-unit, .sg-screen[data-light] .sg-note { color: #57534E; }
.sg-screen[data-light] .sg-card { background: rgba(250, 251, 251, 0.92); box-shadow: 0 1px 0 rgba(20, 19, 17, 0.04), inset 0 0 0 1px rgba(20, 19, 17, 0.06), 0 30px 60px -36px #5B6670; }
.sg-screen[data-light] .sg-head, .sg-screen[data-light] .sg-trend span, .sg-screen[data-light] .sg-axis { color: #8B8780; }
.sg-screen[data-light] .sg-trend, .sg-screen[data-light] .sg-note b { color: #141311; }
.sg-screen[data-light] .sg-note { border-color: rgba(20, 19, 17, 0.08); }
@media (max-width: 480px) { .sg-screen { padding: 48px 20px 20px; } .sg-num { font-size: 56px; } }
`;

const SCREEN = `<header class="sg-place"><p>Weather</p><h1>Edinburgh</h1><p>11° · Wind rising from the south-west</p></header>
<section class="sg-card" aria-label="Barometer">
  <div class="sg-head"><span>Barometer</span><b><i></i><em class="sg-state" style="font-style:normal">Falling</em></b></div>
  <div class="sg-read"><span class="sg-num">1002</span><span class="sg-unit">hPa</span></div>
  <p class="sg-trend"><span class="sg-delta">−6 hPa</span> in the last three hours</p>
  <svg class="sg-chart" viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true">
    <path class="sg-area" fill="var(--accent-soft)" d=""/><path class="sg-line" fill="none" stroke="var(--accent-text)" stroke-width="1.6" vector-effect="non-scaling-stroke" d=""/>
    <circle class="sg-dot" r="3.2" fill="var(--accent-text)"/>
  </svg>
  <div class="sg-axis"><span>6 h ago</span><span>Now</span></div>
  <p class="sg-note"><b class="sg-call">Storm likely by evening.</b> <span class="sg-rest">Gusts to 70 km/h after 18:00. The glass is growing crystals.</span></p>
</section>`;

// Pressure knob 0..1 to hectopascals: 975 at 0, 1035 at 1.
const hpa = p => 975 + 60 * p;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const page = document.createElement('main');
  page.className = 'sg-screen';
  const light = new URLSearchParams(location.search).has('light');
  if (light) page.dataset.light = '';
  const palette = { ...knobs, accent: knobs.accent ?? (light ? '#E8ECEE' : '#3FA37C') };
  page.style.setProperty('--accent-text', light ? '#3E5566' : '#7FD6AE');
  page.style.setProperty('--accent-soft', light ? 'rgba(62, 85, 102, 0.12)' : 'rgba(127, 214, 174, 0.14)');
  page.innerHTML = SCREEN;
  document.body.appendChild(page);
  const $ = sel => page.querySelector(sel);
  const num = $('.sg-num'), delta = $('.sg-delta'), state = $('.sg-state'), call = $('.sg-call'), rest = $('.sg-rest');
  const line = $('.sg-line'), area = $('.sg-area'), dot = $('.sg-dot');

  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  };
  fit();

  // The card shows the pressure the glass is drawing, and the six hours that led to it: a history that ends at the
  // current reading, falling into a low pressure and flatter in fair weather.
  let shown = '';
  const card = (p, rising = p >= 0.6) => {
    const now = hpa(p), fall = 3 + 9 * (1 - p), climb = 2 + 3 * p;
    const key = `${now.toFixed(0)}|${fall.toFixed(0)}|${rising}`;
    if (key === shown) return;
    shown = key;
    num.textContent = now.toFixed(0);
    delta.textContent = rising ? `+${(climb * 0.55).toFixed(0)} hPa` : `−${(fall * 0.55).toFixed(0)} hPa`;
    state.textContent = rising ? 'Rising' : 'Falling';
    call.textContent = rising ? (p < 0.35 ? 'Clearing after the storm.' : 'Settled and fair.')
      : p < 0.25 ? 'Storm likely by evening.' : 'Unsettled, rain on the way.';
    rest.textContent = rising ? 'Winds easing overnight. The crystals are settling.' : 'Gusts to 70 km/h after 18:00. The glass is growing crystals.';
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, ease = u * u * (3 - 2 * u);
      const v = rising ? now - climb * (1 - ease) : now + fall * (1 - ease);
      pts.push([u * 300, v]);
    }
    const lo = Math.min(...pts.map(q => q[1])) - 1.5, hi = Math.max(...pts.map(q => q[1])) + 1.5;
    const y = v => 58 - (v - lo) / (hi - lo) * 52;
    const d = pts.map(([x, v], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y(v).toFixed(1)}`).join('');
    line.setAttribute('d', d);
    area.setAttribute('d', `${d}L300 64L0 64Z`);
    dot.setAttribute('cx', '300'); dot.setAttribute('cy', y(now).toFixed(1));
  };

  if (t !== null) {
    const p = palette.pressure ?? 0.3;
    card(p);
    render(t, palette);
    addEventListener('resize', () => { fit(); render(t, palette); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // The front: from fair (0.62, 1012 hPa) down to a storm low (0.12, 982 hPa) over 40 s, a 10 s hold, then back up
  // over 25 s, eased at both ends so the glass never jerks. One cycle is 75 s.
  const front = s => {
    const c = s % 75, ease = u => u * u * (3 - 2 * u);
    if (c < 40) return 0.62 - 0.5 * ease(c / 40);
    if (c < 50) return 0.12;
    return 0.12 + 0.5 * ease((c - 50) / 25);
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); const p = palette.pressure ?? 0.3; card(p); render(8, { ...palette, pressure: p }); };
  const t0 = performance.now();
  let raf = 0;
  const loop = now => {
    const s = (now - t0) / 1000, p = front(s);
    card(p, s % 75 >= 50);
    render(s, { ...palette, pressure: p });
    raf = requestAnimationFrame(loop);
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { still(); return; }
    raf = requestAnimationFrame(loop);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { fit(); if (reduce.matches) still(); });
  addEventListener('pagehide', () => cancelAnimationFrame(raf));
  apply();
}
