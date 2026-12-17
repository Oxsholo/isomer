// Cafe demo using the generated native-text scene and its shared live controller.
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
html,body{margin:0;height:auto;min-height:100%;overflow:auto;background:#0a0d0b;color:#e8dbb8;font-family:'Mona Sans',sans-serif;word-spacing:.05em}
.sw-stage{min-height:125vh;background:radial-gradient(ellipse at 50% 18%,#202b22 0%,#0d120f 65%);padding:36px 24px 80px;box-sizing:border-box}
.sw-page{max-width:750px;margin:0 auto}.sw-nav{display:flex;justify-content:space-between;align-items:baseline;font-size:13px;color:#a2a38d;padding:0 0 28px;border-bottom:1px solid #ffffff15}.sw-nav b{font-size:18px;font-weight:560;letter-spacing:-.03em;color:#e8dbb8}
.sw-sign{position:relative;overflow:hidden;background:var(--wall);margin-top:24px;box-shadow:inset 0 1px 0 #ffffff08,inset 0 -45px 60px #00000020;user-select:none;touch-action:pan-y}
.sw-rig{position:absolute;width:452px;height:250px;left:50%;top:35px;transform:translateX(-50%) scale(var(--fit));transform-origin:50% 0}
.sw-copy{text-align:center;max-width:30em;margin:0 auto;padding:28px 0 34px}.sw-copy p{font-size:15px;line-height:1.65;color:#a2a38d;margin:0}.sw-copy .sw-hours{color:#e8dbb8;margin-bottom:12px;font-size:20px;font-weight:480;letter-spacing:-.025em}.sw-rule{width:32px;height:1px;background:#8d8a7455;margin:26px auto}
.sw-menu{display:grid;grid-template-columns:1fr 1fr;gap:28px;padding:24px 0;border-top:1px solid #ffffff15;border-bottom:1px solid #ffffff15;font-size:14px;line-height:1.9;color:#a2a38d}.sw-menu b{font-weight:550;color:#e8dbb8}.sw-menu div:last-child{text-align:right}.sw-bottom{display:flex;justify-content:space-between;margin-top:24px;font-size:12px;color:#777e6b}
.sw-replay{display:block;margin:24px auto 0;background:#253027;color:#e8dbb8;border:1px solid #ffffff12;border-radius:10px;padding:10px 18px;font:500 14px 'Mona Sans',sans-serif;word-spacing:.1em;cursor:pointer}.sw-replay[hidden]{display:none}.sw-replay:hover{background:#303e32}.sw-replay:focus-visible{outline:2px solid #e8dbb8;outline-offset:4px}
@media(max-width:500px){.sw-stage{padding:24px 16px 72px}.sw-rig{top:29px}.sw-nav b{font-size:16px}.sw-nav{font-size:12px}.sw-menu{font-size:13px;gap:16px}}
`;

export default async function demo({ mount, knobs = {}, t = null }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const stage = document.createElement('main'); stage.className = 'sw-stage';
  stage.innerHTML = `<div class="sw-page"><nav class="sw-nav"><b>After Hours</b><span>Coffee, well into the evening.</span></nav><div class="sw-sign" role="heading" aria-level="1" aria-label="Open late"><div class="sw-rig"></div></div><div class="sw-copy"><p class="sw-hours">A little longer, a little slower.</p><p>Good coffee. Something sweet.<br>A seat by the window until midnight.</p><div class="sw-rule"></div><p>Monday to Saturday · 8am to 12am</p></div><div class="sw-menu"><div><b>At the bar</b><br>Espresso &amp; filter<br>Cardamom buns, baked here</div><div><b>Find your evening</b><br>41 Lower Church Street<br>Bristol, BS1 3EB</div></div><div class="sw-bottom"><span>Walk in. Stay a while.</span><span>Est. 2018</span></div><button type="button" class="sw-replay">Replay</button></div>`;
  document.body.append(stage);
  const sign = stage.querySelector('.sw-sign'), rig = stage.querySelector('.sw-rig');
  const replay = stage.querySelector('button');
  const render = mount(rig);
  const fit = () => {
    const scale = Math.min(1.45, sign.clientWidth / 490);
    rig.style.setProperty('--fit', scale);
    const letter = knobs.letterSize ?? 48, chain = knobs.chainLength ?? 54;
    // The widest letter's far corner can swing below its resting bottom. Keep one letter of air under it.
    const reach = Math.hypot(45 * letter / 116, chain + letter * 0.95) + 1.4;
    sign.style.height = `${Math.ceil(parseFloat(getComputedStyle(rig).top) + (27 + reach + letter) * scale)}px`;
  };
  fit();
  await render.ready;
  let attract = true, player, down, timer;
  const stopAttract = () => { attract = false; clearInterval(timer); };
  if (t !== null) { render(t, knobs); document.title = 'ready'; replay.hidden = true; }
  else {
    player = render.play({ knobs, onKick: stopAttract });
    timer = setInterval(() => { if (attract) player.replay(); }, 5800);
    replay.addEventListener('click', () => { stopAttract(); player.replay(); });
    stage.addEventListener('pointerdown', stopAttract);
    sign.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, ms: performance.now() }; });
    sign.addEventListener('pointerup', e => {
      if (!down) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      const distance = Math.abs(dx) > Math.abs(dy) ? dx : -dy;
      const velocity = distance / Math.max(0.024, (performance.now() - down.ms) / 1000);
      if (Math.abs(velocity) > 40) player.kick(Math.max(-2000, Math.min(2000, velocity)));
      down = null;
    });
    sign.addEventListener('pointercancel', () => { down = null; });
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motion = () => { replay.hidden = t !== null || reduced.matches; };
  motion(); reduced.addEventListener('change', motion);
  addEventListener('resize', fit);
  addEventListener('pagehide', () => {
    clearInterval(timer); player?.dispose(); render.dispose();
    reduced.removeEventListener('change', motion); removeEventListener('resize', fit);
  }, { once: true });
  window.__isomer = {
    render: (seconds, next = knobs) => { render(seconds, next); return true; },
    status: () => ({ attract, ...player?.status() }), player,
  };
}
