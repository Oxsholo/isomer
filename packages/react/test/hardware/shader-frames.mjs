// Compare Vapour's optimised shader with the original at fixed times and every fixture variant.
// OLD_VAPOUR names the original generated vapour.glsl.js saved from the base commit.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { serve,launch,OUT,REPO } from './lib.mjs';
const { PNG } = createRequire(REPO+'/package.json')('pngjs');
if (!process.env.OLD_VAPOUR) throw new Error('Set OLD_VAPOUR to the base generated shader module');
const old = readFileSync(process.env.OLD_VAPOUR,'utf8');
const current = readFileSync(REPO+'/effects/vapour/web/vapour.glsl.js','utf8');
let selected = old;
const runtime = readFileSync(REPO+'/effects/vapour/web/vapour.js','utf8').replace("'./vapour.glsl.js'", "'/selected.mjs'");
const pageHtml = `<style>body{margin:0;background:#000}</style><canvas width=800 height=500 id=c></canvas><script type=module>
import {mount,loadImage} from '/runtime.mjs';const r=mount(document.querySelector('canvas'),{preserveDrawingBuffer:true,dpr:()=>1});r.image(await loadImage('/effects/vapour/vapour-atlas.png'));window.render=(t,k)=>{r(t,k);return c.toDataURL()};window.ready=true;</script>`;
const pages = {'/frame.html':pageHtml,'/runtime.mjs':runtime};
Object.defineProperty(pages,'/selected.mjs',{get:()=>selected});
const srv=await serve(pages);const results={};
const fixture=JSON.parse(readFileSync(REPO+'/effects/vapour/fixture.json'));
const cases=[{name:'base',knobs:{}},...fixture.variants];
try {for(const b of ['chromium','webkit']){
 const br=await launch(b);const ctx=await br.newContext({viewport:{width:800,height:500},deviceScaleFactor:1});
 try { const page=await ctx.newPage();const frames=[];
  for(const source of [old,current]) { selected=source;await page.goto(srv.base+'/frame.html');await page.waitForFunction(()=>window.ready);const row=[];
   for(const v of cases) for(const t of [0,2,5,10]) {
    const data=await page.evaluate(([t,k])=>window.render(t,k),[t,v.knobs]);row.push({name:v.name,t,png:Buffer.from(data.split(',')[1],'base64')});
   } frames.push(row);
  }
  results[b]=frames[0].map((a,i)=>{const x=PNG.sync.read(a.png),y=PNG.sync.read(frames[1][i].png);let max=0,sum=0;for(let k=0;k<x.data.length;k++){const d=Math.abs(x.data[k]-y.data[k]);max=Math.max(max,d);sum+=d;}return {variant:a.name,t:a.t,max,mean:sum/x.data.length};});
  mkdirSync(OUT+'/vapour-frames/'+b,{recursive:true});
  for(let i=0;i<frames[0].length;i++){const f=frames[0][i];for(let j=0;j<2;j++)writeFileSync(`${OUT}/vapour-frames/${b}/${f.name}-${f.t}-${j?'after':'before'}.png`,frames[j][i].png);}
 } finally {await ctx.close();await br.close();}
}} finally {await srv.close();}
writeFileSync(OUT+'/vapour-frames.json',JSON.stringify(results,null,2));
console.log(results);
if(Object.values(results).flat().some(r=>r.max>2))process.exitCode=1;
