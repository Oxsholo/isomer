// A hydration screen. The numerals are the shader atlas; pointer or phone tilt goes through one follow spring.
const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block; }
.lv-screen, .lv-screen * { box-sizing: border-box; }
.lv-screen { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 24px; padding: 24px;
  background: radial-gradient(70% 60% at 50% 42%, #101419, #070708 80%); color: #F3F1EC;
  font: 15px/1.6 'Mona Sans', system-ui, sans-serif; -webkit-font-smoothing: antialiased; word-spacing: .05em; }
.lv-card { width: min(460px, 100%); padding: 28px 26px 26px; border-radius: 24px; background: #101215;
  box-shadow: inset 0 1px 0 rgba(243,241,236,.045), 0 28px 70px -36px #000; }
.lv-top { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
.lv-top h1 { margin: 0; font-size: 22px; font-stretch: 110%; font-weight: 540; letter-spacing: -.032em; }
.lv-top span { color: #6F6C67; font-size: 13px; }
.lv-number { width: 100%; aspect-ratio: 3.75; position: relative; margin: 40px 0 18px; touch-action: none; }
.lv-number canvas { position: absolute; inset: 0; display: block; width: 100% !important; height: 100% !important; }
.lv-total { margin: 0; color: #A6A29B; font-size: 14px; text-align: center; }
.lv-bottom { display: flex; justify-content: space-between; gap: 20px; margin-top: 30px; padding-top: 20px;
  border-top: 1px solid rgba(243,241,236,.06); color: #6F6C67; font-size: 13px; }
.lv-bottom b { color: #A6A29B; font-weight: 500; }
.lv-hint { margin: 0; color: #6F6C67; font-size: 13px; text-align: center; min-height: 36px; display: grid; place-items: center; }
.lv-allow { border: 0; border-radius: 12px; padding: 10px 16px; font: inherit; font-size: 14px; color: #F3F1EC;
  background: #19191C; cursor: pointer; word-spacing: .1em; }
.lv-allow:focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; }
.lv-screen[data-light] { background: #F3F1EC; color: #141311; }
.lv-screen[data-light] .lv-card { background: #FFFFFF; box-shadow: 0 24px 60px -36px #8B8780; }
.lv-screen[data-light] .lv-total, .lv-screen[data-light] .lv-bottom b { color: #57534E; }
.lv-screen[data-light] .lv-bottom { border-color: rgba(20,19,17,.08); }
@media (max-width: 480px) { .lv-screen { padding: 20px; } .lv-card { padding: 24px 20px; } .lv-number { margin-top: 36px; } }
`;
const clamp = v => Math.max(-1, Math.min(1, v));
const OMEGA = Math.sqrt(1200);
function follow(pos, vel, target, dt) {
  const decay = Math.exp(-OMEGA * dt);
  for (const axis of ['x', 'y']) {
    const offset = pos[axis] - target[axis], b = vel[axis] + OMEGA * offset;
    pos[axis] = target[axis] + (offset + b * dt) * decay;
    vel[axis] = (vel[axis] - OMEGA * b * dt) * decay;
  }
}
export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const screen = document.createElement('main'); screen.className = 'lv-screen';
  const light = new URLSearchParams(location.search).has('light');
  if (light) screen.dataset.light = '';
  const palette = { ...knobs, accent: knobs.accent ?? (light ? '#246A91' : '#5BB8FF') };
  screen.style.setProperty('--accent', palette.accent);
  screen.innerHTML = `<section class="lv-card"><header class="lv-top"><h1>Hydration</h1><span>Today</span></header>
    <div class="lv-number" role="img" aria-label="1.8 litres of water"></div><p class="lv-total">1.8 of 2.5 L today</p>
    <div class="lv-bottom"><span>Daily goal <b>2.5 L</b></span><span>A little more to go</span></div></section><p class="lv-hint"></p>`;
  const number = screen.querySelector('.lv-number'), hint = screen.querySelector('.lv-hint');
  number.appendChild(canvas); document.body.appendChild(screen);
  const fit = () => { const dpr = devicePixelRatio || 1; canvas.width = Math.round(number.clientWidth * dpr); canvas.height = Math.round(number.clientHeight * dpr); };
  fit();
  if (t !== null) {
    render(t, palette); addEventListener('resize', () => { fit(); render(t, palette); });
    await document.fonts.ready; document.title = 'ready'; return;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const target = { x: knobs.tiltX ?? 0, y: knobs.tiltY ?? 0 }, pos = { ...target }, vel = { x: 0, y: 0 };
  const start = performance.now();
  let raf = 0, last = start, changed = start - 4000, used = false, motion = false, restBeta = null;
  let sampled = { ...target };
  const wake = () => { if (!reduce.matches && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  const steer = (x, y, real) => {
    if (reduce.matches) return;
    if (real) used = true;
    if (Math.abs(x - target.x) + Math.abs(y - target.y) > .0001) changed = performance.now();
    target.x = clamp(x); target.y = clamp(y); wake();
  };
  function loop(now) {
    raf = 0;
    if (!used) {
      target.x = .58 * Math.sin((now - start) / 1000 * .48);
      target.y = .12 * Math.sin((now - start) / 1000 * .31);
      if (Math.abs(target.x - sampled.x) + Math.abs(target.y - sampled.y) > .055) {
        changed = now; sampled = { ...target };
      }
    }
    follow(pos, vel, target, Math.max(0, Math.min(.05, (now - last) / 1000))); last = now;
    const moveT = Math.max(0, (now - changed) / 1000);
    render((now - start) / 1000, { ...palette, tiltX: pos.x, tiltY: pos.y, moveT });
    if (!used || moveT < 4 || Math.abs(pos.x - target.x) + Math.abs(pos.y - target.y) > .00001 || Math.abs(vel.x) + Math.abs(vel.y) > .0001) raf = requestAnimationFrame(loop);
  }
  addEventListener('pointermove', e => {
    if (motion || !e.isTrusted) return;
    const r = number.getBoundingClientRect();
    steer((e.clientX - r.left - r.width / 2) / (innerWidth / 2), -(e.clientY - r.top - r.height / 2) / (innerHeight / 2), true);
  });
  document.documentElement.addEventListener('pointerleave', () => { if (!motion && used) steer(0, 0, true); });
  addEventListener('pointerup', e => { if (e.pointerType === 'touch' && !motion) steer(0, 0, true); });
  const onTilt = e => {
    if (e.gamma == null || e.beta == null || reduce.matches) return;
    motion = true; used = true; if (restBeta === null) restBeta = e.beta;
    const angle = screenOrientation();
    let x = e.gamma, y = restBeta - e.beta;
    if (angle === 90) [x, y] = [-(restBeta - e.beta), e.gamma];
    else if (angle === 270 || angle === -90) [x, y] = [restBeta - e.beta, -e.gamma];
    steer(x / 30, y / 30, true); hint.textContent = 'Tilt your phone to keep the water level';
  };
  const screenOrientation = () => (window.screen.orientation && window.screen.orientation.angle) || 0;
  const DOE = window.DeviceOrientationEvent, coarse = matchMedia('(pointer: coarse)').matches;
  const setupHint = () => {
    if (reduce.matches) { hint.textContent = '1.8 of 2.5 L today'; return; }
    hint.textContent = coarse ? 'Drag across the water to tilt it' : 'Move the pointer to tilt the water';
    if (coarse && DOE && typeof DOE.requestPermission === 'function' && !motion) {
      const allow = document.createElement('button'); allow.className = 'lv-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
      hint.replaceChildren(allow); allow.addEventListener('click', async () => {
        used = true;
        try { if (await DOE.requestPermission() === 'granted') { addEventListener('deviceorientation', onTilt); hint.textContent = 'Tilt your phone'; } else hint.textContent = 'Drag across the water to tilt it'; }
        catch { hint.textContent = 'Drag across the water to tilt it'; }
      });
    }
  };
  if (DOE && typeof DOE.requestPermission !== 'function') addEventListener('deviceorientation', onTilt);
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0; setupHint();
    if (reduce.matches) { render(0, { ...palette, tiltX: knobs.tiltX ?? 0, tiltY: knobs.tiltY ?? 0, moveT: 4 }); return; }
    wake();
  };
  addEventListener('resize', () => { fit(); if (reduce.matches) apply(); else wake(); });
  reduce.addEventListener('change', apply);
  addEventListener('pagehide', () => { cancelAnimationFrame(raf); removeEventListener('deviceorientation', onTilt); render.dispose({ loseContext: true }); });
  render(0, { ...palette, tiltX: pos.x, tiltY: pos.y, moveT: 4 }); apply();
  await document.fonts.ready; document.title = 'ready';
}
