// A gig listing on a concrete wall. The headline is painted by the atlas shader, never native text.
// A one shot with Replay; attract repeats only until the first real input.
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
html,body{background:#101110}
.st-stage{position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:20px;padding:24px;box-sizing:border-box;background:radial-gradient(ellipse at 46% 35%,#252722,#101110 75%);font-family:'Mona Sans',sans-serif;color:#d8d5c9;-webkit-font-smoothing:antialiased;word-spacing:.05em}
.st-poster{position:relative;width:min(660px,calc(100vw - 48px),calc((100vh - 116px) * 1.02));aspect-ratio:1.02;overflow:hidden;background:#272725;box-shadow:0 2px 4px #0005,0 32px 64px -16px #0009}
.st-poster canvas{position:absolute;inset:0;width:100%!important;height:100%!important;display:block}
.st-print{position:absolute;inset:0;pointer-events:none;color:#d8d5c9;--f:1}
.st-top{position:absolute;left:7%;right:7%;top:7%;display:flex;align-items:baseline;justify-content:space-between;border-bottom:1px solid var(--line,#d8d5c93b);padding-bottom:16px;gap:14px;font-size:calc(13px * var(--f))}
.st-top b{font-size:calc(18px * var(--f));font-weight:650;letter-spacing:-.035em}.st-date{opacity:.72}
.st-artist{position:absolute;left:7%;right:7%;top:19%;margin:0;font-size:calc(48px * var(--f));line-height:1;font-weight:720;font-stretch:110%;letter-spacing:-.045em}.st-artist small{display:block;font-size:calc(14px * var(--f));line-height:1.5;font-weight:420;font-stretch:100%;letter-spacing:0;margin-top:12px;opacity:.64}
.st-head{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.st-list{position:absolute;left:7%;right:7%;top:69%;display:grid;gap:12px;font-size:calc(14px * var(--f));line-height:1.5}.st-row{display:flex;justify-content:space-between;align-items:baseline;gap:16px}.st-row span:last-child{opacity:.67;text-align:right}.st-row b{font-weight:530}.st-row:first-child{border-top:1px solid var(--line,#d8d5c93b);padding-top:16px}
.st-foot{position:absolute;left:7%;right:7%;bottom:6%;display:flex;justify-content:space-between;gap:12px;font-size:calc(12px * var(--f));opacity:.52}
.st-replay{display:inline-flex;align-items:center;gap:8px;font:520 14px 'Mona Sans',sans-serif;word-spacing:.1em;background:#252722;color:#dedbcf;border:1px solid #ffffff10;border-radius:10px;padding:10px 16px;cursor:pointer;transition:background 180ms cubic-bezier(.2,.8,.2,1)}.st-replay:hover{background:#33362f}.st-replay[hidden]{display:none}.st-replay:focus-visible{outline:2px solid #d8d5c9;outline-offset:4px}.st-replay svg{width:15px;height:15px}
@media(max-width:540px){.st-stage{padding:16px;gap:16px}.st-poster{width:min(calc(100vw - 32px),calc((100vh - 110px) * .76));aspect-ratio:.76}.st-artist{top:21%;font-size:calc(43px * var(--f))}.st-top{padding-bottom:12px;align-items:flex-start}.st-top b{font-size:calc(17px * var(--f))}.st-date{max-width:9em;text-align:right}.st-list{top:68%;gap:12px}.st-foot{bottom:5%;font-size:calc(11px * var(--f))}}
`;

const FACE = `<div class="st-print"><div class="st-top"><b>The Foundry</b><span class="st-date">Live · Friday 30 October</span></div><p class="st-artist">Low Season<small>With special guests Pale Horses</small></p><h1 class="st-head">Sold out</h1><div class="st-list"><div class="st-row"><b>Doors at 7.30pm</b><span>Music from 8pm</span></div><div class="st-row"><b>All tickets gone.</b><span>Join the waiting list</span></div><div class="st-row"><span>18+ · Standing</span><span>Independent music, up close.</span></div></div><div class="st-foot"><span>14 Furnace Lane, Bristol</span><span>thefoundry.live</span></div></div>`;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const stage = document.createElement('div'); stage.className = 'st-stage';
  const poster = document.createElement('article'); poster.className = 'st-poster';
  poster.setAttribute('aria-label', 'Low Season with Pale Horses at The Foundry. Friday 30 October. Sold out. Doors at 7.30pm.');
  canvas.setAttribute('aria-hidden', 'true'); poster.append(canvas); poster.insertAdjacentHTML('beforeend', FACE);
  const replay = document.createElement('button'); replay.type = 'button'; replay.className = 'st-replay';
  replay.innerHTML = `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.5-3.6M4.5 1.7v2.8h2.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Replay`;
  stage.append(poster, replay); document.body.append(stage);
  const face = poster.querySelector('.st-print');
  const wallHex = Number.parseInt((knobs.wall ?? '#272725').slice(1), 16);
  const wallLuma = (0.21 * (wallHex >> 16 & 255) + 0.72 * (wallHex >> 8 & 255) + 0.07 * (wallHex & 255)) / 255;
  if (wallLuma > 0.5) { face.style.color = '#282A25'; face.style.setProperty('--line', '#282A2544'); }
  const fit = () => {
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(poster.clientWidth * dpr); canvas.height = Math.round(poster.clientHeight * dpr);
    face.style.setProperty('--f', Math.min(1.12, Math.max(0.86, poster.clientWidth / 570)));
  };
  fit();
  if (t !== null) {
    render(t, knobs); await document.fonts.ready; document.title = 'ready';
    addEventListener('resize', () => { fit(); render(t, knobs); });
    return;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const settle = (knobs.spray ?? 1.4) + 1.2, lead = 0.4, hold = Math.max(5.8, settle + 1);
  let epoch = performance.now(), now = 0, raf = 0, attract = true;
  const wipe = document.createElement('canvas'); wipe.setAttribute('aria-hidden', 'true');
  wipe.style.cssText = 'opacity:0;pointer-events:none'; canvas.after(wipe);
  const unwipe = () => { wipe.style.transition = 'none'; wipe.style.opacity = '0'; };
  const reset = ms => {
    render(settle, knobs); wipe.width = canvas.width; wipe.height = canvas.height;
    wipe.getContext('2d').drawImage(canvas, 0, 0); wipe.style.transition = 'none'; wipe.style.opacity = '1';
    render(0, knobs); wipe.getBoundingClientRect();
    wipe.style.transition = 'opacity 320ms cubic-bezier(.4,0,.6,1)'; wipe.style.opacity = '0';
    epoch = ms + 320 - lead * 1000;
  };
  const frame = ms => {
    if (attract && (ms - epoch) / 1000 - lead >= hold) reset(ms);
    now = Math.max(0, Math.min(settle, (ms - epoch) / 1000 - lead)); render(now, knobs);
    poster.dataset.time = now.toFixed(3); poster.dataset.attract = String(attract);
    raf = now < settle || attract ? requestAnimationFrame(frame) : 0;
  };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; unwipe(); };
  const play = () => { stop(); epoch = performance.now(); raf = requestAnimationFrame(frame); };
  const apply = () => {
    replay.hidden = reduce.matches;
    if (reduce.matches) { stop(); now = 2.6; render(now, knobs); }
    else play();
  };
  stage.addEventListener('pointerdown', () => { attract = false; });
  replay.addEventListener('click', () => { attract = false; if (!reduce.matches) play(); });
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { fit(); if (!raf) render(now, knobs); });
  apply();
}
