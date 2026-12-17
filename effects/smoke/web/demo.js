// Smoke demo: a focus timer burning down beside a thread of incense smoke. Hand-written, not generated;
// index.html (generated from specs/smoke.yaml) imports it when there is no ?t, or when ?demo is set.
// Live: the pointer's side of the screen is the breath. px goes through a critically damped spring, a slow one
// (omega 7, about 0.7 s to settle): air does not answer a hand in 170 ms, and a quick lean makes the whole
// upper thread flick. Until the first real pointer or touch the breath drifts on its own (attract), so a card
// shows the thread leaning; the first input ends it for good.
// Reduced motion: the poster frame (t=1), no clock, no breath; the preference is re-read when it changes.
// ?t=<s>&demo renders that one frame with the timer and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.sm-stage { position: fixed; inset: 0; --ink: var(--accent); --paper: 0;
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; }
/* The thread rises at 64 percent of the width (specs/smoke.yaml); the timer stands to its left. */
.sm-panel { position: absolute; left: 24px; right: calc(36% + 56px); bottom: max(9%, 64px); min-width: 188px; max-width: 420px; margin-left: auto;
  display: grid; gap: 0; }
.sm-eyebrow { margin: 0 0 14px; font-size: 13.5px; font-weight: 440; letter-spacing: 0.005em; word-spacing: 0.05em; color: rgba(243, 241, 236, 0.5); }
.sm-time { margin: 0; display: grid; gap: 6px; }
.sm-num { font-size: clamp(104px, 21vh, 200px); line-height: 0.82; font-weight: 300; font-stretch: 122%; letter-spacing: -0.05em; margin-left: -0.04em; }
.sm-unit { font-size: 19px; font-weight: 500; letter-spacing: -0.01em; word-spacing: 0.05em; color: rgba(243, 241, 236, 0.86); }
.sm-sub { margin: 18px 0 0; max-width: 17em; font-size: 15px; line-height: 1.55; font-weight: 420; word-spacing: 0.05em; color: rgba(243, 241, 236, 0.5); text-wrap: balance; }
.sm-actions { margin-top: 28px; display: flex; gap: 8px; align-items: center; }
.sm-btn { font: inherit; font-size: 15px; font-weight: 580; word-spacing: 0.1em; border: 0; border-radius: 14px; padding: 12px 18px; cursor: pointer;
  transition: transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1), background 200ms cubic-bezier(0.2, 0.8, 0.2, 1), color 200ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.sm-primary { background: var(--accent); color: #17140F; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45); }
.sm-primary:hover { background: color-mix(in srgb, var(--accent) 88%, white); }
.sm-ghost { background: transparent; color: rgba(243, 241, 236, 0.62); padding-inline: 12px; }
.sm-ghost:hover { color: #F3F1EC; }
.sm-btn:active { transform: scale(0.98); }
.sm-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.sm-hint { position: absolute; left: 0; right: 0; bottom: max(3%, 20px); margin: 0; text-align: center; font-size: 13px; letter-spacing: 0.005em; color: rgba(243, 241, 236, 0.32); pointer-events: none; }
.sm-stage[data-paper] { color: #1A1815; }
.sm-stage[data-paper] .sm-eyebrow, .sm-stage[data-paper] .sm-sub { color: rgba(26, 24, 21, 0.55); }
.sm-stage[data-paper] .sm-unit { color: rgba(26, 24, 21, 0.86); }
.sm-stage[data-paper] .sm-primary { color: #F3F1EC; }
.sm-stage[data-paper] .sm-ghost { color: rgba(26, 24, 21, 0.6); }
.sm-stage[data-paper] .sm-ghost:hover { color: #1A1815; }
.sm-stage[data-paper] .sm-hint { color: rgba(26, 24, 21, 0.4); }
@media (max-width: 720px) {
  .sm-panel { left: 24px; right: calc(36% + 28px); bottom: max(11%, 72px); min-width: 0; margin-left: 0; }
  .sm-sub { font-size: 14px; }
  .sm-actions { flex-wrap: wrap; }
  .sm-btn { padding: 11px 16px; }
}
`;

// Pointer follow: an exact critically damped spring per axis. Moves pos and vel toward target over dt seconds.
const OMEGA = 7;
function follow(pos, vel, target, dt) {
  const decay = Math.exp(-OMEGA * dt);
  for (const a in target) {
    const offset = pos[a] - target[a], b = vel[a] + OMEGA * offset;
    pos[a] = target[a] + (offset + b * dt) * decay;
    vel[a] = (vel[a] - OMEGA * b * dt) * decay;
  }
}

const luma = hex => {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};

const PANEL = `
<section class="sm-panel" aria-label="Focus timer">
  <p class="sm-eyebrow">Focus · cedar stick</p>
  <p class="sm-time"><span class="sm-num">12</span><span class="sm-unit">minutes left</span></p>
  <p class="sm-sub">Phone down until the thread burns out.</p>
  <div class="sm-actions">
    <button class="sm-btn sm-primary" type="button" aria-pressed="false" data-pause>Pause</button>
    <button class="sm-btn sm-ghost" type="button" data-done="Session saved">End session</button>
  </div>
</section>
<p class="sm-hint"></p>`;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('div');
  stage.className = 'sm-stage';
  const accent = knobs.accent ?? '#F1E4D0';
  stage.style.setProperty('--accent', accent);
  // The same switch the shader makes: a dark accent is the light treatment, grey smoke on pale paper.
  if (luma(accent) < 0.45) stage.dataset.paper = '';
  stage.innerHTML = PANEL;
  document.body.appendChild(stage);
  // An example page inside a site: each of its buttons does one small, real thing, and a second press undoes it.
  for (const b of document.querySelectorAll('[data-done]')) {
    const label = b.innerHTML;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.innerHTML = on ? b.dataset.done : label; });
  }
  const hint = stage.querySelector('.sm-hint');
  const coarse = matchMedia('(pointer: coarse)').matches;
  hint.textContent = coarse ? 'Touch the screen to breathe on the smoke' : 'Move the pointer to breathe on the smoke';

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

  // Target breath: the pointer's side of the view, 0..1. Rest is 0.5 (no breath).
  const target = { x: knobs.px ?? 0.5 };
  let attract = true;
  const stopAttract = () => { attract = false; };
  addEventListener('pointerdown', stopAttract);
  addEventListener('keydown', stopAttract);
  addEventListener('pointermove', e => { stopAttract(); target.x = e.clientX / innerWidth; });
  document.documentElement.addEventListener('pointerleave', () => { target.x = 0.5; });
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') target.x = 0.5; });

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const poster = 1;
  const still = () => { fit(); render(poster, { ...knobs, px: 0.5 }); };
  const pos = { x: target.x }, vel = { x: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  // Pause holds the smoke where it is (its clock stops); Resume carries on from there.
  let held = 0, pausedAt = null;
  const pause = stage.querySelector('[data-pause]');
  pause.addEventListener('click', () => {
    const now = performance.now();
    if (pausedAt === null) pausedAt = now; else { held += now - pausedAt; pausedAt = null; }
    pause.setAttribute('aria-pressed', String(pausedAt !== null));
    pause.textContent = pausedAt !== null ? 'Resume' : 'Pause';
  });
  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // Attract: a slow breath from one side, then the other, one cycle about 16 seconds, eased in so it never starts with a jump.
    if (attract) {
      const s = (now - t0) / 1000, ease = Math.min(1, s / 2.5);
      target.x = 0.5 + 0.3 * Math.sin(s * (Math.PI * 2 / 16)) * ease * ease * (3 - 2 * ease);
    }
    follow(pos, vel, target, dt);
    // The clock starts after the poster's first second, so the thread is what the poster shows when the page opens.
    render(poster + ((pausedAt ?? now) - t0 - held) / 1000, { ...knobs, px: pos.x });
    raf = requestAnimationFrame(loop);
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { still(); return; }
    fit();
    last = performance.now();
    loop(last);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { fit(); if (reduce.matches) still(); });
  apply();
}
