// Three honest to-do items. The shader draws the pen stroke; the host keeps the list state.
import {mount} from './tick.js';
const CSS=`
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
*{box-sizing:border-box}.tk-screen{position:fixed;inset:0;overflow:auto;display:grid;place-items:center;padding:32px 24px;background:radial-gradient(ellipse at 50% 42%,#171615,#0A0A0B 65%);color:#F3F1EC;font:15px/1.5 'Mona Sans',sans-serif;word-spacing:.05em}
.tk-panel{width:min(100%,370px)}.tk-date{font-size:12px;color:#A6A29B;margin:0 0 8px}h1{font-size:34px;line-height:1.05;font-weight:550;letter-spacing:-.045em;margin:0 0 24px}
.tk-list{background:#141416;border-radius:20px;box-shadow:inset 0 1px #ffffff0d,0 24px 64px #0004;padding:8px 0}
.tk-row{position:relative;width:100%;min-height:88px;display:flex;gap:10px;align-items:center;text-align:left;padding:12px 14px;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}.tk-row+.tk-row:before{content:'';position:absolute;left:72px;right:20px;top:0;height:1px;background:#ffffff0a}.tk-row:focus-visible{outline:2px solid #CFA36F;outline-offset:-4px;border-radius:14px}.tk-row:hover{background:#ffffff02}
.tk-check{position:relative;flex:none;width:48px;height:48px}.tk-check canvas{position:absolute;inset:0;width:100%!important;height:100%!important;background:transparent;pointer-events:none}
.tk-copy{display:grid;gap:4px}.tk-label{font-size:15px;font-weight:480;letter-spacing:-.015em}.tk-detail{font-size:12px;color:#6F6C67}.tk-row[aria-checked=true] .tk-label{color:#A6A29B;text-decoration:line-through;text-decoration-color:#A6A29B60}.tk-footer{display:flex;justify-content:space-between;margin-top:20px;font-size:12px;color:#6F6C67}.tk-count{color:#A6A29B}
`;
const ROWS=[['Send the final mix','Studio / Before lunch'],['Book the train home','Personal / This evening'],['Water the plants','Home / Every Wednesday']];
function spring(t,k,z){if(t<=0)return 0;const w=Math.sqrt(k);if(Math.abs(z-1)<1e-9)return 1-Math.exp(-w*t)*(1+w*t);if(z<1){const wd=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t));}const q=Math.sqrt(z*z-1),a=-w/(z+q),b=-w*(z+q),c=a/(b-a);return 1+(-1-c)*Math.exp(a*t)+c*Math.exp(b*t);}
export default async function demo({canvas,render,knobs,t}){
 const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
 const screen=document.createElement('main');screen.className='tk-screen';screen.innerHTML=`<section class="tk-panel"><p class="tk-date">Wednesday, 14 October</p><h1>A little less to do.</h1><div class="tk-list" role="group" aria-label="Today’s tasks"></div><div class="tk-footer"><span class="tk-count" role="status"></span><span>One thing at a time</span></div></section>`;document.body.append(screen);
 const list=screen.querySelector('.tk-list'),reduce=matchMedia('(prefers-reduced-motion: reduce)');let raf=0,timer=0,real=false;
 const k=170/(knobs.weight??1.2),z=knobs.dampingRatio??.6;
 const items=ROWS.map(([label,detail],i)=>{const button=document.createElement('button');button.type='button';button.className='tk-row';button.setAttribute('role','checkbox');button.setAttribute('aria-label',label);button.innerHTML=`<span class="tk-check"></span><span class="tk-copy"><span class="tk-label">${label}</span><span class="tk-detail">${detail}</span></span>`;list.append(button);const c=i===0?canvas:document.createElement('canvas');button.querySelector('.tk-check').append(c);return{button,canvas:c,render:i===0?render:mount(c),on:i===2?1:0,from:i===2?1:0,start:0,time:5};});
 const sync=()=>{for(const i of items)i.button.setAttribute('aria-checked',String(i.on>.5));screen.querySelector('.tk-count').textContent=`${items.filter(i=>i.on<.5).length} remaining`;};
 const fit=()=>{const dpr=devicePixelRatio||1;for(const i of items){i.canvas.width=48*dpr;i.canvas.height=48*dpr;}};
 const draw=(i,time)=>{i.time=time;i.render(time,{...knobs,on:i.on,onFrom:i.from});};
 const frame=now=>{raf=0;for(const i of items)if(i.time<5)draw(i,Math.min((now-i.start)/1000,5));if(items.some(i=>i.time<5))raf=requestAnimationFrame(frame);};
 const toggle=i=>{i.from=Math.max(0,Math.min(1,i.from+(i.on-i.from)*spring(i.time,k,z)));i.on=i.on>.5?0:1;i.start=performance.now();sync();if(reduce.matches){i.from=i.on;draw(i,5);}else{draw(i,0);if(!raf)raf=requestAnimationFrame(frame);}};
 const stop=()=>{real=true;clearTimeout(timer);};
 for(const i of items)i.button.addEventListener('click',()=>{stop();toggle(i);});screen.addEventListener('pointerdown',stop,{once:true});screen.addEventListener('keydown',stop,{once:true});
 fit();
 if(t!==null){items[0].on=knobs.on??1;items[0].from=knobs.onFrom??0;sync();for(const [n,i] of items.entries())draw(i,n===0?t:5);await document.fonts.ready;document.title='ready';return;}
 const attract=()=>{if(real||reduce.matches)return;toggle(items[0]);timer=setTimeout(attract,3200);};
 if(reduce.matches){items[0].on=1;items[0].from=1;}sync();for(const i of items)draw(i,5);
 if(!reduce.matches)timer=setTimeout(attract,400);
 reduce.addEventListener('change',()=>{clearTimeout(timer);cancelAnimationFrame(raf);raf=0;if(reduce.matches){for(const i of items){i.from=i.on;draw(i,5);}}else if(!real)attract();});
 addEventListener('resize',()=>{fit();for(const i of items)draw(i,i.time);});addEventListener('pagehide',()=>{cancelAnimationFrame(raf);clearTimeout(timer);});
 await document.fonts.ready;document.title='ready';
}
