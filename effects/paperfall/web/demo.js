// A restrained order confirmation. Replay is a new event; the attract loop ends on real input.
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
*{box-sizing:border-box}body{font:15px/1.6 'Mona Sans',sans-serif;color:#F3F1EC;-webkit-font-smoothing:antialiased;word-spacing:.05em}
.pf-screen{position:fixed;inset:0;overflow:auto;display:grid;place-items:center;background:#0A0A0B;padding:32px 24px}.pf-order{width:min(100%,360px)}.pf-header{display:flex;align-items:center;justify-content:space-between;font-size:13px;color:#6F6C67}.pf-brand{font-weight:600;font-size:18px;color:#F3F1EC;letter-spacing:-.03em}
.pf-celebration{height:230px;position:relative;display:grid;place-items:center}.pf-celebration canvas{position:absolute;inset:0;width:100%;height:100%;background:transparent!important;pointer-events:none}.pf-check{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:#29221C;box-shadow:inset 0 1px #D9AD7C22;color:#D9AD7C;margin-top:36px}.pf-check svg{width:27px;height:27px}
.pf-order h1{margin:0 0 12px;font-size:36px;font-weight:550;line-height:1.05;letter-spacing:-.045em}.pf-lede{margin:0;color:#A6A29B;font-size:14px;max-width:300px}.pf-receipt{margin:28px 0 24px;background:#141314;border-radius:20px;padding:20px;box-shadow:inset 0 1px #ffffff08}.pf-item{display:flex;gap:16px;align-items:center}.pf-cup{width:62px;height:72px;border-radius:10px;background:#211D19;display:grid;place-items:center;color:#C6AD91}.pf-item p{margin:0;font-size:14px}.pf-item small{display:block;color:#83786E;font-size:12px}.pf-detail{display:flex;justify-content:space-between;border-top:1px solid #ffffff0e;margin-top:20px;padding-top:16px;font-size:13px;color:#A6A29B}.pf-detail strong{font-weight:450;color:#E3D6C5}.pf-bottom{display:flex;justify-content:space-between;align-items:center;gap:16px}.pf-shipping{font-size:12px;color:#6F6C67;margin:0}.pf-replay{border:0;border-radius:10px;background:#24201D;color:#E8D7C2;padding:11px 20px;font:inherit;font-size:13px;cursor:pointer;word-spacing:.1em}.pf-replay:focus-visible{outline:2px solid #CF8659;outline-offset:4px}
`;
export default async function demo({canvas,render,knobs,t}) {
  const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
  const screen=document.createElement('main');screen.className='pf-screen';
  screen.innerHTML=`<article class="pf-order"><header class="pf-header"><span class="pf-brand">Studio North</span><span>Order 1048</span></header><div class="pf-celebration"><div class="pf-check"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12 4 4L19 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div><h1>You're all set</h1><p class="pf-lede">Good things take a little care.<br>We'll let you know when yours is on its way.</p><div class="pf-receipt"><div class="pf-item"><div class="pf-cup"><svg viewBox="0 0 60 60" width="50" height="50" aria-hidden="true"><path d="M15 19h27l-3 27q-10 5-21 0z" fill="#B69B7A"/><ellipse cx="28.5" cy="19" rx="13.5" ry="4" fill="#D7C3A6"/><ellipse cx="28.5" cy="19" rx="11" ry="2.5" fill="#5A4939"/><path d="M42 23c15-2 13 19-2 17" fill="none" stroke="#B69B7A" stroke-width="4"/></svg></div><p>The everyday cup<small>Sand · Hand thrown · Qty 1</small></p></div><div class="pf-detail"><span>Paid, with thanks</span><strong>$38.00</strong></div></div><div class="pf-bottom"><p class="pf-shipping">A receipt is in your inbox.</p><button type="button" class="pf-replay">Replay</button></div></article>`;
  document.body.append(screen);const host=screen.querySelector('.pf-celebration');host.append(canvas);
  canvas.style.cssText='width:100%;height:100%;background:transparent';
  const fit=()=>{const d=devicePixelRatio||1,r=host.getBoundingClientRect();canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d)};fit();
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const duration=Math.min(6,Math.max(2,knobs.duration??3.6));
  let raf=0,start=performance.now(),shown=t??0,attract=0,interacted=false;
  const draw=time=>{shown=time;render(time,knobs)};
  const frame=now=>{raf=0;draw(Math.min((now-start)/1000,duration));if(shown<duration&&!reduce.matches)raf=requestAnimationFrame(frame)};
  const play=()=>{cancelAnimationFrame(raf);raf=0;start=performance.now();draw(reduce.matches?6:0);if(!reduce.matches)raf=requestAnimationFrame(frame)};
  const stopAttract=e=>{if(e.isTrusted){interacted=true;clearTimeout(attract)}};
  screen.addEventListener('pointerdown',stopAttract,{capture:true});screen.addEventListener('keydown',stopAttract,{capture:true});
  screen.querySelector('button').addEventListener('click',e=>{if(t!==null)return;stopAttract(e);play()});
  const repeat=()=>{if(interacted||reduce.matches||t!==null)return;play();attract=setTimeout(repeat,duration*1000+1600)};
  reduce.addEventListener('change',()=>{if(t!==null)return;cancelAnimationFrame(raf);raf=0;clearTimeout(attract);draw(6);if(!reduce.matches&&!interacted)attract=setTimeout(repeat,800)});
  addEventListener('resize',()=>{fit();draw(shown)});
  addEventListener('pagehide',()=>{cancelAnimationFrame(raf);clearTimeout(attract);render.dispose()},{once:true});
  if(t!==null)draw(t);else if(reduce.matches)draw(6);else repeat();
  await document.fonts.ready;document.title='ready';
}
