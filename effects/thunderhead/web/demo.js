// Hand-written weather demo. One exact critically damped spring follows the pointer.
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
html,body{background:#080B13}
.th-stage{position:fixed;inset:0;padding:32px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:space-between;font-family:'Mona Sans',sans-serif;color:#f0eff5;word-spacing:.05em;background:linear-gradient(180deg,rgba(8,11,19,.6),transparent 35%,transparent 48%,rgba(8,11,19,.72) 82%)}
.th-top{width:min(400px,100%);display:flex;justify-content:space-between;align-items:center;font-size:14px;color:#b1b6c4}.th-top b{color:#ececf3;font-size:16px;font-weight:550}.th-weather{width:min(400px,100%);margin-top:20px}.th-weather p{margin:4px 0;font-size:14px;color:#b1b6c4}.th-temp{font-size:64px;font-weight:350;letter-spacing:-.06em;line-height:1.1}
.th-alert{width:min(400px,100%);margin-top:auto;padding-top:120px}.th-status{display:inline-flex;gap:8px;align-items:center;font-size:13px;color:#c7c6e2}.th-status i{width:6px;height:6px;border-radius:99px;background:currentColor}.th-alert h1{font-size:34px;line-height:1.07;letter-spacing:-.035em;font-weight:560;margin:16px 0}.th-alert>p{font-size:15px;line-height:1.6;color:#aaafbf;max-width:340px}.th-facts{display:flex;gap:32px;margin:24px 0;border-top:1px solid #ffffff12;padding-top:20px}.th-facts p{font-size:12px;color:#898fa1;margin:0}.th-facts strong{display:block;font-size:17px;font-weight:500;color:#e1e2ed;margin-top:6px}
.th-footer{width:min(400px,100%);display:flex;align-items:center;justify-content:space-between;font-size:12px;color:#72798c}.th-footer button{background:#ffffff09;color:#c3c7d3;border:1px solid #ffffff12;padding:10px 16px;border-radius:10px;font:inherit;cursor:pointer}.th-footer button:hover{background:#ffffff14}
@media(max-height:650px){.th-stage{padding:24px}.th-weather{margin-top:10px}.th-temp{font-size:44px}.th-alert{padding-top:24px}.th-alert h1{font-size:28px;margin:12px 0}.th-facts{margin:16px 0}.th-alert>p{margin:8px 0}}
`;
export default async function demo({canvas, render, knobs, t}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const stage = document.createElement('main'); stage.className = 'th-stage';
  stage.innerHTML = `<header class="th-top"><b>Hudson</b><span>Tonight · 9:41 pm</span></header>
    <section class="th-weather" aria-label="Current weather"><div class="th-temp">19°</div><p>Thunderstorms nearby</p></section>
    <article class="th-alert"><span class="th-status"><i></i>Severe weather · Until 11 pm</span><h1>A storm is<br>moving through.</h1><p>Frequent lightning and strong winds. Stay indoors until the storm has passed.</p><div class="th-facts"><p>Wind gusts<strong>65 km/h</strong></p><p>Rain in the next hour<strong>24 mm</strong></p></div></article>
    <footer class="th-footer"><span>Updated just now</span><button type="button">Replay</button></footer>`;
  document.body.append(stage);
  const fit = () => { canvas.width = Math.round(innerWidth * devicePixelRatio); canvas.height = Math.round(innerHeight * devicePixelRatio); };
  const poster = 1.64;
  if (t !== null) { fit(); render(t, knobs); addEventListener('resize', () => {fit();render(t,knobs);}); await document.fonts.ready; document.title='ready'; return; }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let touched = false, start = performance.now(), last = start, raf = 0;
  const pos = {x:knobs.px ?? .62,y:knobs.py ?? .56}, vel = {x:0,y:0}, target = {...pos};
  addEventListener('pointermove', e => { touched=true;target.x=e.clientX/innerWidth;target.y=1-e.clientY/innerHeight; });
  addEventListener('pointerdown', e => { touched=true;target.x=e.clientX/innerWidth;target.y=1-e.clientY/innerHeight; });
  const still = () => {fit();render(poster,knobs);};
  const frame = now => {
    const elapsed=(now-start)/1000, dt=Math.min(.05,(now-last)/1000);last=now;
    if(!touched){target.x=.5+.2*Math.sin(elapsed*.24);target.y=.55+.12*Math.cos(elapsed*.18);}
    const decay=Math.exp(-35*dt);
    for(const a of ['x','y']){const offset=pos[a]-target[a], b=vel[a]+35*offset;pos[a]=target[a]+(offset+b*dt)*decay;vel[a]=(vel[a]-35*b*dt)*decay;}
    render(elapsed,{...knobs,px:pos.x,py:pos.y}); raf=requestAnimationFrame(frame);
  };
  const apply = () => {cancelAnimationFrame(raf);fit();if(reduced.matches)still();else{last=performance.now();raf=requestAnimationFrame(frame);}};
  stage.querySelector('button').addEventListener('click',()=>{touched=true;start=performance.now();apply();});
  reduced.addEventListener('change',apply);addEventListener('resize',()=>{if(reduced.matches)still();else fit();});
  addEventListener('pagehide',()=>cancelAnimationFrame(raf),{once:true});apply();
}
