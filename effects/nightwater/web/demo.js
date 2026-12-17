// Ocean, a sleep-sounds player. One pointer spring; the host owns movement age.
// Mona Sans is shared under ../../_shared/fonts/MonaSans-OFL.txt.
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
body{background:#020609!important}.nw-screen{position:fixed;inset:0;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;padding:36px 28px;color:#f3f1ec;font-family:'Mona Sans',sans-serif;word-spacing:.05em;-webkit-font-smoothing:antialiased;touch-action:none}
.nw-top{width:min(480px,100%);display:flex;justify-content:space-between;align-items:center;font-size:14px;color:#a7bab7}.nw-mark{display:flex;align-items:center;gap:10px;font-weight:550;color:#f3f1ec}.nw-mark svg{width:22px;height:22px}.nw-title{margin:clamp(56px,12vh,120px) 0 0;text-align:center;text-shadow:0 2px 28px #000}.nw-title p{font-size:13px;color:#a7bab7;margin:0 0 16px}.nw-title h1{font-size:clamp(56px,10vw,76px);font-weight:560;font-stretch:112%;letter-spacing:-.04em;line-height:1;margin:0}.nw-title .nw-sub{font-size:15px;margin:18px 0 0;color:#a7bab7}
.nw-controls{margin-top:auto;display:flex;flex-direction:column;align-items:center;padding:32px 36px 20px;gap:24px;background:radial-gradient(ellipse,#020609d9,transparent 72%)}.nw-play{width:68px;height:68px;display:grid;place-items:center;border:1px solid #c1e2d640;border-radius:50%;background:#0b191bd9;color:#def2eb;cursor:pointer;transition:background 120ms cubic-bezier(.2,.8,.2,1)}.nw-play:hover{background:#17312f}.nw-play:focus-visible{outline:2px solid var(--accent);outline-offset:5px}.nw-play svg{width:24px;height:24px}.nw-time{font-size:13px;color:#b5c5c0;margin:0}.nw-status{font-size:12px;color:#839f98;margin:0}.nw-light{color:#17343d}.nw-light .nw-top,.nw-light .nw-mark,.nw-light .nw-title p{color:#34515a}.nw-light .nw-title{text-shadow:none}.nw-light .nw-controls{background:radial-gradient(ellipse,#d8e6e3c9,transparent 72%)}.nw-light .nw-time,.nw-light .nw-status{color:#34515a}
@media(max-height:600px){.nw-screen{padding:24px}.nw-title{margin-top:36px}.nw-title h1{font-size:52px}.nw-controls{padding:20px;gap:16px}.nw-play{width:56px;height:56px}}
`;
const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m8 4 13 8-13 8Z"/></svg>';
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
  const stage = document.createElement('main'); stage.className = 'nw-screen';
  stage.style.setProperty('--accent', knobs.accent ?? '#4FE3C1');
  stage.innerHTML = `<header class="nw-top"><span class="nw-mark"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 15A8 8 0 0 1 9 5a8 8 0 1 0 10 10Z" stroke="currentColor" stroke-width="1.5"/></svg>Still</span><span>Sleep sounds</span></header><section class="nw-title"><p>A little further from everything.</p><h1>Ocean</h1><p class="nw-sub">Night tide · Open water</p></section><div class="nw-controls"><button type="button" class="nw-play" aria-label="Pause ocean" aria-pressed="true">${PAUSE}</button><p class="nw-time">Sleep timer · 30 min</p><p class="nw-status" role="status">Ocean is playing</p></div>`;
  document.body.append(stage);
  const rgb = (knobs.accent ?? '#4FE3C1').slice(1).match(/../g).map(x=>parseInt(x,16)/255);
  stage.classList.toggle('nw-light', rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722 < .25);
  const fit = () => {const dpr=devicePixelRatio||1;canvas.width=Math.round(innerWidth*dpr);canvas.height=Math.round(innerHeight*dpr);};
  await document.fonts.ready; fit();
  if(t!==null){const draw=()=>{fit();render(t,knobs);};draw();addEventListener('resize',draw);document.title='ready';return;}
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const target={x:knobs.px??.58,y:knobs.py??.38},pos={...target},vel={x:0,y:0};
  let firstInput=false,playing=true,raf=0,elapsed=0,last=performance.now(),moved=last-12000;
  const brush=(x,y)=>{firstInput=true;const nx=Math.max(0,Math.min(1,x)),ny=Math.max(0,Math.min(1,y));if(Math.abs(nx-target.x)+Math.abs(ny-target.y)>.0001){target.x=nx;target.y=ny;moved=performance.now();}};
  stage.addEventListener('pointermove',e=>brush(e.clientX/innerWidth,1-e.clientY/innerHeight));
  stage.addEventListener('pointerdown',e=>brush(e.clientX/innerWidth,1-e.clientY/innerHeight));
  const button=stage.querySelector('button');
  button.addEventListener('click',()=>{firstInput=true;playing=!playing;button.innerHTML=playing?PAUSE:PLAY;button.setAttribute('aria-label',playing?'Pause ocean':'Play ocean');button.setAttribute('aria-pressed',String(playing));stage.querySelector('[role=status]').textContent=playing?'Ocean is playing':'Ocean is paused';});
  function frame(now){
    const dt=Math.min(.05,(now-last)/1000);last=now;if(playing)elapsed+=dt;
    if(!firstInput){const phase=elapsed%12;if(phase<3){target.x=.3+.4*phase/3;target.y=.34+.035*Math.sin(phase);moved=now;}}
    follow(pos,vel,target,dt);render(elapsed,{...knobs,px:pos.x,py:pos.y,moveT:(now-moved)/1000});raf=requestAnimationFrame(frame);
  }
  const apply=()=>{cancelAnimationFrame(raf);fit();if(reduce.matches)render(4,knobs);else{last=performance.now();raf=requestAnimationFrame(frame);}};
  reduce.addEventListener('change',apply);addEventListener('resize',apply);addEventListener('pagehide',()=>cancelAnimationFrame(raf));apply();document.title='ready';
}
