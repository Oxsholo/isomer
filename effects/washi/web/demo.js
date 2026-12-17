// Washi demo: a tea ceremony booking card printed on handmade paper. Hand-written, not generated; index.html
// (generated from specs/washi.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas is the sheet itself (the shader draws the paper, its fibres and the torn edge); two still impressions of
// the same paper sit underneath it, made with the existing context. The booking is printed on
// it in HTML in a dark ink, with a small red seal, and the lamp glows through from behind.
// Live: the pointer (or the phone's tilt) moves the lamp behind the sheet through one critically damped spring, the
// same in every Isomer demo. Phones: iOS asks for motion only from a tap, so a "Tilt with your phone" button appears
// there. Attract: until the first real input the lamp drifts slowly round behind the sheet on its own; the first
// pointer move, press, key or tilt ends it for good.
// The guest count and the button are real: the count steps between one and four and the total follows; the button
// toggles to Requested and back. Nothing navigates.
// Reduced motion: the poster frame (t=1) with the lamp at rest, no clock, no follow; re-read when it changes.
// ?t=<s>&demo renders that one frame with the card and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #0A0908; }
.wa-stage { box-sizing: border-box; position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; gap: 28px; padding: 40px 20px; overflow: auto;
  background: radial-gradient(70% 60% at 50% 42%, #15120F 0%, #0B0A09 60%, #080707 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #2B2119;
  -webkit-font-smoothing: antialiased; }
/* A drop-shadow filter rasterises the entire stack, including the ink, at the scaled card size in WebKit.
   Give the stack its own shadow and keep the text and torn edges out of the shadow filter. */
.wa-card { position: relative; isolation: isolate; flex: none; margin-top: auto; width: min(380px, calc(100vw - 56px)); touch-action: pan-y;
  box-shadow: 0 30px 100px rgba(0, 0, 0, 0.6); }
.wa-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; background: transparent; }
.wa-card canvas.wa-under { inset: -32px; width: calc(100% + 64px) !important; height: calc(100% + 64px) !important; pointer-events: none; }
.wa-under.far { z-index: 0; }
.wa-under.near { z-index: 1; }
.wa-under.plain { filter: brightness(0.8); }
.wa-paper { z-index: 2; }
/* Ink on paper: dark, slightly warm, multiplied into the sheet so the fibres show through the print. */
.wa-face { position: relative; box-sizing: border-box; z-index: 3; min-height: 475px; padding: 11% 10% 10%; display: flex; flex-direction: column; mix-blend-mode: multiply; pointer-events: none; }
.wa-kicker { margin: 0; font-size: 12.5px; font-weight: 560; letter-spacing: 0.01em; color: rgba(43, 33, 25, 0.66); word-spacing: 0.05em; }
.wa-title { margin: 10px 0 0; font-size: clamp(30px, 8.6vw, 38px); line-height: 1.0; font-weight: 600; font-stretch: 108%; letter-spacing: -0.035em; color: #241A12; }
.wa-sub { margin: 10px 0 0; font-size: 14.5px; line-height: 1.5; color: rgba(43, 33, 25, 0.78); word-spacing: 0.05em; max-width: 26ch; }
.wa-rule { height: 1px; margin: 18px 0 14px; background: rgba(43, 33, 25, 0.22); }
.wa-facts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 16px; margin: 0; }
.wa-facts dt { font-size: 12px; color: rgba(43, 33, 25, 0.6); margin-bottom: 2px; }
.wa-facts dd { margin: 0; font-size: 14.5px; font-weight: 560; color: #2B2119; }
.wa-spacer { flex: 1; min-height: 24px; }
.wa-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; pointer-events: auto; mix-blend-mode: normal; }
.wa-guests { display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 560; color: #2B2119; }
.wa-step { width: 30px; height: 30px; border-radius: 999px; border: 1px solid rgba(43, 33, 25, 0.35); background: transparent; color: #2B2119;
  font: inherit; font-size: 16px; line-height: 1; cursor: pointer; display: grid; place-items: center; transition: background 120ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.wa-step:hover { background: rgba(43, 33, 25, 0.08); }
.wa-step:disabled { opacity: 0.35; cursor: default; background: transparent; }
.wa-total { font-size: 15px; font-weight: 600; color: #2B2119; }
.wa-cta { margin-top: 14px; display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; border: 0; border-radius: 10px; padding: 13px 16px;
  font: inherit; font-size: 15px; font-weight: 600; word-spacing: 0.1em; color: #F5EEE2; background: #2B2119; cursor: pointer; pointer-events: auto;
  transition: transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1), background 120ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.wa-cta:hover { transform: translateY(-1px); }
.wa-cta:active { transform: translateY(1px) scale(0.99); }
.wa-cta[aria-pressed="true"] { background: transparent; color: #2B2119; box-shadow: inset 0 0 0 1px rgba(43, 33, 25, 0.4); }
.wa-seal { position: absolute; z-index: 4; top: 9%; right: 9%; width: 38px; height: 38px; border-radius: 7px; background: #B5361F; opacity: 0.86;
  display: grid; place-items: center; mix-blend-mode: multiply; transform: rotate(-4deg); }
.wa-seal svg { width: 24px; height: 24px; color: #F2D9C6; }
.wa-hint { flex: none; margin: 0 0 auto; font-size: 13.5px; color: #6F6C67; letter-spacing: 0.005em; text-align: center; min-height: 34px; display: grid; place-items: center; }
.wa-allow { font: inherit; font-size: 14px; font-weight: 550; color: #F3F1EC; background: #19191C; border: 0; border-radius: 999px;
  padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); word-spacing: 0.1em;
  transition: background 200ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.wa-allow:hover { background: #222226; }
button:focus-visible { outline: 2px solid #B5361F; outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .wa-stage * { transition: none; } .wa-cta:hover, .wa-cta:active { transform: none; } }
@media (max-width: 380px) { .wa-sub { font-size: 13.5px; } .wa-facts dd { font-size: 13.5px; } }
`;

// The seal: a cup seen from the side with a curl of steam, cut into the red.
const SEAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11h12v2a6 6 0 0 1-12 0z"/><path d="M17 12h1.5a2 2 0 0 1 0 4H16"/><path d="M10 4c-1 1 1 2 0 3.5M13 4c-1 1 1 2 0 3.5"/></svg>';

const FACE = `
<div class="wa-face">
  <p class="wa-kicker">Afternoon tea gathering</p>
  <h1 class="wa-title">Chanoyu at Kōdai-ji</h1>
  <p class="wa-sub">Thick tea, then thin, in the garden tea house. Two hours, seated on tatami.</p>
  <div class="wa-rule"></div>
  <dl class="wa-facts">
    <div><dt>Date</dt><dd>Sat 18 April</dd></div>
    <div><dt>Time</dt><dd>14:00</dd></div>
    <div><dt>Host</dt><dd>Sōsei Mori</dd></div>
    <div><dt>Place</dt><dd>Higashiyama, Kyoto</dd></div>
  </dl>
  <div class="wa-spacer"></div>
  <div class="wa-row">
    <div class="wa-guests"><button class="wa-step" type="button" data-d="-1" aria-label="Fewer guests">−</button><span class="wa-n">2 guests</span><button class="wa-step" type="button" data-d="1" aria-label="More guests">+</button></div>
    <span class="wa-total">¥17,600</span>
  </div>
  <button class="wa-cta" type="button" aria-pressed="false">Request seats</button>
</div>
<div class="wa-seal" aria-hidden="true">${SEAL}</div>`;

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
// Phone tilt in screen axes, the same in every Isomer demo that reads it: gravity from beta and gamma, turned by
// the screen angle, then read back as degrees, so one mapping serves portrait and landscape.
function screenTilt(e) {
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
  const dx = Math.cos(b) * Math.sin(g), dy = -Math.sin(b);
  const a = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180;
  const x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
  const beta = Math.asin(Math.max(-1, Math.min(1, -y)));
  const gamma = Math.asin(Math.max(-1, Math.min(1, x / Math.max(Math.cos(beta), 0.001))));
  return { beta: beta * 180 / Math.PI, gamma: gamma * 180 / Math.PI };
}
const clamp1 = v => Math.max(-1, Math.min(1, v));

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('div');
  stage.className = 'wa-stage';
  const card = document.createElement('article');
  card.className = 'wa-card';
  card.setAttribute('aria-label', 'Tea ceremony booking, Chanoyu at Kōdai-ji');
  // The two sheets underneath, each a still canvas a little larger than the card with its sheet drawn into it already
  // turned, darkened and shadowed. As turned layers with filters, WebKit rasterised them again at the card's scale,
  // differently from one visit to the next, so a card's torn edges no longer matched its poster.
  // [depth, x, y, degrees]: the far sheet, then the near one over it.
  const M = 32;
  const sheets = [['far', -6, 8, -3], ['near', 7, 5, 2]].map(([depth, x, y, deg]) => {
    const el = document.createElement('canvas');
    el.className = `wa-under ${depth}`;
    el.setAttribute('aria-hidden', 'true');
    card.appendChild(el);
    return { el, x, y, deg };
  });
  canvas.setAttribute('aria-hidden', 'true');
  canvas.classList.add('wa-paper');
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  const hint = document.createElement('p');
  hint.className = 'wa-hint';
  stage.append(card, hint);
  document.body.appendChild(stage);

  // The honest controls: one to four guests at ¥8,800 each, and the button toggles the request.
  let guests = 2;
  const n = card.querySelector('.wa-n'), total = card.querySelector('.wa-total');
  n.setAttribute('aria-live', 'polite');
  const steps = card.querySelectorAll('.wa-step');
  const show = () => {
    n.textContent = `${guests} ${guests === 1 ? 'guest' : 'guests'}`;
    total.textContent = `¥${(guests * 8800).toLocaleString('en-US')}`;
    steps[0].disabled = guests <= 1; steps[1].disabled = guests >= 4;
  };
  for (const b of steps) b.addEventListener('click', () => { guests = Math.max(1, Math.min(4, guests + Number(b.dataset.d))); show(); });
  show();
  const cta = card.querySelector('.wa-cta');
  cta.addEventListener('click', () => {
    const on = cta.getAttribute('aria-pressed') !== 'true';
    cta.setAttribute('aria-pressed', String(on));
    cta.textContent = on ? 'Requested · tap to undo' : 'Request seats';
  });

  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(card.offsetWidth * dpr); canvas.height = Math.round(card.offsetHeight * dpr);
    const { width: cw, height: ch } = card.getBoundingClientRect();
    // Copy immediately after drawing, before the non-preserved WebGL buffer is cleared. The rear sheets use
    // 2D contexts, leaving just one WebGL context on this page. Resizing rebuilds their finished stills.
    render(1, { ...knobs, backlightStrength: 0.65, px: 0.4, py: 0.6 });
    // One drawImage per sheet, its context set up first: before the effect can draw, the demo host makes that copy
    // later, with the context as it is then (frame.html, deferCopy), so nothing may be drawn on it after.
    for (const s of sheets) {
      s.el.width = Math.round((cw + 2 * M) * dpr); s.el.height = Math.round((ch + 2 * M) * dpr);
      const ctx = s.el.getContext('2d');
      const sx = s.el.width / (cw + 2 * M), sy = s.el.height / (ch + 2 * M);
      ctx.setTransform(sx, 0, 0, sy, 0, 0);
      ctx.translate(M + cw / 2 + s.x, M + ch / 2 + s.y);
      ctx.rotate(s.deg * Math.PI / 180);
      // (a browser without canvas filters darkens the element instead)
      if ('filter' in ctx) ctx.filter = 'brightness(0.8)'; else s.el.classList.add('plain');
      ctx.shadowColor = 'rgba(0, 0, 0, 0.2)'; ctx.shadowOffsetY = 3 * sy; ctx.shadowBlur = 5 * sy;
      ctx.drawImage(canvas, -cw / 2, -ch / 2, cw, ch);
    }
  };
  // The content sets the sheet's height. Measure after Mona Sans loads so live and frozen frames use the
  // same paper geometry, including when a fallback font has different line breaks.
  await document.fonts.ready;
  fit();
  // The card can still change size after that (a frame that settles its layout a moment later: the phone frame's): the
  // sheets are copied again whenever it does, so they are always the paper at the card's size, never an earlier one's
  // stretched (flat, straight-edged backing sheets in WebKit).
  let lastSize = `${card.offsetWidth}x${card.offsetHeight}`;
  new ResizeObserver(() => { const now = `${card.offsetWidth}x${card.offsetHeight}`; if (now !== lastSize) { lastSize = now; fit(); } }).observe(card);

  if (t !== null) {
    render(t, knobs);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // The lamp's target, 0..1 of the card with y up: under the pointer, or offset by the phone's tilt. At rest it sits
  // where the spec's px, py rest, up and to the right of the middle.
  const REST = { x: knobs.px ?? 0.66, y: knobs.py ?? 0.64 };
  const target = { ...REST };
  let motion = false, attract = true;
  const coarse = matchMedia('(pointer: coarse)').matches;
  hint.textContent = coarse ? 'Drag across the paper to move the lamp' : 'Move the pointer to move the lamp behind the paper';
  const stopAttract = () => { attract = false; };
  addEventListener('pointerdown', stopAttract);
  addEventListener('keydown', stopAttract);
  const clampL = v => Math.max(-0.2, Math.min(1.2, v));
  addEventListener('pointermove', e => {
    stopAttract();
    if (motion) return;
    const r = card.getBoundingClientRect();
    target.x = clampL((e.clientX - r.left) / r.width);
    target.y = clampL(1 - (e.clientY - r.top) / r.height);
  });
  document.documentElement.addEventListener('pointerleave', () => { if (!motion) { target.x = REST.x; target.y = REST.y; } });
  // Level is the phone held 45 degrees back; 30 degrees either way carries the lamp half a card.
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    stopAttract();
    if (!motion) { motion = true; hint.textContent = 'Turn your phone'; }
    const { beta, gamma } = screenTilt(e);
    target.x = clampL(0.5 + 0.5 * clamp1(gamma / 30));
    target.y = clampL(0.5 + 0.5 * clamp1((45 - beta) / 30));
  };
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    const allow = document.createElement('button');
    allow.className = 'wa-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    hint.replaceChildren(allow);
    allow.addEventListener('click', async () => {
      stopAttract();
      try {
        if (await DOE.requestPermission() === 'granted') { addEventListener('deviceorientation', onTilt); hint.textContent = 'Turn your phone'; }
        else hint.textContent = 'Drag across the paper to move the lamp';
      } catch { hint.textContent = 'Drag across the paper to move the lamp'; }
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the poster frame with the lamp at rest.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); render(1, { ...knobs, px: REST.x, py: REST.y }); };
  const pos = { ...REST }, vel = { x: 0, y: 0 };
  let t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      // The lamp drifts round behind the sheet, about twelve seconds a lap, eased in from rest.
      const s = (now - t0) / 1000, ease = Math.min(1, s / 2), grow = ease * ease * (3 - 2 * ease);
      const a = s * Math.PI * 2 / 12;
      target.y = REST.y + 0.22 * Math.sin(a) * grow;
      target.x = REST.x + (Math.cos(a) - 1) * 0.28 * grow;
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    // The clock starts at the poster moment, so the first frame is the one reduced motion shows.
    render(1 + (now - t0) / 1000, { ...knobs, px: pos.x, py: pos.y });
    raf = requestAnimationFrame(loop);
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { still(); return; }
    fit();
    // The clock starts here, after the sheets are drawn, so the first frame is the poster moment itself.
    last = t0 = performance.now();
    loop(last);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { if (reduce.matches) still(); else fit(); });
  apply();
}
