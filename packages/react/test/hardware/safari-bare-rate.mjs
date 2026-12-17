// By hand, the Safari app itself (no automation): the bare page of bare-rate.mjs, full window, for 100 s, frames a
// second in each 5-second window. A local server serves the page and receives the result; Safari opens it in a tab.
//   node packages/react/test/hardware/safari-bare-rate.mjs /abs/result.json
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const PAGE = `<!doctype html><title>rate</title><style>html,body{margin:0;background:#000;overflow:hidden}canvas{position:fixed;inset:0;width:100vw;height:100vh;display:block}</style>
<canvas id=c></canvas><script>
const c = document.getElementById('c'); c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio;
const gl = c.getContext('webgl2');
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
const p = gl.createProgram();
gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\\nvoid main(){vec2 v=vec2(float(gl_VertexID%2),float(gl_VertexID/2))*4.-1.;gl_Position=vec4(v,0.,1.);}'));
gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float;uniform float t;out vec4 o;void main(){vec2 q=gl_FragCoord.xy/400.;o=vec4(.5+.5*sin(q.x+t),.5+.5*sin(q.y+t*1.3),.5+.5*sin(q.x+q.y+t*.7),1.);}'));
gl.linkProgram(p); gl.useProgram(p); const u = gl.getUniformLocation(p, 't');
const windows = []; let n = 0, w0 = performance.now(); const t0 = w0;
const f = (now) => { gl.viewport(0, 0, c.width, c.height); gl.uniform1f(u, now / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); n++;
  if (now - w0 >= 5000) { windows.push([Math.round((now - t0) / 1000), +(n * 1000 / (now - w0)).toFixed(1)]); n = 0; w0 = now; }
  if (now - t0 < 100000) requestAnimationFrame(f); else fetch('/done', { method: 'POST', body: JSON.stringify({ windows, size: [c.width, c.height], ua: navigator.userAgent }) }).then(() => location.replace('/finished')); };
requestAnimationFrame(f);
</script>`;
let done;
const finished = new Promise((r) => { done = r; });
const server = createServer((req, res) => {
  if (req.url === '/done') { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { res.end(''); done(JSON.parse(b)); }); return; }
  res.writeHead(200, { 'content-type': 'text/html' }); res.end(req.url === '/finished' ? '<!doctype html><title>measured</title><p>measured' : PAGE);
});
server.listen(0, '127.0.0.1', () => execFileSync('open', ['-a', 'Safari', `http://127.0.0.1:${server.address().port}/`]));
const r = await Promise.race([finished, new Promise((_, no) => setTimeout(() => no(new Error('no result in 150 s')), 150000))]);
console.log(JSON.stringify(r));
writeFileSync(process.argv[2], JSON.stringify(r, null, 1));
server.closeAllConnections?.(); server.close();
