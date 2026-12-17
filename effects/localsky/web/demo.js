// Local Sky demo: an alarm clock at the hour the sky shows. Hand-written, not generated; index.html
// (generated from specs/localsky.yaml) imports it when there is no ?t, or when ?demo is set.
// The scrubber at the bottom is a real range input. It sets a target hour, and the hour the sky draws
// follows it on a critically damped spring (stiffness 140, mass 1, no overshoot: time never runs past
// where you let go). The clock face shows the hour being drawn. Live, the hour also drifts on slowly, and
// once the sun is 8 degrees down the stars come out and twinkle while drift is enabled; with reduced motion
// there is no drift, no spring and no twinkle, the sky jumps to the hour you pick, and nothing runs between
// picks. The preference is re-read when it changes.
// ?t=<s>&demo renders that one frame (hour from ?knobs) with the screen and sets the title to 'ready'.
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.ls-screen, .ls-screen * { box-sizing: border-box; }
.ls-screen { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center;
  padding: clamp(56px, 11vh, 112px) 24px 28px; color: #F3F1EC; text-align: center;
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  text-shadow: 0 1px 14px rgba(7, 7, 8, 0.22);
  background: linear-gradient(to bottom, rgba(7, 7, 8, 0.52), rgba(7, 7, 8, 0.26) 32%, rgba(7, 7, 8, 0) 54%),
    linear-gradient(to top, rgba(7, 7, 8, 0.56), rgba(7, 7, 8, 0.2) 22%, rgba(7, 7, 8, 0) 36%); }
.ls-screen p, .ls-screen h1, .ls-screen dl, .ls-screen dd { margin: 0; }
.ls-date { font-size: 14px; line-height: 1.4; font-weight: 540; color: rgba(243, 241, 236, 0.88); }
.ls-time { margin-top: 6px; font-size: clamp(92px, 13vw, 176px); line-height: 1; font-weight: 250;
  letter-spacing: -0.045em; text-shadow: 0 2px 32px rgba(7, 7, 8, 0.2); }
.ls-alarm { display: flex; align-items: center; gap: 8px; margin-top: 18px; padding: 7px 14px 7px 12px; border-radius: 999px;
  background: rgba(7, 7, 8, 0.34); font-size: 15px; line-height: 1.4; font-weight: 540; text-shadow: none; }
.ls-alarm svg { width: 16px; height: 16px; flex: none; }
.ls-alarm span { font-weight: 420; color: rgba(243, 241, 236, 0.78); }
.ls-bottom { margin-top: auto; width: min(560px, 100%); }
.ls-last { font-size: 12.5px; font-weight: 520; color: rgba(243, 241, 236, 0.66); }
.ls-stats { display: grid; grid-template-columns: repeat(3, 1fr); margin-top: 12px; }
.ls-stats div { display: flex; flex-direction: column-reverse; gap: 2px; }
.ls-stats dt { font-size: 12.5px; line-height: 1.4; font-weight: 480; color: rgba(243, 241, 236, 0.74); }
.ls-stats dd { font-size: 26px; line-height: 1.15; font-weight: 400; letter-spacing: -0.03em; }
.ls-stats dd small { font-size: 14px; font-weight: 450; letter-spacing: 0; color: rgba(243, 241, 236, 0.7); }
.ls-scrub { margin-top: 30px; }
.ls-scrub label { display: flex; justify-content: space-between; font-size: 12.5px; font-weight: 520; color: rgba(243, 241, 236, 0.6); }
.ls-scrub input { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 28px; margin: 6px 0 0;
  background: transparent; cursor: pointer; --fill: 77%; }
.ls-scrub input::-webkit-slider-runnable-track { height: 3px; border-radius: 999px;
  background: linear-gradient(to right, rgba(243, 241, 236, 0.9) var(--fill), rgba(243, 241, 236, 0.22) var(--fill)); }
.ls-scrub input::-moz-range-track { height: 3px; border-radius: 999px; background: rgba(243, 241, 236, 0.22); }
.ls-scrub input::-moz-range-progress { height: 3px; border-radius: 999px; background: rgba(243, 241, 236, 0.9); }
.ls-scrub input::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; margin-top: -9.5px; border: 0;
  border-radius: 50%; background: #F3F1EC; box-shadow: 0 2px 10px rgba(7, 7, 8, 0.35); }
.ls-scrub input::-moz-range-thumb { width: 22px; height: 22px; border: 0; border-radius: 50%; background: #F3F1EC;
  box-shadow: 0 2px 10px rgba(7, 7, 8, 0.35); }
.ls-scrub input:focus-visible { outline: 2px solid rgba(243, 241, 236, 0.9); outline-offset: 4px; border-radius: 8px; }
.ls-ticks { display: flex; justify-content: space-between; margin-top: 2px; font-size: 11px; font-weight: 480;
  color: rgba(243, 241, 236, 0.42); }
@media (max-width: 520px) {
  .ls-time { font-size: 92px; }
  .ls-stats dd { font-size: 24px; }
}
`;

const SCREEN = `
<main class="ls-screen" aria-label="Alarm">
  <p class="ls-date">Wednesday, 14 October</p>
  <h1 class="ls-time" aria-live="off">18:36</h1>
  <p class="ls-alarm"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 14.5a1.6 1.6 0 0 0 1.5-1.1h-3A1.6 1.6 0 0 0 8 14.5Z"/><path d="M3.2 11.6h9.6c-.9-.8-1.4-1.9-1.4-3.1V6.6a3.4 3.4 0 0 0-6.8 0v1.9c0 1.2-.5 2.3-1.4 3.1Z"/></svg>Alarm 06:30 <span class="ls-until"></span></p>
  <section class="ls-bottom">
    <p class="ls-last">Last night</p>
    <dl class="ls-stats">
      <div><dt>Sleep score</dt><dd>86</dd></div>
      <div><dt>Asleep</dt><dd>7<small> h </small>42<small> m</small></dd></div>
      <div><dt>Bedtime</dt><dd>23:14</dd></div>
    </dl>
    <div class="ls-scrub">
      <label for="ls-hour"><span>Scrub the hour</span><span class="ls-readout"></span></label>
      <input id="ls-hour" type="range" min="0" max="24" step="0.01" value="18.6">
      <div class="ls-ticks" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
    </div>
  </section>
</main>`;

const two = n => String(n).padStart(2, '0');
// 18.6 is 18:36. Minutes are floored so the clock never shows a minute the sky has not reached.
function clock(hour) {
  const m = Math.floor(((hour % 24) + 24) % 24 * 60 + 1e-6);
  return `${two(Math.floor(m / 60) % 24)}:${two(m % 60)}`;
}
function until(hour) {
  const m = Math.round(((6.5 - hour) % 24 + 24) % 24 * 60);
  return m === 0 ? 'now' : `in ${Math.floor(m / 60)} h ${two(m % 60)} min`;
}

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const holder = document.createElement('div');
  holder.innerHTML = SCREEN;
  const screen = holder.firstElementChild;
  document.body.appendChild(screen);
  const timeEl = screen.querySelector('.ls-time');
  const untilEl = screen.querySelector('.ls-until');
  const readout = screen.querySelector('.ls-readout');
  const input = screen.querySelector('#ls-hour');

  const show = hour => {
    timeEl.textContent = clock(hour);
    untilEl.textContent = `· ${until(hour)}`;
  };
  const place = hour => {
    input.value = String(hour);
    input.style.setProperty('--fill', `${(hour / 24) * 100}%`);
    input.setAttribute('aria-valuetext', clock(hour));
    readout.textContent = clock(hour);
  };
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };

  const start = Math.min(24, Math.max(0, knobs.hour ?? 18.6));
  show(start);
  place(start);

  if (t !== null) {
    // One frame: the hour comes from the knobs, the clock is never consulted.
    await document.fonts.ready;
    render(t, { ...knobs, hour: start });
    addEventListener('resize', () => { fit(); render(t, { ...knobs, hour: start }); });
    document.title = 'ready';
    return;
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // The page advances the hour at the declared rate; the shader must not add that drift twice.
  const drift = Math.max(0, knobs.drift ?? 0);
  const DRIFT = drift / 60;
  // Critically damped spring on the hour: stiffness 140, mass 1, so omega = sqrt(140). Exact step.
  const omega = Math.sqrt(140);
  let target = start, hour = start, velocity = 0, dragging = false, dirty = true;
  let last = performance.now(), shown = NaN, raf = 0;
  const t0 = performance.now();
  // The stars start to show once the sun is 8 degrees down (the shader's own sun: 40 degrees north, equinox,
  // noon at 12.9); while they show, every frame is drawn so they can twinkle.
  const starry = h => Math.asin(0.7660444 * Math.cos((h - 12.9) * 0.2617994)) * 57.29578 < -8;
  // Redraw when the sky has moved by more than a couple of seconds of its own time, on resize, or for the stars.
  const paint = (now = t0) => {
    const twinkle = !reduce.matches && drift > 0 && starry(hour);
    if (!dirty && !twinkle && !(Math.abs(hour - shown) > 0.0005)) return;
    render(reduce.matches || drift === 0 ? 0 : (now - t0) / 1000, { ...knobs, hour, drift: 0 });
    show(hour);
    shown = hour;
    dirty = false;
  };
  // Reduced motion: the sky sits at the picked hour and only redraws when the pick or the size changes.
  const jump = () => { hour = target; velocity = 0; dirty = true; paint(); };

  input.addEventListener('input', () => {
    target = Number(input.value);
    place(target);
    dirty = true;
    if (reduce.matches) jump();
  });
  input.addEventListener('pointerdown', () => { dragging = true; });
  addEventListener('pointerup', () => { dragging = false; });
  addEventListener('resize', () => { fit(); dirty = true; if (reduce.matches) paint(); });
  fit();
  await document.fonts.ready;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!dragging && target < 24) {
      target = Math.min(24, target + DRIFT * dt);
      place(target);
    }
    const decay = Math.exp(-omega * dt);
    const offset = hour - target;
    const b = velocity + omega * offset;
    hour = target + (offset + b * dt) * decay;
    velocity = (velocity - omega * b * dt) * decay;
    if (Math.abs(hour - target) < 1e-5 && Math.abs(velocity) < 1e-4) { hour = target; velocity = 0; }
    paint(now);
    raf = requestAnimationFrame(frame);
  }
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { jump(); return; }
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  reduce.addEventListener('change', apply);
  dirty = true;
  paint();
  apply();
  document.title = 'ready';
}
