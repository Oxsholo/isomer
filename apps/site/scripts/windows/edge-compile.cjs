// Windows lane, on the Windows machine: every effect's shader program compiled on its own in headless Edge (ANGLE on Direct3D 11),
// with KHR_parallel_shader_compile, polling only (nothing ever waits on a compile), and timed. Copied to and run from
// a temporary folder by scripts/windows/lane.mjs; never touches the user's own Edge.
//   node edge-compile.cjs --shaders shaders.json --out result.json [--from N] [--budget 1000] [--give-up 10000]
// A browser lives at most 55 s (watchdog); it is killed by its own pid. A program not done after --give-up ms is
// recorded as such and its browser is ended (a compile cannot be cancelled), so the caller starts the next batch from
// the following program.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const SHADERS = JSON.parse(fs.readFileSync(opt('shaders'), 'utf8'));
const OUT = opt('out'), FROM = Number(opt('from', 0)), GIVE_UP = Number(opt('give-up', 10000));
const FLAGS = (opt('flags', '') || '').split(' ').filter(Boolean);
const DIR = __dirname;
const PROFILE = path.join(DIR, 'profiles', 'compile-' + Date.now()); fs.mkdirSync(PROFILE, { recursive: true });
// --browser edge (the default) or chrome: the installed browser, always headless with its own fresh profile here.
const EDGE = { edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', chrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' }[opt('browser', 'edge')];
if (!EDGE) { console.error('--browser must be edge or chrome'); process.exit(2); }
const t0 = Date.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const result = { from: FROM, rows: [], renderer: null, next: null };
let child, killed = false;
const save = () => fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
const end = (code) => {
  if (!killed && child) { killed = true; try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); } catch {} }
  save(); setTimeout(() => process.exit(code), 500);
};
setTimeout(() => { result.watchdog = true; end(3); }, 55000);
(async () => {
  child = spawn(EDGE, ['--headless=new', `--user-data-dir=${PROFILE}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', ...FLAGS, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  result.browserPid = child.pid;
  // the wrapper (run.ps1) stops this id, and only this id, if it outlives the script
  fs.writeFileSync(path.join(__dirname, 'browser.pid'), String(child.pid));
  let port;
  for (let i = 0; i < 150 && !port; i++) { try { port = fs.readFileSync(path.join(PROFILE, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch { await sleep(100); } }
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 15000 });
  const page = browser.contexts()[0].pages()[0];
  await page.setContent('<canvas id=c width=64 height=64></canvas>');
  result.renderer = await page.evaluate(() => {
    const gl = document.getElementById('c').getContext('webgl2');
    window.__gl = gl; window.__ext = gl.getExtension('KHR_parallel_shader_compile');
    const d = gl.getExtension('WEBGL_debug_renderer_info');
    return { renderer: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : null, parallel: !!window.__ext };
  });
  for (let i = FROM; i < SHADERS.length; i++) {
    const s = SHADERS[i];
    await page.evaluate(({ vs, fs }) => {
      const gl = window.__gl;
      const mk = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return sh; };
      const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      window.__p = { p, start: performance.now(), ms: null, ok: null };
      const poll = () => { if (gl.getProgramParameter(p, 0x91B1)) { window.__p.ms = performance.now() - window.__p.start; window.__p.ok = gl.getProgramParameter(p, gl.LINK_STATUS); window.__p.lost = gl.isContextLost(); window.__p.log = (gl.getProgramInfoLog(p) || '').slice(0, 300); } else setTimeout(poll, 5); };
      poll();
    }, s);
    const tStart = Date.now();
    let r = null;
    while (Date.now() - tStart < GIVE_UP) {
      r = await Promise.race([page.evaluate(() => ({ ms: window.__p.ms, ok: window.__p.ok, lost: window.__p.lost, log: window.__p.log })), sleep(2000).then(() => null)]);
      if (r && r.ms !== null) break;
      await sleep(20);
    }
    if (r && r.ms !== null) result.rows.push({ name: s.name, ms: Math.round(r.ms), ok: r.ok, lost: r.lost, log: r.log || undefined, fragChars: s.fs.length });
    else { result.rows.push({ name: s.name, ms: null, notDoneAfterMs: GIVE_UP, fragChars: s.fs.length }); result.next = i + 1; save(); end(0); return; }
    save();
    if (Date.now() - t0 > 45000) { result.next = i + 1; end(0); return; }
  }
  result.next = null;
  end(0);
})().catch((e) => { result.error = String(e.stack || e); end(1); });
