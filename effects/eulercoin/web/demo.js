// Euler Coin demo: a reward moment. Hand-written, not generated; index.html (generated from
// specs/eulercoin.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas is a transparent slot above the copy: the coin drops into it, wobbles flat, and the balance in the
// card counts up as it lands. Replay restarts the clock from zero. Reduced motion: the settled frame, no clock.
// ?t=<s>&demo renders that one frame with the page and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).
import { DEFAULTS } from './eulercoin.js';

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.ec-screen, .ec-screen * { box-sizing: border-box; }
.ec-screen { position: fixed; inset: 0; overflow: auto; display: grid; place-items: center; padding: 24px 20px;
  background: radial-gradient(70% 50% at 50% 30%, #111113 0%, #0A0A0B 55%, #070708 100%);
  color: #F3F1EC; font-family: 'Mona Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased;
  font-size: 15px; line-height: 1.6; word-spacing: 0.05em; }
.ec-column { width: min(100%, 380px); display: flex; flex-direction: column; align-items: center; text-align: center; }
.ec-slot { position: relative; width: 300px; height: 270px; margin-bottom: 4px; }
.ec-slot canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; pointer-events: none; }
.ec-column h1 { margin: 0; font-size: 30px; font-weight: 600; letter-spacing: -0.032em; line-height: 1.15; word-spacing: 0; }
.ec-sub { margin: 10px 0 0; color: #A6A29B; font-size: 15px; }
.ec-card { width: 100%; margin-top: 28px; padding: 18px 20px 16px; border-radius: 20px; background: #121214; text-align: left;
  box-shadow: inset 0 0 0 1px rgba(243, 241, 236, 0.05), 0 24px 60px -30px rgba(0, 0, 0, 0.9); }
.ec-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ec-label { color: #A6A29B; font-size: 13.5px; }
.ec-balance { display: flex; align-items: baseline; gap: 8px; }
.ec-balance b { font-size: 22px; font-weight: 600; letter-spacing: -0.02em;
  min-width: 3.4em; text-align: right; }
.ec-balance span { color: #A6A29B; font-size: 13.5px; }
.ec-chip { display: inline-block; margin-right: 2px; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 600;
  color: var(--metal); background: color-mix(in srgb, var(--metal) 13%, transparent);
  word-spacing: 0; }
.ec-bar { position: relative; height: 6px; margin: 14px 0 10px; border-radius: 999px; background: #222226; overflow: hidden; }
.ec-bar i { position: absolute; inset: 0; border-radius: inherit; background: var(--metal); transform-origin: left center; }
.ec-foot { color: #6F6C67; font-size: 12.5px; }
.ec-foot b { display: inline-block; min-width: 3ch; text-align: right; font-weight: 500; color: #A6A29B; }
.ec-replay { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 44px; margin-top: 20px;
  padding: 0 18px; border: 0; border-radius: 12px; color: #F3F1EC; background: #19191C; font: inherit; font-size: 14px;
  font-weight: 550; word-spacing: 0.1em; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(243, 241, 236, 0.06);
  transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.ec-replay:hover { background: #222226; }
.ec-replay:focus-visible { outline: 2px solid var(--metal); outline-offset: 3px; }
.ec-replay svg { width: 16px; height: 16px; }
.ec-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 480px) {
  .ec-slot { width: 280px; height: 252px; }
  .ec-column h1 { font-size: 27px; }
}
@media (max-height: 700px) { .ec-screen { align-items: start; } }
`;

const CONTENT = `
<div class="ec-slot" role="img" aria-label="A gold coin drops and settles flat"></div>
<h1>You earned 50 points</h1>
<p class="ec-sub">Added to your Northline balance.</p>
<div class="ec-card">
  <div class="ec-row">
    <span class="ec-label">Balance</span>
    <span class="ec-balance"><span class="ec-chip">+50</span><b>1,200</b><span>pts</span></span>
  </div>
  <div class="ec-bar"><i></i></div>
  <div class="ec-row ec-foot"><span>Gold tier at 1,500</span><span><b>300</b> to go</span></div>
</div>
<button class="ec-replay" type="button">
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.75 8a5.25 5.25 0 1 0 1.6-3.77M2.75 2.5v2.75H5.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
  Replay
</button>
<span class="ec-live" role="status" aria-live="polite"></span>
`;

const LAND = 0.1706;          // the spec's first touch of the table
const FROM = 1200, GAIN = 50, GOAL = 1500;
const fmt = n => n.toLocaleString('en-US');

export default async function demo({ canvas, render, knobs, t }) {
  const k = { ...DEFAULTS, ...knobs };
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const screen = document.createElement('main');
  screen.className = 'ec-screen';
  screen.style.setProperty('--metal', k.metalColor);
  const column = document.createElement('section');
  column.className = 'ec-column';
  column.setAttribute('aria-label', 'Reward earned');
  column.innerHTML = CONTENT;
  screen.appendChild(column);
  document.body.appendChild(screen);
  const slot = column.querySelector('.ec-slot');
  slot.appendChild(canvas);
  const balance = column.querySelector('.ec-balance b');
  const chip = column.querySelector('.ec-chip');
  const left = column.querySelector('.ec-foot b');
  const bar = column.querySelector('.ec-bar i');
  const status = column.querySelector('.ec-live');
  const button = column.querySelector('.ec-replay');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  // The coin lies still from landing + settle + the 0.35 s click; a little margin past that.
  const settled = LAND + k.settle + 0.45;
  let frameTime = t ?? (motion.matches ? settled : 0);
  let raf = 0, start = 0;

  const fit = () => {
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(slot.clientWidth * dpr);
    canvas.height = Math.round(slot.clientHeight * dpr);
  };
  // The points arrive with the coin: they count up from the moment it lands, easing out over a second.
  const count = time => {
    const x = Math.min(Math.max((time - LAND) / 1.1, 0), 1);
    const p = 1 - Math.pow(1 - x, 3);
    const value = Math.round(FROM + GAIN * p);
    balance.textContent = fmt(value);
    left.textContent = fmt(GOAL - value);
    bar.style.transform = `scaleX(${(value / GOAL).toFixed(4)})`;
    chip.style.opacity = Math.min(Math.max((time - LAND) / 0.18, 0), 1).toFixed(3);
  };
  const draw = time => { frameTime = time; render(time, knobs); count(time); };
  const finish = () => { cancelAnimationFrame(raf); raf = 0; draw(settled); status.textContent = `50 points added. Balance ${fmt(FROM + GAIN)} points.`; };
  const frame = now => {
    const time = (now - start) / 1000;
    if (time >= settled) { raf = 0; finish(); return; }
    draw(time);
    raf = requestAnimationFrame(frame);
  };
  const replay = () => {
    cancelAnimationFrame(raf);
    status.textContent = '';
    if (motion.matches) { finish(); return; }
    start = performance.now();
    draw(0);
    raf = requestAnimationFrame(frame);
  };

  fit();
  new ResizeObserver(() => { fit(); render(frameTime, knobs); }).observe(slot);
  button.addEventListener('click', replay);
  motion.addEventListener('change', () => { if (motion.matches) finish(); });
  await document.fonts.ready;
  if (t !== null) draw(t);
  else if (motion.matches) finish();
  else replay();
  document.title = 'ready';
}
