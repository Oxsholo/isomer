// A backup card with host-driven progress and a spring drawn by the shader.
const FONT = `@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}`;
const CSS = `${FONT}
*{box-sizing:border-box}body{color:#F3F1EC;font:15px/1.5 'Mona Sans',sans-serif;word-spacing:.05em}
.ob-screen{position:fixed;inset:0;overflow:auto;display:grid;place-items:center;padding:32px 24px;background:radial-gradient(ellipse at 50% 40%,#181513,#0A0A0B 65%)}
.ob-panel{width:min(100%,360px)}.ob-brand{font-size:13px;color:#A6A29B;letter-spacing:.12em;text-transform:uppercase;margin:0 0 24px}
.ob-card{background:linear-gradient(145deg,#1B1918,#121214);border-radius:20px;padding:32px 24px;box-shadow:inset 0 1px #ffffff0d,0 24px 64px #0005;text-align:center}
.ob-ring{position:relative;width:184px;height:184px;margin:0 auto 24px}.ob-ring canvas{position:absolute;inset:0;width:100%!important;height:100%!important;pointer-events:none}
.ob-number{position:absolute;inset:0;display:grid;align-content:center;pointer-events:none}.ob-percent{font-size:36px;letter-spacing:-.05em;font-weight:420}.ob-small{font-size:12px;color:#A6A29B}
h1{font-size:23px;font-weight:540;letter-spacing:-.035em;line-height:1.18;margin:0 0 8px}.ob-note{color:#A6A29B;font-size:13px;margin:0}.ob-photos{display:flex;justify-content:center;gap:8px;margin:24px 0}
.ob-photo{width:60px;height:68px;border:3px solid #E4DED0;border-radius:4px;box-shadow:0 4px 10px #0005;background:linear-gradient(160deg,#B6B8A3 40%,#5C6A53 41%,#31382D 70%);transform:rotate(-7deg)}
.ob-photo:nth-child(2){background:linear-gradient(155deg,#D3BD97 45%,#8B6E50 46%,#3D4540 75%);transform:translateY(-4px) rotate(3deg)}.ob-photo:nth-child(3){background:linear-gradient(170deg,#8A9EAA 40%,#D4CEC0 41%,#6D7169 63%);transform:rotate(8deg)}
.ob-action{border:1px solid #ffffff14;border-radius:10px;padding:10px 20px;background:#ffffff06;color:#D5CFC6;font:inherit;font-size:13px;cursor:pointer;word-spacing:.1em}.ob-action:focus-visible{outline:2px solid #E9A16A;outline-offset:4px}
.ob-footer{display:flex;justify-content:space-between;color:#6F6C67;font-size:12px;margin-top:20px}.ob-dot{color:#E9A16A}
`;
const clamp = x => Math.max(0, Math.min(1, x));
function spring(t, k, z) {
  if (t <= 0) return 0;
  const w = Math.sqrt(k);
  if (Math.abs(z - 1) < 1e-9) return 1 - Math.exp(-w*t)*(1+w*t);
  if (z < 1) { const wd = w*Math.sqrt(1-z*z); return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t)); }
  const q=Math.sqrt(z*z-1), a=-w/(z+q), b=-w*(z+q), c=a/(b-a);
  return 1+(-1-c)*Math.exp(a*t)+c*Math.exp(b*t);
}
export default async function demo({canvas,render,knobs,t}) {
  const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
  const screen=document.createElement('main');screen.className='ob-screen';
  screen.innerHTML=`<section class="ob-panel"><p class="ob-brand">Keepsake / Photo library</p><div class="ob-card"><div class="ob-ring"><div class="ob-number"><span class="ob-percent">68%</span><span class="ob-small">of your library</span></div></div><h1>Backing up 1,204 photos</h1><p class="ob-note" role="status">Keeping every moment safe</p><div class="ob-photos" aria-hidden="true"><span class="ob-photo"></span><span class="ob-photo"></span><span class="ob-photo"></span></div><button class="ob-action" type="button">Pause backup</button></div><div class="ob-footer"><span><span class="ob-dot">●</span> End-to-end encrypted</span><span>Original quality</span></div></section>`;
  document.body.append(screen);screen.querySelector('.ob-ring').prepend(canvas);
  const number=screen.querySelector('.ob-percent'), note=screen.querySelector('.ob-note'), button=screen.querySelector('button');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const k=95/(knobs.weight??1.4),z=knobs.dampingRatio??.78;
  let from=knobs.fromProgress??.08,target=knobs.progress??.68,start=performance.now(),time=0,raf=0,attract=0,real=false,paused=false;
  const fit=()=>{const dpr=devicePixelRatio||1;canvas.width=184*dpr;canvas.height=184*dpr;};
  const value=()=>clamp(from+(target-from)*spring(time,k,z));
  const draw=seconds=>{time=seconds;render(seconds,{...knobs,progress:target,fromProgress:from});const p=value();number.textContent=`${Math.round(p*100)}%`;note.textContent=p>.999?'All 1,204 photos are safe':paused?'Backup paused':'Keeping every moment safe';};
  const frame=now=>{raf=0;draw(Math.min((now-start)/1000,5));if(time<5)raf=requestAnimationFrame(frame);};
  const go=next=>{from=value();target=next;start=performance.now();if(reduce.matches){from=target;draw(5);}else{draw(0);if(!raf)raf=requestAnimationFrame(frame);}};
  const stop=()=>{real=true;clearTimeout(attract);};
  const loop=()=>{if(real||reduce.matches)return;from=.08;target=.68;start=performance.now();draw(0);if(!raf)raf=requestAnimationFrame(frame);attract=setTimeout(()=>{if(real)return;note.textContent='Preparing the last originals';attract=setTimeout(()=>{if(real)return;go(1);attract=setTimeout(loop,3600);},1000);},1800);};
  button.addEventListener('click',()=>{stop();paused=!paused;button.textContent=paused?'Resume backup':'Pause backup';if(paused){from=value();target=from;cancelAnimationFrame(raf);raf=0;draw(5);}else go(value()>.999?.68:1);});
  screen.addEventListener('pointerdown',stop,{once:true});screen.addEventListener('keydown',stop,{once:true});
  fit();
  if(t!==null){draw(t);await document.fonts.ready;document.title='ready';return;}
  if(reduce.matches){from=1;target=1;draw(5);}else loop();
  reduce.addEventListener('change',()=>{cancelAnimationFrame(raf);raf=0;clearTimeout(attract);if(reduce.matches){from=1;target=1;draw(5);}else if(!real)loop();});
  addEventListener('resize',()=>{fit();draw(time);});
  addEventListener('pagehide',()=>{cancelAnimationFrame(raf);clearTimeout(attract);});
  await document.fonts.ready;document.title='ready';
}
