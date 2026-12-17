// An order confirmation, with a transparent Wax Seal over the host receipt.
// ?t=<seconds>&demo is the frozen content preview. Plain ?t captures only the shader on black.
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).
const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.ws-screen, .ws-screen * { box-sizing: border-box; }
.ws-screen { position: fixed; inset: 0; overflow: auto; display: grid; place-items: center; padding: 28px 20px;
  background: #070708; color: #F3F1EC; font-family: 'Mona Sans', ui-sans-serif, system-ui, sans-serif;
  -webkit-font-smoothing: antialiased; font-size: 14px; line-height: 1.5; }
.ws-receipt { width: min(100%, 456px); padding: 28px 32px 24px; border-radius: 24px; background: #121214;
  box-shadow: 0 1px 0 rgba(255,255,255,.05) inset, 0 30px 80px -32px rgba(0,0,0,.8); }
.ws-receipt h1, .ws-receipt p { margin: 0; }
.ws-brand { display: flex; align-items: center; gap: 9px; font-size: 15px; font-weight: 600; letter-spacing: -.025em; }
.ws-brand svg { width: 22px; height: 22px; }
.ws-receipt h1 { margin-top: 28px; font-size: 32px; font-weight: 560; letter-spacing: -.045em; line-height: 1.12; }
.ws-intro { margin-top: 9px !important; color: #A6A29B; font-size: 14px; }
.ws-order { display: flex; align-items: center; justify-content: space-between; margin-top: 28px; color: #A6A29B; font-size: 12px; }
.ws-paid { display: inline-flex; align-items: center; gap: 5px; padding: 4px 9px; border-radius: 999px;
  color: #F3F1EC; background: rgba(243,241,236,.065); font-size: 11px; font-weight: 500; }
.ws-paid svg { width: 12px; height: 12px; }
.ws-summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 19px 0;
  margin-top: 12px; border-top: 1px solid rgba(243,241,236,.07); border-bottom: 1px solid rgba(243,241,236,.07); }
.ws-item { font-size: 14px; font-weight: 530; letter-spacing: -.015em; }
.ws-detail { margin-top: 3px !important; font-size: 12px; color: #6F6C67; }
.ws-price { font-size: 14px; font-weight: 500; }
.ws-stamp { position: relative; height: 320px; margin: 0 -12px; }
.ws-stamp canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; pointer-events: none; }
.ws-signature { position: absolute; left: 0; right: 0; bottom: 7px; text-align: center; color: #6F6C67; font-size: 11px; }
.ws-confirm { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; height: 46px; margin-top: 16px;
  border: 0; border-radius: 12px; color: #F3F1EC; background: #222226; font: inherit; font-weight: 550; font-size: 13px;
  word-spacing: .1em; cursor: pointer; box-shadow: 0 1px 0 rgba(243,241,236,.06) inset;
  transition: background 180ms cubic-bezier(.2,.8,.2,1); }
.ws-confirm:hover { background: #2C2C30; }
.ws-confirm:focus-visible { outline: 2px solid var(--wax); outline-offset: 4px; }
.ws-confirm svg { width: 15px; height: 15px; }
.ws-note { margin-top: 13px !important; color: #6F6C67; text-align: center; font-size: 11px; }
.ws-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 480px) {
  .ws-screen { padding: 20px; }
  .ws-receipt { padding: 24px; border-radius: 20px; }
  .ws-receipt h1 { margin-top: 24px; font-size: 30px; }
  .ws-order { margin-top: 24px; }
}
@media (max-height: 760px) {
  .ws-screen { align-items: start; }
}
`;

const CONTENT = `
<div class="ws-brand">
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 18V6l14 12V6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
  Northline
</div>
<h1>It’s yours.</h1>
<p class="ws-intro">A little more light, on its way to you.</p>
<div class="ws-order"><span>Order #NL-1048</span><span class="ws-paid">
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3.5 8 3 3 6-6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Paid
</span></div>
<div class="ws-summary"><div><p class="ws-item">Studio desk lamp</p><p class="ws-detail">Brushed aluminium · Qty 1</p></div><span class="ws-price">$248.00</span></div>
<div class="ws-stamp" role="img" aria-label="A rosette stamped into deep red wax"><p class="ws-signature">Sealed with care.</p></div>
<button class="ws-confirm" type="button" data-done="Confirmed">Confirm
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
</button>
<p class="ws-note">Your receipt is saved. We’ll take it from here.</p>
<span class="ws-live" role="status" aria-live="polite"></span>
`;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const screen = document.createElement('main');
  screen.className = 'ws-screen';
  screen.style.setProperty('--wax', knobs.accent ?? '#9D293F');
  const receipt = document.createElement('article');
  receipt.className = 'ws-receipt';
  receipt.setAttribute('aria-label', 'Northline order confirmation');
  receipt.innerHTML = CONTENT;
  const slot = receipt.querySelector('.ws-stamp');
  slot.appendChild(canvas);
  screen.appendChild(receipt);
  document.body.appendChild(screen);
  // An example page inside a site: each of its buttons does one small, real thing, and a second press undoes it.
  for (const b of document.querySelectorAll('[data-done]')) {
    const label = b.innerHTML;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.innerHTML = on ? b.dataset.done : label; });
  }
  const button = receipt.querySelector('.ws-confirm');
  const status = receipt.querySelector('.ws-live');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // Even the heaviest, most lightly damped supported seal is fully locked at this time.
  const settledTime = 3;
  let frameTime = t ?? (motion.matches ? settledTime : 0);
  let raf = 0;
  let start = 0;
  const fit = () => {
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(slot.clientWidth * dpr);
    canvas.height = Math.round(slot.clientHeight * dpr);
  };
  const draw = time => { frameTime = time; render(time, knobs); };
  fit();
  await document.fonts.ready;
  const finish = () => { draw(settledTime); status.textContent = 'Order confirmed. Your receipt is sealed.'; };
  const frame = now => {
    const time = (now - start) / 1000;
    if (time >= settledTime) { raf = 0; finish(); return; }
    draw(time);
    raf = requestAnimationFrame(frame);
  };
  const replay = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    status.textContent = '';
    if (motion.matches) { finish(); return; }
    start = performance.now();
    draw(0);
    raf = requestAnimationFrame(frame);
  };
  button.addEventListener('click', replay);
  motion.addEventListener('change', () => {
    if (motion.matches) { cancelAnimationFrame(raf); raf = 0; finish(); }
  });
  new ResizeObserver(() => { fit(); draw(frameTime); }).observe(slot);
  if (t !== null) draw(t);
  else if (motion.matches) finish();
  else replay();
  document.title = 'ready';
}
