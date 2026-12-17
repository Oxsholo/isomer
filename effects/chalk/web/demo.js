// Chalk demo: the board outside a cafe. Hand-written, not generated; index.html (generated from specs/chalk.yaml)
// imports it when there is no ?t, or when ?demo is set.
// The canvas is the slate: the shader draws the board and writes the headline on it in chalk. The menu under it is
// plain HTML in the same off-white, set on the slate, so the headline is the one thing that moves.
// The headline writes itself when the page opens and stops. Until the first click or Replay it keeps doing so
// (attract): once the last dust has fallen the board is wiped clean over 400 ms and the stick comes back, about every
// eight seconds, so a card shows the writing and not a board that was written once while nobody looked. After the
// first click or Replay it writes once, and the clock stops; Replay writes it again.
// Reduced motion: the finished board, drawn once, no Replay and no rewrites; the preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the board and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.ch-stage { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 28px; padding: 24px;
  background: radial-gradient(70% 60% at 50% 42%, #151413 0%, #0B0B0C 54%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F1EEE4;
  -webkit-font-smoothing: antialiased; }
/* A dark ash frame: the board is the thing, the frame only holds it. */
.ch-frame { position: relative; box-sizing: border-box; width: min(720px, calc(100vw - 48px), calc((100vh - 150px) * 1.5)); aspect-ratio: 1.5; padding: 10px; border-radius: 8px;
  background: linear-gradient(160deg, #2D2A26, #1F1D1A 60%, #262320);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 2px 3px rgba(0, 0, 0, 0.4), 0 30px 64px -22px rgba(0, 0, 0, 0.9), 0 64px 110px -44px rgba(0, 0, 0, 0.7); }
.ch-board { position: relative; width: 100%; height: 100%; border-radius: 3px; overflow: hidden; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.5); --f: 1; }
.ch-board canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
.ch-face { position: absolute; inset: 0; color: rgba(241, 238, 228, 0.9); pointer-events: none; }
/* The set lines are chalk too: the same roughness, a little dropout and a ragged edge, from one SVG filter. */
.ch-top, .ch-menu { filter: url(#ch-rough); }
.ch-top { position: absolute; left: 7%; right: 7%; top: 9%; display: flex; justify-content: space-between; align-items: baseline; gap: 12px; font-size: 13.5px; font-weight: 460; letter-spacing: 0.005em; word-spacing: 0.05em; color: rgba(241, 238, 228, 0.55); }
.ch-top b { font-weight: 600; color: rgba(241, 238, 228, 0.8); }
.ch-head { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.ch-menu { position: absolute; left: 12%; right: 12%; top: calc(50% + 28.7px * var(--f) + 8%); margin: 0; padding: 0; list-style: none; display: grid; gap: 9px; }
.ch-menu li { display: flex; align-items: baseline; gap: 10px; font-size: 15px; font-weight: 440; word-spacing: 0.05em; }
.ch-menu li::after { content: ''; order: 2; flex: 1; border-bottom: 1.5px dotted rgba(241, 238, 228, 0.28); transform: translateY(-3px); }
.ch-menu li span { order: 1; }
.ch-menu li em { order: 3; font-style: normal; color: rgba(241, 238, 228, 0.62); }
.ch-bar { display: grid; place-items: center; min-height: 40px; }
.ch-replay { font: inherit; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F3F1EC; background: #19191C; border: 0;
  border-radius: 12px; padding: 10px 16px 10px 14px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.ch-replay:hover { background: #222226; }
.ch-replay:focus-visible { outline: 2px solid #FF7A3D; outline-offset: 3px; }
.ch-replay svg { width: 15px; height: 15px; }
.ch-frame[data-white] .ch-face { color: rgba(30, 30, 28, 0.82); }
.ch-frame[data-white] .ch-top { color: rgba(30, 30, 28, 0.55); }
.ch-frame[data-white] .ch-top b { color: rgba(30, 30, 28, 0.85); }
.ch-frame[data-white] .ch-menu li::after { border-bottom-color: rgba(30, 30, 28, 0.3); }
.ch-frame[data-white] .ch-menu li em { color: rgba(30, 30, 28, 0.62); }
@media (max-width: 600px) {
  .ch-stage { padding: 16px; }
  .ch-frame { width: min(calc(100vw - 32px), calc((100vh - 150px) * 0.86)); aspect-ratio: 0.86; padding: 8px; }
  .ch-top { flex-direction: column; align-items: flex-start; gap: 2px; font-size: 12.5px; top: 8%; }
  .ch-menu { left: 9%; right: 9%; top: calc(50% + 28.7px * var(--f) + 9%); gap: 10px; }
  .ch-menu li { font-size: 14px; }
}
`;

const REPLAY = `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
  <path d="M3.2 8a4.8 4.8 0 1 0 1.5-3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M4.4 1.9v2.9h2.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const ROUGH = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="ch-rough" x="-1%" y="-8%" width="102%" height="116%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.2 0 0 0 -0.9" result="drop"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="1.4" xChannelSelector="R" yChannelSelector="G" result="rag"/>
  <feComposite in="rag" in2="drop" operator="in"/>
</filter></svg>`;

const FACE = `
${ROUGH}
<div class="ch-face">
  <div class="ch-top"><b>Fernhill Café</b><span>Tuesday, from 8am</span></div>
  <h1 class="ch-head">Today: cardamom buns</h1>
  <ul class="ch-menu">
    <li><span>Cardamom bun</span><em>3.80</em></li>
    <li><span>Cinnamon knot</span><em>3.60</em></li>
    <li><span>Flat white</span><em>3.40</em></li>
  </ul>
</div>`;

// The shader's fit of the line (specs/chalk.yaml): its own size, shrunk to keep a margin of 7 percent of the width
// (at least 18 points) each side, grown by at most 60 percent. INK is isomer_text_bounds' width and height.
const INK = { w: 733.842, h: 57.344 };
const fitOf = (w, h) => {
  const margin = Math.max(18, 0.07 * w);
  return Math.min(Math.max(Math.min((w - 2 * margin) / INK.w, (h - 2 * margin) / INK.h), 0.05), 1.6);
};
const luma = hex => {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};

// Seconds the clock runs: the spec's settleAt. A short pause first, so the blank board is seen before the stick
// touches it.
const SETTLE = 5.5;
const LEAD = 0.5;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('div');
  stage.className = 'ch-stage';
  const frame = document.createElement('article');
  frame.className = 'ch-frame';
  frame.setAttribute('aria-label', 'Chalkboard menu from Fernhill Café: Today, cardamom buns. Cardamom bun 3.80, cinnamon knot 3.60, flat white 3.40.');
  if (luma(knobs.accent ?? '#F1EEE4') < 0.45) frame.dataset.white = '';
  const board = document.createElement('div');
  board.className = 'ch-board';
  canvas.setAttribute('aria-hidden', 'true');
  board.appendChild(canvas);
  board.insertAdjacentHTML('beforeend', FACE);
  frame.appendChild(board);
  const bar = document.createElement('div');
  bar.className = 'ch-bar';
  const replay = document.createElement('button');
  replay.className = 'ch-replay'; replay.type = 'button';
  replay.innerHTML = `${REPLAY}Replay`;
  bar.appendChild(replay);
  stage.append(frame, bar);
  document.body.appendChild(stage);

  // The canvas is the board: size its buffer to the board's layout box, and place the menu round the headline.
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(board.offsetWidth * dpr); canvas.height = Math.round(board.offsetHeight * dpr);
    board.style.setProperty('--f', fitOf(board.offsetWidth, board.offsetHeight).toFixed(4));
  };
  fit();

  if (t !== null) {
    render(t, knobs);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // One shot: the clock runs from the pause to SETTLE and stops on the finished frame. Replay starts it again.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let t0 = performance.now(), raf = 0, now = SETTLE;
  // Attract. The last dust is gone by write + 1.3 seconds; the wipe waits for that (and a margin), and for at least
  // the rest of an eight-second cycle. The wipe is a snapshot of the finished board on a second canvas over the
  // first, faded out over a clean slate drawn underneath, so the slate's tooth never jumps.
  let attract = true;
  const WIPE = 400;
  const doneAt = Math.min(SETTLE, (knobs.write ?? 2.4) + 1.3 + 0.5);
  const hold = Math.max(doneAt, 8 - LEAD - WIPE / 1000);
  const wipe = document.createElement('canvas');
  wipe.setAttribute('aria-hidden', 'true');
  wipe.style.cssText = 'opacity: 0; pointer-events: none;';
  canvas.after(wipe);
  const unwipe = () => { wipe.style.transition = 'none'; wipe.style.opacity = '0'; };
  const rewrite = ms => {
    render(SETTLE, knobs);
    wipe.width = canvas.width; wipe.height = canvas.height;
    wipe.getContext('2d').drawImage(canvas, 0, 0);
    wipe.style.transition = 'none'; wipe.style.opacity = '1';
    render(0, knobs);
    wipe.getBoundingClientRect();
    wipe.style.transition = `opacity ${WIPE}ms cubic-bezier(0.4, 0, 0.6, 1)`; wipe.style.opacity = '0';
    // The stick comes down as the wipe finishes.
    t0 = ms + WIPE - LEAD * 1000;
  };
  const frameFn = ms => {
    if (attract && (ms - t0) / 1000 - LEAD >= hold) rewrite(ms);
    now = Math.min(SETTLE, (ms - t0) / 1000 - LEAD);
    render(Math.max(0, now), knobs);
    raf = now < SETTLE || attract ? requestAnimationFrame(frameFn) : 0;
  };
  const play = () => { cancelAnimationFrame(raf); unwipe(); t0 = performance.now(); raf = requestAnimationFrame(frameFn); };
  // Reduced motion: the finished board, once. Nothing writes, so Replay goes too.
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
