// A real upload card. The shader owns the liquid track; the host owns file and progress.
// Mona Sans, SIL Open Font License (../../_shared/fonts/MonaSans-OFL.txt).
const CSS = `
@font-face { font-family:'Mona Sans'; src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight:200 900; font-stretch:75% 125%; font-display:block; }
.mc-screen, .mc-screen * { box-sizing:border-box; }
.mc-screen { position:fixed; inset:0; display:grid; place-items:center; overflow:auto; padding:24px 20px; background:#070708; color:#F3F1EC; font-family:'Mona Sans',system-ui,sans-serif; -webkit-font-smoothing:antialiased; word-spacing:.05em; }
.mc-card { width:min(100%,448px); padding:30px 28px 22px; background:#121214; border-radius:24px; box-shadow:0 1px 0 #ffffff0a inset,0 28px 72px #0005; }
.mc-brand { margin:0; display:flex; align-items:center; gap:8px; font-size:14px; font-weight:560; letter-spacing:-.02em; }
.mc-brand svg { width:20px; height:20px; }
.mc-card h1 { margin:30px 0 0; font-size:31px; font-stretch:112%; font-weight:560; letter-spacing:-.04em; line-height:1.05; }
.mc-intro { margin:10px 0 0; color:#A6A29B; font-size:13px; line-height:1.6; }
.mc-file { display:flex; align-items:center; gap:12px; margin-top:30px; padding-top:22px; border-top:1px solid #ffffff0b; }
.mc-file svg { width:38px; height:44px; color:#A6A29B; flex-shrink:0; }
.mc-name { margin:0; font-size:13px; font-weight:540; letter-spacing:-.01em; }
.mc-size { margin:4px 0 0; color:#6F6C67; font-size:11px; }
.mc-slot { position:relative; height:84px; margin:2px -14px 0; }
.mc-slot canvas { position:absolute; inset:0; width:100%!important; height:100%!important; pointer-events:none; }
.mc-progress { display:flex; justify-content:space-between; gap:10px; margin-top:-7px; font-size:12px; color:#A6A29B; }
.mc-percent { color:#F3F1EC; min-width:36px; text-align:right; }
.mc-controls { display:flex; align-items:center; justify-content:space-between; margin-top:28px; gap:16px; }
.mc-button { border:0; border-radius:10px; padding:10px 13px; font:inherit; font-size:12px; font-weight:530; word-spacing:.1em; cursor:pointer; background:#222226; color:#F3F1EC; }
.mc-replay { background:transparent; color:#A6A29B; font-weight:450; padding-right:0; }
.mc-button:hover { color:var(--accent); }
.mc-button:focus-visible { outline:2px solid var(--accent); outline-offset:4px; }
.mc-live { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
@media(max-width:420px) { .mc-card { padding:26px 24px 20px; } .mc-card h1 { font-size:29px; } }
`;
const CONTENT = `
<p class="mc-brand"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 17 12 4l7 13H5Z M8 17v3h8v-3" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>Fieldwork</p>
<h1>Send something good.</h1><p class="mc-intro">Your next idea, safely on its way.</p>
<div class="mc-file"><svg viewBox="0 0 40 46" fill="none" aria-hidden="true"><path d="M9 3h15l8 8v31H9V3Z" stroke="currentColor" stroke-width="1.2"/><path d="M24 3v9h8M15 23h11M15 28h11M15 33h7" stroke="currentColor" stroke-width="1.2"/></svg><div><p class="mc-name">Orchard House.fig</p><p class="mc-size">Design file · 24.8 MB</p></div></div>
<div class="mc-slot" role="progressbar" aria-label="File upload" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div>
<div class="mc-progress"><span class="mc-status">Uploading</span><span class="mc-percent">0%</span></div>
<div class="mc-controls"><button class="mc-button mc-pause" type="button">Pause upload</button><button class="mc-button mc-replay" type="button">Replay upload</button></div>
<span class="mc-live" role="status" aria-live="polite"></span>
`;
const clamp = x => Math.max(0, Math.min(1, x));
const position = (t, from, to, weight) => {
  const w = Math.sqrt(110 / Math.max(.5, Math.min(3, weight)));
  const tau = Math.max(0, Math.min(2.5, t));
  const s = 1 - (1 + w * tau) * Math.exp(-w * tau);
  return clamp(from + (to - from) * s);
};
const UPLOAD = [
  { at:0, from:0, to:.18 }, { at:1, from:.18, to:.46 }, { at:2, from:.46, to:.61 },
  { at:3.3, from:.61, to:.61, stall:true }, { at:5.5, from:.61, to:.86 }, { at:6.5, from:.86, to:1 }
];

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const screen = document.createElement('main'); screen.className = 'mc-screen';
  screen.style.setProperty('--accent', knobs.accent ?? '#FF7A3D');
  screen.innerHTML = `<article class="mc-card" aria-label="Fieldwork file upload">${CONTENT}</article>`;
  document.body.appendChild(screen);
  const slot = screen.querySelector('.mc-slot'); slot.appendChild(canvas);
  const status = screen.querySelector('.mc-status'), percent = screen.querySelector('.mc-percent');
  const pause = screen.querySelector('.mc-pause'), replay = screen.querySelector('.mc-replay'), live = screen.querySelector('.mc-live');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const weight = knobs.weight ?? 1.4;
  let raf = 0, attract = 0, interacted = false, paused = false, finished = false;
  let start = 0, offset = 0, heldAt = 0;
  let frameTime = 0, frameKnobs = { ...knobs }, value = 0;
  const fit = () => { const dpr = devicePixelRatio || 1; canvas.width = Math.round(slot.clientWidth * dpr); canvas.height = Math.round(slot.clientHeight * dpr); };
  const draw = (time, from, to, label) => {
    frameTime = time; frameKnobs = { ...knobs, progress:to, fromProgress:from };
    value = position(time, from, to, weight);
    render(time, frameKnobs);
    const progress = Math.round(value * 100);
    percent.textContent = `${progress}%`; slot.setAttribute('aria-valuenow', String(progress)); status.textContent = label;
  };
  const complete = () => {
    finished = true; paused = false;
    draw(2.5, 1, 1, 'Upload complete'); pause.textContent = 'Uploaded'; pause.disabled = true;
    live.textContent = 'Orchard House.fig uploaded.';
  };
  const stopAttract = () => { interacted = true; clearTimeout(attract); };
  const frame = now => {
    raf = 0;
    const elapsed = offset + (now - start) / 1000;
    if (elapsed >= 9) {
      complete();
      if (!interacted) attract = setTimeout(begin, 3200);
      return;
    }
    let segment = UPLOAD[0]; for (const step of UPLOAD) if (elapsed >= step.at) segment = step;
    draw(elapsed - segment.at, segment.from, segment.to, segment.stall ? 'Connection paused. Retrying…' : 'Uploading');
    raf = requestAnimationFrame(frame);
  };
  const begin = () => {
    clearTimeout(attract); cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { complete(); return; }
    finished = false; paused = false; offset = 0; start = performance.now();
    pause.disabled = false; pause.textContent = 'Pause upload'; live.textContent = '';
    draw(0, 0, .18, 'Uploading'); raf = requestAnimationFrame(frame);
  };
  replay.addEventListener('click', () => { stopAttract(); begin(); });
  pause.addEventListener('click', () => {
    stopAttract(); if (finished || reduce.matches) return;
    if (!paused) {
      heldAt = offset + (performance.now() - start) / 1000;
      cancelAnimationFrame(raf); raf = 0; paused = true;
      draw(0, value, value, 'Paused by you'); pause.textContent = 'Resume upload';
    } else {
      offset = heldAt; start = performance.now(); paused = false;
      // Start the remaining segment from the held position, preserving the meniscus.
      let segment = UPLOAD[0]; for (const step of UPLOAD) if (heldAt >= step.at) segment = step;
      const from = value, target = segment.to, resumedAt = performance.now();
      pause.textContent = 'Pause upload';
      const resume = now => {
        const tau = (now - resumedAt) / 1000;
        draw(tau, from, target, 'Uploading');
        if (tau < .8) raf = requestAnimationFrame(resume);
        else { offset = heldAt + .8; start = now; raf = requestAnimationFrame(frame); }
      };
      raf = requestAnimationFrame(resume);
    }
  });
  screen.addEventListener('pointerdown', stopAttract);
  screen.addEventListener('keydown', stopAttract);
  new ResizeObserver(() => { fit(); render(frameTime, frameKnobs); }).observe(slot);
  const apply = () => {
    clearTimeout(attract); cancelAnimationFrame(raf); raf = 0;
    if (t !== null) {
      const from = knobs.fromProgress ?? .12, to = knobs.progress ?? .68;
      draw(t, from, to, to >= 1 && t >= 2.5 ? 'Upload complete' : 'Uploading');
      pause.disabled = true;
    } else if (reduce.matches) complete();
    else begin();
  };
  reduce.addEventListener('change', apply);
  fit(); apply(); await document.fonts.ready; document.title = 'ready';
}
