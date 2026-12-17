// A craft shop product title, sewn into a piece of natural linen.
// Reduced motion shows the finished stitching once. Mona Sans UI is shared with the site.

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.em-stage { position: fixed; inset: 0; display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; align-content: center; gap: 28px; padding: 24px;
  background: radial-gradient(70% 60% at 46% 40%, #17161A 0%, #0C0C0E 52%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased; }
.em-card { position: relative; width: min(760px, calc(100vw - 48px), calc((100vh - 150px) * 1.4)); aspect-ratio: 1.4;
  border-radius: 2px; overflow: hidden;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05), 0 2px 3px rgba(0, 0, 0, 0.35), 0 26px 60px -22px rgba(0, 0, 0, 0.85), 0 60px 110px -40px rgba(0, 0, 0, 0.7); }
.em-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
/* --f keeps the set lines clear of the atlas greeting. */
.em-face { position: absolute; inset: 0; color: #2B2621; mix-blend-mode: multiply; pointer-events: none; --f: 1; }
.em-top { position: absolute; left: 7%; right: 7%; top: 8.5%; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.em-brand { display: flex; align-items: center; gap: 9px; font-size: 14px; font-weight: 600; font-stretch: 108%; letter-spacing: -0.01em; color: #3B352F; }
.em-mark { width: 22px; height: 22px; color: #8C8278; flex: none; }
.em-order { font-size: 13px; font-weight: 440; word-spacing: 0.05em; color: #7A7168; }
.em-head { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.em-note { position: absolute; left: 0; right: 0; top: calc(50% + 38px * var(--f) + 22px); margin: 0 auto; max-width: 25em; padding: 0 9%;
  text-align: center; font-size: 15px; line-height: 1.8; font-weight: 420; word-spacing: 0.05em; color: #4A433B; text-wrap: balance; }
.em-sign { position: absolute; left: 7%; right: 7%; bottom: 8%; display: flex; justify-content: space-between; align-items: baseline;
  font-size: 13px; line-height: 1.5; font-weight: 420; word-spacing: 0.05em; color: #7A7168; }
.em-sign b { font-weight: 560; color: #3B352F; }
.em-bar { display: grid; place-items: center; min-height: 40px; }
.em-replay { font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F3F1EC; background: #19191C; border: 0;
  border-radius: 12px; padding: 10px 16px 10px 14px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 180ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.em-replay:hover { background: #222226; }
.em-replay:focus-visible { outline: 2px solid #FF7A3D; outline-offset: 3px; }
.em-replay svg { width: 15px; height: 15px; }
@media (max-width: 600px) {
  .em-card { width: min(calc(100vw - 32px), calc((100vh - 150px) * 0.8)); aspect-ratio: 0.8; }
  .em-top { flex-direction: column; align-items: flex-start; gap: 6px; top: 7%; }
  .em-note { font-size: 14px; padding: 0 8%; top: calc(50% + 38px * var(--f) + 20px); }
  .em-sign { flex-direction: column; gap: 2px; bottom: 6.5%; font-size: 12.5px; }
}
`;

const REPLAY = `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.5-3.5M4.5 2v2.5H7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const FACE = `
<div class="em-face">
  <div class="em-top"><span class="em-brand">Fern &amp; Flax</span><span class="em-order">The linen collection</span></div>
  <h1 class="em-head">Hand finished</h1>
  <p class="em-note">Small things, made slowly.<br>Natural linen, satin thread, a little care.</p>
  <div class="em-sign"><span><b>Stitched in our studio</b></span><span>Made to be kept</span></div>
</div>`;

// Keep the body clear of the atlas greeting as the sheet resizes.
const INK = { w: 530.86176, h: 58.812 };
const fitOf = (w, h) => {
  return Math.max(0.05, Math.min(w * 0.75 / INK.w, (h - 48) / INK.h, 1));
};

// Run through the slowest typing setting, then hold the finished stitching.
const SETTLE = 7;
const LEAD = 0.45;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('div');
  stage.className = 'em-stage';
  const card = document.createElement('article');
  card.className = 'em-card';
  card.setAttribute('aria-label', 'Fern and Flax. Hand finished. Natural linen and satin thread, stitched in our studio. Made to be kept.');
  canvas.setAttribute('aria-hidden', 'true');
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  const face = card.querySelector('.em-face');
  const bar = document.createElement('div');
  bar.className = 'em-bar';
  const replay = document.createElement('button');
  replay.className = 'em-replay'; replay.type = 'button';
  replay.innerHTML = `${REPLAY}Replay`;
  bar.appendChild(replay);
  stage.append(card, bar);
  document.body.appendChild(stage);

  // The canvas is the card: size its buffer to the card's layout box, and place the set lines round the ink.
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(card.offsetWidth * dpr); canvas.height = Math.round(card.offsetHeight * dpr);
    face.style.setProperty('--f', fitOf(card.offsetWidth, card.offsetHeight).toFixed(4));
  };
  fit();

  if (t !== null) {
    render(t, knobs);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // One shot: sew, settle and hold. Replay restarts the clock.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let t0 = performance.now(), raf = 0, now = SETTLE;
  // Attract: crossfade the finished stitching into blank paper, then sew it again.
  let attract = true;
  const WIPE = 400;
  const dryAt = SETTLE;
  const hold = Math.max(dryAt, 7 - LEAD - WIPE / 1000);
  const wipe = document.createElement('canvas');
  wipe.setAttribute('aria-hidden', 'true');
  wipe.style.cssText = 'opacity: 0; pointer-events: none;';
  canvas.after(wipe);
  const unwipe = () => { wipe.style.transition = 'none'; wipe.style.opacity = '0'; };
  // A host requesting one frozen frame owns the clock and the whole visible canvas.
  // Stop playback and remove any attract crossfade before exposing that frame.
  window.__isomer.render = (time, values = knobs) => {
    cancelAnimationFrame(raf); raf = 0; attract = false; unwipe();
    now = time; render(time, values); return true;
  };
  const rewrite = ms => {
    render(hold, knobs);
    wipe.width = canvas.width; wipe.height = canvas.height;
    wipe.getContext('2d').drawImage(canvas, 0, 0);
    wipe.style.transition = 'none'; wipe.style.opacity = '1';
    render(0, knobs);
    wipe.getBoundingClientRect();
    wipe.style.transition = `opacity ${WIPE}ms cubic-bezier(0.4, 0, 0.6, 1)`; wipe.style.opacity = '0';
    // The first stitch follows the wipe.
    t0 = ms + WIPE - LEAD * 1000;
  };
  const frame = ms => {
    if (attract && (ms - t0) / 1000 - LEAD >= hold) rewrite(ms);
    now = Math.min(SETTLE, (ms - t0) / 1000 - LEAD);
    render(Math.max(0, now), knobs);
    raf = now < SETTLE || attract ? requestAnimationFrame(frame) : 0;
  };
  const play = () => { cancelAnimationFrame(raf); unwipe(); t0 = performance.now(); raf = requestAnimationFrame(frame); };
  // Reduced motion shows the finished stitching once and hides Replay.
  const still = () => { cancelAnimationFrame(raf); raf = 0; unwipe(); now = SETTLE; render(SETTLE, knobs); };
  const apply = () => {
    bar.style.visibility = reduce.matches ? 'hidden' : '';
    if (reduce.matches) still(); else play();
  };
  // The first click anywhere (Replay included) ends the attract loop for good; the line in progress finishes.
  stage.addEventListener('pointerdown', () => { attract = false; });
  replay.addEventListener('click', () => { attract = false; if (!reduce.matches) play(); });
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { fit(); if (!raf) render(Math.max(0, now), knobs); });
  apply();
}
