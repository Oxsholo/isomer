// Wet Ink demo: the card that comes with an order, signed off by hand. Hand-written, not generated; index.html
// (generated from specs/wetink.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas is the card: the shader draws the cotton stock and writes the line on it; the set lines are HTML,
// printed on the paper with a multiply blend so the grain shows through the ink.
// The line writes itself when the page opens and dries. Until the first click or Replay it keeps doing so
// (attract): once the ink is fully dry the paper is wiped clean over 400 ms and the pen comes back, about every
// seven seconds, so a card shows the writing and not a card that wrote once while nobody looked. After the
// first click or Replay it writes once, dries, and the clock stops; Replay writes it again.
// Reduced motion: the dried card, drawn once, no Replay and no rewrites; the preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the card and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.wi-stage { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 28px; padding: 24px;
  background: radial-gradient(70% 60% at 46% 40%, #17161A 0%, #0C0C0E 52%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased; }
.wi-card { position: relative; width: min(660px, calc(100vw - 48px), calc((100vh - 150px) * 1.42)); aspect-ratio: 1.42;
  border-radius: 3px; overflow: hidden;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05), 0 2px 3px rgba(0, 0, 0, 0.35), 0 26px 60px -22px rgba(0, 0, 0, 0.85), 0 60px 110px -40px rgba(0, 0, 0, 0.7); }
.wi-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
/* --f is the shader's own fit: view points per design point of the 84 pt line, so the set lines sit round the ink. */
.wi-face { position: absolute; inset: 0; color: #2B2621; mix-blend-mode: multiply; pointer-events: none; --f: 1; }
.wi-top { position: absolute; left: 7%; right: 7%; top: 8.5%; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.wi-brand { display: flex; align-items: center; gap: 9px; font-size: 14px; font-weight: 600; font-stretch: 108%; letter-spacing: -0.01em; color: #3B352F; }
.wi-mark { width: 22px; height: 22px; color: #8C8278; flex: none; }
.wi-order { font-size: 13px; font-weight: 440; word-spacing: 0.05em; color: #7A7168; }
.wi-head { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.wi-note { position: absolute; left: 0; right: 0; top: calc(50% + 37.6px * var(--f) + 22px); margin: 0 auto; max-width: 25em; padding: 0 9%;
  text-align: center; font-size: 15px; line-height: 1.55; font-weight: 420; word-spacing: 0.05em; color: #4A433B; text-wrap: balance; }
.wi-sign { position: absolute; left: 7%; right: 7%; bottom: 8%; display: flex; justify-content: space-between; align-items: baseline;
  font-size: 13px; line-height: 1.5; font-weight: 420; word-spacing: 0.05em; color: #7A7168; }
.wi-sign b { font-weight: 560; color: #3B352F; }
.wi-bar { display: grid; place-items: center; min-height: 40px; }
.wi-replay { font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F3F1EC; background: #19191C; border: 0;
  border-radius: 12px; padding: 10px 16px 10px 14px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 180ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.wi-replay:hover { background: #222226; }
.wi-replay:focus-visible { outline: 2px solid #FF7A3D; outline-offset: 3px; }
.wi-replay svg { width: 15px; height: 15px; }
@media (max-width: 600px) {
  .wi-card { width: min(calc(100vw - 32px), calc((100vh - 150px) * 0.8)); aspect-ratio: 0.8; }
  .wi-top { flex-direction: column; align-items: flex-start; gap: 6px; top: 7%; }
  .wi-note { font-size: 14px; padding: 0 8%; top: calc(50% + 37.6px * var(--f) + 20px); }
  .wi-sign { flex-direction: column; gap: 2px; bottom: 6.5%; font-size: 12.5px; }
}
`;

// The studio's mark: a nib over a fold of paper, in a fine warm grey.
const MARK = `<svg class="wi-mark" viewBox="0 0 22 22" fill="none" aria-hidden="true">
  <circle cx="11" cy="11" r="10.4" stroke="currentColor" stroke-width="1"/>
  <path d="M11 4.8l3.2 6.4L11 17.2l-3.2-6L11 4.8z M11 11.4v5.8" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/>
</svg>`;

const REPLAY = `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
  <path d="M3.2 8a4.8 4.8 0 1 0 1.5-3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M4.4 1.9v2.9h2.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const FACE = `
<div class="wi-face">
  <div class="wi-top"><span class="wi-brand">${MARK}Hale &amp; Fern</span><span class="wi-order">Order 4471, packed 14 October</span></div>
  <h1 class="wi-head">Thank you</h1>
  <p class="wi-note">for choosing us. Your order was wrapped by hand in our Bristol studio and leaves us on Thursday.</p>
  <div class="wi-sign"><span><b>Mara</b>, at the studio</span><span>halefern.co</span></div>
</div>`;

// The shader's fit of the line (specs/wetink.yaml): its own size, shrunk to keep a margin of 10 percent of the
// width (at least 20 points) each side. INK is isomer_text_bounds' width and height.
const INK = { w: 411.516, h: 75.264 };
const fitOf = (w, h) => {
  const margin = Math.max(20, 0.1 * w);
  return Math.min(Math.max(Math.min((w - 2 * margin) / INK.w, (h - 40) / INK.h), 0.05), 1);
};

// Seconds the clock runs: the spec's settleAt, by which the slowest knobs are dry. A short pause first, so the
// blank card is seen before the pen touches it.
const SETTLE = 9;
const LEAD = 0.45;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('div');
  stage.className = 'wi-stage';
  const card = document.createElement('article');
  card.className = 'wi-card';
  card.setAttribute('aria-label', 'Thank you card from Hale and Fern: for choosing us. Your order was wrapped by hand in our Bristol studio and leaves us on Thursday. Mara, at the studio.');
  canvas.setAttribute('aria-hidden', 'true');
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  const face = card.querySelector('.wi-face');
  const bar = document.createElement('div');
  bar.className = 'wi-bar';
  const replay = document.createElement('button');
  replay.className = 'wi-replay'; replay.type = 'button';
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

  // One shot: the clock runs from the pause to SETTLE and stops on the dried frame. Replay starts it again.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let t0 = performance.now(), raf = 0, now = SETTLE;
  // Attract. The shader's line is dry by about write + 1.5 x dry seconds; the wipe waits for that (and a
  // margin), and for at least the rest of a seven-second cycle. The wipe is a snapshot of the dry card on a
  // second canvas over the first, faded out over clean paper drawn underneath, so the grain never jumps.
  let attract = true;
  const WIPE = 400;
  const dryAt = Math.min(SETTLE, (knobs.write ?? 1.6) + 1.5 * (knobs.dry ?? 2.0) + 0.6);
  const hold = Math.max(dryAt, 7 - LEAD - WIPE / 1000);
  const wipe = document.createElement('canvas');
  wipe.setAttribute('aria-hidden', 'true');
  wipe.style.cssText = 'opacity: 0; pointer-events: none;';
  canvas.after(wipe);
  const unwipe = () => { wipe.style.transition = 'none'; wipe.style.opacity = '0'; };
  const rewrite = ms => {
    render(hold, knobs);
    wipe.width = canvas.width; wipe.height = canvas.height;
    wipe.getContext('2d').drawImage(canvas, 0, 0);
    wipe.style.transition = 'none'; wipe.style.opacity = '1';
    render(0, knobs);
    wipe.getBoundingClientRect();
    wipe.style.transition = `opacity ${WIPE}ms cubic-bezier(0.4, 0, 0.6, 1)`; wipe.style.opacity = '0';
    // The pen lands as the wipe finishes.
    t0 = ms + WIPE - LEAD * 1000;
  };
  const frame = ms => {
    if (attract && (ms - t0) / 1000 - LEAD >= hold) rewrite(ms);
    now = Math.min(SETTLE, (ms - t0) / 1000 - LEAD);
    render(Math.max(0, now), knobs);
    raf = now < SETTLE || attract ? requestAnimationFrame(frame) : 0;
  };
  const play = () => { cancelAnimationFrame(raf); unwipe(); t0 = performance.now(); raf = requestAnimationFrame(frame); };
  // Reduced motion: the dried card, once. Nothing writes, so Replay goes too.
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
