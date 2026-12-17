// Bearing demo: a settings list whose switches are steel balls in milled grooves. Hand-written, not generated;
// index.html (generated from specs/bearing.yaml) imports it when there is no ?t, or when ?demo is set.
// Each row's switch is its own instance of the shader on a small transparent canvas, so the row shows through
// outside the groove. Clicking a row (or Space / Enter on the focused row) flips its `on` and restarts its clock.
// Reduced motion: a toggle jumps straight to its settled frame.
// ?t=<s>&demo renders the first row at that time since it was switched on, the others settled, then sets the
// title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).
import { mount } from './bearing.js';

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.br-screen, .br-screen * { box-sizing: border-box; }
.br-screen { position: fixed; inset: 0; overflow: auto; display: grid; place-items: center; align-content: center; gap: 22px;
  padding: 32px 20px; background: radial-gradient(70% 60% at 50% 42%, #101012 0%, #0A0A0B 55%, #070708 100%);
  font-family: 'Mona Sans', ui-sans-serif, system-ui, sans-serif; color: #F3F1EC; -webkit-font-smoothing: antialiased;
  font-size: 15px; line-height: 1.5; }
.br-panel { width: min(100%, 440px); }
.br-panel h1 { margin: 0 0 22px 4px; font-size: 30px; font-weight: 600; letter-spacing: -0.035em; line-height: 1.1; }
.br-group { margin: 0 0 8px 4px; font-size: 13px; color: #6F6C67; }
.br-list { border-radius: 20px; background: #121214; padding: 4px 0;
  box-shadow: inset 0 1px 0 rgba(243, 241, 236, 0.045), 0 30px 70px -36px rgba(0, 0, 0, 0.85); }
.br-row { position: relative; display: flex; align-items: center; gap: 14px; width: 100%; min-height: 68px; margin: 0;
  padding: 12px 16px; border: 0; border-radius: 16px; background: transparent; color: inherit; font: inherit;
  text-align: left; cursor: pointer; -webkit-tap-highlight-color: transparent;
  transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.br-row + .br-row::before { content: ''; position: absolute; top: 0; left: 52px; right: 16px; height: 1px;
  background: rgba(243, 241, 236, 0.07); }
.br-row:hover { background: rgba(243, 241, 236, 0.022); }
.br-row:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.br-icon { flex: none; width: 22px; height: 22px; color: #A6A29B; }
.br-icon svg { display: block; width: 100%; height: 100%; }
.br-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.br-label { font-size: 15px; font-weight: 520; letter-spacing: -0.012em; word-spacing: 0.05em; }
.br-note { font-size: 13px; color: #A6A29B; word-spacing: 0.05em; }
.br-switch { flex: none; position: relative; width: var(--cw); height: var(--ch); margin-right: -2px; }
.br-switch canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; pointer-events: none; }
.br-hint { margin: 0; font-size: 13px; color: #6F6C67; text-align: center; }
@media (max-width: 480px) {
  .br-screen { align-content: start; padding-top: 72px; }
  .br-panel h1 { font-size: 28px; }
  .br-row { padding: 12px 14px; gap: 12px; }
  .br-row + .br-row::before { left: 48px; right: 14px; }
}
`;

const ICONS = {
  wifi: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
    <path d="M3.5 9.2a12.5 12.5 0 0 1 17 0"/><path d="M6.6 12.6a8 8 0 0 1 10.8 0"/><path d="M9.7 15.9a3.6 3.6 0 0 1 4.6 0"/>
    <circle cx="12" cy="19" r="0.9" fill="currentColor" stroke="none"/></svg>`,
  haptics: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="8" y="3.5" width="8" height="17" rx="2.2"/><path d="M4.5 9v6"/><path d="M19.5 9v6"/><path d="M2 10.8v2.4"/><path d="M22 10.8v2.4"/></svg>`,
  night: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">
    <path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z"/></svg>`,
};

const ROWS = [
  { id: 'wifi', label: 'Download on Wi-Fi only', note: 'Large files wait for Wi-Fi', on: true },
  { id: 'haptics', label: 'Haptics', note: 'A small tap on every switch', on: false },
  { id: 'night', label: 'Night shift', note: 'Warmer screen after sunset', on: true },
];

// Even the heaviest, most lightly damped supported ball has stopped by then.
const SETTLED = 3;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const width = knobs.width ?? 60;
  const screen = document.createElement('main');
  screen.className = 'br-screen';
  screen.style.setProperty('--accent', knobs.accent ?? '#FF7A3D');
  // The canvas is the groove plus a 2 point margin; the shader centres the groove and leaves the rest clear.
  screen.style.setProperty('--cw', `${width + 4}px`);
  screen.style.setProperty('--ch', `${Math.round(width * 0.6) + 4}px`);
  screen.innerHTML = `
    <section class="br-panel">
      <h1>Settings</h1>
      <p class="br-group" id="br-group">Downloads and display</p>
      <div class="br-list" role="group" aria-labelledby="br-group"></div>
    </section>
    <p class="br-hint"></p>`;
  const list = screen.querySelector('.br-list');
  const hint = screen.querySelector('.br-hint');
  hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Tap a row to switch it' : 'Click a row, or press Space on it';
  document.body.appendChild(screen);

  const instances = ROWS.map((row, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'br-row';
    button.setAttribute('role', 'switch');
    button.innerHTML = `<span class="br-icon">${ICONS[row.id]}</span>
      <span class="br-text"><span class="br-label">${row.label}</span><span class="br-note">${row.note}</span></span>
      <span class="br-switch"></span>`;
    list.appendChild(button);
    // The page already mounted the first canvas; the other rows get their own.
    const own = i === 0 ? canvas : document.createElement('canvas');
    button.querySelector('.br-switch').appendChild(own);
    return { button, canvas: own, render: i === 0 ? render : mount(own), on: row.on, start: 0, time: SETTLED };
  });

  const fit = inst => {
    const dpr = window.devicePixelRatio || 1;
    const box = inst.canvas.parentElement;
    inst.canvas.width = Math.round(box.clientWidth * dpr);
    inst.canvas.height = Math.round(box.clientHeight * dpr);
  };
  const draw = (inst, time) => { inst.time = time; inst.render(time, { ...knobs, on: inst.on ? 1 : 0 }); };
  const sync = inst => inst.button.setAttribute('aria-checked', String(inst.on));
  for (const inst of instances) { fit(inst); sync(inst); }

  if (t !== null) {
    // Frozen preview: the first row was just switched to the fixture's state, t seconds ago.
    instances[0].on = (knobs.on ?? 1) >= 0.5;
    sync(instances[0]);
    instances.forEach((inst, i) => draw(inst, i === 0 ? t : SETTLED));
    addEventListener('resize', () => { for (const inst of instances) { fit(inst); draw(inst, inst.time); } });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0;
  const frame = now => {
    raf = 0;
    for (const inst of instances) {
      if (inst.time >= SETTLED) continue;
      draw(inst, Math.min((now - inst.start) / 1000, SETTLED));
    }
    if (instances.some(inst => inst.time < SETTLED)) raf = requestAnimationFrame(frame);
  };
  // No retargeting yet: a row switched again mid-roll starts its new roll from the far end.
  const toggle = inst => {
    inst.on = !inst.on;
    sync(inst);
    if (motion.matches) { draw(inst, SETTLED); return; }
    inst.start = performance.now();
    draw(inst, 0);
    if (!raf) raf = requestAnimationFrame(frame);
  };
  // Attract: until the first real click, the Haptics row flips on and off by itself, so a card or a Replay shows
  // the ball rolling instead of three switches at rest.
  let attract = 0, attracted = false;
  const stopAttract = () => { attracted = true; clearTimeout(attract); };
  const attractOnce = () => {
    if (attracted || motion.matches) return;
    toggle(instances[1]);
    attract = setTimeout(attractOnce, SETTLED * 1000 + 400);
  };
  // A button already turns Space and Enter into a click, so the keyboard needs no handler of its own.
  for (const inst of instances) inst.button.addEventListener('click', e => { if (e.isTrusted) stopAttract(); toggle(inst); });
  motion.addEventListener('change', () => {
    if (!motion.matches) return;
    cancelAnimationFrame(raf); raf = 0;
    for (const inst of instances) if (inst.time < SETTLED) draw(inst, SETTLED);
  });
  addEventListener('resize', () => { for (const inst of instances) { fit(inst); draw(inst, inst.time); } });
  for (const inst of instances) draw(inst, SETTLED);
  attract = setTimeout(attractOnce, 700);
  await document.fonts.ready;
  document.title = 'ready';
}
