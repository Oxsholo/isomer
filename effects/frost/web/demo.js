// Hand-written weather demo. One shot; Replay restarts it. Reduced motion draws the finished window.
// Mona Sans is shared under ../../_shared/fonts/MonaSans-OFL.txt.
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
.fr-stage{position:fixed;inset:0;box-sizing:border-box;padding:48px 24px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Mona Sans',sans-serif;color:#f3f1ec;word-spacing:.05em;-webkit-font-smoothing:antialiased}
.fr-location{text-align:center;margin-bottom:30px;text-shadow:0 2px 18px #000;position:relative;isolation:isolate}.fr-location:before{content:"";position:absolute;inset:-26px -75px;z-index:-1;background:radial-gradient(ellipse,#070d14d9 20%,#070d1470 55%,transparent 72%)}.fr-location p{margin:0;font-size:15px;color:#c0d1db}.fr-location h1{font-size:30px;letter-spacing:-.035em;font-weight:540;margin:8px 0 18px}.fr-temp{font-size:88px;line-height:1;font-weight:300;letter-spacing:-.06em}.fr-location .fr-condition{margin-top:12px;color:#c8d5de;font-size:14px}
.fr-card{box-sizing:border-box;width:min(352px,100%);padding:24px;border-radius:22px;background:#0a1119ed;box-shadow:0 24px 70px #0005,inset 0 1px #b9dfff14}.fr-heading{display:flex;align-items:center;gap:10px;color:var(--accent);font-size:12px}.fr-heading svg{width:20px;height:20px}.fr-card h2{font-size:25px;font-weight:560;letter-spacing:-.025em;line-height:1.12;margin:19px 0 12px}.fr-card p{font-size:14px;line-height:1.6;color:#acbecb;margin:0}.fr-hours{display:flex;justify-content:space-between;gap:16px;padding-top:20px;margin:20px 0 0;border-top:1px solid #cce7ff12}.fr-hours dt{color:#8b9daa;font-size:11px}.fr-hours dd{font-size:18px;margin:6px 0 0}.fr-replay{margin-top:28px;border:0;background:#0a1119d9;border-radius:99px;padding:10px 18px;color:#d2dfe8;font:inherit;font-size:13px;word-spacing:.1em;cursor:pointer}.fr-replay:hover{background:#172331}.fr-replay:focus-visible{outline:2px solid var(--accent);outline-offset:4px}
.fr-light .fr-location{text-shadow:none;color:#27333c}.fr-light .fr-location:before{background:radial-gradient(ellipse,#e5e9ece6 20%,#e5e9ec80 55%,transparent 72%)}.fr-light .fr-location p{color:#4c606f}.fr-light .fr-card{background:#e8edf0f2;color:#27333c}.fr-light .fr-card p,.fr-light .fr-hours dt{color:#4c606f}.fr-light .fr-heading{color:#425e71}.fr-light .fr-hours{border-color:#27333c20}
@media(max-height:620px){.fr-stage{padding:24px}.fr-location{margin-bottom:20px}.fr-location h1{margin-bottom:10px}.fr-temp{font-size:64px}.fr-card{padding:20px}.fr-replay{margin-top:18px}}
`;
const SCREEN = `<header class="fr-location"><p>Weather</p><h1>Oslo</h1><div class="fr-temp">−4°</div><p class="fr-condition">Clear tonight · Feels like −8°</p></header>
<article class="fr-card"><div class="fr-heading"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M8 4l4 3 4-3M8 20l4-3 4 3M3 12l4-1-1-4M21 12l-4 1 1 4M3 12l4 1-1 4M21 12l-4-1 1-4"/></svg><span>Tonight, 22:00 to 08:00</span></div>
<h2>Freeze warning<br>tonight</h2><p>Temperatures are falling below zero. Bring plants inside and take care on untreated paths.</p>
<dl class="fr-hours"><div><dt>22:00</dt><dd>−2°</dd></div><div><dt>02:00</dt><dd>−5°</dd></div><div><dt>06:00</dt><dd>−6°</dd></div></dl></article>
<button class="fr-replay" type="button">Replay frost</button>`;
export default async function demo({canvas,render,knobs,t}) {
  const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
  const stage=document.createElement('main');stage.className='fr-stage';stage.innerHTML=SCREEN;document.body.append(stage);
  const accent=knobs.accent??'#9FD8FF';stage.style.setProperty('--accent',accent);
  const rgb=[1,3,5].map(i=>parseInt(accent.slice(i,i+2),16)/255);
  stage.classList.toggle('fr-light',Math.max(...rgb)-Math.min(...rgb)<.12 && rgb.reduce((a,b)=>a+b)/3>.8);
  const duration=Math.max(.1,knobs.growth??12), button=stage.querySelector('button');
  const fit=()=>{const dpr=devicePixelRatio||1;canvas.width=Math.round(innerWidth*dpr);canvas.height=Math.round(innerHeight*dpr);};
  await document.fonts.ready;
  if(t!==null){const draw=()=>{fit();render(t,knobs);};draw();addEventListener('resize',draw);button.hidden=true;document.title='ready';return;}
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let start=performance.now(),raf=0,current=0;
  const frame=now=>{raf=0;current=Math.min(duration,(now-start)/1000);render(current,knobs);if(current<duration)raf=requestAnimationFrame(frame);};
  const replay=()=>{cancelAnimationFrame(raf);raf=0;start=performance.now();current=reduce.matches?duration:0;render(current,knobs);if(!reduce.matches)raf=requestAnimationFrame(frame);};
  button.addEventListener('click',replay);
  reduce.addEventListener('change',()=>{cancelAnimationFrame(raf);raf=0;current=duration;render(current,knobs);});
  addEventListener('resize',()=>{fit();render(current,knobs);});addEventListener('pagehide',()=>cancelAnimationFrame(raf));fit();replay();
}
