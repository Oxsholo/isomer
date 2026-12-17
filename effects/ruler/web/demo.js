// Host labels and an accessible slider over the transparent ruler. The glass carries its current position.
const CSS=`
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
*{box-sizing:border-box}body{font:15px/1.6 'Mona Sans',sans-serif;color:#F3F1EC;word-spacing:.05em;-webkit-font-smoothing:antialiased}
.ru-screen{position:fixed;inset:0;background:#0A0A0B;display:grid;place-items:center;padding:32px 24px}.ru-setup{width:min(100%,390px);text-align:center}.ru-nav{display:flex;justify-content:space-between;align-items:center;margin-bottom:72px;color:#6F6C67;font-size:13px}.ru-mark{font-size:18px;font-weight:600;letter-spacing:-.035em;color:#F3F1EC}.ru-heading{font-size:17px;font-weight:450;color:#A6A29B;margin:0 0 20px}.ru-number{font-weight:300;font-size:112px;letter-spacing:-.065em;line-height:1;display:inline-block;min-width:150px;text-align:center}.ru-unit{font-size:17px;color:#8D8274;margin-left:8px}.ru-track{position:relative;height:130px;margin:8px -12px 16px}.ru-track canvas{position:absolute;inset:0;width:100%;height:100%;background:transparent!important}.ru-track input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize;touch-action:none}.ru-track:focus-within{outline:1px solid #D3AB7855;border-radius:10px}
.ru-presets{display:flex;justify-content:center;gap:12px}.ru-presets button{border:0;border-radius:10px;font:inherit;font-size:13px;background:#191818;color:#A6A29B;padding:10px 18px;cursor:pointer}.ru-presets button[aria-pressed=true]{background:#30271F;color:#E4C49D}.ru-presets button:focus-visible,.ru-start:focus-visible{outline:2px solid #D3AB78;outline-offset:4px}.ru-copy{color:#6F6C67;font-size:13px;margin:32px 0}.ru-start{width:100%;margin-top:16px;border:0;border-radius:10px;background:#D3AB78;color:#221A12;font:inherit;font-size:14px;font-weight:600;word-spacing:.1em;padding:15px 20px;cursor:pointer}.ru-status{min-height:22px;font-size:12px;color:#6F6C67;margin:14px 0 0}
`;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function spring(t,k,z){if(t<=0)return 0;const w=Math.sqrt(k);if(Math.abs(z-1)<1e-9)return 1-Math.exp(-w*t)*(1+w*t);if(z<1){const wd=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t))}const q=Math.sqrt(z*z-1),r1=-w/(z+q),r2=-w*(z+q),c2=r1/(r2-r1);return 1+(-1-c2)*Math.exp(r1*t)+c2*Math.exp(r2*t)}
export default async function demo({canvas,render,knobs,t}){
  const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
  const screen=document.createElement('main');screen.className='ru-screen';
  screen.innerHTML=`<section class="ru-setup" aria-label="Focus timer setup"><header class="ru-nav"><span class="ru-mark">Still</span><span>Your time, well spent.</span></header><h1 class="ru-heading">Focus for</h1><div><span class="ru-number">25</span><span class="ru-unit">min</span></div><div class="ru-track"><input aria-label="Focus duration" type="range" min="5" max="60" step="1" value="25" aria-valuetext="25 minutes"></div><div class="ru-presets"><button type="button" data-minutes="15" aria-pressed="false">15 min</button><button type="button" data-minutes="25" aria-pressed="true">25 min</button><button type="button" data-minutes="45" aria-pressed="false">45 min</button></div><p class="ru-copy">A little room for your best work.<br>One thing at a time.</p><button class="ru-start" type="button">Start focus</button><p class="ru-status">Notifications will wait.</p></section>`;
  document.body.append(screen);const host=screen.querySelector('.ru-track'),input=host.querySelector('input');host.prepend(canvas);
  canvas.style.cssText='width:100%;height:100%;background:transparent';
  const fit=()=>{const d=devicePixelRatio||1,r=host.getBoundingClientRect();canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d)};fit();
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'),k=110/clamp(knobs.weight??1.4,.5,3),z=clamp(knobs.dampingRatio??.72,.35,1.2);
  let minutes=25,value=(25-5)/55,from=t===null?(10-5)/55:(knobs.fromValue??.15),start=performance.now(),shown=t??0,raf=0,attract=0,interacted=false,session=0,remaining=0;
  if(t!==null)value=knobs.sliderValue??value;
  const current=()=>clamp(from+(value-from)*spring(Math.min((performance.now()-start)/1000,5),k,z),0,1);
  const sync=()=>{input.value=minutes;input.setAttribute('aria-valuetext',`${minutes} minutes`);screen.querySelector('.ru-number').textContent=minutes;for(const b of screen.querySelectorAll('[data-minutes]'))b.setAttribute('aria-pressed',String(+b.dataset.minutes===minutes))};
  const draw=time=>{shown=time;render(time,{...knobs,sliderValue:value,fromValue:from})};
  const frame=now=>{raf=0;draw(Math.min((now-start)/1000,5));if(shown<5&&!reduce.matches)raf=requestAnimationFrame(frame)};
  const set=next=>{if(session){clearInterval(session);session=0}remaining=0;screen.querySelector('.ru-start').textContent='Start focus';screen.querySelector('.ru-unit').textContent='min';screen.querySelector('.ru-status').textContent='Notifications will wait.';from=current();minutes=clamp(Math.round(next),5,60);value=(minutes-5)/55;start=performance.now();sync();cancelAnimationFrame(raf);raf=0;draw(reduce.matches?5:0);if(!reduce.matches)raf=requestAnimationFrame(frame)};
  const stop=e=>{if(e.isTrusted){interacted=true;clearTimeout(attract)}};
  screen.addEventListener('pointerdown',stop,{capture:true});screen.addEventListener('keydown',stop,{capture:true});
  input.addEventListener('input',e=>{if(t!==null)return;stop(e);set(+input.value)});
  for(const b of screen.querySelectorAll('[data-minutes]'))b.addEventListener('click',e=>{if(t!==null)return;stop(e);set(+b.dataset.minutes)});
  const startButton=screen.querySelector('.ru-start');
  startButton.addEventListener('click',e=>{if(t!==null)return;stop(e);if(session){clearInterval(session);session=0;startButton.textContent='Resume focus';return}remaining=remaining||minutes*60;startButton.textContent='Pause focus';screen.querySelector('.ru-status').textContent='Just this one thing.';session=setInterval(()=>{remaining--;screen.querySelector('.ru-number').textContent=`${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}`;screen.querySelector('.ru-unit').textContent='';if(remaining<=0){clearInterval(session);session=0;startButton.textContent='Start focus';screen.querySelector('.ru-unit').textContent='min';screen.querySelector('.ru-status').textContent='Session complete.';sync()}},1000)});
  const repeat=()=>{if(interacted||reduce.matches||t!==null)return;set(minutes===25?40:25);attract=setTimeout(repeat,3600)};
  reduce.addEventListener('change',()=>{if(t!==null)return;cancelAnimationFrame(raf);raf=0;clearTimeout(attract);draw(5);if(!reduce.matches&&!interacted)attract=setTimeout(repeat,1200)});
  addEventListener('resize',()=>{fit();draw(shown)});
  addEventListener('pagehide',()=>{cancelAnimationFrame(raf);clearTimeout(attract);clearInterval(session);render.dispose()},{once:true});
  sync();draw(t??(reduce.matches?5:0));if(t===null&&!reduce.matches){raf=requestAnimationFrame(frame);attract=setTimeout(repeat,3600)}
  await document.fonts.ready;document.title='ready';
}
