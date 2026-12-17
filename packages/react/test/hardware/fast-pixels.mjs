// Pixel regression for fast scrolling. Scan every recorded frame once effects have shown for three frames.
// Pass the named *-fast_*.webm clips from surfaces.mjs, not the recorder's duplicate hash-named files.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { OUT } from './lib.mjs';
const result=[];
for(const file of process.argv.slice(2)){
 const decoded=spawnSync('ffmpeg',['-v','error','-i',file,'-vf','scale=160:140','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:256*1024*1024});
 if(decoded.status)throw new Error(decoded.stderr.toString());
 const bytes=decoded.stdout, stride=160*140*3, count=Math.floor(bytes.length/stride);let ready=0,armed=false;const blanks=[];
 for(let f=0;f<count;f++){let magenta=0,white=0;for(let p=f*stride;p<(f+1)*stride;p+=3){if(bytes[p]>230&&bytes[p+1]<40&&bytes[p+2]>230)magenta++;else if(bytes[p]>245&&bytes[p+1]>245&&bytes[p+2]>245)white++;}
  const share=magenta/(160*140), blankPage=(magenta+white)/(160*140);
  // armed once effects show (under half of the frame is the page colour) for three frames: the page's own load
  // (white, then bare magenta before any canvas exists) is not a blank effect
  if(!armed){ready=blankPage<.5?ready+1:0;if(ready>=3)armed=true;}
  else if(share>.9)blanks.push({frame:f,seconds:f/25,share});
 }
 result.push({file:basename(file),frames:count,blanks});
}
writeFileSync(OUT+'/fast-pixels.json',JSON.stringify(result,null,2));console.log(result.map(r=>({file:r.file,frames:r.frames,blankFrames:r.blanks.length})));
if(result.some(r=>!r.frames||r.blanks.length))process.exitCode=1;
