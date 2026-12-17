// A breathing timer whose inhale and exhale share the tide's clock. Mona Sans, SIL OFL.
const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block; }
.td-screen, .td-screen * { box-sizing: border-box; }
.td-screen { position: fixed; inset: 0; display: grid; place-items: center; padding: 24px; color: #F3F1EC;
  font-family: 'Mona Sans', system-ui, sans-serif; -webkit-font-smoothing: antialiased; text-align: center; }
.td-session { width: min(360px, 100%); padding: 36px 24px; border-radius: 28px; background: rgba(7,7,8,.66);
  box-shadow: 0 24px 70px -32px rgba(0,0,0,.6); }
.td-label { margin: 0 0 30px; color: #A6A29B; font-size: 14px; word-spacing: .05em; }
.td-title { margin: 0; font-weight: 570; font-stretch: 114%; font-size: clamp(40px, 7vw, 58px); line-height: 1; letter-spacing: -.04em; }
.td-time { margin: 24px 0 0; font-size: 20px; font-weight: 420; letter-spacing: -.02em; }
.td-note { margin: 8px 0 26px; font-size: 13px; color: #A6A29B; }
.td-pause { border: 0; border-radius: 12px; padding: 12px 24px; font: inherit; font-size: 14px; color: #F3F1EC;
  background: rgba(243,241,236,.08); word-spacing: .1em; cursor: pointer; }
.td-pause:hover { background: rgba(243,241,236,.12); }
.td-pause:focus-visible { outline: 2px solid #F2E6D6; outline-offset: 4px; }
.td-credit { margin: 24px 0 0; font-size: 12px; color: #A6A29B; }
`;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const screen = document.createElement('main'); screen.className = 'td-screen';
  screen.innerHTML = `<section class="td-session" aria-label="Breathing session">
    <p class="td-label">A moment by the water</p><h1 class="td-title">Breathe out</h1>
    <p class="td-time">5:00</p><p class="td-note">Five minutes, just for you</p>
    <button class="td-pause" type="button">Pause</button><p class="td-credit">Follow the tide</p></section>`;
  document.body.appendChild(screen);
  const title = screen.querySelector('.td-title'), timer = screen.querySelector('.td-time');
  const button = screen.querySelector('button');
  const period = Math.max(6, Math.min(20, knobs.period ?? 10));
  const fit = () => { const dpr = devicePixelRatio || 1; canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr); };
  const draw = at => {
    render(at, knobs);
    title.textContent = at % period < period * .46 ? 'Breathe in' : 'Breathe out';
    const left = Math.max(0, 300 - Math.floor(at));
    timer.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  };
  fit();
  if (t !== null) {
    draw(t); button.hidden = true;
    addEventListener('resize', () => { fit(); draw(t); });
    await document.fonts.ready; document.title = 'ready'; return;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let elapsed = 0, last = performance.now(), raf = 0, paused = false;
  const loop = now => {
    raf = 0; elapsed += Math.max(0, Math.min((now - last) / 1000, .1)); last = now;
    draw(elapsed); if (elapsed < 300) raf = requestAnimationFrame(loop);
    else { paused = true; button.textContent = 'Replay'; title.textContent = 'Rest easy'; }
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { draw(5); button.hidden = true; return; }
    button.hidden = false; last = performance.now();
    draw(elapsed); if (!paused) raf = requestAnimationFrame(loop);
  };
  button.addEventListener('click', () => {
    if (elapsed >= 300) elapsed = 0;
    paused = !paused; button.textContent = paused ? 'Continue' : 'Pause'; apply();
  });
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { fit(); draw(reduce.matches ? 5 : elapsed); });
  addEventListener('pagehide', () => { cancelAnimationFrame(raf); render.dispose(); });
  apply(); await document.fonts.ready; document.title = 'ready';
}
