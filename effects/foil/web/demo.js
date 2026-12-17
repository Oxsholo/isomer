// Hand-written concert pass. One spring supplies both the card lean and the shader's light.
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
html,body{background:#090A0C}.fo-stage{position:fixed;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:32px;padding:24px;box-sizing:border-box;perspective:1400px;color:#efefec;font-family:'Mona Sans',sans-serif;word-spacing:.05em;background:radial-gradient(ellipse at 50% 45%,#181a1e,#090a0c 70%)}
.fo-heading,.fo-footer{width:min(500px,100%);display:flex;align-items:center;justify-content:space-between}.fo-heading h1{font-size:22px;letter-spacing:-.025em;font-weight:540;margin:0}.fo-heading span{color:#7d818a;font-size:13px}
.fo-card{position:relative;width:min(500px,100%);aspect-ratio:1.586;box-shadow:0 32px 80px -25px #000b;border-radius:22px;will-change:transform;touch-action:none}.fo-card canvas{position:absolute;inset:0;width:100%!important;height:100%!important;background:transparent!important}
.fo-face{position:absolute;inset:1px;display:flex;flex-direction:column;justify-content:space-between;padding:clamp(22px,5vw,32px);box-sizing:border-box;color:#10131a;border-radius:22px;background:linear-gradient(90deg,#d6d9dd48,transparent 72%);pointer-events:none}.fo-top,.fo-bottom{display:flex;justify-content:space-between;align-items:center}.fo-brand{font-size:16px;font-weight:700;letter-spacing:-.025em}.fo-vip{font-size:12px;padding:5px 11px;border-radius:99px;border:1px solid #11182770;font-weight:650}.fo-face h2{font-size:clamp(36px,8vw,56px);line-height:.94;letter-spacing:-.05em;font-weight:680;margin:0}.fo-face p{font-size:12px;margin:10px 0 0;font-weight:550}.fo-bottom{align-items:flex-end;gap:20px}.fo-bottom p{font-size:11px;line-height:1.6;margin:0}.fo-bottom b{display:block;font-size:13px;font-weight:650}.fo-serial{font-size:12px;line-height:1.5;text-align:right}.fo-serial strong{font-size:16px;font-weight:650;display:block}
.fo-details{width:min(500px,100%);display:flex;justify-content:space-between;gap:20px;font-size:14px;color:#a7a9b0}.fo-details p{margin:0}.fo-details span{display:block;color:#666b76;font-size:12px;margin-top:7px}.fo-footer{font-size:12px;color:#6c717c}.fo-footer button,.fo-motion{font:inherit;border:1px solid #ffffff16;color:#d0d2d8;background:#ffffff05;border-radius:10px;padding:10px 16px;cursor:pointer}.fo-footer button:hover{background:#ffffff10}.fo-motion{font-size:13px}
@media(max-height:550px){.fo-stage{gap:16px}.fo-heading,.fo-details,.fo-footer{width:min(430px,100%)}.fo-card{width:min(430px,100%)}.fo-face{padding:24px}.fo-face h2{font-size:40px}}
`;
const clamp = v => Math.max(-1,Math.min(1,v));
function screenTilt(e) {
  const b=e.beta*Math.PI/180,g=e.gamma*Math.PI/180;
  const dx=Math.cos(b)*Math.sin(g),dy=-Math.sin(b);
  const a=((screen.orientation&&screen.orientation.angle)||window.orientation||0)*Math.PI/180;
  const x=dx*Math.cos(a)-dy*Math.sin(a),y=dx*Math.sin(a)+dy*Math.cos(a);
  const beta=Math.asin(Math.max(-1,Math.min(1,-y)));
  const gamma=Math.asin(Math.max(-1,Math.min(1,x/Math.max(Math.cos(beta),.001))));
  return {x:clamp(gamma*180/Math.PI/30),y:clamp((45-beta*180/Math.PI)/30)};
}
export default async function demo({canvas,render,knobs,t}) {
  const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
  const stage=document.createElement('main');stage.className='fo-stage';
  stage.innerHTML=`<header class="fo-heading"><h1>Your tickets</h1><span>1 upcoming event</span></header><article class="fo-card" aria-label="Nocturne VIP pass"><div class="fo-face"><div class="fo-top"><span class="fo-brand">Nocturne</span><span class="fo-vip">VIP access</span></div><div><h2>After<br>hours.</h2><p>Live at the Roundhouse</p></div><div class="fo-bottom"><p>Saturday 24 October<b>Doors 7 pm · North entrance</b></p><div class="fo-serial">Admits one<strong>0048</strong></div></div></div></article><section class="fo-details"><p>Maya Sterling<span>Ticket holder</span></p><p>Balcony · Row A<span>Reserved seating</span></p></section><footer class="fo-footer"><span>Turn your pass toward the light</span><button type="button">Replay</button></footer>`;
  document.body.append(stage);const card=stage.querySelector('.fo-card');card.prepend(canvas);
  const fit=()=>{canvas.width=Math.round(card.clientWidth*devicePixelRatio);canvas.height=Math.round(card.clientHeight*devicePixelRatio);};
  const lean=(x,y)=>{card.style.transform=`rotateY(${x*3}deg) rotateX(${-y*3}deg)`;};
  const draw=(time,x,y)=>{render(time,{...knobs,tiltX:x,tiltY:y});lean(x,y);};
  const rest={x:knobs.tiltX??.22,y:knobs.tiltY??-.14};fit();
  if(t!==null){draw(t,rest.x,rest.y);addEventListener('resize',()=>{fit();draw(t,rest.x,rest.y);});await document.fonts.ready;document.title='ready';return;}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const pos={...rest},vel={x:0,y:0},target={...rest};let touched=false,motion=false,start=performance.now(),last=start,raf=0,replay=-10;
  const pointer=e=>{if(motion)return;touched=true;replay=-10;const r=card.getBoundingClientRect();target.x=clamp((e.clientX-r.left-r.width*.5)/(r.width*.5));target.y=clamp(-(e.clientY-r.top-r.height*.5)/(r.height*.5));};
  addEventListener('pointermove',pointer);addEventListener('pointerdown',pointer);
  const tilt=e=>{if(e.gamma==null||e.beta==null)return;motion=true;touched=true;replay=-10;Object.assign(target,screenTilt(e));};
  const DOE=window.DeviceOrientationEvent;
  if(matchMedia('(pointer: coarse)').matches&&DOE){
    if(typeof DOE.requestPermission==='function'){const button=document.createElement('button');button.className='fo-motion';button.textContent='Tilt with your phone';stage.append(button);button.addEventListener('click',async()=>{try{if(await DOE.requestPermission()==='granted')addEventListener('deviceorientation',tilt);}catch{}button.remove();});}
    else addEventListener('deviceorientation',tilt);
  }
  const still=()=>{fit();draw(2,rest.x,rest.y);};
  const frame=now=>{
    const elapsed=(now-start)/1000,dt=Math.min(.05,(now-last)/1000);last=now;
    if(elapsed-replay<3){target.x=rest.x+.65*Math.sin((elapsed-replay)/3*Math.PI*2);target.y=rest.y;}
    else if(!touched){target.x=rest.x+.42*Math.sin(elapsed*.30);target.y=rest.y+.24*Math.sin(elapsed*.23);}
    const decay=Math.exp(-35*dt);for(const a of ['x','y']){const offset=pos[a]-target[a],b=vel[a]+35*offset;pos[a]=target[a]+(offset+b*dt)*decay;vel[a]=(vel[a]-35*b*dt)*decay;}
    draw(elapsed,pos.x,pos.y);raf=requestAnimationFrame(frame);
  };
  const apply=()=>{cancelAnimationFrame(raf);fit();if(reduced.matches)still();else{last=performance.now();raf=requestAnimationFrame(frame);}};
  stage.querySelector('.fo-footer button').addEventListener('click',()=>{touched=true;replay=(performance.now()-start)/1000;Object.assign(target,rest);if(reduced.matches)still();});
  reduced.addEventListener('change',apply);addEventListener('resize',()=>{if(reduced.matches)still();else fit();});
  addEventListener('pagehide',()=>{cancelAnimationFrame(raf);removeEventListener('deviceorientation',tilt);},{once:true});apply();
}
