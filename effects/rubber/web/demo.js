// Real play and shuffle controls, shaded as matte rubber. Each press carries its current dent.
import { mount } from './rubber.js';
const CSS=`
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
*{box-sizing:border-box}.rb-screen{position:fixed;inset:0;overflow:auto;background:radial-gradient(ellipse at 50% 43%,#1B1215,#0A0A0B 65%);color:#F3F1EC;font:15px/1.5 'Mona Sans',sans-serif;display:grid;place-items:center;padding:32px 24px;word-spacing:.05em}
.rb-panel{width:min(100%,330px);text-align:center}.rb-eyebrow{font-size:12px;color:#A6A29B;letter-spacing:.12em;text-transform:uppercase;margin:0 0 20px}
.rb-cover{width:132px;height:132px;border-radius:14px;margin:0 auto 20px;position:relative;overflow:hidden;background:linear-gradient(135deg,#897363,#483B36 50%,#211E21);box-shadow:inset 0 1px #ffffff20,0 15px 40px #0006}
.rb-cover:before{content:'';position:absolute;inset:20px -20px -60px;border:1px solid #D7BDA055;border-radius:50%;box-shadow:0 0 0 12px #C9AA8A0a,0 0 0 25px #C9AA8A09,0 0 0 38px #C9AA8A08;transform:rotate(-35deg) scaleX(.6)}
.rb-cover span{position:absolute;top:14px;left:16px;font-size:10px;letter-spacing:.18em;color:#E1D5C0}
h1{font-size:26px;line-height:1.1;font-weight:550;letter-spacing:-.04em;margin:0 0 7px}.rb-artist{margin:0;color:#A6A29B;font-size:13px}.rb-controls{margin-top:20px;display:grid;justify-items:center;gap:0}
.rb-button{position:relative;display:grid;place-items:center;background:transparent;border:0;padding:0;color:#F0DCD7;font:inherit;font-weight:550;word-spacing:.1em;cursor:pointer;touch-action:none;-webkit-tap-highlight-color:transparent}
.rb-button:focus-visible{outline:2px solid #D8B4A6;outline-offset:-12px;border-radius:40px}.rb-play{width:284px;height:128px}.rb-shuffle{width:180px;height:80px;color:#C6BABB;font-size:13px}
.rb-button canvas{position:absolute;inset:0;width:100%!important;height:100%!important;background:transparent;pointer-events:none}.rb-label{position:relative;pointer-events:none;display:flex;align-items:center;gap:10px}.rb-label svg{width:16px;height:16px}.rb-status{margin:14px 0 0;color:#6F6C67;font-size:12px;min-height:18px}
`;
const clamp=x=>Math.min(1.2,Math.max(-.22,x));
function spring(t,k,z){if(t<=0)return 0;const w=Math.sqrt(k);if(Math.abs(z-1)<1e-9)return 1-Math.exp(-w*t)*(1+w*t);if(z<1){const wd=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t));}const q=Math.sqrt(z*z-1),a=-w/(z+q),b=-w*(z+q),c=a/(b-a);return 1+(-1-c)*Math.exp(a*t)+c*Math.exp(b*t);}
export default async function demo({canvas,render,knobs,t}){
 const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
 const screen=document.createElement('main');screen.className='rb-screen';screen.innerHTML=`<section class="rb-panel"><p class="rb-eyebrow">In your library</p><div class="rb-cover" aria-hidden="true"><span>STILL / ROOM</span></div><h1>Soft landing</h1><p class="rb-artist">Still Room · Evening sessions</p><div class="rb-controls"><button class="rb-button rb-play" aria-label="Play" aria-pressed="false"><span class="rb-label"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2.5 13 8 4 13.5Z"/></svg><span>Play</span></span></button><button class="rb-button rb-shuffle" aria-label="Shuffle" aria-pressed="false"><span class="rb-label">⇄ <span>Shuffle</span></span></button></div><p class="rb-status" role="status">12 tracks · 48 minutes</p></section>`;document.body.append(screen);
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),k=110/(knobs.weight??1.3),z=knobs.dampingRatio??.55;
 const buttons=[...screen.querySelectorAll('button')];let raf=0,timer=0,real=false,playing=false,shuffled=false;
 const items=buttons.map((button,i)=>{const c=i===0?canvas:document.createElement('canvas');button.prepend(c);return{button,canvas:c,render:i===0?render:mount(c),from:0,target:0,time:5,start:0,px:.5,py:.5};});
 const fit=()=>{for(const i of items){const r=i.button.getBoundingClientRect(),dpr=devicePixelRatio||1;i.canvas.width=Math.round(r.width*dpr);i.canvas.height=Math.round(r.height*dpr);}};
 const value=i=>clamp(i.from+(i.target-i.from)*spring(i.time,k,z));
 const draw=(i,time)=>{i.time=time;i.render(time,{...knobs,px:i.px,py:i.py,pressure:i.target,fromPressure:i.from});};
 const frame=now=>{raf=0;for(const i of items)if(i.time<5)draw(i,Math.min((now-i.start)/1000,5));if(items.some(i=>i.time<5))raf=requestAnimationFrame(frame);};
 const go=(i,target)=>{i.from=value(i);i.target=target;i.start=performance.now();if(reduce.matches){i.from=target;draw(i,5);}else{draw(i,0);if(!raf)raf=requestAnimationFrame(frame);}};
 const stop=()=>{real=true;clearTimeout(timer);};
 const coordinates=(i,e)=>{const r=i.button.getBoundingClientRect();i.px=(e.clientX-r.left)/r.width;i.py=1-(e.clientY-r.top)/r.height;};
 for(const i of items){let pointer=null;i.button.addEventListener('pointerdown',e=>{if(e.button!==0)return;stop();pointer=e.pointerId;i.button.setPointerCapture(pointer);coordinates(i,e);go(i,1);});i.button.addEventListener('pointermove',e=>{if(e.pointerId===pointer)coordinates(i,e);});const release=e=>{if(e.pointerId!==pointer)return;pointer=null;go(i,0);};i.button.addEventListener('pointerup',release);i.button.addEventListener('pointercancel',release);i.button.addEventListener('keydown',e=>{if(![' ','Enter'].includes(e.key)||e.repeat)return;e.preventDefault();stop();i.px=.5;i.py=.5;go(i,1);});i.button.addEventListener('keyup',e=>{if(![' ','Enter'].includes(e.key))return;e.preventDefault();go(i,0);i.button.click();});i.button.addEventListener('blur',()=>{pointer=null;if(i.target>0)go(i,0);});}
 // The surrounding preview is also a press surface, so a touch can arrive off the small control.
 let surfacePointer=null;
 screen.addEventListener('pointerdown',e=>{if(e.target.closest('button')||e.button!==0)return;stop();surfacePointer=e.pointerId;screen.setPointerCapture(surfacePointer);coordinates(items[0],e);go(items[0],1);});
 screen.addEventListener('pointermove',e=>{if(e.pointerId===surfacePointer)coordinates(items[0],e);});
 const liftSurface=e=>{if(e.pointerId!==surfacePointer)return;surfacePointer=null;go(items[0],0);};
 screen.addEventListener('pointerup',liftSurface);screen.addEventListener('pointercancel',liftSurface);
 screen.addEventListener('keydown',stop,{once:true});
 items[0].button.addEventListener('click',()=>{playing=!playing;const label=playing?'Pause':'Play';items[0].button.setAttribute('aria-label',label);items[0].button.setAttribute('aria-pressed',String(playing));items[0].button.querySelector('.rb-label span').textContent=label;screen.querySelector('.rb-status').textContent=playing?'Playing Soft landing':'12 tracks · 48 minutes';});
 items[1].button.addEventListener('click',()=>{shuffled=!shuffled;items[1].button.setAttribute('aria-pressed',String(shuffled));screen.querySelector('.rb-status').textContent=shuffled?'Shuffle is on':'Playing in album order';});
 fit();if(t!==null){items[0].target=knobs.pressure??1;items[0].from=knobs.fromPressure??0;items[0].px=knobs.px??.52;items[0].py=knobs.py??.5;draw(items[0],t);draw(items[1],5);await document.fonts.ready;document.title='ready';return;}
 const loop=()=>{if(real||reduce.matches)return;go(items[0],1);timer=setTimeout(()=>{if(real)return;go(items[0],0);timer=setTimeout(loop,2200);},1000);};
 for(const i of items)draw(i,reduce.matches?5:0);
 if(reduce.matches){items[0].target=0;draw(items[0],5);}else{raf=requestAnimationFrame(frame);timer=setTimeout(loop,500);}
 reduce.addEventListener('change',()=>{clearTimeout(timer);cancelAnimationFrame(raf);raf=0;for(const i of items){i.from=0;i.target=0;draw(i,5);}if(!reduce.matches&&!real)loop();});
 addEventListener('resize',()=>{fit();for(const i of items)draw(i,i.time);});addEventListener('blur',()=>{for(const i of items)if(i.target>0)go(i,0);});addEventListener('pagehide',()=>{cancelAnimationFrame(raf);clearTimeout(timer);});
 await document.fonts.ready;document.title='ready';
}
