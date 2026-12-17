// Hand-written feed. The shader owns every skeleton block; real content fades in after loading.
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
html,body{background:#0B0C10}.sm-stage{position:fixed;inset:0;padding:24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;box-sizing:border-box;font-family:'Mona Sans',sans-serif;word-spacing:.05em;color:#edeef2;background:#0B0C10}
.sm-header,.sm-footer{width:min(392px,100%);box-sizing:border-box;padding:0 16px}.sm-header{display:flex;justify-content:space-between;align-items:center}.sm-header h1{font-size:26px;letter-spacing:-.035em;font-weight:550;margin:0}.sm-header span{font-size:13px;color:#7c818c}.sm-tabs{width:min(392px,100%);padding:0 16px;box-sizing:border-box;font-size:14px;color:#666d79;display:flex;gap:24px}.sm-tabs strong{font-weight:550;color:#d7dce5}
.sm-feed{position:relative;width:min(392px,100%);height:420px;flex-shrink:0;overflow:hidden}.sm-feed canvas{position:absolute;inset:0;width:100%!important;height:100%!important;background:transparent!important}.sm-content{position:absolute;width:360px;left:50%;top:50%;transform:translate(-50%,-50%) scale(var(--scale,1));transform-origin:center;opacity:0;pointer-events:none}.sm-row{position:relative;height:126px;padding-top:8px;box-sizing:border-box}.sm-avatar{position:absolute;left:0;top:8px;width:52px;height:52px;border-radius:10px;display:grid;place-items:center;background:#232d3b;color:#b4c2d4;font-size:17px;font-weight:550}.sm-row:nth-child(2) .sm-avatar{background:#303333;color:#c3cecc}.sm-row:nth-child(3) .sm-avatar{background:#302e35;color:#ccc3d1}.sm-text{margin-left:76px}.sm-text h2{margin:0;font-size:15px;line-height:16px;font-weight:550;letter-spacing:-.015em}.sm-text time{font-size:11px;color:#646c7b;float:right;font-weight:420}.sm-text p{font-size:13px;line-height:19px;margin:18px 0 0;color:#939caa}
.sm-footer{display:flex;align-items:center;justify-content:space-between;font-size:12px;color:#727b8c}.sm-footer button{background:#ffffff06;border:1px solid #ffffff13;border-radius:10px;color:#c0c6d1;padding:10px 16px;font:inherit;cursor:pointer}.sm-footer button:hover{background:#ffffff10}
.sm-light{background:#F4F5F7;color:#252a32}.sm-light .sm-tabs strong{color:#303a49}.sm-light .sm-text p{color:#586372}.sm-light .sm-avatar{background:#dce3ec;color:#4c5d72}.sm-light .sm-row:nth-child(2) .sm-avatar{background:#dce5e1;color:#4a6359}.sm-light .sm-row:nth-child(3) .sm-avatar{background:#e6e0e9;color:#675570}.sm-light .sm-footer button{color:#414b59;border-color:#00000015;background:#00000004}.sm-light .sm-footer button:hover{background:#0000000b}
@media(max-height:650px){.sm-stage{gap:16px}.sm-feed{height:350px}.sm-header h1{font-size:24px}}
`;
const POSTS=[
  ['MC','Maya Chen','2m','Just finished the coastal path.<br>Salt air, a quiet morning, and<br>nowhere else to be.'],
  ['TM','Theo Morgan','12m','A few pages before the city wakes.<br>Keeping a little space for the<br>things that take their time.'],
  ['LO','Lena Ortiz','28m','The studio is open again.<br>New work on the wall and coffee<br>on the table. Come by.'],
  ['JP','Jules Park','43m','The first light on the river.<br>A small reason to take the<br>long way home.']
];
export default async function demo({canvas,render,knobs,t}) {
  const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
  const count=Math.max(1,Math.min(4,Math.round(knobs.rows??3)));
  const stage=document.createElement('main');
  const colour=knobs.block??'#272B34';
  const luminance=[1,3,5].map(i=>parseInt(colour.slice(i,i+2),16)).reduce((a,v)=>a+v,0)/765;
  stage.className=luminance>.65?'sm-stage sm-light':'sm-stage';
  stage.innerHTML=`<header class="sm-header"><h1>Your circle</h1><span>Good morning</span></header><nav class="sm-tabs" aria-label="Feed"><strong>Following</strong><span>For you</span></nav><section class="sm-feed" aria-label="Recent updates" aria-busy="true" data-loaded="false"><div class="sm-content" aria-hidden="true">${POSTS.slice(0,count).map(([initials,name,time,copy])=>`<article class="sm-row"><div class="sm-avatar" aria-hidden="true">${initials}</div><div class="sm-text"><h2>${name}<time>${time}</time></h2><p>${copy}</p></div></article>`).join('')}</div></section><footer class="sm-footer"><span role="status">Loading your updates</span><button type="button">Replay</button></footer>`;
  document.body.append(stage);const feed=stage.querySelector('.sm-feed'),content=stage.querySelector('.sm-content'),status=stage.querySelector('[role="status"]');feed.prepend(canvas);
  const fit=()=>{canvas.width=Math.round(feed.clientWidth*devicePixelRatio);canvas.height=Math.round(feed.clientHeight*devicePixelRatio);content.style.height=`${count*126}px`;content.style.setProperty('--scale',Math.max(.05,Math.min((feed.clientWidth-32)/360,(feed.clientHeight-32)/(count*126),1.15)));};
  const reveal=amount=>{canvas.style.opacity=String(1-amount);content.style.opacity=String(amount);const done=amount===1;feed.dataset.loaded=String(done);feed.setAttribute('aria-busy',String(!done));content.setAttribute('aria-hidden',String(!done));status.textContent=done?"You're all caught up":'Loading your updates';};
  fit();
  if(t!==null){render(t,knobs);reveal(0);addEventListener('resize',()=>{fit();render(t,knobs);});await document.fonts.ready;document.title='ready';return;}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let start=performance.now(),last=start,raf=0,touched=false,loaded=false;
  const pos={x:knobs.px??.62,y:knobs.py??.46},vel={x:0,y:0},target={...pos};
  const pointer=e=>{touched=true;const r=feed.getBoundingClientRect();target.x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));target.y=Math.max(0,Math.min(1,1-(e.clientY-r.top)/r.height));};
  addEventListener('pointermove',pointer);addEventListener('pointerdown',pointer);
  const still=()=>{fit();render(15.1,knobs);reveal(loaded?1:0);};
  const frame=now=>{
    const elapsed=(now-start)/1000,dt=Math.min(.05,(now-last)/1000);last=now;
    if(!touched){target.x=.6+.16*Math.sin(elapsed*.28);target.y=.48+.12*Math.sin(elapsed*.2);}
    const decay=Math.exp(-35*dt);for(const a of ['x','y']){const offset=pos[a]-target[a],b=vel[a]+35*offset;pos[a]=target[a]+(offset+b*dt)*decay;vel[a]=(vel[a]-35*b*dt)*decay;}
    // Start the visible load before the middle of a sweep. The standalone effect keeps its own clock.
    render(11.9+elapsed,{...knobs,px:pos.x,py:pos.y});
    const phase=Math.max(0,Math.min(1,(elapsed-2.9)/.6)),amount=phase*phase*(3-2*phase);reveal(amount);
    if(phase<1)raf=requestAnimationFrame(frame);else{loaded=true;raf=0;}
  };
  const apply=()=>{cancelAnimationFrame(raf);fit();if(reduced.matches||loaded)still();else{last=performance.now();raf=requestAnimationFrame(frame);}};
  stage.querySelector('button').addEventListener('click',()=>{touched=true;loaded=reduced.matches;start=performance.now();reveal(loaded?1:0);apply();});
  reduced.addEventListener('change',()=>{loaded=false;start=performance.now();apply();});
  addEventListener('resize',()=>{if(reduced.matches||loaded)still();else fit();});
  addEventListener('pagehide',()=>cancelAnimationFrame(raf),{once:true});apply();
}
