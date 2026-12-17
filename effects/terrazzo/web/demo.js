// A hotel home screen with a polished stone header. Mona Sans is shared with the other demos.
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-display:block}
html,body{background:#070708;color:#F3F1EC}
.tz-stage{position:fixed;inset:0;display:grid;place-items:center;padding:24px;box-sizing:border-box;font-family:'Mona Sans',system-ui,sans-serif;-webkit-font-smoothing:antialiased;background:radial-gradient(ellipse at 50% 35%,#191716,#070708 74%)}
.tz-home{width:min(860px,100%);border-radius:20px;overflow:hidden;background:#101110;box-shadow:0 32px 80px -32px #000,0 0 0 1px #ffffff0c}
.tz-header{height:330px;position:relative;isolation:isolate;touch-action:none;background:#181a17}
.tz-header canvas{position:absolute;inset:0;width:100%!important;height:100%!important;z-index:-2}
.tz-header:after{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,#06080730 0%,#06080700 32%,#060807a8 100%)}
.tz-nav{display:flex;justify-content:space-between;align-items:center;padding:28px 32px;font-size:14px;font-weight:550}
.tz-mark{font-size:20px;font-weight:620;letter-spacing:-.04em}.tz-nav span:last-child{color:#f3f1ecd0;font-weight:430}
.tz-welcome{position:absolute;bottom:32px;left:32px;right:32px}
.tz-welcome p{font-size:14px;margin:0 0 10px;color:#f3f1ecc9}.tz-welcome h1{font-weight:520;font-size:clamp(36px,5vw,52px);line-height:1.03;letter-spacing:-.045em;margin:0;max-width:540px}
.tz-content{padding:28px 32px 26px}.tz-stay{display:flex;align-items:center;justify-content:space-between;gap:24px}
.tz-stay p{margin:0 0 7px;color:#a6a29b;font-size:13px}.tz-stay h2{font-size:21px;letter-spacing:-.025em;font-weight:530;margin:0 0 6px}.tz-stay span{font-size:14px;color:#a6a29b}
.tz-key{display:flex;align-items:center;gap:10px;font:inherit;font-size:14px;font-weight:550;color:#171613;border:0;background:#e2d4c1;border-radius:10px;padding:14px 18px;cursor:pointer;white-space:nowrap;word-spacing:.1em}.tz-key:active{transform:translateY(1px)}.tz-key span{color:inherit}.tz-key svg{width:18px;height:18px}
.tz-links{display:flex;gap:32px;padding-top:24px;margin-top:26px;border-top:1px solid #ffffff10;font-size:14px;color:#c3bfb7}.tz-links a{color:inherit;text-decoration:none}.tz-links a:hover{text-decoration:underline}
.tz-hint{position:absolute;bottom:16px;left:24px;right:24px;text-align:center;font-size:13px;color:#77746e;margin:0}.tz-allow{border:0;background:#222220;color:#e6dfd2;font:inherit;border-radius:10px;padding:9px 14px;cursor:pointer}
@media(max-width:520px){.tz-stage{padding:16px}.tz-header{height:340px}.tz-nav{padding:24px}.tz-welcome{left:24px;right:24px;bottom:28px}.tz-content{padding:24px}.tz-stay{align-items:flex-start;flex-direction:column;gap:20px}.tz-key{width:100%;justify-content:center}.tz-links{gap:24px;font-size:13px}.tz-hint{bottom:12px}}
`;
const clamp = v => Math.max(-1, Math.min(1, v));
function follow(pos, velocity, target, dt) {
  const omega = 35, decay = Math.exp(-omega * dt);
  for (const a of ['x', 'y']) {
    const offset = pos[a] - target[a], b = velocity[a] + omega * offset;
    pos[a] = target[a] + (offset + b * dt) * decay;
    velocity[a] = (velocity[a] - omega * b * dt) * decay;
  }
}
function screenTilt(e) {
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
  const dx = Math.cos(b) * Math.sin(g), dy = -Math.sin(b);
  const a = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180;
  const x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
  const beta = Math.asin(clamp(-y));
  return { beta: beta * 180 / Math.PI, gamma: Math.asin(clamp(x / Math.max(Math.cos(beta), 0.001))) * 180 / Math.PI };
}
export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const stage = document.createElement('main'); stage.className = 'tz-stage';
  stage.innerHTML = `<article class="tz-home" aria-label="Casa Sola hotel home">
    <header class="tz-header"><nav class="tz-nav" aria-label="Hotel"><span class="tz-mark">Casa Sola</span><span>Lisbon, Portugal</span></nav>
      <div class="tz-welcome"><p>Good evening, Alex</p><h1>Make yourself<br>at home.</h1></div></header>
    <div class="tz-content"><div class="tz-stay"><div><p>Your stay</p><h2>The courtyard suite</h2><span>14 – 17 October · Room 208</span></div>
      <button class="tz-key" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="9" r="4"/><path d="m11 12 9 9m-3-3 3-3m-6 0 3-3"/></svg><span>Your room key</span></button></div>
      <div class="tz-links"><span>Breakfast</span><span>Neighbourhood</span><span>Concierge</span></div></div></article><p class="tz-hint"></p>`;
  document.body.appendChild(stage);
  const header = stage.querySelector('.tz-header'), hint = stage.querySelector('.tz-hint');
  header.prepend(canvas);
  stage.querySelector('.tz-key').addEventListener('click', e => { e.currentTarget.querySelector('span').textContent = 'Room 208 · Key ready'; });
  const fit = () => { const dpr = devicePixelRatio || 1; canvas.width = Math.round(header.clientWidth * dpr); canvas.height = Math.round(header.clientHeight * dpr); };
  fit();
  if (t !== null) {
    const draw = () => { fit(); render(t, knobs); }; draw(); addEventListener('resize', draw);
    await document.fonts.ready; document.title = 'ready'; return;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const target = { x: knobs.tiltX ?? 0, y: knobs.tiltY ?? 0 }, pos = { ...target }, velocity = { x: 0, y: 0 };
  let attract = true, motion = false, raf = 0, last = performance.now(), rest = null;
  const start = last;
  const stop = () => { attract = false; stage.dataset.attract = 'false'; };
  stage.dataset.attract = 'true'; hint.textContent = 'Move across the stone to catch the light';
  addEventListener('pointermove', e => {
    if (reduce.matches) return; stop(); if (motion) return;
    const r = header.getBoundingClientRect();
    target.x = clamp((e.clientX - r.left) / r.width * 2 - 1);
    target.y = clamp(1 - (e.clientY - r.top) / r.height * 2);
  });
  addEventListener('pointerdown', stop); addEventListener('keydown', stop);
  document.documentElement.addEventListener('pointerleave', () => { if (!motion) { target.x = 0; target.y = 0; } });
  const onTilt = e => {
    if (reduce.matches || e.beta == null || e.gamma == null) return;
    const v = screenTilt(e); if (rest === null) rest = v.beta;
    stop(); motion = true; target.x = clamp(v.gamma / 30); target.y = clamp((rest - v.beta) / 30); hint.textContent = 'Turn your phone to catch the light';
  };
  const DOE = window.DeviceOrientationEvent;
  if (matchMedia('(pointer: coarse)').matches && DOE) {
    if (typeof DOE.requestPermission === 'function') {
      const allow = document.createElement('button'); allow.className = 'tz-allow'; allow.textContent = 'Tilt with your phone'; allow.type = 'button'; hint.replaceChildren(allow);
      allow.addEventListener('click', async () => { stop(); try { if (await DOE.requestPermission() === 'granted') addEventListener('deviceorientation', onTilt); } catch { /* Pointer remains available. */ } hint.textContent = 'Move across the stone to catch the light'; });
    } else addEventListener('deviceorientation', onTilt);
  }
  const still = () => { fit(); render(2, knobs); };
  const loop = now => {
    const s = (now - start) / 1000;
    if (attract) { const ease = Math.min(1, s / 1.5); target.x = Math.sin(s * 0.40) * 0.65 * ease; target.y = Math.sin(s * 0.29 + 1.2) * 0.35 * ease; }
    follow(pos, velocity, target, Math.min(0.05, (now - last) / 1000)); last = now;
    render(s, { ...knobs, tiltX: pos.x, tiltY: pos.y }); raf = requestAnimationFrame(loop);
  };
  const apply = () => { cancelAnimationFrame(raf); if (reduce.matches) still(); else { fit(); last = performance.now(); loop(last); } };
  reduce.addEventListener('change', apply); addEventListener('resize', () => { if (reduce.matches) still(); else fit(); }); apply();
}
