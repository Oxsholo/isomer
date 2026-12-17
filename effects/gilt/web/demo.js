// Gilt demo: a shop window at night. Hand-written, not generated; index.html (generated from specs/gilt.yaml)
// imports it when there is no ?t, or when ?demo is set.
// The canvas is the gilded sign; the dark glass panel and the line under the sign are plain HTML round it.
// Desktop: the pointer is the light. It follows through a critically damped spring and never overshoots.
// Phones: tap once to allow motion, then the phone's own tilt moves the light, as it would on real glass.
// Attract: until the first real input, the light sweeps slowly round the letters on its own, so a card shows
// the gold catching light. The first pointer move, press, key or tilt ends it for good.
// Reduced motion: one fixed light, no clock.
// ?t=<s>&demo renders that one frame with the window and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (effects/_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');
  font-weight: 200 900; font-stretch: 75% 125%; font-display: block; }
html, body { background: #070708; }
.gl-room { position: fixed; inset: 0; display: grid; place-items: center; align-content: center; gap: 28px; padding: 20px;
  background: radial-gradient(70% 60% at 50% 42%, #111012 0%, #0A0A0B 58%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; }
.gl-glass { position: relative; width: min(1040px, calc(100vw - 40px)); aspect-ratio: 2.15; border-radius: 24px; overflow: hidden;
  display: grid; place-items: center; align-content: center; gap: clamp(14px, 2.6vw, 30px);
  background:
    radial-gradient(42% 70% at var(--lx, 42%) var(--ly, 30%), rgba(255, 214, 150, 0.06), rgba(255, 214, 150, 0) 70%),
    linear-gradient(118deg, rgba(255, 255, 255, 0) 30%, rgba(255, 255, 255, 0.028) 44%, rgba(255, 255, 255, 0) 52%),
    linear-gradient(180deg, #0F0F11 0%, #0B0B0C 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), inset 0 0 0 1px rgba(255, 255, 255, 0.045),
    0 40px 80px -40px rgba(0, 0, 0, 0.9); }
.gl-sign { position: relative; width: 74%; aspect-ratio: 5.2; touch-action: none; }
.gl-sign canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block; }
.gl-line { margin: 0; font-size: clamp(13px, 1.25vw, 16px); font-weight: 440; font-stretch: 104%; letter-spacing: 0.005em;
  word-spacing: 0.05em; color: #A6A29B; text-align: center; padding: 0 20px; }
.gl-line b { font-weight: 560; color: #D9D4CB; }
.gl-hint { margin: 0; font-size: 13.5px; color: #6F6C67; letter-spacing: 0.005em; text-align: center; min-height: 34px;
  display: grid; place-items: center; }
.gl-allow { font: inherit; font-size: 14px; font-weight: 550; color: #F3F1EC; background: #19191C; border: 0; border-radius: 999px;
  padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  transition: background 180ms cubic-bezier(0.2, 0.8, 0.2, 1); word-spacing: 0.1em; }
.gl-allow:hover { background: #222226; }
@media (max-width: 600px) {
  .gl-glass { aspect-ratio: 1.08; border-radius: 20px; }
  .gl-sign { width: 88%; }
  .gl-line { font-size: 13.5px; line-height: 1.55; }
  .gl-line b { display: block; }
}
`;

const clamp1 = v => Math.max(-1, Math.min(1, v));

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const room = document.createElement('div');
  room.className = 'gl-room';
  const glass = document.createElement('section');
  glass.className = 'gl-glass';
  const sign = document.createElement('div');
  sign.className = 'gl-sign';
  sign.setAttribute('role', 'img');
  sign.setAttribute('aria-label', 'Gilt & Co.');
  sign.appendChild(canvas);
  const line = document.createElement('p');
  line.className = 'gl-line';
  line.innerHTML = 'Stationers and bookbinders since 1931. <b>Open today until six.</b>';
  glass.append(sign, line);
  const hint = document.createElement('p');
  hint.className = 'gl-hint';
  room.append(glass, hint);
  document.body.appendChild(room);

  // The canvas is the sign: size its buffer to the sign's box.
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(sign.offsetWidth * dpr); canvas.height = Math.round(sign.offsetHeight * dpr);
  };
  fit();
  // A faint reflection of the light on the glass itself, where the light sits (same sense as the shader).
  const spill = (x, y) => {
    glass.style.setProperty('--lx', `${(50 + x * 34).toFixed(2)}%`);
    glass.style.setProperty('--ly', `${(38 - y * 22).toFixed(2)}%`);
  };

  if (t !== null) {
    render(t, knobs);
    spill(knobs.tiltX ?? 0, knobs.tiltY ?? 0);
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Reduced motion: the light parked up and to the left, where it lights the first letters, then nothing moves.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const still = { ...knobs, tiltX: -0.35, tiltY: 0.15 };
    const draw = () => { fit(); render(0, still); };
    spill(still.tiltX, still.tiltY);
    addEventListener('resize', () => requestAnimationFrame(draw));
    draw();
    return;
  }
  addEventListener('resize', fit);

  // Target light in -1..1, y up: the pointer's offset from the sign's centre over half the window.
  const target = { x: 0, y: 0 };
  let motion = false;
  const coarse = matchMedia('(pointer: coarse)').matches;
  hint.textContent = coarse ? 'Drag across the sign to move the light' : 'Move the pointer to move the light';
  // Attract: an ellipse round the sign's centre, about six seconds a lap, eased in over the first second and a
  // half so the light leaves its rest without a jump. It drives the same target the pointer does, so the
  // follow spring smooths it the same way.
  let attract = true;
  const stopAttract = () => { attract = false; };
  addEventListener('pointerdown', stopAttract);
  addEventListener('keydown', stopAttract);
  addEventListener('pointermove', e => {
    stopAttract();
    if (motion) return;
    const r = sign.getBoundingClientRect();
    target.x = clamp1((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.5));
    target.y = clamp1(-(e.clientY - (r.top + r.height / 2)) / (innerHeight * 0.5));
  });
  const home = () => { if (!motion) { target.x = 0; target.y = 0; } };
  document.documentElement.addEventListener('pointerleave', home);
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') home(); });

  // Phones: the device's own tilt, 30 degrees to the full range, as the installed component does. Beta is
  // measured from where the phone was held when motion started, so any comfortable grip is flat.
  let restBeta = null;
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    stopAttract();
    if (!motion) { motion = true; hint.textContent = 'Turn your phone'; }
    if (restBeta === null) restBeta = e.beta;
    const angle = (screen.orientation && screen.orientation.angle) || 0;
    let gx = e.gamma, by = restBeta - e.beta;
    if (angle === 90) [gx, by] = [-(restBeta - e.beta), e.gamma];
    else if (angle === 270 || angle === -90) [gx, by] = [restBeta - e.beta, -e.gamma];
    target.x = clamp1(gx / 30);
    target.y = clamp1(by / 30);
  };
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    // iOS Safari asks for motion only from a tap.
    const allow = document.createElement('button');
    allow.className = 'gl-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    hint.replaceChildren(allow);
    allow.addEventListener('click', async () => {
      try {
        if (await DOE.requestPermission() === 'granted') { addEventListener('deviceorientation', onTilt); hint.textContent = 'Turn your phone'; }
        else hint.textContent = 'Drag across the sign to move the light';
      } catch { hint.textContent = 'Drag across the sign to move the light'; }
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // A critically damped spring per axis (stiffness 1200, damping ratio 1, mass 1): within 2% of a move in about
  // 170 ms, never past it. Integrated in small fixed steps.
  const k = 1200, c = 2 * Math.sqrt(k);
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0;
  (function loop(now) {
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (attract) {
      const s = (now - t0) / 1000, ease = Math.min(1, s / 1.5), grow = ease * ease * (3 - 2 * ease);
      const a = s * (Math.PI * 2 / 6) + Math.PI;
      target.x = 0.72 * Math.cos(a) * grow;
      target.y = 0.42 * Math.sin(a) * grow;
    }
    while (dt > 0) {
      const h = Math.min(dt, 1 / 480); dt -= h;
      for (const a of ['x', 'y']) { vel[a] += (k * (target[a] - pos[a]) - c * vel[a]) * h; pos[a] += vel[a] * h; }
    }
    render((now - t0) / 1000, { ...knobs, tiltX: pos.x, tiltY: pos.y });
    spill(pos.x, pos.y);
    requestAnimationFrame(loop);
  })(t0);
}
