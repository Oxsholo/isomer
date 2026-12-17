// Two real settings switches. A second mount shares the same shader and all material controls.
import { mount } from './lens.js';
const CSS=`
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
*{box-sizing:border-box}body{font:15px/1.6 'Mona Sans',sans-serif;color:#F3F1EC;-webkit-font-smoothing:antialiased;word-spacing:.05em}
.ln-screen{position:fixed;inset:0;display:grid;place-items:center;background:#0A0A0B;padding:32px 24px}.ln-settings{width:min(100%,440px)}.ln-nav{display:flex;justify-content:space-between;align-items:center;margin-bottom:64px;font-size:13px;color:#6F6C67}.ln-brand{font-size:18px;font-weight:600;letter-spacing:-.035em;color:#F3F1EC}.ln-settings h1{font-size:34px;line-height:1.1;letter-spacing:-.045em;font-weight:550;max-width:300px;margin:0 0 16px}.ln-lede{font-size:14px;color:#A6A29B;margin:0 0 40px;max-width:310px}.ln-label{color:#6F6C67;font-size:13px;margin:0 0 12px 4px}
.ln-list{background:#141416;border-radius:20px;padding:4px 0;box-shadow:inset 0 1px #ffffff09}.ln-row{display:flex;align-items:center;justify-content:space-between;gap:8px;position:relative;width:100%;min-height:108px;padding:10px 8px 10px 20px;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;border-radius:16px;-webkit-tap-highlight-color:transparent}.ln-row+.ln-row::before{content:'';height:1px;position:absolute;top:0;left:20px;right:20px;background:#ffffff0e}.ln-row:hover{background:#ffffff03}.ln-row:focus-visible{outline:2px solid #CFA878;outline-offset:4px}.ln-row strong{font-size:14px;font-weight:500;display:block;line-height:1.35}.ln-row small{font-size:12px;line-height:1.4;display:block;margin-top:6px;color:#7E7971}.ln-switch{width:128px;height:86px;flex:none}.ln-switch canvas{display:block;width:128px;height:86px;background:transparent!important;pointer-events:none}.ln-foot{font-size:12px;color:#6F6C67;line-height:1.7;margin:24px 4px 0;max-width:340px}
@media(max-width:370px){.ln-screen{padding:24px 16px}.ln-switch,.ln-switch canvas{width:108px}.ln-row{padding-left:16px}.ln-nav{margin-bottom:40px}}
`;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function spring(t,k,z){if(t<=0)return 0;const w=Math.sqrt(k);if(Math.abs(z-1)<1e-9)return 1-Math.exp(-w*t)*(1+w*t);if(z<1){const wd=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t))}const q=Math.sqrt(z*z-1),r1=-w/(z+q),r2=-w*(z+q),c2=r1/(r2-r1);return 1+(-1-c2)*Math.exp(r1*t)+c2*Math.exp(r2*t)}
export default async function demo({canvas,render,knobs,t}){
  const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
  const screen=document.createElement('main');screen.className='ln-screen';
  screen.innerHTML=`<section class="ln-settings"><header class="ln-nav"><span class="ln-brand">Still</span><span>Your daily rhythm</span></header><h1>Make room<br>for quiet.</h1><p class="ln-lede">A few gentle reminders.<br>Everything else can wait.</p><p class="ln-label">Notifications</p><div class="ln-list"><button type="button" class="ln-row" role="switch" aria-label="Focus reminders" aria-checked="true"><span><strong>Focus reminders</strong><small>A moment to begin again.</small></span><span class="ln-switch"></span></button><button type="button" class="ln-row" role="switch" aria-label="Evening summary" aria-checked="false"><span><strong>Evening summary</strong><small>A little perspective at dusk.</small></span><span class="ln-switch"></span></button></div><p class="ln-foot">Only the things you choose.<br>You can change these any time.</p></section>`;
  document.body.append(screen);const rows=[...screen.querySelectorAll('.ln-row')];
  const second=document.createElement('canvas');rows[0].querySelector('.ln-switch').append(canvas);rows[1].querySelector('.ln-switch').append(second);
  canvas.style.cssText=second.style.cssText='width:100%;height:100%;background:transparent';
  const other=mount(second,{preserveDrawingBuffer:t!==null});
  const instances=[{canvas,render,row:rows[0],on:knobs.on??1,from:knobs.onFrom??0,time:0,start:performance.now()},{canvas:second,render:other,row:rows[1],on:0,from:0,time:5,start:performance.now()}];
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'),k=90/clamp(knobs.weight??1.4,.5,3),z=clamp(knobs.dampingRatio??.72,.35,1.2);
  let raf=0,attract=0,interacted=false;
  const fit=inst=>{const r=inst.row.querySelector('.ln-switch').getBoundingClientRect(),d=devicePixelRatio||1;inst.canvas.width=Math.round(r.width*d);inst.canvas.height=Math.round(r.height*d)};
  const sync=inst=>inst.row.setAttribute('aria-checked',String(inst.on>.5));
  const draw=(inst,time)=>{inst.time=time;inst.render(time,{...knobs,on:inst.on,onFrom:inst.from})};
  const frame=now=>{raf=0;for(const inst of instances)if(inst.time<5)draw(inst,Math.min((now-inst.start)/1000,5));if(!reduce.matches&&instances.some(inst=>inst.time<5))raf=requestAnimationFrame(frame)};
  const toggle=inst=>{const elapsed=Math.min(Math.max((performance.now()-inst.start)/1000,0),5);inst.from=inst.time>=5?inst.on:inst.from+(inst.on-inst.from)*spring(elapsed,k,z);inst.on=inst.on>.5?0:1;sync(inst);inst.start=performance.now();draw(inst,reduce.matches?5:0);if(!raf&&!reduce.matches)raf=requestAnimationFrame(frame)};
  const stop=e=>{if(e.isTrusted){interacted=true;clearTimeout(attract)}};
  screen.addEventListener('pointerdown',stop,{capture:true});screen.addEventListener('keydown',stop,{capture:true});
  for(const inst of instances)inst.row.addEventListener('click',e=>{if(t!==null)return;stop(e);toggle(inst)});
  const repeat=()=>{if(interacted||reduce.matches||t!==null)return;toggle(instances[1]);attract=setTimeout(repeat,3600)};
  reduce.addEventListener('change',()=>{if(t!==null)return;cancelAnimationFrame(raf);raf=0;clearTimeout(attract);for(const inst of instances)draw(inst,5);if(!reduce.matches&&!interacted)attract=setTimeout(repeat,1200)});
  addEventListener('resize',()=>{for(const inst of instances){fit(inst);draw(inst,inst.time)}});
  addEventListener('pagehide',()=>{cancelAnimationFrame(raf);clearTimeout(attract);for(const inst of instances)inst.render.dispose()},{once:true});
  for(const [i,inst] of instances.entries()){fit(inst);sync(inst);draw(inst,t!==null?(i===0?t:5):reduce.matches?5:inst.time)}
  if(t===null&&!reduce.matches){raf=requestAnimationFrame(frame);attract=setTimeout(repeat,1200)}
  await document.fonts.ready;document.title='ready';
}
