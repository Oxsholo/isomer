// Dusk, the landing page in the approved browser frame. Page content stays out of checker captures.
// It is an example page inside a site, so nothing in it pretends: the nav is text, not links; Sign in toggles a
// signed-in avatar, Start tonight books tonight's session (and undoes it), How it works opens a short sheet.
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).
const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.ember-site, .ember-site * { box-sizing: border-box; }
.ember-site { position: fixed; inset: 0; z-index: 1; display: flex; flex-direction: column; color: #f5f2ee;
  font-family: 'Mona Sans', ui-sans-serif, system-ui, sans-serif; font-weight: 420; line-height: 1.6; word-spacing: 0.05em;
  -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
.ember-site h1, .ember-site p { margin: 0; }
.ember-site button { font: inherit; color: inherit; border: 0; cursor: pointer; word-spacing: 0.1em; }
.ember-site a { color: inherit; text-decoration: none; }
.ember-site :focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; }
.ember-nav { display: flex; align-items: center; gap: 22px; padding: 18px 26px; font-size: 12.5px; font-weight: 500; color: rgba(245,242,238,0.62); }
.ember-nav .ember-link { cursor: default; }
.ember-nav .ember-logo { display: flex; align-items: center; gap: 8px; color: #f5f2ee; font-weight: 640; font-stretch: 110%; font-size: 14px; letter-spacing: -0.02em; margin-right: auto; }
.ember-logo i { width: 14px; height: 14px; border-radius: 50%; background: radial-gradient(circle at 50% 120%, #ffb08a, var(--accent) 40%, #3a1405 75%); box-shadow: 0 0 10px color-mix(in srgb, var(--accent) 60%, transparent); }
.ember-nav button { height: 28px; padding: 0 12px; border-radius: 8px; background: rgba(255,255,255,0.08); color: #f5f2ee; box-shadow: 0 0 0 1px rgba(255,255,255,0.08) inset; }
.ember-nav .ember-me { display: inline-flex; align-items: center; gap: 8px; padding: 0 10px 0 4px; }
.ember-me i { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-size: 11px; font-weight: 640; color: #0a0a0a;
  background: radial-gradient(circle at 50% 120%, #ffd2b8, var(--accent) 70%); }
.ember-hero { flex: 1; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 24px 20px 0; }
.ember-hero small { font-size: 11.5px; font-weight: 520; color: rgba(245,242,238,0.55); margin-bottom: 14px; }
.ember-hero h1 { font-size: 42px; line-height: 1; font-weight: 560; font-stretch: 110%; letter-spacing: -0.04em; max-width: 470px; }
.ember-hero p { margin-top: 14px; font-size: 14px; color: rgba(245,242,238,0.6); max-width: 330px; line-height: 1.5; }
.ember-actions { display: flex; gap: 8px; margin-top: 22px; }
.ember-actions button { height: 34px; padding: 0 14px; border-radius: 9px; font-size: 12.5px; font-weight: 580; }
.ember-actions .ember-primary { background: #f5f2ee; color: #0a0a0a; }
.ember-actions .ember-secondary { background: rgba(12,12,13,0.62); box-shadow: 0 0 0 1px rgba(255,255,255,0.12) inset; }
.ember-actions .ember-primary[aria-pressed='true'] { background: rgba(12,12,13,0.62); color: #f5f2ee; box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 70%, transparent) inset; }
.ember-actions .ember-primary[aria-pressed='true']::before { content: ''; display: inline-block; width: 6px; height: 6px; margin-right: 8px; border-radius: 50%; vertical-align: 1px;
  background: var(--accent); box-shadow: 0 0 8px var(--accent); }
.ember-sheet { position: absolute; left: 50%; bottom: 22px; width: min(340px, calc(100% - 40px)); transform: translateX(-50%); padding: 16px 18px 14px; border-radius: 14px; text-align: left;
  background: rgba(12,12,13,0.78); box-shadow: 0 0 0 1px rgba(255,255,255,0.1) inset, 0 24px 48px -24px rgba(0,0,0,0.8); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); }
.ember-sheet[hidden] { display: none; }
.ember-sheet b { display: block; font-size: 13px; font-weight: 600; margin-bottom: 8px; }
.ember-sheet ol { margin: 0; padding-left: 18px; font-size: 12.5px; line-height: 1.55; color: rgba(245,242,238,0.72); }
.ember-sheet .ember-close { position: absolute; top: 8px; right: 8px; width: 26px; height: 26px; border-radius: 8px; background: transparent; color: rgba(245,242,238,0.6); font-size: 16px; line-height: 1; }
.ember-site button:hover { filter: brightness(1.1); }
@media (max-width: 480px) {
  .ember-nav { padding: 18px 20px; gap: 14px; }
  .ember-nav .ember-link { font-size: 11px; }
  .ember-nav .ember-link[data-page='journal'] { display: none; }
  .ember-hero { padding-top: 44px; }
  .ember-hero h1 { font-size: 38px; max-width: 340px; }
}
`;
const CONTENT = `
<nav class="ember-nav" aria-label="Dusk">
  <span class="ember-logo"><i aria-hidden="true"></i>Dusk</span>
  <span class="ember-link" data-page="sessions">Sessions</span><span class="ember-link" data-page="journal">Journal</span><span class="ember-link" data-page="pricing">Pricing</span>
  <button type="button" data-signin aria-pressed="false">Sign in</button>
</nav>
<main class="ember-hero">
  <small>New: evening wind-down for two</small>
  <h1>Wind down in ten minutes.</h1>
  <p>Guided evenings that pick up on your phone exactly where the web left off.</p>
  <div class="ember-actions"><button class="ember-primary" type="button" data-start aria-pressed="false">Start tonight</button><button class="ember-secondary" type="button" data-how aria-expanded="false" aria-controls="ember-how">How it works</button></div>
  <div class="ember-sheet" id="ember-how" role="dialog" aria-label="How Dusk works" hidden>
    <b>How it works</b>
    <ol><li>Pick ten, twenty or thirty minutes.</li><li>Dim the room and follow the light down.</li><li>Pick it up on your phone at the same moment.</li></ol>
    <button class="ember-close" type="button" aria-label="Close" data-close>×</button>
  </div>
</main>`;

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
  const site = document.createElement('div');
  site.className = 'ember-site';
  site.style.setProperty('--accent', knobs.accent ?? '#FF7A3D');
  site.innerHTML = CONTENT;
  document.body.appendChild(site);
  // The page's three buttons each do one small, real thing; each can be undone.
  const signin = site.querySelector('[data-signin]'), book = site.querySelector('[data-start]');
  const how = site.querySelector('[data-how]'), sheet = site.querySelector('.ember-sheet');
  signin.addEventListener('click', () => {
    const on = signin.getAttribute('aria-pressed') !== 'true';
    signin.setAttribute('aria-pressed', String(on));
    signin.classList.toggle('ember-me', on);
    signin.setAttribute('aria-label', on ? 'Signed in as Ana. Sign out' : 'Sign in');
    signin.innerHTML = on ? '<i aria-hidden="true">A</i>Ana' : 'Sign in';
  });
  book.addEventListener('click', () => {
    const on = book.getAttribute('aria-pressed') !== 'true';
    book.setAttribute('aria-pressed', String(on));
    book.textContent = on ? 'Tonight at 9:30' : 'Start tonight';
  });
  const showHow = (open) => { sheet.hidden = !open; how.setAttribute('aria-expanded', String(open)); };
  how.addEventListener('click', () => showHow(sheet.hidden));
  sheet.querySelector('[data-close]').addEventListener('click', () => showHow(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') showHow(false); });
  const fit = () => {
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  fit();
  await document.fonts.ready;
  if (t !== null) {
    render(t, knobs);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    document.title = 'ready';
    return;
  }
  const pos = { x: knobs.px ?? 0.5, y: knobs.py ?? 0.5 };
  const rest = { ...pos }, target = { ...pos }, velocity = { x: 0, y: 0 };
  site.addEventListener('pointermove', e => {
    const rect = canvas.getBoundingClientRect();
    target.x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    target.y = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
  });
  site.addEventListener('pointerleave', () => { target.x = target.y = 0.5; });
  // Poster frame is the approved mockup moment. Reduced motion renders it once, runs no clock and follows
  // nothing; the preference is re-read whenever it changes.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); render(3.4, { ...knobs, px: rest.x, py: rest.y }); };
  const start = performance.now();
  let last = start, raf = 0;
  function frame(now) {
    follow(pos, velocity, target, Math.min(0.05, (now - last) / 1000)); last = now;
    render((now - start) / 1000, { ...knobs, px: pos.x, py: pos.y });
    raf = requestAnimationFrame(frame);
  }
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { still(); return; }
    last = performance.now();
    frame(last);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { if (reduce.matches) still(); else fit(); });
  apply();
  document.title = 'ready';
}
