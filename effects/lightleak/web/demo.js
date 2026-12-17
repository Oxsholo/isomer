// Lightleak demo: the Memories screen of a photo app. The frame is the film, a caption sits over it. Hand-written, not
// generated; index.html (generated from specs/lightleak.yaml) imports it when there is no ?t, or when ?demo is set.
// Live: "Next memory" (or a tap on the right of the frame, an arrow key, or a swipe) runs a shutter: the light dips to
// black, the next memory takes the frame with its own leak edge and colour, and the light comes back up. Left of the
// frame (or the left arrow) goes back. Until the first input of your own the demo turns a page every nine seconds.
// "Replay" runs the same shutter on the current memory.
// Reduced motion: the poster frame (t=4), no clock, no auto-advance, and the pages swap with no shutter; the preference
// is re-read when it changes.
// ?t=<s>&demo renders that one frame with the caption and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.lk-stage, .lk-stage * { box-sizing: border-box; }
.lk-stage { position: fixed; inset: 0; display: flex; flex-direction: column; justify-content: space-between; padding: 22px 24px 28px; color: #F3F1EC;
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; word-spacing: 0.05em;
  -webkit-font-smoothing: antialiased; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
.lk-scrim { position: absolute; inset: auto 0 0 0; height: 62%; pointer-events: none;
  background: linear-gradient(180deg, rgba(7, 7, 8, 0), rgba(7, 7, 8, 0.5) 55%, rgba(7, 7, 8, 0.78)); }
.lk-top { position: relative; display: flex; align-items: center; justify-content: space-between; font-size: 13px; color: rgba(243, 241, 236, 0.74); text-shadow: 0 1px 12px rgba(0, 0, 0, 0.5); }
.lk-brand { font-size: 15px; font-weight: 580; letter-spacing: -0.02em; color: #F3F1EC; }
.lk-dots { display: flex; gap: 6px; }
.lk-dots i { width: 18px; height: 2px; border-radius: 2px; background: rgba(243, 241, 236, 0.28); transition: background 200ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.lk-dots i[data-on] { background: #F3F1EC; }
.lk-caption { position: relative; max-width: 460px; transition: opacity 400ms cubic-bezier(0.2, 0.8, 0.2, 1), transform 400ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.lk-caption[data-swap] { opacity: 0; transform: translateY(8px); }
.lk-eyebrow { margin: 0 0 8px; font-size: 14px; color: rgba(243, 241, 236, 0.7); }
.lk-title { margin: 0; font-size: 40px; line-height: 0.98; font-weight: 570; font-stretch: 113%; letter-spacing: -0.04em; text-wrap: balance; }
.lk-meta { margin: 12px 0 0; font-size: 14px; color: rgba(243, 241, 236, 0.66); }
.lk-actions { display: flex; align-items: center; gap: 8px; margin-top: 26px; }
.lk-btn { border: 0; border-radius: 10px; padding: 12px 16px; font: inherit; font-size: 14px; font-weight: 580; word-spacing: 0.1em; cursor: pointer;
  transition: transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1), background 200ms cubic-bezier(0.2, 0.8, 0.2, 1), color 200ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.lk-primary { background: var(--accent); color: #1A0D04; }
.lk-primary:hover { background: color-mix(in srgb, var(--accent) 86%, #fff); }
.lk-ghost { background: transparent; color: rgba(243, 241, 236, 0.74); }
.lk-ghost:hover { color: #F3F1EC; }
.lk-btn:active { transform: scale(0.98); }
.lk-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.lk-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 480px) { .lk-stage { padding: 18px 20px 24px; } .lk-title { font-size: 36px; } }
@media (prefers-reduced-motion: reduce) { .lk-caption { transition: none; } }
`;

const MEMORIES = [
  { when: 'Three summers ago', title: 'Lisbon, late light', meta: '47 photos · Sam, Priya and 2 others', over: {} },
  { when: 'Last Christmas', title: 'Nan’s kitchen', meta: '112 photos · The whole family', over: { edge: 0.02, leak: '#FF6B3D' } },
  { when: 'Four years ago', title: 'The last day of term', meta: '29 photos · Class 6B', over: { edge: 0.4, leak: '#FFB347' } },
  { when: 'Two summers ago', title: 'Dune du Pilat', meta: '63 photos · Just the two of us', over: { edge: 0.7, leak: '#FF7A54' } },
];
// The knobs a memory sets for itself. A value the host chose (anything but the default) wins.
const DEFAULTS = { leak: '#FF8A24', edge: 0.5 };
const POSTER_T = 4;
const SHUTTER = { out: 0.28, back: 0.9 };   // seconds: light down, light back up
const PAGE_EVERY = 9;                        // seconds between pages until the first input of your own
const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('main');
  stage.className = 'lk-stage';
  stage.style.setProperty('--accent', knobs.leak ?? '#FF8A24');
  stage.setAttribute('aria-label', 'Memories');
  stage.innerHTML = `
    <div class="lk-scrim"></div>
    <header class="lk-top"><span class="lk-brand">Memories</span><span class="lk-dots" aria-hidden="true">${MEMORIES.map(() => '<i></i>').join('')}</span></header>
    <section class="lk-caption">
      <p class="lk-eyebrow"></p>
      <h1 class="lk-title"></h1>
      <p class="lk-meta"></p>
      <div class="lk-actions"><button class="lk-btn lk-primary lk-next" type="button">Next memory</button><button class="lk-btn lk-ghost lk-replay" type="button">Replay</button></div>
    </section>
    <span class="lk-live" role="status" aria-live="polite"></span>`;
  document.body.appendChild(stage);
  const caption = stage.querySelector('.lk-caption');
  const eyebrow = stage.querySelector('.lk-eyebrow'), title = stage.querySelector('.lk-title'), meta = stage.querySelector('.lk-meta');
  const dots = [...stage.querySelectorAll('.lk-dots i')], live = stage.querySelector('.lk-live');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const knobsFor = m => {
    const out = { ...knobs };
    for (const k in MEMORIES[m].over) {
      const given = knobs[k];
      const isDefault = given === undefined || String(given).toLowerCase() === String(DEFAULTS[k]).toLowerCase();
      if (isDefault) out[k] = MEMORIES[m].over[k];
    }
    return out;
  };
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  };
  const show = (m, announce) => {
    const { when, title: name, meta: info } = MEMORIES[m];
    eyebrow.textContent = when; title.textContent = name; meta.textContent = info;
    dots.forEach((d, i) => { if (i === m) d.setAttribute('data-on', ''); else d.removeAttribute('data-on'); });
    stage.style.setProperty('--accent', knobsFor(m).leak ?? DEFAULTS.leak);
    if (announce) live.textContent = `${name}. ${when}.`;
  };

  let memory = 0;
  show(0, false);

  if (t !== null) {
    fit();
    render(t, knobsFor(0));
    addEventListener('resize', () => { fit(); render(t, knobsFor(0)); });
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  let t0 = performance.now();           // the effect clock: seconds since this moment (the host starts it at the poster moment), plus the memory's own phase
  let phase = 0;                        // each memory starts the leak somewhere else along its drift
  let shutter = -1;                     // performance time the shutter began, or -1
  let swapped = true;                   // the memory changed at the bottom of the current shutter
  let nextMemory = 0;
  let lastPage = t0, interacted = false, raf = 0, lastT = 0;
  const baseStrength = knobs.strength ?? 1.0;

  const draw = now => {
    let k = knobsFor(memory), light = 1;
    if (shutter >= 0) {
      const tau = (now - shutter) / 1000;
      if (tau < SHUTTER.out) light = 1 - ease(tau / SHUTTER.out);
      else {
        if (!swapped) { swapped = true; memory = nextMemory; phase = memory * 9.3; show(memory, true); caption.removeAttribute('data-swap'); k = knobsFor(memory); }
        light = ease((tau - SHUTTER.out) / SHUTTER.back);
        if (tau >= SHUTTER.out + SHUTTER.back) { shutter = -1; light = 1; }
      }
    }
    lastT = (now - t0) / 1000 + phase;
    render(lastT, { ...k, strength: baseStrength * light });
  };
  const loop = now => {
    if (!interacted && shutter < 0 && now - lastPage > PAGE_EVERY * 1000) go(memory + 1, false);
    draw(now);
    raf = requestAnimationFrame(loop);
  };
  // Go to a memory (wrapping) through the shutter; under reduced motion, straight there.
  const go = (m, byUser) => {
    if (byUser) interacted = true;
    const target = (m + MEMORIES.length) % MEMORIES.length;
    lastPage = performance.now();
    if (reduce.matches) { memory = target; show(memory, true); stillFrame(); return; }
    if (shutter >= 0 && !swapped) { nextMemory = target; return; }
    nextMemory = target; swapped = false; shutter = performance.now();
    caption.setAttribute('data-swap', '');
  };
  const replay = () => { interacted = true; lastPage = performance.now(); if (reduce.matches) return; nextMemory = memory; swapped = false; shutter = performance.now(); caption.setAttribute('data-swap', ''); };

  stage.querySelector('.lk-next').addEventListener('click', e => { e.stopPropagation(); go(memory + 1, true); });
  stage.querySelector('.lk-replay').addEventListener('click', e => { e.stopPropagation(); replay(); });
  // Tap the right of the frame for the next memory, the left third for the one before; swipe the same way.
  let down = null;
  stage.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; down = { x: e.clientX, y: e.clientY }; });
  stage.addEventListener('pointerup', e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) go(memory + (dx < 0 ? 1 : -1), true);
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) go(memory + (e.clientX < innerWidth / 3 ? -1 : 1), true);
  });
  stage.addEventListener('pointercancel', () => { down = null; });
  addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(memory + 1, true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(memory - 1, true); }
  });

  const stillFrame = () => { fit(); render(POSTER_T, knobsFor(memory)); };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    shutter = -1; swapped = true; caption.removeAttribute('data-swap');
    if (reduce.matches) { stillFrame(); return; }
    fit(); t0 = performance.now() - lastT * 1000 + phase * 1000; lastPage = performance.now();
    loop(performance.now());
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { if (reduce.matches) stillFrame(); else fit(); });
  fit();
  apply();
  await document.fonts.ready;
  document.title = 'ready';
}
