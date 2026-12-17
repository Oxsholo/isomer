// Aurora demo: a flight tracker arrival card, white type on the sky. Hand-written, not generated; index.html
// (generated from specs/aurora.yaml) imports it when there is no ?t, or when ?demo is set.
// The type sits in the dark lower third, over a scrim, so it never crosses a moving curtain.
// Live: the clock runs. Reduced motion: the poster frame (t=8), no clock; the preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the card and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.au-stage, .au-stage * { box-sizing: border-box; }
.au-stage { position: fixed; inset: 0; display: flex; flex-direction: column; justify-content: flex-end; align-items: center;
  padding: 24px 24px calc(env(safe-area-inset-bottom, 0px) + 28px); color: #F3F1EC; font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  font-weight: 420; line-height: 1.5; word-spacing: 0.05em; -webkit-font-smoothing: antialiased; }
.au-stage::before { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: min(58%, 520px); pointer-events: none;
  background: linear-gradient(0deg, rgba(2, 4, 6, 0.9) 0%, rgba(2, 4, 6, 0.72) 48%, rgba(2, 4, 6, 0) 100%); }
.au-stage[data-ink] { color: #101A1C; }
.au-stage[data-ink]::before { background: linear-gradient(0deg, rgba(222, 230, 238, 0.92) 0%, rgba(222, 230, 238, 0.72) 48%, rgba(222, 230, 238, 0) 100%); }
.au-card { position: relative; width: min(440px, 100%); }
.au-card h1, .au-card p, .au-card dl, .au-card dd { margin: 0; }
.au-eyebrow { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 520; opacity: 0.7; }
.au-eyebrow i { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 10px var(--accent); }
.au-title { margin-top: 12px !important; font-size: 40px; line-height: 0.99; font-weight: 560; font-stretch: 112%; letter-spacing: -0.04em; }
.au-sub { margin-top: 12px !important; font-size: 15px; opacity: 0.68; }
.au-route { margin: 26px 0 0; display: grid; grid-template-columns: auto 1fr auto; align-items: center; column-gap: 14px; }
.au-code { font-size: 20px; font-weight: 580; letter-spacing: -0.02em; }
.au-line { position: relative; height: 1px; background: rgba(243, 241, 236, 0.22); }
.au-stage[data-ink] .au-line { background: rgba(16, 26, 28, 0.25); }
.au-line b { position: absolute; left: 0; top: 0; height: 1px; width: 91%; background: var(--accent); }
.au-line svg { position: absolute; left: 91%; top: 50%; width: 17px; height: 17px; transform: translate(-50%, -50%) rotate(90deg); color: var(--accent); }
.au-times { grid-column: 1 / -1; display: flex; justify-content: space-between; margin-top: 4px; font-size: 12.5px; opacity: 0.58; }
.au-facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 22px; padding-top: 18px; border-top: 1px solid rgba(243, 241, 236, 0.12); }
.au-stage[data-ink] .au-facts { border-color: rgba(16, 26, 28, 0.14); }
.au-facts dt { font-size: 12px; opacity: 0.5; margin-bottom: 3px; }
.au-facts dd { font-size: 15px; font-weight: 550; }
.au-btn { display: block; width: 100%; height: 50px; margin-top: 22px; border: 0; border-radius: 16px; background: #F3F1EC; color: #0A0A0B;
  font: inherit; font-size: 15.5px; font-weight: 600; word-spacing: 0.1em; cursor: pointer; transition: transform 160ms cubic-bezier(.2, .8, .2, 1), background 180ms cubic-bezier(.2, .8, .2, 1); }
.au-stage[data-ink] .au-btn { background: #101A1C; color: #F3F1EC; }
.au-btn:hover { transform: translateY(-1px); }
.au-btn:active { transform: translateY(1px) scale(0.99); }
.au-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; }
@media (max-width: 480px) { .au-stage { padding: 20px 20px calc(env(safe-area-inset-bottom, 0px) + 24px); } .au-title { font-size: 36px; } }
@media (max-height: 640px) { .au-sub, .au-route { display: none; } }
`;

const PLANE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>';

const CARD = `
<article class="au-card" aria-label="Flight arrival">
  <p class="au-eyebrow"><i></i>SK 4412 · Oslo to Tromsø · In the air</p>
  <h1 class="au-title">Tromsø, landing in 20 minutes</h1>
  <p class="au-sub">On time. Descending through 14,000 ft.</p>
  <div class="au-route">
    <span class="au-code">OSL</span><span class="au-line"><b></b>${PLANE}</span><span class="au-code">TOS</span>
    <span class="au-times"><span>Left 21:05</span><span>Lands 23:48</span></span>
  </div>
  <dl class="au-facts">
    <div><dt>Belt</dt><dd>Belt 2</dd></div>
    <div><dt>On the ground</dt><dd>−6 °C, clear</dd></div>
    <div><dt>Aurora tonight</dt><dd>Kp 4, active</dd></div>
  </dl>
  <button class="au-btn" type="button" data-done="Arrival shared">Share my arrival</button>
</article>`;

const POSTER_T = 8;

// Dark accents are the light treatment (see the spec): the page flips its type to ink so it still reads.
function inked(hex) {
  const n = parseInt((hex || '#7CF2B4').slice(1), 16);
  const lum = 0.2126 * (n >> 16 & 255) / 255 + 0.7152 * (n >> 8 & 255) / 255 + 0.0722 * (n & 255) / 255;
  return lum < 0.43;
}

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('div');
  stage.className = 'au-stage';
  const accent = knobs.accent ?? '#7CF2B4';
  stage.style.setProperty('--accent', accent);
  if (inked(accent)) stage.dataset.ink = '';
  stage.innerHTML = CARD;
  document.body.appendChild(stage);
  // An example page inside a site: each of its buttons does one small, real thing, and a second press undoes it.
  for (const b of document.querySelectorAll('[data-done]')) {
    const label = b.innerHTML;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.innerHTML = on ? b.dataset.done : label; });
  }

  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  };
  fit();

  if (t !== null) {
    render(t, knobs);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Reduced motion: the poster frame, no clock. Re-read whenever the preference changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const t0 = performance.now();
  let raf = 0;
  const loop = now => { render((now - t0) / 1000, knobs); raf = requestAnimationFrame(loop); };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { fit(); render(POSTER_T, knobs); return; }
    loop(performance.now());
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { fit(); if (reduce.matches) render(POSTER_T, knobs); });
  apply();
}
