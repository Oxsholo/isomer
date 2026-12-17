// Hand-written audio-room demo. The transparent shader is the live indicator.
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
*{box-sizing:border-box}body{color:#F3F1EC;font:15px/1.6 'Mona Sans',sans-serif;-webkit-font-smoothing:antialiased;word-spacing:.05em}
.bc-screen{position:fixed;inset:0;display:grid;place-items:center;padding:24px;background:#0A0A0B}
.bc-room{width:min(100%,410px)}.bc-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:40px;color:#A6A29B;font-size:13px}.bc-brand{color:#F3F1EC;font-weight:600;letter-spacing:-.025em;font-size:18px}
.bc-cover{height:190px;border-radius:20px;background:#171313;position:relative;overflow:hidden;box-shadow:inset 0 0 0 1px #ffffff0b}
.bc-cover::before,.bc-cover::after{content:'';position:absolute;border:1px solid #73544a70;border-radius:50%;width:240px;height:240px;left:80px;top:35px}.bc-cover::after{width:310px;height:310px;left:45px;top:0;border-color:#73544a30}
.bc-cover span{position:absolute;left:24px;top:24px;font-size:13px;color:#A38A7E}.bc-cover strong{position:absolute;left:24px;bottom:20px;font-size:40px;line-height:1.05;letter-spacing:-.045em;font-weight:450}
.bc-status{display:flex;align-items:center;min-height:76px;margin:12px 0 0;gap:0;color:#D6ACA3;font-size:13px}.bc-indicator{width:72px;height:72px;flex:none;margin-left:-22px;margin-right:-6px}.bc-room h1{margin:0 0 12px;font-size:32px;line-height:1.12;letter-spacing:-.04em;font-weight:550}.bc-sub{margin:0;color:#A6A29B;font-size:14px}
.bc-host{display:flex;align-items:center;gap:12px;margin-top:28px}.bc-avatar{height:40px;width:40px;border-radius:50%;display:grid;place-items:center;background:#302620;color:#CCB6A6;font-size:13px}.bc-host p{margin:0;font-size:13px}.bc-host small{display:block;color:#6F6C67;font-size:12px}
.bc-foot{display:flex;justify-content:space-between;align-items:center;padding-top:28px;margin-top:28px;border-top:1px solid #ffffff12}.bc-timer{font-size:13px;color:#A6A29B;min-width:100px}.bc-timer span{color:#E3B3A6}.bc-toggle{font:inherit;font-size:13px;color:#E9E0D7;background:#232022;border:0;border-radius:10px;padding:10px 16px;cursor:pointer;word-spacing:.1em}.bc-toggle:focus-visible{outline:2px solid #EB6555;outline-offset:4px}
`;
export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const screen = document.createElement('main'); screen.className = 'bc-screen';
  screen.innerHTML = `<article class="bc-room"><header class="bc-top"><span class="bc-brand">Open room</span><span>Audio, together</span></header><div class="bc-cover"><span>Room 014</span><strong>The art of<br>paying attention.</strong></div><div class="bc-status"><div class="bc-indicator"></div><span class="bc-listening">Live · 1,284 listening</span></div><h1>A little less noise.</h1><p class="bc-sub">An open conversation on making space for better work.</p><div class="bc-host"><span class="bc-avatar">AL</span><p>Alex Lee<small>Hosting with Studio North</small></p></div><footer class="bc-foot"><div class="bc-timer"><span>Recording</span> <time>12:08</time></div><button class="bc-toggle" type="button" aria-pressed="true">Pause recording</button></footer></article>`;
  document.body.append(screen); screen.querySelector('.bc-indicator').append(canvas);
  canvas.style.cssText = 'width:72px;height:72px;background:transparent';
  const fit = () => { const d = devicePixelRatio || 1; canvas.width = Math.round(72*d); canvas.height = Math.round(72*d); };
  fit(); const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let state = knobs.state ?? 1, raf = 0, start = performance.now(), shown = t ?? 0;
  const button = screen.querySelector('button');
  let recorded = 12 * 60 + 8, recordSince = performance.now(), lastSecond = -1;
  const tick = now => {
    const seconds = Math.floor(recorded + (state > .5 && !reduce.matches && t === null ? (now - recordSince) / 1000 : 0));
    if (seconds === lastSecond) return; lastSecond = seconds;
    screen.querySelector('time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  };
  const sync = () => {
    button.setAttribute('aria-pressed', String(state > .5));
    button.textContent = state > .5 ? 'Pause recording' : 'Resume recording';
    screen.querySelector('.bc-listening').textContent = state > .5 ? 'Live · 1,284 listening' : 'Paused · 1,284 listening';
    screen.querySelector('.bc-timer span').textContent = state > .5 ? 'Recording' : 'Paused';
  };
  const draw = time => { shown = time; render(time, { ...knobs, state }); };
  const frame = now => { raf = 0; tick(now); draw((now-start)/1000); if (state > .5 && !reduce.matches) raf=requestAnimationFrame(frame); };
  const refresh = () => { cancelAnimationFrame(raf); raf=0; if(t!==null) draw(t); else if(reduce.matches) draw(.82); else if(state>.5) raf=requestAnimationFrame(frame); else draw(shown); };
  button.addEventListener('click', () => {
    if (t !== null) return;
    const now = performance.now();
    if (state > .5 && !reduce.matches && t === null) recorded += (now - recordSince) / 1000;
    state = state > .5 ? 0 : 1; recordSince = now; tick(now); sync(); refresh();
  });
  reduce.addEventListener('change', () => {
    const now = performance.now();
    if (reduce.matches && state > .5 && t === null) recorded += (now - recordSince) / 1000;
    recordSince = now; tick(now); refresh();
  });
  addEventListener('resize', () => { fit(); draw(shown); });
  addEventListener('pagehide', () => { cancelAnimationFrame(raf); render.dispose(); }, { once:true });
  sync(); tick(performance.now()); draw(t ?? (reduce.matches ? .82 : 0)); refresh();
  await document.fonts.ready; document.title='ready';
}
