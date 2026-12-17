// A favourite button over a product card. The heart is host content; only the embers are shaded.
// Mona Sans, SIL Open Font License (../../_shared/fonts/MonaSans-OFL.txt).
const CSS = `
@font-face { font-family:'Mona Sans'; src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight:200 900; font-stretch:75% 125%; font-display:block; }
.es-screen, .es-screen * { box-sizing:border-box; }
.es-screen { position:fixed; inset:0; display:grid; place-items:center; overflow:auto; padding:28px 20px; background:#070708; color:#F3F1EC; font-family:'Mona Sans',system-ui,sans-serif; -webkit-font-smoothing:antialiased; word-spacing:.05em; }
.es-wrap { width:min(100%,404px); }
.es-caption { display:flex; align-items:center; justify-content:space-between; margin:0 0 20px; font-size:13px; font-weight:500; letter-spacing:-.01em; }
.es-caption span { color:#6F6C67; font-size:11px; font-weight:450; }
.es-card { position:relative; border-radius:24px; background:#121214; box-shadow:0 1px 0 #ffffff0b inset; }
.es-card canvas { position:absolute; inset:0; width:100%!important; height:100%!important; z-index:2; pointer-events:none; }
.es-image { position:relative; height:300px; background:#19191C; border-radius:24px 24px 0 0; overflow:hidden; }
.es-lamp { position:absolute; left:50%; top:22px; transform:translateX(-50%); width:90%; height:260px; }
.es-heart { position:absolute; z-index:3; right:18px; bottom:18px; width:46px; height:46px; display:grid; place-items:center; padding:0; border:0; border-radius:50%; color:#F3F1EC; background:#070708b8; cursor:pointer; touch-action:manipulation; }
.es-heart svg { width:22px; height:22px; overflow:visible; }
.es-heart path { fill:transparent; stroke:currentColor; stroke-width:1.5; transition:fill 180ms cubic-bezier(.2,.8,.2,1),color 180ms cubic-bezier(.2,.8,.2,1); }
.es-heart[aria-pressed="true"] { color:var(--accent); }
.es-heart[aria-pressed="true"] path { fill:currentColor; }
.es-heart:hover { background:#070708e0; }
.es-heart:focus-visible { outline:2px solid var(--accent); outline-offset:4px; }
.es-info { padding:24px 24px 26px; }
.es-title { display:flex; justify-content:space-between; align-items:baseline; gap:12px; }
.es-title h1 { margin:0; font-size:27px; font-weight:560; font-stretch:112%; letter-spacing:-.04em; line-height:1.1; }
.es-price { font-size:14px; font-weight:450; }
.es-finish { margin:8px 0 0; color:#A6A29B; font-size:12px; }
.es-description { margin:22px 0 0; padding-top:18px; border-top:1px solid #ffffff0a; color:#6F6C67; font-size:12px; line-height:1.6; }
.es-footer { display:flex; justify-content:space-between; align-items:center; gap:16px; padding:18px 4px 0; font-size:12px; color:#A6A29B; }
.es-replay { padding:8px 0 8px 12px; border:0; background:transparent; color:#A6A29B; font:inherit; font-size:12px; word-spacing:.1em; cursor:pointer; }
.es-replay:hover { color:#F3F1EC; }
.es-replay:focus-visible { outline:2px solid var(--accent); outline-offset:4px; border-radius:4px; }
.es-live { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
@media(max-height:650px) { .es-screen { place-items:start center; } .es-image { height:260px; } .es-lamp { height:230px; top:10px; } }
`;
const HEART = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.2 4.5 13A4.9 4.9 0 0 1 11.4 6l.6.6.6-.6a4.9 4.9 0 0 1 6.9 7L12 20.2Z" stroke-linejoin="round"/></svg>`;
const LAMP = `<svg class="es-lamp" viewBox="0 0 320 280" fill="none" aria-label="A brushed aluminium table lamp">
<defs><linearGradient id="es-metal" x1="90" y1="0" x2="230" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#373738"/><stop offset=".25" stop-color="#999995"/><stop offset=".38" stop-color="#C9C7BF"/><stop offset=".59" stop-color="#73736F"/><stop offset="1" stop-color="#323334"/></linearGradient><linearGradient id="es-stem" x1="151" y1="0" x2="169" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#414142"/><stop offset=".3" stop-color="#B9B8B2"/><stop offset=".6" stop-color="#797A76"/><stop offset="1" stop-color="#333435"/></linearGradient><radialGradient id="es-base"><stop stop-color="#A6A59E"/><stop offset="1" stop-color="#393A3B"/></radialGradient><radialGradient id="es-shadow"><stop stop-color="#000" stop-opacity=".7"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="164" cy="253" rx="103" ry="17" fill="url(#es-shadow)"/>
<path d="M153 107h14v130h-14z" fill="url(#es-stem)"/>
<path d="M106 236q54-22 108 0v8q-54 21-108 0z" fill="url(#es-metal)"/>
<ellipse cx="160" cy="236" rx="54" ry="12" fill="url(#es-base)"/>
<path d="M77 112q7-75 83-75t83 75H77Z" fill="url(#es-metal)"/>
<ellipse cx="160" cy="112" rx="83" ry="9" fill="#313234"/>
<ellipse cx="160" cy="112" rx="74" ry="5" fill="#BCB9AF"/>
<path d="M88 91q13-48 58-50" stroke="#D9D6CC" stroke-opacity=".26" stroke-width="1.2"/>
</svg>`;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const screen = document.createElement('main'); screen.className = 'es-screen';
  screen.style.setProperty('--accent', knobs.accent ?? '#FF7A3D');
  screen.innerHTML = `<div class="es-wrap"><p class="es-caption">Ordinary objects<span>Made to stay.</span></p>
    <article class="es-card" aria-label="Arc table light"><div class="es-image">${LAMP}<button class="es-heart" type="button" aria-label="Save to favourites" aria-pressed="false">${HEART}</button></div>
    <div class="es-info"><div class="es-title"><h1>Arc table light</h1><span class="es-price">$168</span></div><p class="es-finish">Brushed aluminium · Warm white</p><p class="es-description">A softer light for the end of the day.<br>Designed for the little corners you call home.</p></div></article>
    <div class="es-footer"><span class="es-note">Keep the things you love.</span><button class="es-replay" type="button">Replay</button></div><span class="es-live" role="status" aria-live="polite"></span></div>`;
  document.body.appendChild(screen);
  const card = screen.querySelector('.es-card'), heart = screen.querySelector('.es-heart'); card.appendChild(canvas);
  const note = screen.querySelector('.es-note'), live = screen.querySelector('.es-live');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const finishTime = Math.max(.6, Math.min(4, knobs.life ?? 2.4)) + .5;
  let raf = 0, attract = 0, interacted = false, start = 0, frameTime = t ?? 0, selected = false;
  const fit = () => { const dpr = devicePixelRatio || 1; canvas.width = Math.round(card.clientWidth * dpr); canvas.height = Math.round(card.clientHeight * dpr); };
  const draw = time => {
    frameTime = time;
    const r = card.getBoundingClientRect(), b = heart.getBoundingClientRect();
    render(time, { ...knobs, px:(b.left + b.width / 2 - r.left) / r.width, py:1 - (b.top + b.height / 2 - r.top) / r.height });
  };
  const show = value => {
    selected = value; heart.setAttribute('aria-pressed', String(value));
    // Keep the accessible name stable so keyboard users can repeatedly operate the toggle.
    note.textContent = value ? 'Saved to your favourites.' : 'Keep the things you love.';
  };
  const frame = now => {
    raf = 0; const time = (now - start) / 1000;
    if (time >= finishTime) { draw(finishTime); return; }
    draw(time); raf = requestAnimationFrame(frame);
  };
  const fire = value => {
    cancelAnimationFrame(raf); raf = 0; show(value);
    live.textContent = value ? 'Arc table light saved to favourites.' : 'Arc table light removed from favourites.';
    if (reduce.matches) { draw(finishTime); return; }
    start = performance.now(); draw(0); raf = requestAnimationFrame(frame);
  };
  const stopAttract = () => { interacted = true; clearTimeout(attract); };
  const attractOnce = () => {
    if (interacted || reduce.matches) return;
    fire(true);
    attract = setTimeout(() => {
      if (interacted || reduce.matches) return;
      show(false); attract = setTimeout(attractOnce, 1400);
    }, (finishTime + 1.0) * 1000);
  };
  heart.addEventListener('click', () => { stopAttract(); fire(!selected); });
  screen.querySelector('.es-replay').addEventListener('click', () => { stopAttract(); fire(true); });
  screen.addEventListener('pointerdown', stopAttract);
  screen.addEventListener('keydown', stopAttract);
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0; clearTimeout(attract);
    if (t !== null) { show(t > 0); draw(t); }
    else if (reduce.matches) { show(true); draw(finishTime); }
    else if (interacted) draw(finishTime);
    else { show(false); draw(0); attract = setTimeout(attractOnce, 400); }
  };
  reduce.addEventListener('change', apply);
  new ResizeObserver(() => { fit(); draw(frameTime); }).observe(card);
  fit(); apply(); await document.fonts.ready; document.title = 'ready';
}
