// A podcast player over the film. The shader owns all texture and colour.
// Mona Sans is shared under ../../_shared/fonts/MonaSans-OFL.txt.
import { DEFAULTS } from './grainient.js';
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
.gr-screen,.gr-screen *{box-sizing:border-box}.gr-screen{position:fixed;inset:0;overflow:auto;display:grid;place-items:center;padding:40px 24px;color:#f3f1ec;font:15px/1.6 'Mona Sans',sans-serif;word-spacing:.05em;-webkit-font-smoothing:antialiased;background:linear-gradient(180deg,#07070800 15%,#07070855 65%,#07070899)}
.gr-player{width:min(360px,100%)}.gr-top{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#f3f1ec99}.gr-brand{font-weight:580;font-size:16px;color:#f3f1ec}.gr-cover{padding:52px 0 40px;min-height:280px;display:flex;flex-direction:column;justify-content:center}.gr-cover p{margin:0 0 20px;color:#f3f1ec99;font-size:13px}.gr-cover h1{margin:0;font-size:64px;line-height:.95;font-stretch:114%;font-weight:560;letter-spacing:-.055em}.gr-cover span{display:block;margin-top:24px;font-size:13px;color:#f3f1ec99}
.gr-info{padding-top:24px;border-top:1px solid #f3f1ec24}.gr-info h2{margin:0;font-size:23px;line-height:1.25;font-weight:540;letter-spacing:-.025em}.gr-info p{margin:8px 0 28px;font-size:13px;color:#f3f1ec99}.gr-progress{width:100%;margin:0;height:3px;accent-color:#f3f1ec;cursor:pointer;display:block}.gr-times{display:flex;justify-content:space-between;font-size:12px;color:#f3f1ec99;margin-top:10px}.gr-controls{display:flex;align-items:center;justify-content:center;gap:32px;margin:24px 0}.gr-controls button{display:grid;place-items:center;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;width:44px;height:44px;border-radius:50%;word-spacing:.1em}.gr-controls .gr-play{width:64px;height:64px;color:#211b18;background:#eee6db}.gr-controls svg{width:23px;height:23px}.gr-controls button:hover{opacity:.8}.gr-controls button:focus-visible,.gr-progress:focus-visible{outline:2px solid currentColor;outline-offset:5px}.gr-foot{margin:28px 0 0;text-align:center;font-size:13px;color:#f3f1ec80}
.gr-light{color:#322b24;background:linear-gradient(180deg,#eee6db00,#eee6db66)}.gr-light .gr-top,.gr-light .gr-cover p,.gr-light .gr-cover span,.gr-light .gr-info p,.gr-light .gr-times,.gr-light .gr-foot{color:#50483c}.gr-light .gr-brand{color:#322b24}.gr-light .gr-info{border-color:#322b2433}.gr-light .gr-play{background:#322b24;color:#eee6db}.gr-light .gr-progress{accent-color:#322b24}
@media(max-height:650px){.gr-screen{padding:24px}.gr-cover{padding:24px 0;min-height:200px}.gr-cover h1{font-size:52px}.gr-foot{margin-top:16px}.gr-controls{margin:16px 0}}
`;
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m8 4 13 8-13 8z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg>';
export default async function demo({ canvas, render, knobs, t }) {
  const k = { ...DEFAULTS, ...knobs };
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const screen = document.createElement('main'); screen.className = 'gr-screen';
  const rgb = k.accent.slice(1).match(/../g).map(v => parseInt(v, 16) / 255);
  screen.classList.toggle('gr-light', rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722 > .8);
  screen.innerHTML = `<article class="gr-player" aria-label="Podcast player">
    <header class="gr-top"><span class="gr-brand">After hours</span><span>Now playing</span></header>
    <div class="gr-cover"><p>A little room to think.</p><h1>The quiet<br>practice.</h1><span>Conversations with people who notice.</span></div>
    <section class="gr-info"><h2>The art of paying attention</h2><p>Episode 28 · With Clara Ellis</p></section>
    <input class="gr-progress" type="range" min="0" max="2466" value="768" aria-label="Playback position">
    <div class="gr-times"><span class="gr-elapsed">12:48</span><span>41:06</span></div>
    <div class="gr-controls"><button type="button" class="gr-back" aria-label="Back 15 seconds">↶ 15</button><button type="button" class="gr-play" aria-label="Pause">${PAUSE}</button><button type="button" class="gr-next" aria-label="Forward 15 seconds">15 ↷</button></div>
    <p class="gr-foot">Take your time. We’re in no hurry.</p></article>`;
  document.body.append(screen);
  const range = screen.querySelector('.gr-progress'), elapsed = screen.querySelector('.gr-elapsed'), play = screen.querySelector('.gr-play');
  let playing = true, position = 768, lastSecond = -1;
  const showTime = () => { const s = Math.floor(position); if (s === lastSecond) return; lastSecond = s; elapsed.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; range.value = String(s); };
  play.addEventListener('click', () => { playing = !playing; play.innerHTML = playing ? PAUSE : PLAY; play.setAttribute('aria-label', playing ? 'Pause' : 'Play'); });
  range.addEventListener('input', () => { position = Number(range.value); showTime(); });
  for (const [selector, delta] of [['.gr-back', -15], ['.gr-next', 15]]) screen.querySelector(selector).addEventListener('click', () => { position = Math.max(0, Math.min(2466, position + delta)); showTime(); });
  const fit = () => { const dpr = devicePixelRatio || 1; canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr); };
  await document.fonts.ready;
  if (t !== null) { const draw = () => { fit(); render(t, k); }; draw(); addEventListener('resize', draw); document.title = 'ready'; return; }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, start = performance.now(), last = start;
  const frame = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    render((now - start) / 1000, k);
    if (playing) { position = Math.min(2466, position + dt); showTime(); }
    raf = requestAnimationFrame(frame);
  };
  const apply = () => { cancelAnimationFrame(raf); raf = 0; fit(); if (reduce.matches) render(4, k); else { last = performance.now(); frame(last); } };
  reduce.addEventListener('change', apply); addEventListener('resize', apply);
  addEventListener('pagehide', () => cancelAnimationFrame(raf)); apply(); document.title = 'ready';
}
