// A tea brand hero. The headline lets go of its top edge as smoke; Replay restarts the smoke.
// Reduced motion draws the finished frame once. Mona Sans UI is shared with the site.

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.vp-stage { position: fixed; inset: 0; display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; align-content: center; gap: 28px; padding: 24px;
  background: radial-gradient(70% 60% at 46% 40%, #17161A 0%, #0C0C0E 52%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased; }
.vp-card { position: relative; width: min(660px, calc(100vw - 48px), calc((100vh - 150px) * 1.0)); aspect-ratio: 1.0;
  border-radius: 3px; overflow: hidden; background: #0E0D0C;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05), 0 2px 3px rgba(0, 0, 0, 0.35), 0 26px 60px -22px rgba(0, 0, 0, 0.85), 0 60px 110px -40px rgba(0, 0, 0, 0.7); }
.vp-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
/* --hh is half the set word's height in pixels, so the lines stay clear of it as the card resizes. */
.vp-face { position: absolute; inset: 0; pointer-events: none; --hh: 30px; color: #E8E1D3; }
.vp-head { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.vp-top { position: absolute; left: 7%; right: 7%; top: 7%; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.vp-brand { display: flex; align-items: center; gap: 9px; font-size: 14px; font-weight: 640; font-stretch: 108%; letter-spacing: -0.01em; color: #E8E1D3; }
.vp-mark { width: 22px; height: 22px; color: #A9A093; flex: none; }
.vp-nav { display: flex; gap: 22px; font-size: 13px; font-weight: 480; word-spacing: 0.05em; color: #9A9183; }
.vp-kick { position: absolute; left: 7%; top: 22%; font-size: 12.5px; font-weight: 560; letter-spacing: 0.14em; text-transform: uppercase; color: #8F8678; }
.vp-note { position: absolute; left: 0; right: 0; top: calc(62% + var(--hh) + 22px); margin: 0 auto; max-width: 22em; padding: 0 9%; text-align: center; font-size: 15px; line-height: 1.7; font-weight: 420; word-spacing: 0.05em; color: #B9B0A1; text-wrap: balance; }
.vp-buy { position: absolute; left: 7%; right: 7%; bottom: 7%; display: flex; justify-content: space-between; align-items: center; font-size: 13px; font-weight: 480; word-spacing: 0.05em; color: #8F8678; }
.vp-buy b { font-weight: 620; color: #E8E1D3; }
.vp-cta { font-size: 13.5px; font-weight: 600; word-spacing: 0.08em; color: #0E0D0C; background: #E8E1D3; border-radius: 999px; padding: 9px 18px; }
.vp-bar { display: grid; place-items: center; min-height: 40px; }
.vp-replay { font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F3F1EC; background: #19191C; border: 0;
  border-radius: 12px; padding: 10px 16px 10px 14px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 180ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.vp-replay:hover { background: #222226; }
.vp-replay:focus-visible { outline: 2px solid #FF7A3D; outline-offset: 3px; }
.vp-replay svg { width: 15px; height: 15px; }
@media (max-width: 600px) {
  .vp-card { width: min(calc(100vw - 32px), calc((100vh - 150px) * 0.8)); aspect-ratio: 0.8; }
  .vp-nav { display: none; }
  .vp-kick { top: 17%; }
  .vp-note { font-size: 14px; padding: 0 8%; top: calc(62% + var(--hh) + 26px); }
  .vp-buy { bottom: 6%; }
}
`;

const REPLAY = `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.5-3.5M4.5 2v2.5H7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const FACE = `
<div class="vp-face">
  <div class="vp-top"><span class="vp-brand"><svg class="vp-mark" viewBox="0 0 22 22" fill="none" aria-hidden="true"><path d="M4 10h11v3.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 4 13.5V10ZM15 11h1.500a2 2 0 0 1 0 4H15M8 3c-1 1.500 1 2.500 0 4M12 3c-1 1.500 1 2.500 0 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Kettle &amp; Leaf</span><span class="vp-nav"><span>Teas</span><span>Gift sets</span><span>Journal</span></span></div>
  <div class="vp-kick">Small batch · Autumn roast</div>
  <h1 class="vp-head">Smoked oolong</h1>
  <p class="vp-note">Roasted over cherry wood. Wet stone, dried plum and a long, quiet finish.</p>
  <div class="vp-buy"><span><b>$24</b> · 50 g tin</span><span class="vp-cta">Add to basket</span></div>
</div>`;

// The baked word's ink box in design points, and the shader's fit rule, so the set lines follow it.
const INK = { w: 715.4953, h: 87.84 };
const fitOf = (w, h) => Math.max(0.05, Math.min(w * 0.84 / INK.w, h * 0.3 / INK.h));

// SETTLE: the one-shot's finishing time. POSTER: the frame reduced motion shows.
const SETTLE = 0;
const POSTER = 5;
const LEAD = 0.2;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('div');
  stage.className = 'vp-stage';
  const card = document.createElement('article');
  card.className = 'vp-card';
  card.setAttribute('aria-label', 'Kettle and Leaf, small batch autumn roast. Smoked oolong, roasted over cherry wood. Fifty gram tin, twenty four dollars. Add to basket.');
  canvas.setAttribute('aria-hidden', 'true');
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  const face = card.querySelector('.vp-face');
  const bar = document.createElement('div');
  bar.className = 'vp-bar';
  const replay = document.createElement('button');
  replay.className = 'vp-replay'; replay.type = 'button';
  replay.innerHTML = `${REPLAY}Replay`;
  bar.appendChild(replay);
  stage.append(card, bar);
  document.body.appendChild(stage);

  // The canvas is the card: size its buffer to the card's layout box, and place the set lines round the word.
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(card.offsetWidth * dpr); canvas.height = Math.round(card.offsetHeight * dpr);
    face.style.setProperty('--hh', (fitOf(card.offsetWidth, card.offsetHeight) * INK.h / 2).toFixed(2) + 'px');
  };
  fit();

  if (t !== null) {
    render(t, knobs);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Runs without end; Replay restarts the clock. Reduced motion shows the poster frame once and hides Replay.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let t0 = performance.now(), raf = 0, now = 0;
  window.__isomer.render = (time, values = knobs) => {
    cancelAnimationFrame(raf); raf = 0; now = time; render(time, values); return true;
  };
  const frame = ms => {
    now = Math.max(0, (ms - t0) / 1000 - LEAD);
    render(now, knobs);
    raf = requestAnimationFrame(frame);
  };
  const play = () => { cancelAnimationFrame(raf); t0 = performance.now(); raf = requestAnimationFrame(frame); };
  const still = () => { cancelAnimationFrame(raf); raf = 0; now = POSTER; render(POSTER, knobs); };
  const apply = () => {
    bar.style.visibility = reduce.matches ? 'hidden' : '';
    if (reduce.matches) still(); else play();
  };
  replay.addEventListener('click', () => { if (!reduce.matches) play(); });
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { fit(); if (!raf) render(now, knobs); });
  apply();
}
