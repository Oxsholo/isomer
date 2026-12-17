// Letterpress demo: an invitation card on cotton stock. Hand-written, not generated; index.html (generated from
// specs/letterpress.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas is the card: the shader draws the paper and presses the heading into it; the set lines are HTML,
// printed on the paper with a multiply blend so the grain shows through the ink.
// Desktop: the pointer carries the light across the card through the shared critically damped pointer spring.
// Phones: tap once to allow motion, then the phone's own tilt moves the light; until then a drag does.
// Attract: until the first real input, the light sweeps slowly across the card on its own, so a card shows
// the impression catching light. The first pointer move, press, key or tilt ends it for good.
// Reduced motion: one fixed light, no clock, no follow, no sweep; the preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the card and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
html, body { background: #070708; }
.lp-stage { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 26px; padding: 24px;
  background: radial-gradient(70% 60% at 42% 40%, #17161A 0%, #0C0C0E 52%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased; }
.lp-card { position: relative; width: min(440px, calc(100vw - 40px), calc((100vh - 120px) * 0.714)); aspect-ratio: 5 / 7;
  border-radius: 3px; touch-action: none; overflow: hidden;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05), 0 2px 3px rgba(0, 0, 0, 0.35), 0 26px 60px -22px rgba(0, 0, 0, 0.85), 0 60px 110px -40px rgba(0, 0, 0, 0.7); }
.lp-card canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
.lp-face { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; text-align: center;
  padding: 11% 10% 9%; box-sizing: border-box; color: #2B2621; mix-blend-mode: multiply; pointer-events: none; }
.lp-invite { position: absolute; left: 0; right: 0; bottom: calc(50% + 50px); margin: 0 auto; max-width: 15em; padding: 0 10%;
  font-size: 15px; line-height: 1.5; font-weight: 420; word-spacing: 0.05em; color: #4A433B; text-wrap: balance; }
.lp-mark { width: 30px; height: 30px; color: #8C8278; }
.lp-head { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.lp-under { position: absolute; left: 0; right: 0; top: calc(50% + 54px); margin: 0; padding: 0 10%;
  font-size: 15px; line-height: 1.5; font-weight: 450; letter-spacing: -0.005em; word-spacing: 0.05em; color: #3B352F; }
.lp-rule { position: absolute; left: 50%; top: calc(50% + 102px); width: 28px; height: 1px; margin-left: -14px; background: #9C9388; }
.lp-when { margin-top: auto; font-size: 13.5px; line-height: 1.6; font-weight: 420; word-spacing: 0.05em; color: #5A5249; }
.lp-when b { display: block; font-weight: 560; color: #3B352F; }
.lp-hint { margin: 0; font-size: 13.5px; color: #6F6C67; letter-spacing: 0.005em; text-align: center; min-height: 34px; display: grid; place-items: center; }
.lp-allow { font: inherit; font-size: 14px; font-weight: 550; color: #F3F1EC; background: #19191C; border: 0; border-radius: 999px;
  padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); word-spacing: 0.1em; }
.lp-allow:hover { background: #222226; }
@media (max-width: 480px) {
  .lp-invite { font-size: 13.5px; bottom: calc(50% + 46px); } .lp-under { font-size: 13.5px; top: calc(50% + 48px); }
  .lp-rule { top: calc(50% + 90px); } .lp-when { font-size: 12.5px; } .lp-mark { width: 26px; height: 26px; }
}
`;

// The studio's mark at the head of the card: a press platen over a sheet, in a fine warm grey.
const MARK = `<svg class="lp-mark" viewBox="0 0 30 30" fill="none" aria-hidden="true">
  <circle cx="15" cy="15" r="13.4" stroke="currentColor" stroke-width="1"/>
  <path d="M8.5 11.5h13M15 6.5v5M9.5 18.5h11v3.5h-11z" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/>
</svg>`;

const FACE = `
<div class="lp-face">
  ${MARK}
  <p class="lp-invite">Marguerite Vallon invites you to the opening of her</p>
  <h1 class="lp-head">Atelier</h1>
  <p class="lp-under">Paper, letterpress and binding</p>
  <span class="lp-rule" aria-hidden="true"></span>
  <p class="lp-when"><b>Friday 9 May, from seven</b>14 Rue des Papetiers, Lyon</p>
</div>`;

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
  const stage = document.createElement('div');
  stage.className = 'lp-stage';
  const card = document.createElement('article');
  card.className = 'lp-card';
  card.setAttribute('aria-label', 'Invitation: the opening of Atelier, Friday 9 May, from seven, 14 Rue des Papetiers, Lyon');
  card.appendChild(canvas);
  card.insertAdjacentHTML('beforeend', FACE);
  const hint = document.createElement('p');
  hint.className = 'lp-hint';
  stage.append(card, hint);
  document.body.appendChild(stage);

  // The canvas is the card: size its buffer to the card's layout box.
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(card.offsetWidth * dpr); canvas.height = Math.round(card.offsetHeight * dpr);
  };
  fit();

  if (t !== null) {
    render(t, knobs);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Target light offset in -1..1, y up: the pointer's offset from the card's centre over half the window, so the
  // light swings toward the side the pointer is on. Back to rest when the pointer leaves or a touch lifts.
  const rest = { x: knobs.tiltX ?? 0, y: knobs.tiltY ?? 0 };
  const target = { ...rest };
  let motion = false;
  const coarse = matchMedia('(pointer: coarse)').matches;
  hint.textContent = coarse ? 'Drag across the card to move the light' : 'Move the pointer to move the light';
  // Attract: an ellipse round the rest light, about six seconds a lap, eased in over the first second and a half
  // so the light leaves its rest without a jump. It drives the same target the pointer does, through the same
  // follow spring.
  let attract = true;
  const stopAttract = () => { attract = false; };
  addEventListener('pointerdown', stopAttract);
  addEventListener('keydown', stopAttract);
  addEventListener('pointermove', e => {
    stopAttract();
    if (motion) return;
    const r = card.getBoundingClientRect();
    target.x = rest.x + clamp1((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.5));
    target.y = rest.y + clamp1(-(e.clientY - (r.top + r.height / 2)) / (innerHeight * 0.5));
  });
  const home = () => { if (!motion) { target.x = rest.x; target.y = rest.y; } };
  document.documentElement.addEventListener('pointerleave', home);
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') home(); });

  // Phones: the device's own tilt, measured from where the phone was held when motion started, so any
  // comfortable grip is the rest. 28 degrees fills -1..1.
  let restPose = null;
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    stopAttract();
    if (!motion) { motion = true; hint.textContent = 'Turn your phone'; }
    if (restPose === null) restPose = { beta: e.beta, gamma: e.gamma };
    const angle = (screen.orientation && screen.orientation.angle) || 0;
    let gx = e.gamma - restPose.gamma, by = restPose.beta - e.beta;
    if (angle === 90) [gx, by] = [-by, gx];
    else if (angle === 270 || angle === -90) [gx, by] = [by, -gx];
    target.x = rest.x + clamp1(gx / 28);
    target.y = rest.y + clamp1(by / 28);
  };
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    // iOS Safari asks for motion only from a tap.
    const allow = document.createElement('button');
    allow.className = 'lp-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    hint.replaceChildren(allow);
    allow.addEventListener('click', async () => {
      try {
        if (await DOE.requestPermission() === 'granted') { addEventListener('deviceorientation', onTilt); hint.textContent = 'Turn your phone'; }
        else hint.textContent = 'Drag across the card to move the light';
      } catch { hint.textContent = 'Drag across the card to move the light'; }
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the light at rest, drawn once; nothing moves or follows. Re-read whenever the preference changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); render(0, { ...knobs, tiltX: rest.x, tiltY: rest.y }); };
  const pos = { ...rest }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      const s = (now - t0) / 1000, ease = Math.min(1, s / 1.5), grow = ease * ease * (3 - 2 * ease);
      const a = s * (Math.PI * 2 / 6) + Math.PI;
      target.x = rest.x + 0.75 * Math.cos(a) * grow;
      target.y = rest.y + 0.45 * Math.sin(a) * grow;
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    render((now - t0) / 1000, { ...knobs, tiltX: pos.x, tiltY: pos.y });
    raf = requestAnimationFrame(loop);
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    // The hint promises movement, so it goes while the light is held still.
    hint.style.visibility = reduce.matches ? 'hidden' : '';
    if (reduce.matches) { still(); return; }
    last = performance.now();
    loop(last);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { if (reduce.matches) still(); else fit(); });
  apply();
}
