// Orb demo: an "assistant is listening" state in a voice app. The transparent orb sits on the host screen, which
// is dark glass; its shadow and rim light fall on that host. Hand-written, not generated; index.html (generated
// from specs/orb.yaml) imports it when there is no ?t, or when ?demo is set.
// Live: the rim light follows the pointer through the shared critically damped pointer spring; with no pointer the
// light drifts on a slow path of its own. The sphere breathes on the clock (the shader's breath knob).
// Reduced motion: the poster frame (t=3), the light at rest, no clock and no follow; the preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the screen and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.or-screen, .or-screen * { box-sizing: border-box; }
.or-screen { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; color: #F3F1EC; overflow: auto;
  background: radial-gradient(120% 70% at 50% 38%, #17171A 0%, #0D0D0F 55%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; font-weight: 420; word-spacing: 0.05em;
  -webkit-font-smoothing: antialiased; padding: calc(env(safe-area-inset-top, 0px) + 28px) 24px calc(env(safe-area-inset-bottom, 0px) + 28px); }
.or-top { width: min(100%, 440px); display: flex; align-items: center; justify-content: space-between; font-size: 13px; color: #A6A29B; }
.or-top b { font-weight: 560; color: #F3F1EC; letter-spacing: -0.01em; }
.or-status { display: inline-flex; align-items: center; gap: 8px; }
.or-status i { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 10px var(--accent); }
.or-stage { position: relative; flex: 1 1 auto; width: min(100%, 440px); min-height: 280px; max-height: 400px; margin-top: 8px; }
.or-stage canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; pointer-events: none; }
.or-words { width: min(100%, 440px); text-align: center; }
.or-words h1 { margin: 0; font-size: 15px; font-weight: 560; color: #A6A29B; letter-spacing: 0; }
.or-words p { margin: 10px 0 0; font-size: 26px; line-height: 1.2; font-weight: 500; font-stretch: 108%; letter-spacing: -0.03em; }
.or-words p span { color: #6F6C67; }
.or-stop { margin-top: 26px; height: 48px; padding: 0 26px; border: 0; border-radius: 999px; background: #222226; color: #F3F1EC;
  font: inherit; font-size: 14.5px; font-weight: 550; word-spacing: 0.1em; cursor: pointer; transition: background 180ms cubic-bezier(.2, .8, .2, 1); }
.or-stop:hover { background: #2C2C30; }
.or-stop:focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; }
@media (max-height: 640px) { .or-words p { font-size: 22px; } .or-stop { margin-top: 16px; } }
`;

const CONTENT = `
<div class="or-top"><b>Halo</b><span class="or-status"><i></i>Listening</span></div>
<div class="or-stage" role="img" aria-label="A glass orb, breathing while the assistant listens"></div>
<div class="or-words">
  <h1>Go ahead, I’m listening</h1>
  <p>“Remind me to call Dana at five<span>…</span>”</p>
  <button class="or-stop" type="button" aria-pressed="false">Stop listening</button>
</div>`;

const POSTER_T = 3;
const REST = { x: 0.2, y: 0.8 };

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
  const screen = document.createElement('main');
  screen.className = 'or-screen';
  screen.style.setProperty('--accent', knobs.accent ?? '#FFA45C');
  screen.setAttribute('aria-label', 'Voice assistant');
  screen.innerHTML = CONTENT;
  const slot = screen.querySelector('.or-stage');
  slot.appendChild(canvas);
  document.body.appendChild(screen);

  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(slot.clientWidth * dpr); canvas.height = Math.round(slot.clientHeight * dpr);
  };
  fit();
  const slotPoint = e => {
    const r = slot.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height };
  };

  if (t !== null) {
    render(t, knobs);
    new ResizeObserver(() => { fit(); render(t, knobs); }).observe(slot);
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // The light's target: the pointer while it is over the page, else a slow drift round the rest position.
  const rest = { x: knobs.px ?? REST.x, y: knobs.py ?? REST.y };
  const target = { ...rest }, pos = { ...rest }, vel = { x: 0, y: 0 };
  let pointer = false;
  addEventListener('pointermove', e => { pointer = true; Object.assign(target, slotPoint(e)); });
  document.documentElement.addEventListener('pointerleave', () => { pointer = false; });

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const t0 = performance.now();
  let last = t0, raf = 0;
  // Stop listening holds the orb where it is (its clock stops); Listen again carries on from there.
  let held = 0, stoppedAt = null;
  const stop = screen.querySelector('.or-stop');
  stop.addEventListener('click', () => {
    const now = performance.now();
    if (stoppedAt === null) stoppedAt = now; else { held += now - stoppedAt; stoppedAt = null; }
    stop.setAttribute('aria-pressed', String(stoppedAt !== null));
    stop.textContent = stoppedAt !== null ? 'Listen again' : 'Stop listening';
  });
  const loop = now => {
    const time = ((stoppedAt ?? now) - t0 - held) / 1000;
    if (!pointer) {
      target.x = rest.x + 0.45 * Math.sin(time * 0.31);
      target.y = rest.y + 0.18 * Math.sin(time * 0.23 + 0.8);
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    render(time, { ...knobs, px: pos.x, py: pos.y });
    raf = requestAnimationFrame(loop);
  };
  const still = () => { fit(); render(POSTER_T, { ...knobs, px: rest.x, py: rest.y }); };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { still(); return; }
    last = performance.now();
    loop(last);
  };
  reduce.addEventListener('change', apply);
  new ResizeObserver(() => { fit(); if (reduce.matches) still(); }).observe(slot);
  await document.fonts.ready;
  apply();
}
