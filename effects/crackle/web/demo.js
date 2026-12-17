// Crackle demo: a product page in a ceramics shop. Hand-written, not generated; index.html (generated from
// specs/crackle.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas is the tile itself (the shader draws the glazed tile and clears round its corners); the name, price
// and button are plain HTML under it.
// Desktop: the pointer moves the light over the glaze through a critically damped spring that never overshoots.
// Phones: tap once to allow motion, then the phone's own tilt moves the light.
// Attract: until the first real input, the light sweeps slowly round the tile on its own, so a card shows the
// cracks catching it. The first pointer move, press, key or tilt ends it for good.
// Reduced motion: one fixed light, no clock; the preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the page and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
html, body { background: #070708; }
.ck-room { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 22px; padding: 24px;
  background: radial-gradient(64% 58% at 50% 40%, #121214 0%, #0A0A0B 56%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; }
.ck-product { width: var(--w); display: grid; gap: 22px; }
.ck-tile { position: relative; width: var(--w); aspect-ratio: 1; touch-action: none; }
.ck-tile::before { content: ''; position: absolute; inset: 6% 5% -3%; border-radius: 28px; pointer-events: none;
  transform: translate(var(--sx, 0px), var(--sy, 10px)); background: rgba(0, 0, 0, 0.75); filter: blur(22px); }
.ck-tile canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
.ck-info { display: grid; gap: 6px; }
.ck-maker { margin: 0; font-size: 13px; font-weight: 500; color: #6F6C67; letter-spacing: 0.005em; }
.ck-name { margin: 0; font-size: 24px; font-weight: 560; font-stretch: 108%; letter-spacing: -0.025em; line-height: 1.15; }
.ck-desc { margin: 0; font-size: 14.5px; font-weight: 420; line-height: 1.5; color: #A6A29B; word-spacing: 0.05em; }
.ck-buy { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 12px; }
.ck-price { margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.02em; }
.ck-price span { font-size: 13px; font-weight: 450; color: #6F6C67; letter-spacing: 0; margin-left: 6px; }
.ck-add { font: inherit; font-size: 14px; font-weight: 560; word-spacing: 0.1em; color: #0A0A0B; background: #F3F1EC; border: 0;
  border-radius: 10px; padding: 11px 18px; cursor: pointer; transition: background 120ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.ck-add:hover { background: #FFFFFF; }
.ck-add:focus-visible { outline: 2px solid rgba(243, 241, 236, 0.7); outline-offset: 3px; }
.ck-hint { margin: 0; font-size: 13.5px; color: #6F6C67; letter-spacing: 0.005em; text-align: center; min-height: 34px;
  display: grid; place-items: center; }
.ck-allow { font: inherit; font-size: 14px; font-weight: 550; color: #F3F1EC; background: #19191C; border: 0; border-radius: 999px;
  padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); word-spacing: 0.1em; }
.ck-allow:hover { background: #222226; }
@media (max-width: 480px) { .ck-name { font-size: 21px; } .ck-price { font-size: 20px; } .ck-product { gap: 18px; } }
`;

const PAGE = `
<article class="ck-product" aria-label="Celadon Crackle tile">
  <div class="ck-tile" role="img" aria-label="A glazed celadon tile with a fine crackle"></div>
  <div class="ck-info">
    <p class="ck-maker">Hollin Ceramics</p>
    <h1 class="ck-name">Celadon Crackle</h1>
    <p class="ck-desc">Hand-glazed stoneware tile, 10 by 10 cm. Every tile crazes its own way as it cools in the kiln.</p>
    <div class="ck-buy">
      <p class="ck-price">£8.40<span>per tile</span></p>
      <button class="ck-add" type="button" data-done="Added to basket">Add to basket</button>
    </div>
  </div>
</article>`;

const clamp1 = v => Math.max(-1, Math.min(1, v));

// Pointer follow, the same in every Isomer demo: an exact critically damped spring per axis (omega 35, mass 1),
// settled in about 170 ms and never past its target. Moves pos and vel toward target over dt seconds.
const OMEGA = 35;
function follow(pos, vel, target, dt) {
  const decay = Math.exp(-OMEGA * dt);
  for (const a in target) {
    const offset = pos[a] - target[a], b = vel[a] + OMEGA * offset;
    pos[a] = target[a] + (offset + b * dt) * decay;
    vel[a] = (vel[a] - OMEGA * b * dt) * decay;
  }
}

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const room = document.createElement('main');
  room.className = 'ck-room';
  room.innerHTML = PAGE;
  const hint = document.createElement('p');
  hint.className = 'ck-hint';
  room.appendChild(hint);
  document.body.appendChild(room);
  // An example page inside a site: each of its buttons does one small, real thing, and a second press undoes it.
  for (const b of document.querySelectorAll('[data-done]')) {
    const label = b.innerHTML;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.innerHTML = on ? b.dataset.done : label; });
  }
  const tile = room.querySelector('.ck-tile');
  tile.appendChild(canvas);

  // The tile is as large as the window allows with the text under it.
  const size = () => {
    const w = Math.round(Math.min(380, innerWidth - 48, (innerHeight - 270) * 0.98));
    room.style.setProperty('--w', `${Math.max(200, w)}px`);
  };
  // The canvas is the tile: size its buffer to the tile's box.
  const fit = () => {
    size();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(tile.offsetWidth * dpr); canvas.height = Math.round(tile.offsetHeight * dpr);
  };
  fit();
  // The tile's shadow falls away from the lamp (same sense as the shader's light).
  const shade = (x, y) => {
    tile.style.setProperty('--sx', `${(-x * 10).toFixed(2)}px`);
    tile.style.setProperty('--sy', `${(10 + y * 8).toFixed(2)}px`);
  };

  if (t !== null) {
    render(t, knobs);
    shade(knobs.tiltX ?? 0, knobs.tiltY ?? 0);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Target light in -1..1, y up: the pointer's offset from the tile's centre over half the window.
  const target = { x: 0, y: 0 };
  let motion = false;
  const coarse = matchMedia('(pointer: coarse)').matches;
  hint.textContent = coarse ? 'Drag across the tile to move the light' : 'Move the pointer to move the light';
  // Attract: an ellipse round the tile's centre, about seven seconds a lap, eased in over the first second and a
  // half so the light leaves its rest without a jump. It drives the same target the pointer does.
  let attract = true;
  const stopAttract = () => { attract = false; };
  addEventListener('pointerdown', stopAttract);
  addEventListener('keydown', stopAttract);
  addEventListener('pointermove', e => {
    stopAttract();
    if (motion) return;
    const r = tile.getBoundingClientRect();
    target.x = clamp1((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.5));
    target.y = clamp1(-(e.clientY - (r.top + r.height / 2)) / (innerHeight * 0.5));
  });
  const home = () => { if (!motion) { target.x = 0; target.y = 0; } };
  document.documentElement.addEventListener('pointerleave', home);
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') home(); });

  // Phones: the device's own tilt, 30 degrees to the full range, as the installed component does. Beta is
  // measured from where the phone was held when motion started, so any comfortable grip is flat.
  let restBeta = null;
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    stopAttract();
    if (!motion) { motion = true; hint.textContent = 'Turn your phone'; }
    if (restBeta === null) restBeta = e.beta;
    const angle = (screen.orientation && screen.orientation.angle) || 0;
    let gx = e.gamma, by = restBeta - e.beta;
    if (angle === 90) [gx, by] = [-(restBeta - e.beta), e.gamma];
    else if (angle === 270 || angle === -90) [gx, by] = [restBeta - e.beta, -e.gamma];
    target.x = clamp1(gx / 30);
    target.y = clamp1(by / 30);
  };
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    // iOS Safari asks for motion only from a tap.
    const allow = document.createElement('button');
    allow.className = 'ck-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    hint.replaceChildren(allow);
    allow.addEventListener('click', async () => {
      try {
        if (await DOE.requestPermission() === 'granted') { addEventListener('deviceorientation', onTilt); hint.textContent = 'Turn your phone'; }
        else hint.textContent = 'Drag across the tile to move the light';
      } catch { hint.textContent = 'Drag across the tile to move the light'; }
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the light parked a little right of the rest, where the reflection sits on the tile with cracks
  // glinting round it, then nothing moves. Re-read whenever the preference changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const poster = { ...knobs, tiltX: 0.2, tiltY: 0.05 };
  const still = () => { fit(); render(2, poster); shade(poster.tiltX, poster.tiltY); };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      const s = (now - t0) / 1000, ease = Math.min(1, s / 1.5), grow = ease * ease * (3 - 2 * ease);
      const a = s * (Math.PI * 2 / 7) + Math.PI * 0.75;
      target.x = 0.55 * Math.cos(a) * grow;
      target.y = 0.4 * Math.sin(a) * grow;
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    render((now - t0) / 1000, { ...knobs, tiltX: pos.x, tiltY: pos.y });
    shade(pos.x, pos.y);
    raf = requestAnimationFrame(loop);
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { still(); return; }
    last = performance.now();
    loop(last);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { if (reduce.matches) still(); else fit(); });
  apply();
}
