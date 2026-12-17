// Komorebi demo: a journal entry on a sunny desk. Hand-written, not generated; index.html (generated from
// specs/komorebi.yaml) imports it when there is no ?t, or when ?demo is set.
// The text is printed on the paper: it multiplies with the canvas, so the leaf shadows fall across the ink.
// Live: the pointer nudges the sun (px, py) through the shared critically damped pointer spring, so the shadows
// slide a little under the words. Reduced motion: the poster frame (t=2, sun at rest), no clock, no follow; the
// preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the entry and sets the title to 'ready'.
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.km-stage { position: fixed; inset: 0; display: flex; align-items: center; box-sizing: border-box;
  padding: 48px clamp(24px, 11vw, 176px); pointer-events: none;
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  color: #33291F; -webkit-font-smoothing: antialiased; }
.km-entry { width: min(31rem, 100%); mix-blend-mode: multiply; }
.km-day { margin: 0; font-size: clamp(44px, 5.2vw, 68px); line-height: 0.98; font-weight: 620; letter-spacing: -0.04em; }
.km-date { margin: 14px 0 0; font-size: 15px; line-height: 1.4; color: #514436; }
.km-body { margin-top: 36px; }
.km-body p { margin: 0 0 1.05em; font-size: 17.5px; line-height: 1.68; font-weight: 420; word-spacing: 0.04em; text-wrap: pretty; }
.km-tags { display: flex; flex-wrap: wrap; gap: 8px; margin: 30px 0 0; padding: 0; list-style: none; }
.km-tags li { padding: 7px 13px 7px; border-radius: 999px; border: 1px solid rgba(51, 41, 31, 0.2);
  font-size: 13px; line-height: 1; font-weight: 520; color: #463A2E; }
@media (max-width: 520px) {
  .km-stage { align-items: flex-start; padding: 104px 28px 40px; }
  .km-day { font-size: 46px; }
  .km-body { margin-top: 28px; }
  .km-body p { font-size: 16.5px; line-height: 1.66; }
}
`;

const ENTRY = `
<article class="km-entry" aria-label="Journal entry">
  <h1 class="km-day">Wednesday</h1>
  <p class="km-date">14 October, 7:40 in the morning</p>
  <div class="km-body">
    <p>Coffee on the back step before anyone else was up. The light came through the plane tree in small coins and settled on the table, and for once I let it.</p>
    <p>Three pages written, phone in the other room. The plan for today is short: post the letters, call home, finish the chapter. The rest can wait for the shade.</p>
  </div>
  <ul class="km-tags"><li>Morning</li><li>Gratitude</li><li>Slow days</li></ul>
</article>`;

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
  document.documentElement.style.background = knobs.paper ?? '#E8DFD0';
  const stage = document.createElement('div');
  stage.className = 'km-stage';
  stage.innerHTML = ENTRY;
  document.body.appendChild(stage);
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  };

  if (t !== null) {
    render(t, knobs);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Target sun nudge in -1..1, y up: the pointer's place on the page, back to rest when it leaves.
  const rest = { x: knobs.px ?? 0, y: knobs.py ?? 0 };
  const target = { ...rest };
  addEventListener('pointermove', e => {
    target.x = (e.clientX / innerWidth - 0.5) * 2;
    target.y = -(e.clientY / innerHeight - 0.5) * 2;
  });
  document.documentElement.addEventListener('pointerleave', () => { target.x = rest.x; target.y = rest.y; });

  // Reduced motion: the poster frame with the sun at rest, and nothing follows. Re-read when the preference changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); render(2, { ...knobs, px: rest.x, py: rest.y }); };
  const pos = { ...target }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    render((now - t0) / 1000, { ...knobs, px: pos.x, py: pos.y });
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
