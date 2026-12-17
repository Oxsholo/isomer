// Contour demo: a trail app header on a slowly evolving survey map.
// The shared Mona Sans is the only face. Save toggles a saved route; Relief switches hill shading.
// There is no pointer parallax. Reduced motion and a stopped drift draw the finished poster, t=6.
// ?t=<seconds>&demo freezes the page at that frame for captures.
const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.ct-page { position: fixed; inset: 0; box-sizing: border-box; display: flex; flex-direction: column; isolation: isolate;
  padding: max(24px, env(safe-area-inset-top)) clamp(24px, 5vw, 64px) max(24px, env(safe-area-inset-bottom));
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: var(--ct-ink);
  -webkit-font-smoothing: antialiased; pointer-events: none; word-spacing: 0.05em; }
.ct-page::before { content: ''; position: absolute; inset: 0 0 auto; height: 55%; z-index: -1;
  background: linear-gradient(180deg, var(--ct-paper), color-mix(in srgb, var(--ct-paper) 94%, transparent) 42%, transparent); }
.ct-bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.ct-brand { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 600; }
.ct-brand svg { width: 24px; height: 24px; }
.ct-button { pointer-events: auto; display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 40px;
  padding: 8px 12px; border: 0; border-radius: 10px; font: inherit; font-size: 13px; font-weight: 550; word-spacing: 0.1em;
  color: var(--ct-ink); background: color-mix(in srgb, var(--ct-paper) 90%, transparent); cursor: pointer;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ct-ink) 18%, transparent);
  transition: background 120ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.ct-button:hover { background: var(--ct-paper); }
.ct-button:focus-visible { outline: 2px solid var(--ct-ink); outline-offset: 4px; }
.ct-button svg { width: 16px; height: 16px; }
.ct-save[aria-pressed='true'] svg { fill: currentColor; }
.ct-head { margin-top: clamp(32px, 6vh, 64px); max-width: 600px; }
.ct-eyebrow { margin: 0 0 12px; font-size: 13px; font-weight: 500; opacity: 0.74; }
.ct-title { margin: 0; max-width: 11ch; font-size: clamp(44px, 6vw, 76px); font-weight: 570; font-stretch: 114%;
  line-height: 0.98; letter-spacing: -0.04em; }
.ct-title span { white-space: nowrap; }
.ct-stats { display: flex; flex-wrap: wrap; gap: 8px 20px; margin: 20px 0 0; font-size: 15px; font-weight: 500; }
.ct-gain { display: inline-flex; align-items: center; gap: 6px; }
.ct-gain svg { width: 16px; height: 16px; }
.ct-space { flex: 1; min-height: 64px; }
.ct-footer { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; }
.ct-note { max-width: 340px; padding: 20px 24px; border-radius: 20px; background: color-mix(in srgb, var(--ct-paper) 95%, transparent); }
.ct-note h2 { margin: 0 0 8px; font-size: 15px; font-weight: 600; }
.ct-note p { margin: 0; font-size: 15px; line-height: 1.6; opacity: 0.85; }
.ct-tools { display: flex; align-items: center; gap: 16px; flex: none; }
.ct-north { display: grid; justify-items: center; gap: 4px; font-size: 13px; font-weight: 550; }
.ct-north svg { width: 18px; height: 26px; }
.ct-key { display: flex; align-items: center; gap: 8px; margin-top: 16px; font-size: 13px; opacity: 0.72; }
.ct-key svg { width: 28px; height: 10px; }
@media (max-width: 560px) {
  .ct-footer { flex-direction: column-reverse; align-items: stretch; gap: 20px; }
  .ct-tools { justify-content: space-between; }
  .ct-note { max-width: none; }
  .ct-title { font-size: 50px; }
}
@media (max-height: 640px) {
  .ct-head { margin-top: 24px; }
  .ct-title { font-size: 44px; max-width: none; }
  .ct-space { min-height: 24px; }
  .ct-note { padding: 16px 20px; }
}
`;

const BOOKMARK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v16l-6-4-6 4z"/></svg>';
const RIDGE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="m2 19 7-12 4 7 3-5 6 10zM6 19l4-7 4 7"/></svg>';
const PAGE = `
<header class="ct-bar">
  <span class="ct-brand">${RIDGE}Fieldwork</span>
  <button class="ct-button ct-save" type="button" aria-pressed="false">${BOOKMARK}<span>Save route</span></button>
</header>
<section class="ct-head" aria-label="Trail">
  <p class="ct-eyebrow">On foot · Circular trail</p>
  <h1 class="ct-title"><span>Ridge loop,</span> <span>14 km</span></h1>
  <p class="ct-stats"><span class="ct-gain">${RIDGE}680 m ascent</span><span>4 h 30 min</span><span>Moderate</span></p>
</section>
<div class="ct-space"></div>
<footer class="ct-footer">
  <article class="ct-note">
    <h2>A day on the ridge</h2>
    <p>Follow the western ridge to the saddle, then return through the beech woods.</p>
    <div class="ct-key"><svg viewBox="0 0 28 10" fill="none" stroke="currentColor" aria-hidden="true"><path d="M0 2h28" stroke-width="0.8"/><path d="M0 8h28" stroke-width="1.6"/></svg><span class="ct-interval"></span></div>
  </article>
  <div class="ct-tools">
    <span class="ct-north" aria-label="North">N<svg viewBox="0 0 18 26" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="m9 1 7 23-7-5-7 5z"/><path d="M9 1v18"/></svg></span>
    <button class="ct-button ct-relief" type="button" aria-pressed="true">${RIDGE}<span>Relief on</span></button>
  </div>
</footer>`;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const page = document.createElement('main');
  page.className = 'ct-page';
  page.style.setProperty('--ct-paper', knobs.paper ?? '#F2ECDD');
  page.style.setProperty('--ct-ink', knobs.line ?? '#69684F');
  page.innerHTML = PAGE;
  document.body.appendChild(page);
  document.documentElement.style.background = knobs.paper ?? '#F2ECDD';
  document.body.style.background = knobs.paper ?? '#F2ECDD';
  canvas.style.background = knobs.paper ?? '#F2ECDD';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'A topographic map with shaded hills, continuous contour lines and spot heights in metres');
  page.querySelector('.ct-interval').textContent = `Contours every ${knobs.interval ?? 25} m`;

  const save = page.querySelector('.ct-save');
  const onSave = () => {
    const saved = save.getAttribute('aria-pressed') !== 'true';
    save.setAttribute('aria-pressed', String(saved));
    save.querySelector('span').textContent = saved ? 'Route saved' : 'Save route';
  };
  save.addEventListener('click', onSave);

  const relief = page.querySelector('.ct-relief');
  const shade = knobs.hillShade ?? 0.35;
  let shaded = shade > 0;
  const labelRelief = () => {
    relief.setAttribute('aria-pressed', String(shaded));
    relief.querySelector('span').textContent = shaded ? 'Relief on' : 'Relief off';
  };
  labelRelief();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const moving = () => t === null && !reduce.matches && (knobs.driftSpeed ?? 0.35) !== 0 && !document.hidden;
  let time = t ?? 6, last = performance.now(), raf = 0;
  const draw = () => render(time, { ...knobs, hillShade: shaded ? (shade || 0.35) : 0 });
  const fit = () => {
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  const frame = now => {
    // A queued frame can observe the new media preference before its change event is delivered.
    // It must draw the poster itself instead of leaving the last live frame on screen.
    if (!moving()) { apply(); return; }
    time += Math.min((now - last) / 1000, 0.1);
    last = now;
    draw();
    if (moving()) raf = requestAnimationFrame(frame);
  };
  const apply = () => {
    cancelAnimationFrame(raf);
    if (t !== null) time = t;
    else if (reduce.matches || (knobs.driftSpeed ?? 0.35) === 0) time = 6;
    draw();
    last = performance.now();
    if (moving()) raf = requestAnimationFrame(frame);
  };
  const onRelief = () => { shaded = !shaded; labelRelief(); draw(); };
  const resize = () => { fit(); draw(); };
  relief.addEventListener('click', onRelief);
  reduce.addEventListener('change', apply);
  document.addEventListener('visibilitychange', apply);
  addEventListener('resize', resize);
  addEventListener('pagehide', () => {
    cancelAnimationFrame(raf);
    reduce.removeEventListener('change', apply);
    document.removeEventListener('visibilitychange', apply);
    removeEventListener('resize', resize);
    save.removeEventListener('click', onSave);
    relief.removeEventListener('click', onRelief);
    render.dispose?.();
  }, { once: true });
  fit();
  apply();
  await document.fonts.ready;
  document.title = 'ready';
}
