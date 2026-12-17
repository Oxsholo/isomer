// The Windows lane: the built site in Microsoft Edge on a Windows machine (ANGLE on Direct3D 11, a real graphics
// card), run from this Mac over ssh. LANE_BROWSER=chrome runs the same lane in Google Chrome instead; Edge is the
// default. Edge turns WebGL shaders into Direct3D ones, which can take tens of seconds to compile, so the lane times
// every shader compile and watches the pages for stalls.
//   npm run windows            (after npm run build; OUT=dir for another build; prints "N passed, 0 failed")
//   Which machine, from the environment (nothing private is written here):
//     LANE_HOST      the Windows machine's ssh host name
//     LANE_SERVE     this Mac's address that machine can reach (the site is served there, on that address only)
//     LANE_LAUNCHER  the Windows path of a launcher that runs a PowerShell command in the signed-in desktop session
//                    with no window (taking -EncodedCommand and -TimeoutSeconds, printing the output)
//     LANE_GPU       what the renderer string must contain on its discrete graphics card (for example RTX)
//     LANE_GPU_INTEGRATED  the same on its built-in graphics (for example Radeon); a laptop visitor has that kind
//   LANE_ADAPTERS=discrete,integrated (the default: both, every run), both in the signed-in desktop session through the
//   hidden launcher, as a visitor's browser runs: discrete as Edge picks (the graphics card); integrated with
//   --force_low_power_gpu (the built-in graphics). A plain ssh session also gets the built-in graphics, but its WebGL
//   contexts are lost at random there (1 to 2 runs in 5 of a minimal page), which no visitor sees. Same budget for both.
//   LANE_ONLY=compile|pages, LANE_STEPS=idle-effects,single-vapour,...  run part of it; LANE_SHADERS=file.json
//   [{ name, vs, fs }] times those programs instead of the build's.
// 1. Every effect's shader program, read from the build, compiled on its own in headless Edge: each must finish in
//    under BUDGET_MS (polling only: nothing ever waits on a compile).
// 2. The site, served from this Mac only on the private network address you pass, in headless Edge: load and stand still; a slow
//    scroll; a fast scroll; down and up twice; /effects/vapour and /effects/sandscript on their own. Each fails if the
//    page went more than GAP_MS without a frame, or stopped answering for more than GAP_MS.
// On the Windows machine (someone works at it): headless only (--headless=new keeps the real graphics card), a fresh
// temporary profile per run, every browser killed by its own pid (55 s watchdog, 70 s outer limit), everything under
// one folder this lane makes in %TEMP% and deletes at the end, nothing installed machine-wide (playwright-core is
// installed into that folder), the user's own Edge never touched, no window ever shown: each run goes through the
// user's hidden desktop launcher (an ssh login alone gets the integrated graphics). The graphics card is checked: the
// renderer must be Direct3D 11 on LANE_GPU, or the lane fails.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const site = join(here, '..', '..');
const repo = join(site, '..', '..');
const OUT = process.env.OUT ?? join(site, 'out');
const need = (k) => process.env[k] || (console.error(`lane: set ${k} (see the top of this file)`), process.exit(2));
const HOST = need('LANE_HOST'), TS_IP = need('LANE_SERVE'), LAUNCHER = need('LANE_LAUNCHER');
const ADAPTERS = (process.env.LANE_ADAPTERS ?? 'discrete,integrated').split(',');
const GPUS = { discrete: need('LANE_GPU'), integrated: ADAPTERS.includes('integrated') ? need('LANE_GPU_INTEGRATED') : '' };
const PORT = Number(process.env.LANE_PORT ?? 8470);
const BUDGET_MS = 1000, GAP_MS = 1000;
// Extra browser flags (none by default).
const FLAGS = process.env.LANE_FLAGS ?? '';
// Which installed browser: edge (the default) or chrome.
const BROWSER = process.env.LANE_BROWSER ?? 'edge';
if (!['edge', 'chrome'].includes(BROWSER)) { console.error('lane: LANE_BROWSER must be edge or chrome'); process.exit(2); }
const req = createRequire(join(repo, 'packages', 'checker', 'web', 'package.json'));
const { chromium } = req('playwright');
const pwVersion = JSON.parse(readFileSync(req.resolve('playwright/package.json'), 'utf8')).version;
const local = mkdtempSync(join(tmpdir(), 'isomer-lane-'));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webp': 'image/webp' };
const handler = (rq, res) => {
  const p = normalize(decodeURIComponent(new URL(rq.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const f = [join(OUT, p), join(OUT, p + '.html'), join(OUT, p, 'index.html')].find((x) => x.startsWith(OUT) && existsSync(x) && statSync(x).isFile());
  if (!f) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f));
};
const ssh = (cmd, timeout = 120000) => execFileSync('ssh', ['-o', 'ConnectTimeout=15', HOST, cmd], { encoding: 'utf8', timeout, maxBuffer: 64 << 20 });
let failed = 0, passed = 0;
let on = '';
// A page step fails on: no result, the watchdog, a page stuck or a gap over GAP_MS, a view failed, the context lost, any
// action that did not happen (a load, a scroll, a wheel, the page not moving), or no effect shown and changing on screen.
const stepBad = (r) => { const s = r?.summary; return !s || !(r.drew?.live > 20) || r.watchdog || r.pageStuckAtEnd || s.longestGapMs > GAP_MS || s.pageUnansweredMaxMs > GAP_MS || r.failedMax > 0 || r.lostContext || (r.actionErrors ?? ['no record of its actions']).length > 0 || !r.drew; };
// A compile fails on: not done, its context lost, over the budget, or not linked.
const compileBad = (r) => r.ms === null || r.lost || r.ms >= BUDGET_MS || r.ok !== true;
const check = (ok, what, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${BROWSER}${on ? ` ${on}` : ''}: ${what}${detail ? `  (${detail})` : ''}`); };
// The lane's own controls: its verdicts on records of a failed shader and of a failed page action must be
// failures, before anything runs on the Windows machine.
{
  const fast = { summary: { longestGapMs: 50, pageUnansweredMaxMs: 0 }, failedMax: 0, drew: { shown: true, moving: 40, live: 300 } };
  const selftest = [
    [compileBad({ name: 'x', ms: 120, ok: false, lost: false, log: 'ERROR: 0:1: syntax error' }), 'a shader that failed to link, compiled in 120 ms'],
    [stepBad({ ...fast, actionErrors: ['scroll 80 x 150: error TypeError'] }), 'a page step whose scroll threw'],
    [stepBad({ ...fast, actionErrors: [], drew: null }), 'a page step with no effect shown by screenshot'],
    [stepBad({ ...fast, actionErrors: undefined }), 'a page step with no record of its actions'],
  ];
  for (const [b, what] of selftest) check(b, `control: the lane fails ${what}`);
}

// 1. Every effect's shader sources, read from the build the way the engine reads them (its mount run against a
// context that records them and stops at the link).
const names = readdirSync(join(OUT, 'fx')).filter((n) => existsSync(join(OUT, 'fx', n, `${n}.js`))).sort();
const lserver = createServer(handler); await new Promise((r) => lserver.listen(0, '127.0.0.1', r));
const b = await chromium.launch();
const pg = await b.newPage();
await pg.goto(`http://127.0.0.1:${lserver.address().port}/404`);
const noGl = [];
const shaders = await pg.evaluate(async (names) => {
  const out = []; out.noGl = [];
  for (const name of names) {
    const mod = await import(`/fx/${name}/${name}.js`);
    const gl = document.createElement('canvas').getContext('webgl2');
    const got = new Map(), types = new Map(), STOP = {};
    const fake = new Proxy(gl, { get: (t, prop) => {
      if (prop === 'createShader') return (type) => { const o = {}; types.set(o, type); return o; };
      if (prop === 'shaderSource') return (sh, src) => got.set(types.get(sh), src);
      if (prop === 'compileShader' || prop === 'attachShader') return () => {};
      if (prop === 'getShaderParameter') return () => true;
      if (prop === 'createProgram') return () => ({});
      if (prop === 'linkProgram') return () => { throw STOP; };
      const v = Reflect.get(t, prop, t); return typeof v === 'function' ? v.bind(t) : v;
    } });
    try { mod.mount({ width: 1, height: 1, getContext: () => fake }); } catch (e) { if (e !== STOP) { if (!types.size) out.push({ name, noGl: true }); continue; } }
    if (!types.size) { out.push({ name, noGl: true }); continue; }
    if (got.has(gl.VERTEX_SHADER) && got.has(gl.FRAGMENT_SHADER)) out.push({ name, vs: got.get(gl.VERTEX_SHADER), fs: got.get(gl.FRAGMENT_SHADER) });
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return out;
}, names);
await b.close(); lserver.close();
for (let i = shaders.length - 1; i >= 0; i--) if (shaders[i].noGl) { noGl.push(shaders[i].name); shaders.splice(i, 1); }
// (LANE_SHADERS=file.json: those programs instead, [{ name, vs, fs }]; LANE_ONLY=compile: no page runs)
if (process.env.LANE_SHADERS) shaders.splice(0, shaders.length, ...JSON.parse(readFileSync(process.env.LANE_SHADERS, 'utf8')));
writeFileSync(join(local, 'shaders.json'), JSON.stringify(shaders));
console.log(`lane: ${shaders.length} shader programs read from ${OUT}`);
if (!process.env.LANE_SHADERS) { const read = new Set(shaders.map((x) => x.name)); const missed = names.filter((n) => !read.has(n) && !noGl.includes(n)); check(missed.length === 0, `every effect in the build gave its shader sources`, missed.length ? `not read: ${missed.join(', ')}` : `${shaders.length} programs; no WebGL of their own: ${noGl.join(', ') || 'none'}`); }

// 2. The folder on the Windows machine, under its %TEMP%.
const remoteTemp = ssh('powershell -NoProfile -Command "[System.IO.Path]::GetTempPath()"').trim().replace(/\\$/, '');
const tag = `isomer-lane-${Date.now().toString(36)}`;
const R = `${remoteTemp}\\${tag}`;
ssh(`powershell -NoProfile -Command "New-Item -ItemType Directory -Force '${R}' | Out-Null"`);
const scpTo = (file) => execFileSync('scp', ['-q', file, `${HOST}:${R.replace(/\\/g, '/')}/`], { timeout: 120000 });
for (const f of ['edge-compile.cjs', 'edge-run.cjs', 'run.ps1']) scpTo(join(here, f));
scpTo(join(local, 'shaders.json'));
writeFileSync(join(local, 'package.json'), JSON.stringify({ name: 'isomer-lane', private: true }));
scpTo(join(local, 'package.json'));
ssh(`cd /d "${R}" && npm install --no-audit --no-fund --silent playwright-core@${pwVersion}`, 300000);
// Each run goes through the user's own hidden desktop launcher (LANE_LAUNCHER: wscript, window
// style 0, no console ever shown): an ssh login's browser gets the integrated graphics, or with
// --force_high_performance_gpu a context on the real card that is lost at once. The desktop session has the real card.
// (Asynchronous: this process also serves the site to that browser, so it must not block while it waits.)
const ADAPTER_FLAGS = { discrete: [], integrated: ['--force_low_power_gpu'] };
const run = (script, args, adapter) => {
  const flags = [...FLAGS.split(' ').filter(Boolean), ...ADAPTER_FLAGS[adapter]].join(' ');
  const all = [...args, '--browser', BROWSER, ...(flags ? ['--flags', flags] : [])];
  const cmd = `& '${R}\\run.ps1' -Script ${script} -NodeArgs @(${all.map((a) => `'${a}'`).join(',')})`;
  const enc = Buffer.from(cmd, 'utf16le').toString('base64');
  const remote = `powershell -NoProfile -File ${LAUNCHER} -EncodedCommand ${enc} -TimeoutSeconds 100`;
  return new Promise((ok) => execFile('ssh', ['-o', 'ConnectTimeout=15', HOST, remote], { encoding: 'utf8', timeout: 130000, maxBuffer: 64 << 20 }, (e, out, err) => ok(`${out ?? ''}${err ?? ''}${e ? `\n(ssh: ${String(e.message).slice(0, 200)})` : ''}`)));
};
const fetch = (name) => { try { return JSON.parse(ssh(`type "${R}\\${name}"`)); } catch { return null; } };

let server;
try {
for (const adapter of ADAPTERS) {
  // Compiles, a batch per browser.
  on = adapter;
  const rows = [];
  let from = 0, renderer = null;
  for (let batch = 0; from !== null && batch < 40 && process.env.LANE_ONLY !== 'pages'; batch++) {
    const log = await run('edge-compile.cjs', ['--shaders', 'shaders.json', '--out', `compile-${adapter}-${batch}.json`, '--from', String(from), '--give-up', '10000'], adapter);
    if (/WATCHDOG|LEFTOVER/.test(log)) console.log(log.trim());
    const r = fetch(`compile-${adapter}-${batch}.json`);
    if (!r) { console.log(`lane: compile batch ${batch} wrote nothing`); break; }
    renderer = renderer ?? r.renderer;
    rows.push(...r.rows);
    from = r.next;
  }
  const rname = renderer?.renderer ?? '';
  check(/Direct3D11/.test(rname) && rname.includes(GPUS[adapter]), `the ${adapter === 'integrated' ? 'built-in graphics' : 'graphics card'}: ANGLE on Direct3D 11, ${GPUS[adapter]}`, rname || 'no renderer');
  check(!!renderer?.parallel, 'the parallel-compile extension is there', String(renderer?.parallel));
  // (and every program linked: a link error is a failed shader, however fast)
  const unlinked = rows.filter((r) => r.ms !== null && !r.lost && r.ok !== true);
  check(unlinked.length === 0, 'every shader program links', unlinked.length ? unlinked.slice(0, 5).map((r) => `${r.name}: ${String(r.log ?? 'no status').slice(0, 80)}`).join('; ') : `${rows.length} programs`);
  const lost = rows.filter((r) => r.lost);
  check(lost.length === 0, 'no WebGL context lost while compiling', lost.length ? lost.map((r) => r.name).slice(0, 5).join(', ') : `${rows.length} programs`);
  // (a program whose context was lost has no compile time: it counts as over the budget, never as fast)
  const slow = rows.filter(compileBad);
  const worst = [...rows].sort((a, b) => (b.ms ?? 1e9) - (a.ms ?? 1e9)).slice(0, 5).map((r) => `${r.name} ${r.ms === null ? `not done in ${r.notDoneAfterMs / 1000} s` : r.ms + ' ms'}`);
  check(rows.length === shaders.length && slow.length === 0, `every shader program compiles in under ${BUDGET_MS} ms on Direct3D 11, one at a time`, `${rows.length} of ${shaders.length} timed; slowest: ${worst.join(', ')}`);
  writeFileSync(join(local, `compile-times-${adapter}.json`), JSON.stringify({ renderer, rows }, null, 1));

  // The site, served on the private network address only (LANE_SERVE).
  if (process.env.LANE_ONLY === 'compile') continue;
  if (!server) { server = createServer(handler); await new Promise((ok, no) => { server.once('error', no); server.listen(PORT, TS_IP, ok); }); }
  const base = `http://${TS_IP}:${PORT}`;
  for (const [step, path, what] of [['idle', '/effects', 'load and stand still 15 s'], ['slow', '/effects', 'a slow scroll to the bottom'], ['fast', '/effects', 'a fast scroll to the bottom'], ['updown', '/effects', 'down and up, twice'], ['wheel', '/effects', '40 wheel steps of 180 px, 100 ms apart, 1.5 s in'], ['hover', '/effects', 'a card played: time to motion, cold and warm'], ['single', '/effects/vapour', '/effects/vapour on its own'], ['single', '/effects/sandscript', '/effects/sandscript on its own']]) {
    const out = `run-${adapter}-${step}-${path.split('/').pop()}.json`;
    if (process.env.LANE_STEPS && !process.env.LANE_STEPS.split(',').includes(`${step}-${path.split('/').pop()}`)) continue;
    const log = await run('edge-run.cjs', ['--url', base + path, '--step', step, '--out', out], adapter);
    const r = fetch(out);
    const s = r?.summary;
    const bad = stepBad(r);
    check(!bad, `${what}: no frame missing for more than ${GAP_MS / 1000} s, and the effects drew`, s ? `longest gap ${s.longestGapMs} ms, page unanswered at most ${s.pageUnansweredMaxMs} ms, ${s.frames} frames${r.pageStuckAtEnd ? ', page stuck at the end' : ''}${r.watchdog ? ', watchdog' : ''}, live views at most ${r.liveViewsMax}, views drawn at most ${r.readyMax}${r.failedMax ? `, ${r.failedMax} failed` : ''}${r.lostContext ? ', WebGL context lost' : ''}${r.drew ? `, ${r.drew.what.split('"')[1] ?? 'browser frame'} shown ${r.drew.shown}, its live layer ${r.drew.live} sampled pixels of the picture, ${r.drew.moving} changed in 0.6 s` : ''}${r.hover ? `, time to motion ${r.hover.cold} ms cold, ${r.hover.warm} ms warm` : ''}${r.hoverPhases?.length ? ` (pointer to shown, then shown to seen: ${r.hoverPhases.map((h) => `${h.toLive} + ${h.liveToSeen} ms${process.env.LANE_HOVER_DETAIL ? ` [programs issued before the pointer came ${h.early}; page made ${h.frame}, compile issued ${h.issued}, mounted ${h.mounted}, ready ${h.ready}; ${h.res?.join(' ')}]` : ''}`).join(', ')})` : ''}${r.actionErrors?.length ? `; actions failed: ${r.actionErrors.join('; ')}` : ''}` : `no result (${log.trim().split('\n').slice(-2).join(' | ')})`);
    writeFileSync(join(local, out), JSON.stringify(r, null, 1));
  }
}
} catch (e) {
  if (!e.compileOnly) throw e;
} finally {
  server?.close();
  try { ssh(`powershell -NoProfile -Command "Remove-Item -Recurse -Force '${R}'"`, 120000); } catch (e) { console.log(`lane: could not remove ${R}: ${String(e).slice(0, 200)}`); }
}
console.log(`lane results kept in ${local}`);
console.log(`${passed} passed, ${failed} failed (${BROWSER === 'chrome' ? 'Google Chrome' : 'Microsoft Edge'})`);
process.exitCode = failed ? 1 : 0;
