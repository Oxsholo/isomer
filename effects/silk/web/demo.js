// Silk demo: a fragrance product page. The name and the price, nothing else, on the sheet. Hand-written, not
// generated; index.html (generated from specs/silk.yaml) imports it when there is no ?t, or when ?demo is set.
// Live: the lamp follows the pointer slowly (a critically damped spring, about one second to settle). With no
// pointer the lamp drifts on a slow path of its own, so the page is never still; the cloth moves on the clock.
// Reduced motion: the poster frame (t=5), lamp at rest, no clock and no follow; the preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the type and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.sk-stage, .sk-stage * { box-sizing: border-box; }
.sk-stage { position: fixed; inset: 0; display: flex; flex-direction: column; justify-content: flex-end; padding: clamp(24px, 6vw, 64px);
  padding-bottom: calc(env(safe-area-inset-bottom, 0px) + clamp(28px, 7vw, 72px)); color: #F3F1EC;
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; font-weight: 420; word-spacing: 0.05em;
  -webkit-font-smoothing: antialiased; }
.sk-stage::before { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: min(52%, 460px); pointer-events: none;
  background: linear-gradient(0deg, rgba(4, 3, 3, 0.86) 0%, rgba(4, 3, 3, 0.6) 52%, rgba(4, 3, 3, 0) 100%); }
.sk-stage[data-ink] { color: #1B1812; }
.sk-stage[data-ink]::before { background: linear-gradient(0deg, rgba(232, 228, 218, 0.82) 0%, rgba(232, 228, 218, 0.55) 52%, rgba(232, 228, 218, 0) 100%); }
.sk-product { position: relative; margin: 0; }
.sk-name { margin: 0; font-size: clamp(44px, 9vw, 88px); line-height: 0.95; font-weight: 440; font-stretch: 114%; letter-spacing: -0.045em; }
.sk-price { margin: 14px 0 0; font-size: 17px; font-weight: 520; letter-spacing: -0.01em; opacity: 0.82; }
/* Keep the two baselines a whole line apart when WebKit scales the narrow layout. */
@media (max-width: 480px) { .sk-name { font-size: 52px; line-height: 49px; } }
`;

const CARD = `
<h1 class="sk-name">Vesper<br>No. 9</h1>
<p class="sk-price">$185</p>`;

const POSTER_T = 5;
const REST = { x: 0.3, y: 0.72 };

// A slow critically damped follow: omega 5 settles in about a second, never past the target.
const OMEGA = 5;
function follow(pos, vel, target, dt) {
  const decay = Math.exp(-OMEGA * dt);
  for (const a in target) {
    const offset = pos[a] - target[a], b = vel[a] + OMEGA * offset;
    pos[a] = target[a] + (offset + b * dt) * decay;
    vel[a] = (vel[a] - OMEGA * b * dt) * decay;
  }
}

// A cool light is the ivory treatment (see the spec): the page flips its type to ink so it still reads.
function ivory(hex) {
  const n = parseInt((hex || '#FFBE82').slice(1), 16);
  return (n & 255) - (n >> 16 & 255) > 0.09 * 255;
}

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('main');
  stage.className = 'sk-stage';
  if (ivory(knobs.light)) stage.dataset.ink = '';
  const product = document.createElement('section');
  product.className = 'sk-product';
  product.setAttribute('aria-label', 'Vesper No. 9, 185 dollars');
  product.innerHTML = CARD;
  stage.appendChild(product);
  document.body.appendChild(stage);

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

  // The lamp's target: the pointer while it is over the page, else a slow drift round the rest position.
  const rest = { x: knobs.px ?? REST.x, y: knobs.py ?? REST.y };
  const target = { ...rest }, pos = { ...rest }, vel = { x: 0, y: 0 };
  let pointer = false;
  addEventListener('pointermove', e => {
    pointer = true;
    target.x = e.clientX / innerWidth;
    target.y = 1 - e.clientY / innerHeight;
  });
  document.documentElement.addEventListener('pointerleave', () => { pointer = false; });

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    const time = (now - t0) / 1000;
    if (!pointer) {
      target.x = rest.x + 0.16 * Math.sin(time * 0.21);
      target.y = rest.y + 0.12 * Math.sin(time * 0.17 + 1.1);
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    render(time, { ...knobs, px: pos.x, py: pos.y });
    raf = requestAnimationFrame(loop);
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { fit(); render(POSTER_T, { ...knobs, px: rest.x, py: rest.y }); return; }
    last = performance.now();
    loop(last);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { fit(); if (reduce.matches) render(POSTER_T, { ...knobs, px: rest.x, py: rest.y }); });
  apply();
}
