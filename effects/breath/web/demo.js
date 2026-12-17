// A cold morning in a weather app. The same recorder as the generated trail page feeds every pointer move.
import { DEFAULTS, TRAIL, trailArrays, trailFrozen, trailRecord } from './breath.js';
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-display:block}
html,body{background:#11181d;color:#F3F1EC}
#c{position:fixed;inset:0;touch-action:none;background:#182126}
.br-stage{position:fixed;inset:0;pointer-events:none;font-family:'Mona Sans',system-ui,sans-serif;-webkit-font-smoothing:antialiased;color:#f3f1ec;background:linear-gradient(180deg,#05090e55 0%,#05090e00 44%,#05090e00 60%,#05090e99 100%)}
.br-content{position:relative;max-width:800px;height:100%;margin:0 auto;padding:32px;box-sizing:border-box;display:flex;flex-direction:column}
.br-nav{display:flex;justify-content:space-between;align-items:center;font-size:14px;font-weight:500;color:#f3f1ecbd}.br-nav span:first-child{color:#f3f1ec;font-weight:600}.br-nav svg{width:20px;height:20px;vertical-align:middle;margin-right:6px}
.br-current{margin-top:64px}.br-city{font-size:22px;letter-spacing:-.025em;font-weight:500;margin:0 0 8px}.br-temperature{font-size:clamp(88px,13vw,116px);font-weight:330;line-height:1;letter-spacing:-.075em;margin:0 0 12px}.br-condition{font-size:17px;margin:0 0 8px;font-weight:450}.br-feels{font-size:14px;color:#f3f1ecae;margin:0}
.br-bottom{margin-top:auto}.br-hint{font-size:13px;margin:0 0 32px;color:#f3f1ec98}.br-forecast{display:grid;grid-template-columns:repeat(4,1fr);gap:24px;border-top:1px solid #ffffff24;padding-top:24px}.br-hour{font-size:13px;color:#f3f1ec98;margin-bottom:12px}.br-degree{font-size:22px;font-weight:470;letter-spacing:-.035em}.br-sky{font-size:13px;color:#f3f1ecb0;margin-top:7px}.br-summary{font-size:13px;color:#f3f1ec85;margin-top:28px}
.br-stage[data-pale="true"]{color:#14212a;background:linear-gradient(180deg,#edf0ec40,#edf0ec00 60%,#edf0ec66)}
.br-stage[data-pale="true"] .br-nav,.br-stage[data-pale="true"] .br-nav span:first-child{color:#14212a}
.br-stage[data-pale="true"] .br-feels,.br-stage[data-pale="true"] .br-hour,.br-stage[data-pale="true"] .br-sky,.br-stage[data-pale="true"] .br-hint,.br-stage[data-pale="true"] .br-summary{color:#263a47b0}
.br-stage[data-pale="true"] .br-forecast{border-color:#14212a30}
@media(max-width:520px){.br-content{padding:28px 24px}.br-current{margin-top:66px}.br-city{font-size:21px}.br-forecast{gap:14px;padding-top:20px}.br-hour,.br-sky{font-size:12px}.br-hint{margin-bottom:24px}.br-summary{font-size:12px;margin-top:24px}}
@media(max-height:650px){.br-content{padding-top:24px;padding-bottom:20px}.br-current{margin-top:30px}.br-temperature{font-size:80px}.br-summary{margin-top:18px}.br-hint{margin-bottom:20px}}
`;
export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const stage = document.createElement('main'); stage.className = 'br-stage';
  const accent = knobs.accent ?? DEFAULTS.accent, n = parseInt(accent.slice(1), 16);
  stage.dataset.pale = ((n >> 16 & 255) * 0.2126 + (n >> 8 & 255) * 0.7152 + (n & 255) * 0.0722) / 255 > 0.86 ? 'true' : 'false';
  stage.innerHTML = `<div class="br-content"><nav class="br-nav" aria-label="Weather"><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m4 10 16-6-6 16-3-7-7-3Z"/></svg>Weather</span><span>Wednesday, 14 October</span></nav>
    <section class="br-current" aria-label="Current weather in Copenhagen"><h1 class="br-city">Copenhagen</h1><p class="br-temperature">4°</p><p class="br-condition">Cold and overcast</p><p class="br-feels">Feels like 2 degrees</p></section>
    <div class="br-bottom"><p class="br-hint">Wipe the window to see outside</p><div class="br-forecast" aria-label="Hourly forecast">
      <div><div class="br-hour">Now</div><div class="br-degree">4°</div><div class="br-sky">Overcast</div></div>
      <div><div class="br-hour">09:00</div><div class="br-degree">5°</div><div class="br-sky">Cloudy</div></div>
      <div><div class="br-hour">10:00</div><div class="br-degree">6°</div><div class="br-sky">Cloudy</div></div>
      <div><div class="br-hour">11:00</div><div class="br-degree">7°</div><div class="br-sky">Clearing</div></div>
    </div><p class="br-summary">Wind W 14 km/h · Humidity 89% · Sunset 18:12</p></div></div>`;
  document.body.appendChild(stage);
  canvas.style.touchAction = 'none';
  const fit = () => { const dpr = devicePixelRatio || 1; canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr); };
  const frozen = time => trailFrozen(TRAIL.fixture, TRAIL.samples, time);
  fit();
  if (t !== null) {
    const draw = () => { fit(); render(t, knobs, frozen(t)); }; draw(); addEventListener('resize', draw);
    await document.fonts.ready; document.title = 'ready'; return;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const buf = [], start = performance.now();
  let attract = true, cycle = -1, cursor = 0, raf = 0;
  stage.dataset.attract = 'true';
  const stop = () => {
    if (!attract) return;
    attract = false; buf.length = 0; stage.dataset.attract = 'false';
  };
  // A trail is deliberately unsmoothed, just like the generated page and the installed components.
  // The recorder accepts a sample only after both 16 ms and 2 points, and keeps the newest 32.
  canvas.addEventListener('pointermove', e => {
    if (reduce.matches) return;
    stop(); const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    trailRecord(buf, TRAIL.samples, x, y, performance.now() / 1000, r.width, r.height);
  });
  canvas.addEventListener('pointerdown', () => { if (!reduce.matches) stop(); });
  addEventListener('keydown', () => { if (!reduce.matches) stop(); });
  // The scripted stroke uses the real recorder, not a second shader path. Start at the poster so the first
  // frame already reads as a wiped window, let it fog over, then draw again after the glass has settled.
  const loop = now => {
    const seconds = (now - start) / 1000;
    if (attract) {
      const period = Math.max(10, (knobs.regrow ?? DEFAULTS.regrow) + 2), clock = seconds + 2.4;
      const current = Math.floor(clock / period), phase = clock - current * period;
      if (current !== cycle) { cycle = current; cursor = 0; }
      const origin = start / 1000 + current * period - 2.4;
      while (cursor < TRAIL.fixture.length && TRAIL.fixture[cursor][2] <= phase) {
        const [x, y, stamp] = TRAIL.fixture[cursor++];
        trailRecord(buf, TRAIL.samples, x, y, origin + stamp, innerWidth, innerHeight);
      }
    }
    render(seconds, knobs, trailArrays(buf, TRAIL.samples, now / 1000));
    raf = requestAnimationFrame(loop);
  };
  const still = () => { fit(); render(2.4, knobs, frozen(2.4)); };
  const apply = () => { cancelAnimationFrame(raf); if (reduce.matches) still(); else { fit(); loop(performance.now()); } };
  reduce.addEventListener('change', apply); addEventListener('resize', () => { if (reduce.matches) still(); else fit(); }); apply();
}
