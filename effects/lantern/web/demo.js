// Dinner by candlelight. The paper is the shader; the reservation is host content.
// Mona Sans, SIL Open Font License (../../_shared/fonts/MonaSans-OFL.txt).
const CSS = `
@font-face { font-family:'Mona Sans'; src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight:200 900; font-stretch:75% 125%; font-display:block; }
@font-face { font-family:'Mona Sans'; src:url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight:200 900; font-stretch:75% 125%; font-display:block; unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; }
.ln-screen, .ln-screen * { box-sizing:border-box; }
.ln-screen { position:fixed; inset:0; display:grid; place-items:center; overflow:auto; padding:24px 16px; background:#070708; color:#F3F1EC; font-family:'Mona Sans',system-ui,sans-serif; -webkit-font-smoothing:antialiased; word-spacing:.05em; }
.ln-wrap { width:min(100%,400px); text-align:center; }
.ln-caption { margin:0 0 22px; color:#A6A29B; font-size:13px; font-weight:450; }
.ln-lantern { position:relative; width:100%; height:456px; }
.ln-lantern canvas { position:absolute; inset:0; width:100%!important; height:100%!important; pointer-events:none; }
.ln-paper { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:min(90%,320px); height:min(88%,400px); padding:34px 28px 28px; display:flex; flex-direction:column; text-align:left; color:var(--ink); }
.ln-brand { margin:0; display:flex; align-items:center; gap:9px; font-size:14px; font-weight:580; letter-spacing:-.02em; color:#F3EBDD; }
.ln-brand svg { width:22px; height:22px; }
.ln-paper h1 { margin:24px 0 0; font-weight:560; font-stretch:112%; font-size:38px; letter-spacing:-.045em; line-height:1.02; color:#F3EBDD; }
.ln-intro { margin:12px 0 0; font-size:12px; line-height:1.6; font-weight:500; max-width:200px; color:#E1CDB7; }
.ln-table { margin-top:auto; display:grid; grid-template-columns:1fr auto; gap:7px 14px; font-size:12px; font-weight:500; }
.ln-table strong { font-size:28px; font-weight:520; letter-spacing:-.045em; line-height:1.15; }
.ln-table .ln-guests { text-align:right; }
.ln-bottom { margin:22px 0 0; display:flex; align-items:center; gap:6px; font-size:11px; font-weight:530; }
.ln-bottom svg { width:14px; height:14px; }
.ln-detail { margin:20px 0 0; color:#6F6C67; font-size:12px; }
.ln-action { margin:18px auto 0; display:block; border:0; background:transparent; padding:8px 12px; color:#A6A29B; cursor:pointer; font:inherit; font-size:12px; word-spacing:.1em; }
.ln-action:hover { color:#F3F1EC; }
.ln-action:focus-visible { outline:2px solid var(--accent); outline-offset:3px; border-radius:8px; }
@media(max-height:620px) { .ln-screen { place-items:start center; } .ln-caption { margin-bottom:8px; } }
`;
const CONTENT = `
<p class="ln-caption">An evening to look forward to.</p>
<article class="ln-lantern" aria-label="Kōji dinner reservation">
  <div class="ln-paper">
    <p class="ln-brand"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 4v16M7 12l10-8M7 12l11 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>Kōji</p>
    <h1>Your table<br>is waiting.</h1>
    <p class="ln-intro">Good company. A quiet corner.<br>Dinner by candlelight.</p>
    <div class="ln-table"><span>Friday, October 16</span><span class="ln-guests">For two</span><strong>7:30 pm</strong><span class="ln-guests">Chef’s counter</span></div>
    <p class="ln-bottom"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 8 3 3 7-7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Reservation confirmed</p>
  </div>
</article>
<p class="ln-detail">18 Orchard Street · New York</p>
<button class="ln-action" type="button" aria-pressed="false">Save a reminder</button>
`;

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const screen = document.createElement('main'); screen.className = 'ln-screen';
  screen.innerHTML = `<div class="ln-wrap">${CONTENT}</div>`; document.body.appendChild(screen);
  const slot = screen.querySelector('.ln-lantern'); slot.prepend(canvas);
  const paper = knobs.paper ?? '#D6BFA0';
  const colour = parseInt(paper.slice(1), 16);
  const brightness = ((colour >> 16 & 255) * .2126 + (colour >> 8 & 255) * .7152 + (colour & 255) * .0722) / 255;
  screen.style.setProperty('--ink', brightness < .43 ? '#F3EBDD' : '#21170F');
  screen.style.setProperty('--accent', knobs.accent ?? '#FF7A3D');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let frameTime = t ?? 3.4, raf = 0;
  const fit = () => { const dpr = devicePixelRatio || 1; canvas.width = Math.round(slot.clientWidth * dpr); canvas.height = Math.round(slot.clientHeight * dpr); };
  const draw = time => { frameTime = time; render(time, knobs); };
  fit(); draw(frameTime);
  await document.fonts.ready;
  const start = performance.now();
  const frame = now => { draw((now - start) / 1000); raf = requestAnimationFrame(frame); };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (t !== null) draw(t);
    else if (reduce.matches || knobs.flicker === 0) draw(3.4);
    else frame(performance.now());
  };
  reduce.addEventListener('change', apply);
  new ResizeObserver(() => { fit(); draw(frameTime); }).observe(slot);
  const button = screen.querySelector('.ln-action');
  button.addEventListener('click', () => {
    const saved = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(saved));
    button.textContent = saved ? 'Reminder saved' : 'Save a reminder';
  });
  apply(); document.title = 'ready';
}
