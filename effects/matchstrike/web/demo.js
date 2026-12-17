// Matchstrike demo: the "light the fire" step of an evening app's onboarding. Hand-written, not generated;
// index.html (generated from specs/matchstrike.yaml) imports it when there is no ?t, or when ?demo is set.
// The canvas is the match, inside a button: a click, a tap, Space or Enter strikes it. t runs from the strike and
// stops at 2.5 s (the spec's settleAt), so the flame holds still once it has settled, as the installed component
// does. A press while it burns strikes a fresh match, as the component's press does.
// Attract: until the first real press, the match strikes itself, holds its flame a moment, fades and strikes
// again, so a card shows the strike. The first real press ends it for good.
// Reduced motion: no strike animation; a press goes straight to the settled flame. The preference is re-read.
// ?t=<s>&demo renders that one frame with the page and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
html, body { background: #070708; }
.ms-stage { position: fixed; inset: 0; display: grid; place-items: center; padding: 24px; box-sizing: border-box;
  background: radial-gradient(56% 50% at 50% 40%, #100E0D 0%, #0A0A0B 55%, #070708 100%);
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: #F3F1EC;
  -webkit-font-smoothing: antialiased; }
.ms-step { width: min(380px, 100%); display: flex; flex-direction: column; align-items: center; text-align: center; }
.ms-progress { display: flex; gap: 6px; margin: 0 0 6px; }
.ms-progress i { width: 22px; height: 3px; border-radius: 2px; background: rgba(243, 241, 236, 0.14); }
.ms-progress i.on { background: rgba(243, 241, 236, 0.72); }
.ms-count { margin: 0; font-size: 13px; font-weight: 480; color: #6F6C67; }
.ms-match { position: relative; width: 260px; height: 400px; margin: 8px 0 4px; padding: 0; border: 0; background: none;
  cursor: pointer; border-radius: 20px; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.ms-match:focus-visible { outline: 2px solid rgba(243, 241, 236, 0.6); outline-offset: 2px; }
.ms-match canvas { position: absolute; inset: 0; width: 100% !important; height: 100% !important; display: block;
  transition: opacity 300ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.ms-match.ms-out canvas { opacity: 0; }
.ms-title { margin: 0; font-size: 32px; font-weight: 570; font-stretch: 114%; letter-spacing: -0.04em; line-height: 1; }
.ms-body { margin: 14px 0 0; font-size: 15px; font-weight: 420; line-height: 1.6; color: #A6A29B; word-spacing: 0.05em; max-width: 320px; }
.ms-hint { margin: 18px 0 0; min-height: 20px; font-size: 13.5px; font-weight: 460; color: #6F6C67; transition: color 200ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.ms-lit .ms-hint { color: #D9D4CB; }
.ms-next { margin-top: 22px; width: 100%; font: inherit; font-size: 15px; font-weight: 560; word-spacing: 0.1em; color: rgba(243, 241, 236, 0.32);
  background: #121214; border: 0; border-radius: 10px; padding: 14px 18px; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.075);
  transition: background 200ms cubic-bezier(0.2, 0.8, 0.2, 1), color 200ms cubic-bezier(0.2, 0.8, 0.2, 1); cursor: default; }
.ms-lit .ms-next { color: #0A0A0B; background: #F3F1EC; cursor: pointer; }
.ms-lit .ms-next:hover { background: #FFFFFF; }
.ms-next:focus-visible { outline: 2px solid rgba(243, 241, 236, 0.7); outline-offset: 3px; }
@media (max-height: 760px) { .ms-match { height: 320px; width: 210px; } .ms-title { font-size: 28px; } }
`;

const PAGE = `
<section class="ms-step" aria-labelledby="ms-title">
  <div class="ms-progress" aria-hidden="true"><i class="on"></i><i class="on"></i><i></i></div>
  <p class="ms-count">Step 2 of 3</p>
  <button class="ms-match" type="button" aria-label="Strike the match"></button>
  <h1 class="ms-title" id="ms-title">Light the fire</h1>
  <p class="ms-body">Every evening in Hearth starts with one small flame and ten quiet minutes.</p>
  <p class="ms-hint" role="status"></p>
  <button class="ms-next" type="button" aria-disabled="true">Continue</button>
</section>`;

const SETTLE = 2.5;   // the spec's settleAt: the clock stops here and the flame holds

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('main');
  stage.className = 'ms-stage';
  stage.innerHTML = PAGE;
  document.body.appendChild(stage);
  const $ = s => stage.querySelector(s);
  const match = $('.ms-match'), hint = $('.ms-hint'), next = $('.ms-next');
  match.appendChild(canvas);

  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(match.offsetWidth * dpr); canvas.height = Math.round(match.offsetHeight * dpr);
  };
  fit();
  const show = lit => {
    stage.classList.toggle('ms-lit', lit);
    next.setAttribute('aria-disabled', String(!lit));
    hint.textContent = lit ? 'Lit. Take a breath.' : 'Tap the match to strike it';
  };

  if (t !== null) {
    render(t, knobs);
    show(t >= 0.15);
    addEventListener('resize', () => { fit(); render(t, knobs); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, start = 0, burning = false;
  // One strike: t from the press, drawn every frame until it reaches the settle time, then the last frame is
  // exactly SETTLE and nothing more is drawn.
  const frame = now => {
    const s = Math.min((now - start) / 1000, SETTLE);
    render(s, knobs);
    raf = s < SETTLE ? requestAnimationFrame(frame) : 0;
  };
  const strike = () => {
    cancelAnimationFrame(raf); raf = 0;
    burning = true;
    if (reduce.matches) { render(SETTLE, knobs); return; }
    start = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const unlit = () => { cancelAnimationFrame(raf); raf = 0; burning = false; render(0, knobs); };

  // Attract: strike, let it burn, fade, put a fresh match in, strike again. Ends at the first real press.
  let attracted = false, timer = 0;
  const later = (fn, ms) => { timer = setTimeout(fn, ms); };
  const attractLoop = () => {
    if (attracted || reduce.matches) return;
    strike();
    later(() => {
      match.classList.add('ms-out');
      later(() => { unlit(); match.classList.remove('ms-out'); later(attractLoop, 900); }, 320);
    }, (SETTLE + 2.2) * 1000);
  };
  const stopAttract = () => { if (attracted) return; attracted = true; clearTimeout(timer); match.classList.remove('ms-out'); };

  match.addEventListener('click', () => {
    stopAttract();
    strike();
    show(true);
  });
  next.addEventListener('click', e => { if (!stage.classList.contains('ms-lit')) e.preventDefault(); });

  addEventListener('resize', () => {
    fit();
    if (!raf) render(burning ? SETTLE : 0, knobs);
  });
  reduce.addEventListener('change', () => {
    if (reduce.matches) { stopAttract(); cancelAnimationFrame(raf); raf = 0; render(burning ? SETTLE : 0, knobs); }
  });
  show(false);
  unlit();
  if (!reduce.matches) later(attractLoop, 900);
}
