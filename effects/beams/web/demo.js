// Concert ticket, with stage light behind the event. Mona Sans uses the shared OFL font.
const CSS = `
@font-face{font-family:'Mona Sans';src:url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:block}
body{background:#070708!important}.bm-stage{position:fixed;inset:0;box-sizing:border-box;padding:32px;display:flex;flex-direction:column;color:#f3f1ec;font-family:'Mona Sans',sans-serif;word-spacing:.05em;-webkit-font-smoothing:antialiased;background:linear-gradient(180deg,#07070818 0%,transparent 28%,#07070855 50%,#070708ed 78%)}
.bm-nav{display:flex;justify-content:space-between;align-items:center;font-size:13px}.bm-brand{font-size:18px;letter-spacing:-.035em;font-weight:560}.bm-ticket{width:min(480px,100%);margin:auto auto 0;padding-top:150px}.bm-kicker{font-size:13px;color:#c4b4a8;margin:0 0 12px}.bm-title{font-weight:570;font-stretch:114%;font-size:clamp(45px,8vw,76px);line-height:.98;letter-spacing:-.045em;margin:0 0 16px}.bm-artist{font-size:17px;margin:0;color:#bcb5ac}.bm-info{display:flex;justify-content:space-between;gap:20px;padding:28px 0;margin-top:26px;border-top:1px solid #f3f1ec26}.bm-info p{margin:0;line-height:1.6;font-size:13px;color:#a6a29b}.bm-info strong{display:block;font-size:15px;color:#f3f1ec;font-weight:520}.bm-admit{display:flex;align-items:center;justify-content:space-between;gap:24px;padding-top:22px;border-top:1px dashed #f3f1ec33}.bm-admit p{font-size:12px;color:#a6a29b;margin:0;line-height:1.8}.bm-admit strong{font-size:15px;font-weight:520;color:#f3f1ec}.bm-code{width:104px;height:28px;color:#c7b8aa}.bm-light{color:#20272d;background:linear-gradient(180deg,#e1e5e824,transparent 28%,#dfe4e888 50%,#dfe4e8f7 78%)}.bm-light .bm-kicker,.bm-light .bm-artist,.bm-light .bm-info p,.bm-light .bm-admit p{color:#49555e}.bm-light strong,.bm-light .bm-code{color:#20272d}.bm-light .bm-info,.bm-light .bm-admit{border-color:#20272d40}
@media(min-width:700px){.bm-stage{padding:36px 48px}.bm-ticket{margin:auto 0 0;max-width:500px}}@media(max-height:620px){.bm-stage{padding:22px 26px}.bm-ticket{padding-top:65px}.bm-title{font-size:44px}.bm-info{margin-top:20px;padding:18px 0}.bm-admit{padding-top:16px}}
`;
const SCREEN = `<header class="bm-nav"><span class="bm-brand">Nightfall</span><span>Your ticket · 0148</span></header><article class="bm-ticket" aria-label="Concert ticket"><p class="bm-kicker">Friday, 20 November</p><h1 class="bm-title">Doors 7pm</h1><p class="bm-artist">Nils Frahm · Live at the Roundhouse</p><div class="bm-info"><p>General admission<strong>Standing · Main floor</strong></p><p>Chalk Farm Road<strong>London, NW1</strong></p></div><footer class="bm-admit"><p><strong>Admit one</strong><br>Keep this ticket for entry</p><svg class="bm-code" viewBox="0 0 104 28" fill="currentColor" aria-label="Ticket marker"><path d="M0 0h3v28H0zm6 0h1v28H6zm4 0h4v28h-4zm7 0h2v28h-2zm5 0h1v28h-1zm5 0h3v28h-3zm6 0h5v28h-5zm8 0h1v28h-1zm4 0h2v28h-2zm6 0h4v28h-4zm7 0h1v28h-1zm5 0h3v28h-3zm6 0h1v28h-1zm4 0h5v28h-5zm8 0h2v28h-2zm5 0h4v28h-4zm7 0h1v28h-1zm4 0h3v28h-3zm6 0h1v28h-1z"/></svg></footer></article>`;
export default async function demo({canvas, render, knobs, t}) {
  const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
  const stage=document.createElement('main');stage.className='bm-stage';stage.innerHTML=SCREEN;document.body.append(stage);
  const hex=(knobs.accent??'#FF7A3D').replace('#','');
  const [r,g,b]=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  stage.classList.toggle('bm-light',b-r>.06&&r*.2126+g*.7152+b*.0722>.7);
  const fit=()=>{const dpr=devicePixelRatio||1;canvas.width=Math.round(innerWidth*dpr);canvas.height=Math.round(innerHeight*dpr);};
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let raf=0;const start=performance.now();
  const frame=now=>{render((now-start)/1000,knobs);raf=requestAnimationFrame(frame);};
  const apply=()=>{cancelAnimationFrame(raf);fit();if(t!==null||reduce.matches){render(t??4,knobs);}else{frame(performance.now());}};
  reduce.addEventListener('change',apply);addEventListener('resize',apply);addEventListener('pagehide',()=>cancelAnimationFrame(raf));
  apply();await document.fonts.ready;document.title='ready';
}
