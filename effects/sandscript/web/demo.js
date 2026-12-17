// A travel app postcard. Atlas greeting written in wet sand; Replay ends the attract loop.
// Reduced motion draws the finished frame once. Mona Sans UI is shared with the site.

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.ss-stage { position: fixed; inset: 0; display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; align-content: center; gap: 28px; padding: 24px;
  background: radial-gradient(70% 60% at 46% 40%, #17161A 0%, #0C0C0E 52%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased; }
.ss-card { position: relative; width: min(680px, calc(100vw - 48px), calc((100vh - 150px) * 1.4)); aspect-ratio: 1.4;
  border-radius: 3px; overflow: hidden; background: #C9AC7C;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05), 0 2px 3px rgba(0, 0, 0, 0.35), 0 26px 60px -22px rgba(0, 0, 0, 0.85), 0 60px 110px -40px rgba(0, 0, 0, 0.7); }
.ss-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
/* --hh is half the set word's height in pixels, so the lines stay clear of it as the card resizes. */
.ss-face { position: absolute; inset: 0; pointer-events: none; --hh: 30px; color: #3A2D1E; }
.ss-head { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.ss-top { position: absolute; left: 7%; right: 7%; top: 8%; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ss-brand { display: flex; align-items: center; gap: 9px; font-size: 14px; font-weight: 640; font-stretch: 108%; letter-spacing: -0.01em; color: #3A2D1E; }
.ss-mark { width: 22px; height: 22px; color: #5B4630; flex: none; }
.ss-where { font-size: 13px; font-weight: 520; word-spacing: 0.05em; color: #5B4630; }
.ss-note { position: absolute; left: 0; right: 0; top: calc(50% + var(--hh) + 26px); margin: 0 auto; max-width: 24em; padding: 0 9%; text-align: center; font-size: 15px; line-height: 1.7; font-weight: 500; word-spacing: 0.05em; color: #4A3724; text-wrap: balance; }
.ss-sign { position: absolute; left: 7%; right: 7%; bottom: 8%; display: flex; justify-content: space-between; align-items: baseline; font-size: 13px; line-height: 1.5; font-weight: 520; word-spacing: 0.05em; color: #5B4630; }
.ss-sign b { font-weight: 680; color: #3A2D1E; }
.ss-bar { display: grid; place-items: center; min-height: 40px; }
.ss-replay { font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F3F1EC; background: #19191C; border: 0;
  border-radius: 12px; padding: 10px 16px 10px 14px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 180ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.ss-replay:hover { background: #222226; }
.ss-replay:focus-visible { outline: 2px solid #FF7A3D; outline-offset: 3px; }
.ss-replay svg { width: 15px; height: 15px; }
@media (max-width: 600px) {
  .ss-card { width: min(calc(100vw - 32px), calc((100vh - 150px) * 0.8)); aspect-ratio: 0.8; }
  .ss-top { flex-direction: column; align-items: flex-start; gap: 6px; top: 7%; }
  .ss-note { font-size: 14px; padding: 0 8%; top: calc(50% + var(--hh) + 22px); }
  .ss-sign { flex-direction: column; gap: 2px; bottom: 6.5%; font-size: 12.5px; }
}
`;

const REPLAY = `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.5-3.5M4.5 2v2.5H7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const FACE = `
<div class="ss-face">
  <div class="ss-top"><span class="ss-brand"><svg class="ss-mark" viewBox="0 0 22 22" fill="none" aria-hidden="true"><path d="M3 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2M3 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2M11 3.5a4 4 0 0 1 4 4c0 3-4 5.5-4 5.5S7 10.500 7 7.500a4 4 0 0 1 4-4Z" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Postcards</span><span class="ss-where">Playa Blanca · 14 October</span></div>
  <h1 class="ss-head">Wish you were here</h1>
  <p class="ss-note">Warm water, no plans, and the tide keeps rubbing out our names.</p>
  <div class="ss-sign"><span>From <b>Maya</b></span><span>Sent from the beach</span></div>
</div>`;

// The baked word's ink box in design points, and the shader's fit rule, so the set lines follow it.
const INK = { w: 614.5796, h: 58.624 };
const fitOf = (w, h) => Math.max(0.05, Math.min(w * 0.86 / INK.w, (h - 40) / INK.h));

// SETTLE: the one-shot's finishing time. POSTER: the frame reduced motion shows.
const SETTLE = 6;
const POSTER = 5;
const LEAD = 0.4;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('div');
  stage.className = 'ss-stage';
  const card = document.createElement('article');
  card.className = 'ss-card';
  card.setAttribute('aria-label', 'A postcard from Maya at Playa Blanca. Wish you were here, written in the sand. Warm water, no plans, and the tide keeps rubbing out our names.');
  canvas.setAttribute('aria-hidden', 'true');
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  const face = card.querySelector('.ss-face');
  const bar = document.createElement('div');
  bar.className = 'ss-bar';
  const replay = document.createElement('button');
  replay.className = 'ss-replay'; replay.type = 'button';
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

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let t0 = performance.now(), raf = 0, now = SETTLE;
  // Attract: crossfade the finished frame into the blank start, then play it again.
  let attract = true;
  const WIPE = 400;
  const hold = SETTLE - LEAD;
  const wipe = document.createElement('canvas');
  wipe.setAttribute('aria-hidden', 'true');
  wipe.style.cssText = 'opacity: 0; pointer-events: none;';
  canvas.after(wipe);
  const unwipe = () => { wipe.style.transition = 'none'; wipe.style.opacity = '0'; };
  // A host requesting one frozen frame owns the clock and the whole visible canvas.
  window.__isomer.render = (time, values = knobs) => {
    cancelAnimationFrame(raf); raf = 0; attract = false; unwipe();
    now = time; render(time, values); return true;
  };
  const restart = ms => {
    render(hold, knobs);
    wipe.width = canvas.width; wipe.height = canvas.height;
    wipe.getContext('2d').drawImage(canvas, 0, 0);
    wipe.style.transition = 'none'; wipe.style.opacity = '1';
    render(0, knobs);
    wipe.getBoundingClientRect();
    wipe.style.transition = `opacity ${WIPE}ms cubic-bezier(0.4, 0, 0.6, 1)`; wipe.style.opacity = '0';
    t0 = ms + WIPE - LEAD * 1000;
  };
  const frame = ms => {
    if (attract && (ms - t0) / 1000 - LEAD >= hold) restart(ms);
    now = Math.min(SETTLE, (ms - t0) / 1000 - LEAD);
    render(Math.max(0, now), knobs);
    raf = now < SETTLE || attract ? requestAnimationFrame(frame) : 0;
  };
  const play = () => { cancelAnimationFrame(raf); unwipe(); t0 = performance.now(); raf = requestAnimationFrame(frame); };
  // Reduced motion shows the finished frame once and hides Replay.
  const still = () => { cancelAnimationFrame(raf); raf = 0; unwipe(); now = SETTLE; render(SETTLE, knobs); };
  const apply = () => {
    bar.style.visibility = reduce.matches ? 'hidden' : '';
    if (reduce.matches) still(); else play();
  };
  // The first click anywhere (Replay included) ends the attract loop for good; the run in progress finishes.
  stage.addEventListener('pointerdown', () => { attract = false; });
  replay.addEventListener('click', () => { attract = false; if (!reduce.matches) play(); });
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { fit(); if (!raf) render(Math.max(0, now), knobs); });
  apply();
}
