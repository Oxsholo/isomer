// Hand-written wallet demo. The host measures its ticket and feeds one smoothed contact plus its age.
// Mona Sans is shared under ../../_shared/fonts/MonaSans-OFL.txt.
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
body{background:#070708!important}.vv-stage{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 24px;box-sizing:border-box;color:#f3f1ec;font-family:'Mona Sans',sans-serif;word-spacing:.05em;-webkit-font-smoothing:antialiased}
.vv-wallet{width:min(390px,100%)}.vv-header{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:24px}.vv-header h1{font-size:28px;font-weight:560;letter-spacing:-.04em;margin:0}.vv-header span{font-size:13px;color:#8b8585}
.vv-ticket{height:400px;box-sizing:border-box;padding:30px 28px 26px;border-radius:24px;position:relative;display:flex;flex-direction:column;touch-action:none;outline:none;box-shadow:0 24px 65px #0007;user-select:none;-webkit-user-select:none}
.vv-ticket:focus-visible{outline:2px solid #e9c1cf;outline-offset:5px}.vv-top{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#eedde2b3}.vv-icon{width:26px;height:26px}.vv-artist{margin:46px 0 8px;font-weight:570;font-size:48px;line-height:.98;letter-spacing:-.045em;font-stretch:112%}.vv-tour{font-size:14px;margin:0;color:#f3e4e9c9}.vv-place{font-size:13px;margin:22px 0 0;color:#f3e4e9c9}
.vv-facts{display:grid;grid-template-columns:1.6fr 1fr 1fr;gap:16px;margin:auto 0 0;padding-top:20px;border-top:1px solid #ffffff24}.vv-facts dt{font-size:11px;color:#efdae3a6;margin-bottom:5px}.vv-facts dd{font-size:15px;margin:0;font-weight:520}.vv-help{text-align:center;margin:26px 0 0;color:#8d8588;font-size:13px}.vv-light .vv-ticket{color:#35232a}.vv-light .vv-ticket p,.vv-light .vv-top,.vv-light dt{color:#513b45}.vv-light .vv-facts{border-color:#35232a30}
@media(max-height:600px){.vv-stage{padding:18px 24px}.vv-header{margin-bottom:14px}.vv-ticket{height:370px}.vv-help{margin-top:14px}.vv-artist{margin-top:36px}}
`;
const SCREEN = `<div class="vv-wallet"><header class="vv-header"><h1>Wallet</h1><span>1 upcoming event</span></header>
<article class="vv-ticket" tabindex="0" aria-label="Concert ticket. Move your pointer or use arrow keys to brush the velvet.">
<div class="vv-top"><svg class="vv-icon" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M4 7h20v5a2 2 0 0 0 0 4v5H4v-5a2 2 0 0 0 0-4V7Z" stroke="currentColor"/><path d="M18 8v12" stroke="currentColor" stroke-dasharray="2 2"/></svg><span>Admit one · Live music</span></div>
<h2 class="vv-artist">Agnes<br>Obel</h2><p class="vv-tour">An evening in the quiet</p><p class="vv-place">Royal Albert Hall · London</p>
<dl class="vv-facts"><div><dt>Date</dt><dd>18 Nov 2026</dd></div><div><dt>Section</dt><dd>Stalls H</dd></div><div><dt>Seat</dt><dd>12</dd></div></dl></article>
<p class="vv-help">Brush the velvet. Leave a little light.</p></div>`;
const clamp = x => Math.max(0, Math.min(1, x));
// One exact critically damped follow spring, matching live.follow (mass 1).
function follow(pos, vel, target, dt) {
  const w = Math.sqrt(1200), decay = Math.exp(-w * dt);
  for (const key of ['x', 'y']) {
    const offset = pos[key] - target[key], b = vel[key] + w * offset;
    pos[key] = target[key] + (offset + b * dt) * decay;
    vel[key] = (vel[key] - w * b * dt) * decay;
  }
}
export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const stage = document.createElement('main'); stage.className = 'vv-stage'; stage.innerHTML = SCREEN; document.body.append(stage);
  const card = stage.querySelector('.vv-ticket');
  const hex = (knobs.accent ?? '#541B32').replace('#','');
  const rgb = [0,2,4].map(i => parseInt(hex.slice(i,i+2),16)/255);
  stage.classList.toggle('vv-light', rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722 > .5);
  const fit = () => { const dpr = devicePixelRatio || 1; canvas.width = Math.round(innerWidth*dpr); canvas.height = Math.round(innerHeight*dpr); };
  const rect = () => { const r = card.getBoundingClientRect(); return { cardX:r.x, cardY:r.y, cardW:r.width, cardH:r.height, cornerRadius:24 }; };
  await document.fonts.ready;
  if (t !== null) {
    const draw = () => { fit(); render(t,{...knobs,...rect()}); };
    draw(); addEventListener('resize',draw); document.title='ready'; return;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const target = {x:knobs.px??.55,y:knobs.py??.53}, pos={...target}, vel={x:0,y:0};
  let firstInput=false, raf=0, start=performance.now(), last=start, moved=start, geometry=rect();
  const brush = (x,y) => {
    firstInput=true;
    const nx=clamp(x), ny=clamp(y);
    if (Math.abs(nx-target.x)+Math.abs(ny-target.y)>0.0001) { target.x=nx; target.y=ny; moved=performance.now(); }
    if (!reduce.matches && !raf) { last=performance.now(); raf=requestAnimationFrame(frame); }
  };
  card.addEventListener('pointermove', e=>brush(e.clientX/innerWidth,1-e.clientY/innerHeight));
  card.addEventListener('pointerdown', e=>{card.setPointerCapture(e.pointerId);brush(e.clientX/innerWidth,1-e.clientY/innerHeight);});
  card.addEventListener('keydown', e=>{
    const directions={ArrowLeft:[-.08,0],ArrowRight:[.08,0],ArrowUp:[0,.06],ArrowDown:[0,-.06]};
    if (!directions[e.key]) return; e.preventDefault(); const [x,y]=directions[e.key]; brush(target.x+x,target.y+y);
  });
  const still = () => render(0,{...knobs,...geometry,px:.55,py:.53,moveT:12*(knobs.relax??3)});
  function frame(now) {
    raf=0;
    const elapsed=(now-start)/1000;
    if (!firstInput) {
      // A slow brush across the ticket, followed by enough quiet to see the pile relax.
      const phase=elapsed%9;
      if (phase<3.5) {
        target.x=(geometry.cardX+geometry.cardW*(.2+.6*phase/3.5))/innerWidth;
        target.y=1-(geometry.cardY+geometry.cardH*(.55+.12*Math.sin(phase*.9)))/innerHeight;
        moved=now;
      }
    }
    follow(pos,vel,target,Math.min(.05,(now-last)/1000)); last=now;
    const age=(now-moved)/1000;
    render(elapsed,{...knobs,...geometry,px:pos.x,py:pos.y,moveT:age});
    if (!firstInput || age<12*(knobs.relax??3)) raf=requestAnimationFrame(frame);
  }
  const apply = () => { cancelAnimationFrame(raf); raf=0; fit(); geometry=rect(); if(reduce.matches) still(); else {last=performance.now();raf=requestAnimationFrame(frame);} };
  reduce.addEventListener('change',apply); addEventListener('resize',apply);
  addEventListener('pagehide',()=>cancelAnimationFrame(raf)); apply();
}
