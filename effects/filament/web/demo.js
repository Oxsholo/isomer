// Smart-home settings: two separate transparent controls, with only Lights switched by the demo.
import { mount } from './filament.js';
const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block; }
.fl-screen, .fl-screen * { box-sizing: border-box; }
.fl-screen { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 24px; padding: 32px 20px;
  background: radial-gradient(70% 60% at 50% 42%, #111113, #070708); color: #F3F1EC;
  font: 15px/1.5 'Mona Sans', system-ui, sans-serif; -webkit-font-smoothing: antialiased; word-spacing: .05em; }
.fl-panel { width: min(440px, 100%); }
.fl-panel h1 { margin: 0 0 28px; font-weight: 570; font-stretch: 112%; font-size: 32px; line-height: 1; letter-spacing: -.035em; }
.fl-group { margin: 0 0 10px; color: #6F6C67; font-size: 13px; }
.fl-list { background: #121214; border-radius: 20px; padding: 4px 0; box-shadow: inset 0 1px 0 rgba(243,241,236,.04), 0 28px 60px -36px #000; }
.fl-row { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 80px; padding: 16px; position: relative;
  background: transparent; color: inherit; border: 0; border-radius: 16px; text-align: left; font: inherit; cursor: pointer; }
.fl-row + .fl-row::before { content: ''; position: absolute; left: 52px; right: 16px; top: 0; height: 1px; background: rgba(243,241,236,.06); }
.fl-row:disabled { opacity: 1; cursor: default; }
.fl-row:not(:disabled):hover { background: rgba(243,241,236,.025); }
.fl-row:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.fl-icon { width: 22px; height: 22px; flex: none; color: #A6A29B; }
.fl-icon svg { width: 100%; height: 100%; display: block; }
.fl-text { flex: 1; display: grid; gap: 3px; min-width: 0; }
.fl-label { font-weight: 540; font-size: 15px; }
.fl-note { font-size: 13px; color: #A6A29B; }
.fl-switch { width: 80px; height: 44px; position: relative; flex: none; margin-right: -4px; }
.fl-switch canvas { position: absolute; inset: 0; display: block; background: transparent; width: 100% !important; height: 100% !important; pointer-events: none; }
.fl-hint { margin: 0; color: #6F6C67; font-size: 13px; text-align: center; }
.fl-screen[data-light] { background: #F3F1EC; color: #141311; }
.fl-screen[data-light] .fl-list { background: #FFFFFF; box-shadow: 0 24px 60px -36px #8B8780; }
.fl-screen[data-light] .fl-note, .fl-screen[data-light] .fl-icon { color: #57534E; }
.fl-screen[data-light] .fl-row + .fl-row::before { background: rgba(20,19,17,.08); }
@media (max-width: 480px) { .fl-screen { align-content: start; padding-top: 80px; } .fl-row { padding: 14px; gap: 12px; } }
`;
const BULB = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 15.5c0-2-3-3.2-3-6.5a7 7 0 0 1 14 0c0 3.3-3 4.5-3 6.5M8 16h8M9 19h6M10 21h4"/></svg>`;
export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const screen = document.createElement('main'); screen.className = 'fl-screen';
  screen.style.setProperty('--accent', knobs.accent ?? '#F2E6D6');
  if (new URLSearchParams(location.search).has('light')) screen.dataset.light = '';
  screen.innerHTML = `<section class="fl-panel"><h1>Home</h1><p class="fl-group" id="fl-group">Evening lights</p>
    <div class="fl-list" role="group" aria-labelledby="fl-group"></div></section><p class="fl-hint">Tap Lights for a warmer evening</p>`;
  document.body.appendChild(screen);
  const rows = [{ label: 'Lights', note: 'Living room', on: true }, { label: 'Porch lights', note: 'Off until sunset', on: false }];
  const instances = rows.map((row, i) => {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'fl-row'; button.setAttribute('role', 'switch');
    button.setAttribute('aria-checked', String(row.on)); button.disabled = i === 1;
    button.innerHTML = `<span class="fl-icon">${BULB}</span><span class="fl-text"><span class="fl-label">${row.label}</span><span class="fl-note">${row.note}</span></span><span class="fl-switch"></span>`;
    screen.querySelector('.fl-list').appendChild(button);
    const own = i === 0 ? canvas : document.createElement('canvas'); button.querySelector('.fl-switch').appendChild(own);
    return { button, canvas: own, render: i === 0 ? render : mount(own), on: row.on, time: 3, start: 0 };
  });
  const fit = inst => { const dpr = devicePixelRatio || 1; inst.canvas.width = Math.round(inst.canvas.parentElement.clientWidth * dpr); inst.canvas.height = Math.round(inst.canvas.parentElement.clientHeight * dpr); };
  const draw = (inst, at) => { inst.time = at; inst.render(at, { ...knobs, on: inst.on ? 1 : 0 }); };
  for (const inst of instances) fit(inst);
  const first = instances[0];
  if (t !== null) {
    first.on = (knobs.on ?? 1) > .5; first.button.setAttribute('aria-checked', String(first.on));
    instances.forEach((inst, i) => draw(inst, i === 0 ? t : 3));
    addEventListener('resize', () => { for (const inst of instances) { fit(inst); draw(inst, inst.time); } });
    await document.fonts.ready; document.title = 'ready'; return;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, attract = 0, used = false;
  const frame = now => {
    raf = 0; draw(first, Math.min(3, (now - first.start) / 1000));
    if (first.time < 3) raf = requestAnimationFrame(frame);
  };
  const animate = () => {
    cancelAnimationFrame(raf); raf = 0; first.button.setAttribute('aria-checked', String(first.on));
    if (reduce.matches) { draw(first, 3); return; }
    first.start = performance.now(); draw(first, 0); raf = requestAnimationFrame(frame);
  };
  const sweep = () => {
    if (used || reduce.matches) return;
    // Never flip the switch while a pointer or keyboard focus is on it: the visitor is about to press it.
    if (first.button.matches(':hover, :focus-visible')) { attract = setTimeout(sweep, 3400); return; }
    first.on = !first.on; animate(); attract = setTimeout(sweep, 3400);
  };
  first.button.addEventListener('click', e => {
    if (e.isTrusted) { used = true; clearTimeout(attract); }
    first.on = !first.on; animate();
  });
  const apply = () => {
    clearTimeout(attract); cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { for (const inst of instances) draw(inst, 3); return; }
    if (first.time < 3) { first.start = performance.now() - first.time * 1000; raf = requestAnimationFrame(frame); }
    if (!used) attract = setTimeout(sweep, 3400);
  };
  draw(instances[1], 3); animate(); apply();
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { for (const inst of instances) { fit(inst); draw(inst, inst.time); } });
  addEventListener('pagehide', () => { clearTimeout(attract); cancelAnimationFrame(raf); for (const inst of instances) inst.render.dispose({ loseContext: true }); });
  await document.fonts.ready; document.title = 'ready';
}
