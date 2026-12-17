// Hiking host content under a transparent compass. One heading spring carries position on every retarget.
// Mona Sans is shared under ../../_shared/fonts/MonaSans-OFL.txt.
import { DEFAULTS } from './compass.js';
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
body{background:#070708!important}.cp-screen,.cp-screen *{box-sizing:border-box}.cp-screen{position:fixed;inset:0;overflow:auto;display:grid;place-items:center;padding:32px 24px;background:#0c0e0e;color:#f3f1ec;font:15px/1.6 'Mona Sans',sans-serif;word-spacing:.05em;-webkit-font-smoothing:antialiased}.cp-route{width:min(420px,100%)}.cp-top{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#93958c;margin-bottom:32px}.cp-brand{font-size:18px;font-weight:550;color:#f3f1ec;letter-spacing:-.03em}.cp-status{display:flex;align-items:center;gap:7px}.cp-status i{height:5px;width:5px;background:var(--accent);border-radius:50%}.cp-place{margin:0;color:#93958c;font-size:13px}.cp-title{font-size:38px;line-height:1.05;font-weight:550;font-stretch:110%;letter-spacing:-.04em;margin:8px 0 0}
.cp-map{position:relative;margin:16px -16px 0;height:var(--dial-height);overflow:hidden}.cp-contours{position:absolute;inset:0;width:100%;height:100%;fill:none;stroke:#b8ba9e;stroke-width:1;opacity:.16;pointer-events:none}.cp-dial{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:crosshair;touch-action:none;border:0;padding:0;background:transparent;border-radius:20px;color:inherit}.cp-dial canvas{position:absolute;inset:0;display:block;width:100%!important;height:100%!important;pointer-events:none}.cp-dial:focus-visible{outline:2px solid var(--accent);outline-offset:-4px}
.cp-readout{display:flex;align-items:baseline;justify-content:center;gap:8px;margin:0;font-size:40px;line-height:1.1;letter-spacing:-.04em;font-weight:350}.cp-number{display:inline-block;min-width:2.3ch;text-align:right}.cp-cardinal{font-size:15px;letter-spacing:0;color:#a6a29b;min-width:2.8ch}.cp-instruction{text-align:center;color:#a6a29b;font-size:13px;margin:12px 0 28px}.cp-facts{border-top:1px solid #f3f1ec18;padding-top:24px;margin:0;display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.cp-facts dt{font-size:12px;color:#93958c;margin-bottom:6px}.cp-facts dd{font-size:18px;font-weight:450;margin:0}.cp-north,.cp-allow{display:block;width:100%;height:44px;margin-top:28px;border-radius:10px;border:0;background:#f3f1ec0a;box-shadow:inset 0 0 0 1px #f3f1ec12;color:#d8d7cf;font:inherit;font-size:13px;font-weight:500;word-spacing:.1em;cursor:pointer}.cp-north:hover,.cp-allow:hover{background:#f3f1ec12}.cp-north:focus-visible,.cp-allow:focus-visible{outline:2px solid var(--accent);outline-offset:3px}.cp-allow{margin-top:8px}.cp-help{font-size:12px;text-align:center;color:#777a72;margin:12px 0 0}
.cp-light{color:#302f2a;background:#eeece5}.cp-light .cp-brand{color:#302f2a}.cp-light .cp-contours{stroke:#565d4d;opacity:.23}.cp-light .cp-place,.cp-light .cp-top,.cp-light dt,.cp-light .cp-instruction,.cp-light .cp-cardinal,.cp-light .cp-help{color:#6a6c61}.cp-light .cp-facts{border-color:#302f2a22}.cp-light .cp-north,.cp-light .cp-allow{background:#302f2a09;box-shadow:inset 0 0 0 1px #302f2a1a;color:#302f2a}
@media(max-height:720px){.cp-screen{padding:24px}.cp-top{margin-bottom:20px}.cp-map{height:calc(var(--dial-height) - 32px);margin-top:8px}.cp-title{font-size:32px}.cp-instruction{margin:8px 0 20px}.cp-facts{padding-top:16px}.cp-north{margin-top:20px}}
`;
const TAU = 2 * Math.PI, SETTLE = 3;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const wrap = n => n - TAU * Math.floor((n + Math.PI) / TAU);
function screenGamma(event) {
  const b = event.beta * Math.PI / 180, g = event.gamma * Math.PI / 180;
  const x = Math.cos(b) * Math.sin(g), y = -Math.sin(b);
  const angle = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180;
  const sx = x * Math.cos(angle) - y * Math.sin(angle), sy = x * Math.sin(angle) + y * Math.cos(angle);
  const beta = Math.asin(clamp(-sy, -1, 1));
  return Math.asin(clamp(sx / Math.max(Math.cos(beta), .001), -1, 1)) * 180 / Math.PI;
}
export default async function demo({ canvas, render, knobs, t }) {
  const k = { ...DEFAULTS, ...knobs }, stiffness = 170 / clamp(k.weight, .5, 3);
  const Z = clamp(k.damping ?? .52, .3, .9);
  // Same unit step as the shader and live.event, mass one and initial velocity zero.
  function springStep(t, stiffness) {
    if (t <= 0) return 0;
    const w = Math.sqrt(stiffness), a = Z * w, wd = w * Math.sqrt(1 - Z * Z);
    return 1 - Math.exp(-a * t) * (Math.cos(wd * t) + a / wd * Math.sin(wd * t));
  }

  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const screen = document.createElement('main'); screen.className = 'cp-screen';
  screen.style.setProperty('--accent', k.accent);
  screen.style.setProperty('--dial-height', `${Math.max(296, clamp(k.diameter, 96, 320) * 1.2)}px`);
  const rgb = k.accent.slice(1).match(/../g).map(v => parseInt(v, 16) / 255);
  screen.classList.toggle('cp-light', rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722 < .32);
  screen.innerHTML = `<article class="cp-route" aria-label="Trail navigation">
    <header class="cp-top"><span class="cp-brand">Wayfinder</span><span class="cp-status"><i></i>On trail</span></header>
    <p class="cp-place">Cypress Provincial Park</p><h1 class="cp-title">Eagle Bluffs</h1>
    <div class="cp-map"><svg class="cp-contours" viewBox="0 0 420 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M-50 80C20 160 70 30 140 50S230 130 300 70 390 10 460 60M-50 105C20 185 70 55 140 75S230 155 300 95 390 35 460 85M-50 130C20 210 70 80 140 100S230 180 300 120 390 60 460 110M-50 155C20 235 70 105 140 125S230 205 300 145 390 85 460 135M-50 180C20 260 70 130 140 150S230 230 300 170 390 110 460 160M-50 205C20 285 70 155 140 175S230 255 300 195 390 135 460 185M-50 230C20 310 70 180 140 200S230 280 300 220 390 160 460 210M-50 255C20 335 70 205 140 225S230 305 300 245 390 185 460 235"/></svg>
    <button type="button" class="cp-dial" aria-label="Compass. Tap to point north. Use arrow keys to change heading."></button></div>
    <p class="cp-readout" aria-label="Heading"><span class="cp-number"></span><span>°</span><span class="cp-cardinal"></span></p><p class="cp-instruction">Keep left at the ridge.</p>
    <dl class="cp-facts"><div><dt>Remaining</dt><dd>4.8 km</dd></div><div><dt>Elevation</dt><dd>1,094 m</dd></div><div><dt>Walking time</dt><dd>1 h 40 m</dd></div></dl>
    <button class="cp-north" type="button">Point north</button><p class="cp-help">Move over the dial to find your bearing.</p></article>`;
  document.body.append(screen);
  const slot = screen.querySelector('.cp-dial'); slot.append(canvas);
  const number = screen.querySelector('.cp-number'), cardinal = screen.querySelector('.cp-cardinal');
  const show = angle => {
    const degrees = ((Math.round(angle * 180 / Math.PI) % 360) + 360) % 360;
    number.textContent = String(degrees); cardinal.textContent = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.floor((degrees + 22.5) / 45) % 8];
  };
  const fit = () => { const dpr = devicePixelRatio || 1; canvas.width = Math.round(slot.clientWidth * dpr); canvas.height = Math.round(slot.clientHeight * dpr); };
  fit(); await document.fonts.ready;
  if (t !== null) {
    const draw = () => { fit(); render(t, k); show(k.fromHeading + (k.heading - k.fromHeading) * springStep(clamp(t, 0, SETTLE), stiffness)); };
    draw(); addEventListener('resize', draw); document.title = 'ready'; return;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const state = { from: k.fromHeading, target: k.heading, start: performance.now() };
  let raf = 0, attract = 0, firstInput = false, attractIndex = 0;
  const elapsed = now => clamp((now - state.start) / 1000, 0, SETTLE);
  const current = now => state.from + (state.target - state.from) * springStep(elapsed(now), stiffness);
  const draw = now => { render(elapsed(now), { ...k, fromHeading: state.from, heading: state.target }); show(current(now)); };
  const still = () => { render(3, k); show(k.heading); };
  const frame = now => { raf = 0; draw(now); if (elapsed(now) < SETTLE) raf = requestAnimationFrame(frame); };
  const stopAttract = () => { firstInput = true; clearTimeout(attract); attract = 0; };
  const retarget = (target, now, spin = false) => {
    if (reduce.matches) return;
    const from = current(now);
    state.from = from;
    state.target = spin ? target : from + wrap(target - from);
    state.start = now;
    draw(now);
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const north = () => {
    stopAttract(); if (reduce.matches) return;
    const now = performance.now(), from = current(now);
    let target = Math.ceil(from / TAU) * TAU;
    if (target - from < .75 * TAU) target += TAU;
    retarget(target, now, true);
  };
  slot.addEventListener('pointermove', e => {
    stopAttract(); if (reduce.matches) return;
    const r = slot.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
    if (Math.hypot(x, y) < 14) return;
    const target = Math.atan2(x, -y);
    if (Math.abs(wrap(target - state.target)) > .025) retarget(target, performance.now());
  });
  slot.addEventListener('click', north); screen.querySelector('.cp-north').addEventListener('click', north);
  slot.addEventListener('keydown', e => {
    const steps = { ArrowLeft: -.35, ArrowRight: .35, ArrowUp: -.175, ArrowDown: .175 };
    if (e.key === 'Home') { e.preventDefault(); north(); return; }
    if (!(e.key in steps)) return;
    e.preventDefault(); stopAttract(); retarget(state.target + steps[e.key], performance.now());
  });
  let zeroTilt = null;
  const onTilt = e => {
    if (reduce.matches || !Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;
    stopAttract(); const gamma = screenGamma(e);
    if (zeroTilt === null) zeroTilt = gamma;
    const target = k.heading + clamp((gamma - zeroTilt) / 30, -1, 1) * Math.PI * .5;
    if (Math.abs(wrap(target - state.target)) > .025) retarget(target, performance.now());
  };
  const DOE = window.DeviceOrientationEvent;
  if (DOE && typeof DOE.requestPermission === 'function' && matchMedia('(pointer: coarse)').matches) {
    const allow = document.createElement('button'); allow.type = 'button'; allow.className = 'cp-allow'; allow.textContent = 'Tilt with your phone'; screen.querySelector('.cp-route').append(allow);
    allow.addEventListener('click', async () => { stopAttract(); try { if (await DOE.requestPermission() === 'granted') addEventListener('deviceorientation', onTilt); } catch { /* The pointer remains available. */ } allow.remove(); });
  } else if (DOE && typeof DOE.requestPermission !== 'function') addEventListener('deviceorientation', onTilt);
  const attractOnce = () => {
    if (firstInput || reduce.matches) return;
    retarget([-.9, 1.35, .3][attractIndex++ % 3], performance.now());
    attract = setTimeout(attractOnce, 3800);
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0; clearTimeout(attract); attract = 0; fit();
    if (reduce.matches) { still(); return; }
    frame(performance.now());
    if (!firstInput) attract = setTimeout(attractOnce, 3500);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { fit(); if (reduce.matches) still(); else draw(performance.now()); });
  addEventListener('pagehide', () => { cancelAnimationFrame(raf); clearTimeout(attract); removeEventListener('deviceorientation', onTilt); });
  apply(); document.title = 'ready';
}
