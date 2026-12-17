// By hand, real GPU and the iPhone simulator: Level's slosh compared frame by frame through the motion, not only at
// rest. The tilt is applied (tiltX 0.65) and the frames are taken at moveT = 0, 0.05, ... 1.2 seconds after it, the
// spring, wobble and ripple, at t = 0 as the checker's frames are. Web: visible Chromium and WebKit on the graphics
// card (packages/checker/web/capture.mjs); iPhone: the simulator on this Mac (packages/checker/ios/capture-knobs.sh).
// Each pair is scored with the checker's own scorer at Level's fixture mask; the pass line is the checker's 95.
//   OUT=/abs/dir node packages/react/test/hardware/level-motion.mjs        (REUSE_IOS=1 keeps the simulator frames in OUT)
// A control scores each web frame against the iPhone frame one step later: matching frames mean something only if
// those differ.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, REPO, BROWSERS } from './lib.mjs';

const STEPS = Array.from({ length: 25 }, (_, i) => +(i * 0.05).toFixed(2));
const KNOBS = STEPS.map((moveT) => ({ tiltX: 0.65, moveT }));
const fixture = JSON.parse(readFileSync(join(REPO, 'effects/level/fixture.json'), 'utf8'));
const mask = fixture.mask ?? { top: 420, bottom: 102 };
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20, ...opts });
mkdirSync(OUT, { recursive: true });
const ios = join(OUT, 'ios');
if (!process.env.REUSE_IOS) run(join(REPO, 'packages/checker/ios/capture-knobs.sh'), ['level', '0', ios, ...KNOBS.map((k) => JSON.stringify(k))]);
const report = { steps: STEPS, knobs: 'tiltX 0.65, moveT as listed, t = 0', passLine: 95, engines: {} };
for (const engine of BROWSERS) {
  const rows = [];
  for (const [i, k] of KNOBS.entries()) {
    const dir = join(OUT, engine, `k${i}`);
    run('node', [join(REPO, 'packages/checker/web/capture.mjs'), 'level', '0', dir, JSON.stringify(k)], { cwd: join(REPO, 'packages/checker/web'), env: { ...process.env, ISOMER_GPU: '1', ISOMER_BROWSER: engine } });
    const s = JSON.parse(run('node', [join(REPO, 'packages/checker/score/score.mjs'), join(dir, 'web-level-t0.png'), join(ios, `ios-level-k${i}.png`), '--mask-top', String(mask.top), '--mask-bottom', String(mask.bottom), '--json'], { cwd: join(REPO, 'packages/checker/score') }).trim().split('\n').pop());
    rows.push({ moveT: k.moveT, headline: s.headline, pixelRatio: s.pixelRatio ?? s.layer1?.ratio, chanMax: s.chanMax ?? s.layer1b?.max, regionDEmax: s.regionDEmax ?? s.layer2?.max });
    console.log(engine, `moveT ${k.moveT}`, 'headline', s.headline);
  }
  // Control: each web frame against the iPhone frame one step (0.05 s) later. These must differ, or matching
  // frames would prove nothing about the motion.
  const control = [];
  for (let i = 0; i + 1 < KNOBS.length; i++) {
    const s = JSON.parse(run('node', [join(REPO, 'packages/checker/score/score.mjs'), join(OUT, engine, `k${i}`, 'web-level-t0.png'), join(ios, `ios-level-k${i + 1}.png`), '--mask-top', String(mask.top), '--mask-bottom', String(mask.bottom), '--json'], { cwd: join(REPO, 'packages/checker/score') }).trim().split('\n').pop());
    control.push({ webMoveT: KNOBS[i].moveT, iosMoveT: KNOBS[i + 1].moveT, headline: s.headline, pixelRatio: s.pixelRatio, chanMax: s.chanMax });
  }
  const renderer = JSON.parse(readFileSync(join(OUT, engine, 'k0', 'renderer.json'), 'utf8'));
  report.engines[engine] = { renderer, frames: rows, minHeadline: Math.min(...rows.map((r) => r.headline)), meanHeadline: +(rows.reduce((a, r) => a + r.headline, 0) / rows.length).toFixed(2),
    maxChannelDiff: Math.max(...rows.map((r) => r.chanMax)), offByOneStep: { maxHeadline: Math.max(...control.map((c) => c.headline)), minChannelDiff: Math.min(...control.map((c) => c.chanMax)), frames: control } };
}
writeFileSync(join(OUT, 'level-motion.json'), JSON.stringify(report, null, 1) + '\n');
for (const [e, r] of Object.entries(report.engines)) console.log(e, 'matched: min headline', r.minHeadline, 'max channel diff', r.maxChannelDiff, '| one step apart: max headline', r.offByOneStep.maxHeadline, 'min channel diff', r.offByOneStep.minChannelDiff);
