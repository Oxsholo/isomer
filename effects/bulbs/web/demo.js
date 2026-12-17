// A cinema app header. The marquee word chases its bulbs; Replay restarts the clock.
// Reduced motion draws the finished frame once. Mona Sans UI is shared with the site.

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.bl-stage { position: fixed; inset: 0; display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; align-content: center; gap: 28px; padding: 24px;
  background: radial-gradient(70% 60% at 46% 40%, #17161A 0%, #0C0C0E 52%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased; }
.bl-card { position: relative; width: min(680px, calc(100vw - 48px), calc((100vh - 150px) * 1.08)); aspect-ratio: 1.08;
  border-radius: 3px; overflow: hidden; background: #1A1411;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05), 0 2px 3px rgba(0, 0, 0, 0.35), 0 26px 60px -22px rgba(0, 0, 0, 0.85), 0 60px 110px -40px rgba(0, 0, 0, 0.7); }
.bl-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
/* --hh is half the set word's height in pixels, so the lines stay clear of it as the card resizes. */
.bl-face { position: absolute; inset: 0; pointer-events: none; --hh: 30px; color: #E9D9BC; }
.bl-head { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.bl-top { position: absolute; left: 7%; right: 7%; top: 7%; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.bl-brand { display: flex; align-items: center; gap: 9px; font-size: 14px; font-weight: 640; font-stretch: 108%; letter-spacing: -0.01em; color: #EBDCC0; }
.bl-mark { width: 22px; height: 22px; color: #C9A878; flex: none; }
.bl-where { font-size: 13px; font-weight: 480; word-spacing: 0.05em; color: #A58E6C; }
.bl-times { position: absolute; left: 7%; right: 7%; top: calc(50% + var(--hh) + 22px); display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.bl-show { display: grid; gap: 2px; padding: 10px 12px; border-radius: 8px; background: rgba(233, 217, 188, 0.06); box-shadow: inset 0 0 0 1px rgba(233, 217, 188, 0.1); }
.bl-show b { font-size: 15px; font-weight: 620; font-feature-settings: 'tnum' 0; color: #EBDCC0; }
.bl-show span { font-size: 12.5px; font-weight: 440; word-spacing: 0.05em; color: #A58E6C; }
.bl-buy { position: absolute; left: 7%; right: 7%; bottom: 7%; display: flex; justify-content: space-between; align-items: center; font-size: 13px; font-weight: 480; word-spacing: 0.05em; color: #A58E6C; }
.bl-cta { font-size: 13.5px; font-weight: 600; word-spacing: 0.08em; color: #1A1411; background: #F0C98A; border-radius: 999px; padding: 9px 18px; }
.bl-bar { display: grid; place-items: center; min-height: 40px; }
.bl-replay { font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F3F1EC; background: #19191C; border: 0;
  border-radius: 12px; padding: 10px 16px 10px 14px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 180ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.bl-replay:hover { background: #222226; }
.bl-replay:focus-visible { outline: 2px solid #FF7A3D; outline-offset: 3px; }
.bl-replay svg { width: 15px; height: 15px; }
@media (max-width: 600px) {
  .bl-stage { padding: 16px; gap: 16px; overflow-y: auto; align-content: safe center; }
  .bl-card { width: min(calc(100vw - 32px), 410px); min-height: 540px; aspect-ratio: 0.64; }
  .bl-where { display: none; }
  .bl-times { grid-template-columns: 1fr; gap: 8px; top: calc(50% + var(--hh) + 20px); }
  .bl-show { grid-template-columns: auto 1fr; align-items: baseline; column-gap: 12px; padding: 8px 12px; }
  .bl-buy { bottom: 6%; gap: 12px; }
  .bl-cta { white-space: nowrap; flex: none; }
}
`;

const REPLAY = `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.5-3.5M4.5 2v2.5H7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const FACE = `
<div class="bl-face">
  <div class="bl-top"><span class="bl-brand"><svg class="bl-mark" viewBox="0 0 22 22" fill="none" aria-hidden="true"><path d="M3 7h16v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7ZM12 7v10" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-dasharray="0"/></svg>Reelhouse</span><span class="bl-where">Orchard Street · Tonight</span></div>
  <h1 class="bl-head">NOW SHOWING</h1>
  <div class="bl-times"><div class="bl-show"><b>7:15</b><span>The Last Projectionist</span></div><div class="bl-show"><b>9:40</b><span>Night Ferry</span></div><div class="bl-show"><b>11:55</b><span>Midnight Matinee</span></div></div>
  <div class="bl-buy"><span>Doors open 6:30 · Seats from $9</span><span class="bl-cta">Get tickets</span></div>
</div>`;

// The baked word's ink box in design points, and the shader's fit rule, so the set lines follow it.
const INK = { w: 496.704, h: 177.904 };
const fitOf = (w, h) => Math.max(0.05, Math.min(w * 0.88 / INK.w, h * 0.46 / INK.h));

// SETTLE: the one-shot's finishing time. POSTER: the frame reduced motion shows.
const SETTLE = 0;
const POSTER = 3;
const LEAD = 0.2;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('div');
  stage.className = 'bl-stage';
  const card = document.createElement('article');
  card.className = 'bl-card';
  card.setAttribute('aria-label', 'Reelhouse cinema on Orchard Street. Now showing tonight: The Last Projectionist at 7:15, Night Ferry at 9:40 and Midnight Matinee at 11:55. Doors open 6:30, seats from nine dollars. Get tickets.');
  canvas.setAttribute('aria-hidden', 'true');
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  const face = card.querySelector('.bl-face');
  const bar = document.createElement('div');
  bar.className = 'bl-bar';
  const replay = document.createElement('button');
  replay.className = 'bl-replay'; replay.type = 'button';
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
