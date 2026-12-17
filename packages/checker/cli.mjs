#!/usr/bin/env node
// isomer check: capture web + iOS frames, score each pair, and report.
//
// Records (effects/<name>/parity.json and PARITY.md, and the run manifest parity-run.json) come only from a full
// fresh run, which is the one method, defined here and the same for every effect:
//   node cli.mjs --all      every catalog effect, from the current commit on a clean tree: the capture folders are
//                           emptied, the simulator app is built from the current files (a failed build stops the
//                           run), web frames come from visible Chromium on this Mac's graphics card, iPhone frames
//                           from this Mac's simulator, every fixture time and wrong-knob control, then the live
//                           checks. The manifest is written last. See lib/proof.mjs for when the records count.
//
// Everything else is for debugging and never writes or updates a record or the manifest. It writes its report and
// frames under out/check/<effect>/ instead:
//   node cli.mjs <effect> [--ios-host <ssh host>] [--skip-ios] [--only-ios-from <dir>] [--times 0,1,4]
//                         [--variant name|all] [--fixture <path>] [--keep] [--local-ios] [--web-gpu chromium|webkit]
//                         [--live | --frozen-only]
//   node cli.mjs <effect> --status   what may be shown for the effect now (lib/proof.mjs)
// iOS frames come from this Mac's simulator with --local-ios, or from another Mac over ssh: --ios-host <host> (or
// ISOMER_IOS_HOST). There the repo is copied to ISOMER_IOS_DIR (default isomer-check, under the remote home folder).
// Exit 0 PASS, 1 FAIL, 2 error.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync, mkdtempSync, copyFileSync, existsSync, writeFileSync, rmSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { loadFixture, variantKnobs, selectVariants, framePlan, webName, iosName } from './lib/fixture.mjs';
import { toFrame, aggregate, renderMarkdown, renderTable, motionLine, PASS_LINE } from './lib/aggregate.mjs';
import { runLive } from './live/runner.mjs';
import { withLive, liveMarkdown, appendLive } from './live/report.mjs';
import { trackFile, compareMotion, compareFrame } from './score/motion.mjs';
import { MANIFEST, differencesFrom, linksAndRepos, verdict } from './lib/proof.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const REPO = resolve(HERE, '../..');
const DEVICE = 'iPhone 17 Pro simulator, iOS 26.3.1';
const WEB = 'Chromium headless + SwiftShader';

export function parseArgs(argv) {
  const o = { host: process.env.ISOMER_IOS_HOST || undefined, skipIos: false, keep: false };
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => { if (i + 1 >= argv.length) throw new Error(`${a} needs a value`); return argv[++i]; };
    if (a === '--live') o.liveOnly = true;
    else if (a === '--frozen-only') o.frozenOnly = true;
    else if (a === '--ios-host') o.host = val();
    else if (a === '--skip-ios') o.skipIos = true;
    else if (a === '--only-ios-from') o.iosFrom = resolve(val());
    else if (a === '--times') o.times = val().split(',').map(Number);
    else if (a === '--variant') o.variant = val();
    else if (a === '--fixture') o.fixture = resolve(val());
    else if (a === '--keep') o.keep = true;
    else if (a === '--local-ios') o.localIos = true;
    else if (a === '--web-gpu') { o.webGpu = val(); if (!['chromium', 'webkit'].includes(o.webGpu)) throw new Error('--web-gpu takes chromium or webkit'); }
    else if (a === '--status') o.status = true;
    else if (a === '--all') o.all = true;
    else if (a.startsWith('--')) throw new Error(`unknown flag ${a}`);
    else pos.push(a);
  }
  if (o.all) {
    if (pos.length || Object.keys(o).some(k => !['host', 'skipIos', 'keep', 'all'].includes(k)) || o.skipIos) throw new Error('--all takes no effect and no other flag: the full run has one method');
    return o;
  }
  if (pos.length !== 1) throw new Error('usage: isomer-check <effect> [--ios-host h] [--skip-ios] [--only-ios-from dir] [--times 0,1,4] [--variant name|all] [--fixture path] [--keep] [--live | --frozen-only]');
  if (o.liveOnly && o.frozenOnly) throw new Error('--live and --frozen-only cannot be combined');
  o.effect = pos[0];
  if (!/^[a-z0-9][a-z0-9-]*$/.test(o.effect)) throw new Error(`bad effect name: ${o.effect}`);
  if (o.times && o.times.some(t => !Number.isFinite(t) || t < 0)) throw new Error('--times must be comma separated non-negative numbers');
  return o;
}

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });
const run_ = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', ...opts });
const shq = s => `'${String(s).replace(/'/g, `'\\''`)}'`;

// Returns what drew the frames (browser, renderer).
function captureWeb({ effect, variant, times, knobs, scratch, outDir, gpu }) {
  const dir = join(scratch, 'web', variant);
  const env = gpu ? { ...process.env, ISOMER_GPU: '1', ISOMER_BROWSER: gpu } : process.env;
  run('node', [join(HERE, 'web/capture.mjs'), effect, times.join(','), dir, JSON.stringify(knobs)], { cwd: join(HERE, 'web'), env });
  for (const t of times) {
    const src = join(dir, `web-${effect}-t${t}.png`);
    if (!existsSync(src)) throw new Error(`web capture did not produce ${src}`);
    copyFileSync(src, join(outDir, webName(effect, variant, t)));
  }
  const r = existsSync(join(dir, 'renderer.json')) ? JSON.parse(readFileSync(join(dir, 'renderer.json'), 'utf8')) : null;
  return r && (r.gpu ? `${r.browser} visible, graphics card (${r.renderer})` : `${r.browser} headless, software (${r.renderer})`);
}

// The simulator capture.sh uses (the last iPhone by name), described for the record.
function simulatorName() {
  const d = JSON.parse(run('xcrun', ['simctl', 'list', 'devices', 'available', '-j'])).devices;
  const c = Object.entries(d).filter(([k]) => k.includes('iOS')).flatMap(([k, v]) => v.filter((x) => x.name.includes('iPhone')).map((x) => ({ ...x, runtime: k })));
  c.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const dev = c.at(-1);
  const os = dev.runtime.replace(/^.*SimRuntime\.iOS-/, 'iOS ').replace(/-/g, '.');
  const model = (dev.deviceTypeIdentifier ?? '').replace(/^.*SimDeviceType\./, '').replace(/-/g, ' ');
  return `${dev.name}${model && model !== dev.name ? ` (${model})` : ''} simulator (${os}), Xcode ${run('xcodebuild', ['-version']).split('\n')[0].replace('Xcode ', '')}, on this Mac`;
}

function captureIosLocal({ effect, times, knobs, scratch, outDir }) {
  const dir = join(scratch, 'ios');
  run(join(HERE, 'ios/capture.sh'), [effect, times.join(' '), dir, JSON.stringify(knobs)], { maxBuffer: 64 << 20 });
  for (const t of times) copyFileSync(join(dir, `ios-${effect}-t${t}.png`), join(outDir, iosName(effect, t)));
  return simulatorName();
}

// The folder on the remote Mac, relative to its home folder.
export const remoteDirOf = (env = process.env) => {
  const dir = env.ISOMER_IOS_DIR || 'isomer-check';
  if (!/^[A-Za-z0-9._/-]+$/.test(dir) || dir.startsWith('/') || dir.split('/').includes('..')) throw new Error(`ISOMER_IOS_DIR must be a plain folder under the remote home folder, not ${dir}`);
  return dir.replace(/\/+$/, '');
};

function captureIos({ effect, host, times, knobs, outDir }) {
  if (!host) throw new Error('no iOS host: pass --ios-host <ssh host> or set ISOMER_IOS_HOST, or use --local-ios on a Mac, or --skip-ios with stored frames');
  const base = remoteDirOf();
  run('rsync', ['-a', '--delete', '--exclude', 'node_modules', '--exclude', '.git', '--exclude', 'out', '--exclude', 'build',
    '--exclude', '*.xcodeproj', '--exclude', 'captures', `${REPO}/`, `${host}:${base}/`]);
  const remoteDir = `out/check/${effect}/base`;
  const remote = `export PATH=/opt/homebrew/bin:$PATH; cd ${shq(base)} && ./packages/checker/ios/capture.sh ${shq(effect)} ${shq(times.join(' '))} "$HOME/"${shq(`${base}/${remoteDir}`)} ${shq(JSON.stringify(knobs))}`;
  run('ssh', [host, remote], { maxBuffer: 64 << 20 });
  for (const t of times) {
    run('scp', ['-q', `${host}:${base}/${remoteDir}/ios-${effect}-t${t}.png`, join(outDir, iosName(effect, t))]);
  }
}

// Match imported iOS frames by numeric time, so `ios-press-t1.0.png` answers `--times 1`.
// Two name patterns are accepted: `ios-<effect>-t<t>.png` (capture.sh output) and
// `<effect>-base-t<t>.png` (what a stored captures/ios folder holds).
export function importIos({ effect, from, times, outDir }) {
  const prefixes = [`ios-${effect}-t`, `${effect}-base-t`], byTime = new Map();
  for (const name of readdirSync(from)) {
    const prefix = prefixes.find(p => name.startsWith(p));
    if (!prefix || !name.endsWith('.png')) continue;
    const raw = name.slice(prefix.length, -'.png'.length);
    if (!/^\d+(\.\d+)?$/.test(raw)) continue;
    const t = parseFloat(raw);
    if (byTime.has(t)) throw new Error(`--only-ios-from: ${byTime.get(t)} and ${name} are both t=${t}`);
    byTime.set(t, name);
  }
  for (const t of times) {
    const name = byTime.get(t);
    if (!name) throw new Error(`--only-ios-from: no ${prefixes[0]}${t}*.png or ${prefixes[1]}${t}*.png in ${from}`);
    copyFileSync(join(from, name), join(outDir, iosName(effect, t)));
  }
}

// Motion applies when the fixture says `"motion": true`, or the effect's spec kind is micro
// (`"motion": false` opts a micro effect out). The kind is read from registry-item.json, then specs/<effect>.yaml.
export function motionApplies(fixture, effect, repo = REPO) {
  if (typeof fixture.motion === 'boolean') return fixture.motion;
  try {
    const reg = JSON.parse(readFileSync(join(repo, 'effects', effect, 'registry-item.json'), 'utf8'));
    if (reg?.isomer?.kind) return reg.isomer.kind === 'micro';
  } catch { /* fall through to the spec */ }
  const spec = join(repo, 'specs', `${effect}.yaml`);
  return existsSync(spec) && /^kind:\s*micro\s*$/m.test(readFileSync(spec, 'utf8'));
}

const r3 = n => Math.round(n * 1000) / 1000;

function score(webPng, iosPng, mask) {
  const out = run('node', [join(HERE, 'score/score.mjs'), webPng, iosPng, '--mask-top', String(mask.top), '--mask-bottom', String(mask.bottom), '--json'], { cwd: join(HERE, 'score') });
  return JSON.parse(out.trim().split('\n').pop());
}

// The full run's one method.
export const METHOD = { web: 'chromium', ios: 'local', variant: 'all' };
const sha256File = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const git = (args) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

// Where a run writes: a full run into effects/<name>/, anything else into out/check/<name>/.
export function targetOf(effect, full, repo = REPO) {
  const effectDir = join(repo, 'effects', effect);
  const dir = full ? effectDir : join(repo, 'out', 'check', effect);
  return { effectDir, dir, webDir: join(dir, 'captures/web'), iosDir: join(dir, 'captures/ios') };
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.all) return fullRun(o);
  const t = targetOf(o.effect, false);
  if (!existsSync(t.effectDir)) throw new Error(`no such effect: ${t.effectDir}`);
  if (o.status) {
    const v = verdict(REPO, o.effect);
    console.log(`${o.effect}: ${v.verdict === 'PASS' ? `PASS, score ${v.record.summary.minHeadline} may be shown` : `${v.verdict}, no score may be shown`} (${v.why})`);
    return v.pass ? 0 : 1;
  }
  mkdirSync(t.dir, { recursive: true });
  console.error(`debug run: the report and frames go to ${t.dir}; no record is written`);
  if (o.liveOnly) {
    const live = await runLive(o.effect);
    const parity = withLive({ effect: o.effect, date: live.date, device: 'not captured', web: WEB, frames: [], variants: {},
      summary: { minHeadline: null, meanHeadline: null, pass: false, passLine: PASS_LINE } }, live);
    writeFileSync(join(t.dir, 'parity.json'), JSON.stringify(parity, null, 2) + '\n');
    writeFileSync(join(t.dir, 'PARITY.md'), appendLive(`# ${o.effect}: parity\n\nFrozen parity: not run.\n`, live));
    console.log(liveMarkdown(live));
    return live.pass ? 0 : 1;
  }
  const { parity, pass } = await checkEffect(o.effect, t, o);
  writeFileSync(join(t.dir, 'parity.json'), JSON.stringify(parity, null, 2) + '\n');
  return pass ? 0 : 1;
}

// One effect: capture, score, live checks. Writes PARITY.md beside the returned record (into t.dir).
async function checkEffect(effect, t, o, run = null) {
  const fixture = loadFixture(o.fixture ?? join(t.effectDir, 'fixture.json'));
  const times = o.times ?? fixture.times;
  const variants = selectVariants(fixture, o.variant);
  const { webDir, iosDir } = t;
  mkdirSync(webDir, { recursive: true }); mkdirSync(iosDir, { recursive: true });
  const scratch = mkdtempSync(join(tmpdir(), `isomer-check-${effect}-`));
  try {
    let webDesc = null, iosDesc = null;
    for (const variant of ['base', ...variants]) {
      console.error(`web capture: ${variant}`);
      webDesc = captureWeb({ effect, variant, times, knobs: variantKnobs(fixture, variant), scratch, outDir: webDir, gpu: o.webGpu }) ?? webDesc;
    }
    if (o.iosFrom) { console.error(`ios frames from ${o.iosFrom}`); importIos({ effect, from: o.iosFrom, times, outDir: iosDir }); iosDesc = `frames imported from ${o.iosFrom}`; }
    else if (o.localIos) { console.error('ios capture on this Mac'); iosDesc = captureIosLocal({ effect, times, knobs: fixture.knobs, scratch, outDir: iosDir }); }
    else if (!o.skipIos) { console.error(`ios capture on ${o.host}`); captureIos({ effect, host: o.host, times, knobs: fixture.knobs, outDir: iosDir }); iosDesc = `${DEVICE} on ${o.host}`; }
    else {
      for (const tt of times) if (!existsSync(join(iosDir, iosName(effect, tt)))) throw new Error(`--skip-ios but no stored iOS frame ${join(iosDir, iosName(effect, tt))}`);
      iosDesc = 'stored frames, not recaptured (--skip-ios)';
    }

    const motion = motionApplies(fixture, effect);
    const scale = fixture.scale ?? 3;
    const track = path => trackFile(path, { maskTop: fixture.mask.top, maskBottom: fixture.mask.bottom, scale });
    const tracked = new Map(); // component lists by frame file, so each PNG is read once
    const comps = path => { if (!tracked.has(path)) tracked.set(path, track(path)); return tracked.get(path); };
    const frames = framePlan(fixture, times, variants).map(({ variant, t: at }) => {
      const webPng = join(webDir, webName(effect, variant, at)), iosPng = join(iosDir, iosName(effect, at));
      const f = toFrame(score(webPng, iosPng, fixture.mask), { t: at, variant });
      // the captures' own bytes, so a release can show these exact files beside the score (scripts/release/build.mjs)
      f.files = { web: sha256File(webPng), ios: sha256File(iosPng) };
      if (motion) {
        const m = compareFrame(comps(webPng), comps(iosPng));
        f.motion = { cx: r3(m.cx), cy: r3(m.cy), w: r3(m.w), h: r3(m.h), scaleRatio: m.scaleRatio === null ? null : r3(m.scaleRatio), posErr: r3(Math.max(m.cx, m.cy)), sizeErr: r3(Math.max(m.w, m.h)), unpaired: m.unpaired };
      }
      return f;
    });
    const agg = aggregate(frames, { passLine: PASS_LINE, variantsRun: variants });
    if (motion) {
      const ts = [...times].sort((a, b) => a - b);
      const cmp = compareMotion(ts.map(x => comps(join(webDir, webName(effect, 'base', x)))), ts.map(x => comps(join(iosDir, iosName(effect, x)))), { times: ts });
      agg.summary.motionSummary = { maxPositionError: r3(cmp.maxPositionError), maxSizeError: r3(cmp.maxSizeError), timeToRest: { web: cmp.timeToRest.a, ios: cmp.timeToRest.b }, scale };
    }
    const parity = {
      effect,
      date: new Date().toISOString().slice(0, 10),
      device: iosDesc ?? fixture.device ?? DEVICE,
      web: webDesc ?? fixture.web ?? WEB,
      ...(run && { run }),
      frames,
      summary: { ...agg.summary },
      variants: agg.variants,
    };
    if (!o.frozenOnly) {
      parity.live = await runLive(effect);
      parity.summary.pass = parity.summary.pass && parity.live.pass;
    }
    writeFileSync(join(t.dir, 'PARITY.md'), renderMarkdown(parity, agg) + (parity.live ? '\n' + liveMarkdown(parity.live) : ''));
    console.log(renderTable(parity, agg));
    if (parity.summary.motionSummary) console.log(motionLine(parity.summary.motionSummary));
    if (parity.live) console.log(liveMarkdown(parity.live));
    return { parity, pass: agg.pass && (!parity.live || parity.live.pass) };
  } finally {
    if (o.keep) console.error(`kept scratch: ${scratch}`); else rmSync(scratch, { recursive: true, force: true });
  }
}

// The full fresh run: the only writer of records and of the manifest.
// Why a full run may not start in this repository, or null. Exported for the tests.
export function refuseFullRun(repo) {
  const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: repo, encoding: 'utf8' }).trim();
  if (dirty) return `--all needs a clean, committed tree; these are not committed:\n${dirty}`;
  // git compares a tracked link's target name and a nested repository's commit, not the files behind them
  const links = linksAndRepos(repo);
  if (links.length) return `--all refuses a repository that tracks a symbolic link or nested repository: ${links.join(', ')}`;
  return null;
}

async function fullRun(o) {
  const refused = refuseFullRun(REPO);
  if (refused) throw new Error(refused);
  const commit = git(['rev-parse', 'HEAD']);
  const catalog = JSON.parse(readFileSync(join(REPO, 'catalog.json'), 'utf8')).effects.map(e => e.name);
  const started = new Date();
  const id = `${started.toISOString().replace(/[:.]/g, '-')}-${randomBytes(4).toString('hex')}`;
  const run = { id, commit };
  // fresh: no frame from an earlier run can be reused
  for (const name of catalog) rmSync(join(REPO, 'effects', name, 'captures'), { recursive: true, force: true });
  console.error(`full run ${id} from ${commit}: building the simulator app`);
  run_(join(HERE, 'ios/build.sh'), [], { maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'inherit'] });
  const results = [];
  const opts = { webGpu: METHOD.web, localIos: true, variant: METHOD.variant, keep: o.keep };
  for (const name of catalog) {
    const t0 = Date.now();
    console.error(`== ${name} (${results.length + 1} of ${catalog.length})`);
    const t = targetOf(name, true);
    const { parity, pass } = await checkEffect(name, t, opts, run);
    writeFileSync(join(t.dir, 'parity.json'), JSON.stringify(parity, null, 2) + '\n');
    results.push({ name, pass, headline: parity.summary.minHeadline, seconds: Math.round((Date.now() - t0) / 1000) });
  }
  // the records describe the commit only if nothing but the run's own outputs changed while it ran
  const moved = differencesFrom(REPO, commit);
  if (moved.length) throw new Error(`files changed during the run, so no manifest was written: ${moved.slice(0, 5).join('; ')}`);
  const finished = new Date();
  const first = results.length ? JSON.parse(readFileSync(join(REPO, 'effects', catalog[0], 'parity.json'), 'utf8')) : {};
  const manifest = {
    id, commit,
    started: started.toISOString(), finished: finished.toISOString(), seconds: Math.round((finished - started) / 1000),
    method: { web: first.web, ios: first.device, variants: 'every fixture variant', live: 'live checks on' },
    passed: results.filter(r => r.pass).length, total: results.length,
    effects: results,
  };
  writeFileSync(join(REPO, MANIFEST), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`full run ${id}: ${manifest.passed} of ${manifest.total} pass, ${manifest.seconds} s`);
  for (const r of results.filter(x => !x.pass)) console.log(`FAIL ${r.name} (min headline ${r.headline})`);
  return manifest.passed === manifest.total ? 0 : 1;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) main().then(c => process.exit(c), e => { console.error(`isomer-check: ${(e.stderr ? `${e.message}\n${e.stderr}` : e.message)}`); process.exit(2); });
