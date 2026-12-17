// A developer dashboard. One pointer spring, one contact age, no second smoothing pass.
// Mona Sans is shared under ../../_shared/fonts/MonaSans-OFL.txt.
import { DEFAULTS } from './dotgrid.js';
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
.dg-screen,.dg-screen *{box-sizing:border-box}.dg-screen{position:fixed;inset:0;overflow:auto;display:grid;place-items:center;padding:48px 28px;color:#f3f1ec;font:15px/1.6 'Mona Sans',sans-serif;word-spacing:.05em;-webkit-font-smoothing:antialiased;background:linear-gradient(180deg,#07070800,#07070822 30%,#070708dd 76%);outline:none}.dg-screen:focus-visible{box-shadow:inset 0 0 0 2px var(--accent)}
.dg-dashboard{width:min(760px,100%)}.dg-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:96px;font-size:13px;color:#a6a29b}.dg-brand{display:flex;align-items:center;gap:10px;color:#f3f1ec;font-size:20px;font-weight:570;letter-spacing:-.03em}.dg-brand svg{width:22px;height:22px}.dg-status{display:flex;align-items:center;gap:8px}.dg-status i{width:6px;height:6px;border-radius:50%;background:var(--accent)}.dg-intro{color:#a6a29b;font-size:13px;margin:0 0 10px}.dg-title{font-size:56px;font-stretch:112%;font-weight:550;letter-spacing:-.045em;line-height:1.02;margin:0;max-width:580px;text-shadow:0 2px 18px #070708}
.dg-metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin:40px 0 48px}.dg-metrics dt{font-size:13px;color:#a6a29b;margin-bottom:8px}.dg-metrics dd{margin:0;font-size:38px;font-weight:350;letter-spacing:-.04em;line-height:1.1}.dg-metrics small{font-size:16px;color:#a6a29b;font-weight:420}.dg-recent{border-top:1px solid #f3f1ec16;padding-top:24px}.dg-recent h2{font-size:15px;font-weight:520;margin:0 0 20px}.dg-row{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:12px 0;font-size:13px}.dg-row p{margin:0}.dg-row span{color:#8a8781}.dg-row strong{font-weight:450}.dg-row time{font-size:12px;color:#8a8781;white-space:nowrap}.dg-live{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--accent);margin-right:10px}.dg-foot{font-size:12px;color:#6f6c67;margin:28px 0 0}
.dg-light{color:#272721;background:linear-gradient(180deg,#eee9df00,#eee9df44 30%,#eee9dfee 76%)}.dg-light .dg-brand{color:#272721}.dg-light .dg-title{text-shadow:0 2px 18px #eee9df}.dg-light .dg-top,.dg-light .dg-intro,.dg-light dt,.dg-light small,.dg-light .dg-row span,.dg-light time,.dg-light .dg-foot{color:#67635a}.dg-light .dg-recent{border-color:#27272126}
@media(max-width:600px){.dg-screen{padding:32px 24px}.dg-top{margin-bottom:72px}.dg-title{font-size:42px}.dg-metrics{gap:16px;margin:32px 0}.dg-metrics dd{font-size:28px}.dg-metrics dt{font-size:12px}.dg-metrics small{font-size:13px}.dg-status{font-size:12px}}
@media(max-height:650px){.dg-top{margin-bottom:32px}.dg-screen{padding-top:24px;padding-bottom:24px}.dg-metrics{margin:24px 0}.dg-foot{margin-top:12px}}
`;
const clamp = x => Math.max(0, Math.min(1, x));
function follow(pos, vel, target, dt) {
  const w = Math.sqrt(1200), decay = Math.exp(-w * dt);
  for (const axis of ['x', 'y']) {
    const offset = pos[axis] - target[axis], b = vel[axis] + w * offset;
    pos[axis] = target[axis] + (offset + b * dt) * decay;
    vel[axis] = (vel[axis] - w * b * dt) * decay;
  }
}
export default async function demo({ canvas, render, knobs, t }) {
  const k = { ...DEFAULTS, ...knobs };
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const stage = document.createElement('main'); stage.className = 'dg-screen'; stage.tabIndex = 0;
  stage.setAttribute('aria-label', 'Relay dashboard. Move your pointer or use arrow keys to lift the dot field.');
  stage.style.setProperty('--accent', k.accent);
  const rgb = k.accent.slice(1).match(/../g).map(v => parseInt(v, 16) / 255);
  stage.classList.toggle('dg-light', rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722 < .4);
  stage.innerHTML = `<div class="dg-dashboard"><header class="dg-top"><span class="dg-brand"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 17 12 3l9 14M6 13h12M3 21h18" stroke="currentColor" stroke-width="1.5"/></svg>Relay</span><span class="dg-status"><i></i>Production</span></header>
    <p class="dg-intro">Good evening, Ada.</p><h1 class="dg-title">Everything’s<br>running well.</h1>
    <dl class="dg-metrics"><div><dt>Requests today</dt><dd>1.24<small>M</small></dd></div><div><dt>Latency</dt><dd>42<small> ms</small></dd></div><div><dt>Uptime</dt><dd>99.99<small>%</small></dd></div></dl>
    <section class="dg-recent"><h2>Latest deployments</h2><div class="dg-row"><p><i class="dg-live"></i><strong>API gateway</strong><br><span>Production · v2.8.4</span></p><time>4 minutes ago</time></div><div class="dg-row"><p><i class="dg-live"></i><strong>Dashboard</strong><br><span>Production · v1.12.0</span></p><time>28 minutes ago</time></div></section>
    <p class="dg-foot">All systems operational. A good place to leave things.</p></div>`;
  document.body.append(stage);
  const fit = () => { const dpr = devicePixelRatio || 1; canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr); };
  await document.fonts.ready;
  if (t !== null) { const draw = () => { fit(); render(t, k); }; draw(); addEventListener('resize', draw); document.title = 'ready'; return; }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const target = { x: k.px, y: k.py }, pos = { ...target }, vel = { x: 0, y: 0 };
  let firstInput = k.moveT >= 0, raf = 0, start = performance.now(), last = start, moved = start - Math.max(k.moveT, 0) * 1000;
  const steer = (x, y) => {
    const nx = clamp(x), ny = clamp(y);
    if (!firstInput || Math.abs(nx - target.x) + Math.abs(ny - target.y) > .0001) {
      target.x = nx; target.y = ny; moved = performance.now();
      // The first contact takes over from the shader's invisible cursor immediately.
      if (!firstInput) { pos.x = nx; pos.y = ny; vel.x = 0; vel.y = 0; }
      firstInput = true;
    }
  };
  stage.addEventListener('pointermove', e => steer(e.clientX / innerWidth, 1 - e.clientY / innerHeight));
  stage.addEventListener('pointerdown', e => { if (e.button !== 0) return; stage.setPointerCapture(e.pointerId); steer(e.clientX / innerWidth, 1 - e.clientY / innerHeight); });
  stage.addEventListener('keydown', e => {
    const directions = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] };
    if (!directions[e.key]) return; e.preventDefault(); const [x, y] = directions[e.key]; steer(target.x + x, target.y + y);
  });
  function frame(now) {
    const elapsed = (now - start) / 1000;
    follow(pos, vel, target, Math.min(.05, (now - last) / 1000)); last = now;
    render(elapsed, { ...k, px: pos.x, py: pos.y, moveT: firstInput ? (now - moved) / 1000 : -1 });
    raf = requestAnimationFrame(frame);
  }
  const apply = () => { cancelAnimationFrame(raf); raf = 0; fit(); if (reduce.matches) render(2, k); else { last = performance.now(); frame(last); } };
  reduce.addEventListener('change', apply); addEventListener('resize', apply); addEventListener('pagehide', () => cancelAnimationFrame(raf));
  apply(); document.title = 'ready';
}
