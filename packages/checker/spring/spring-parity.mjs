// spring.js side of the spring parity check. Same arguments and output as SpringRef.swift:
//   node spring-parity.mjs <stiffness> <dampingRatio> <from> <to> <v0> <t1,t2,...>
//   node spring-parity.mjs press <downStiffness> <downDamping> <upStiffness> <upDamping> <pressedScale> <pressDuration> <t1,t2,...>
// Add --compare <swift-output.txt> [--tol 1e-6] to diff against SpringRef.swift's output instead of printing.
// Exit code 1 when any value or velocity differs by more than tol.
import { readFileSync } from 'node:fs';
import { springValue } from '../../runtime-web/spring.js';

const argv = process.argv.slice(2);
const opt = (name, d) => { const i = argv.indexOf(name); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const compare = opt('--compare', null);
const tol = Number(opt('--tol', '1e-6'));
const num = i => { const v = Number(argv[i]); if (argv[i] === undefined || !Number.isFinite(v)) { console.error(`bad or missing argument ${i + 1}`); process.exit(2); } return v; };
const times = i => { if (argv[i] === undefined) { console.error('missing times'); process.exit(2); } return argv[i].split(',').map(Number).filter(Number.isFinite); };

const rows = [];
if (argv[0] === 'press') {
  const down = { stiffness: num(1), dampingRatio: num(2) }, up = { stiffness: num(3), dampingRatio: num(4) };
  const pressed = num(5), duration = num(6);
  for (const t of times(7)) {
    if (t < duration) rows.push([t, springValue(down, 1, pressed, 0, t)]);
    else { const r = springValue(down, 1, pressed, 0, duration); rows.push([t, springValue(up, r.value, 1, r.velocity, t - duration)]); }
  }
} else {
  const s = { stiffness: num(0), dampingRatio: num(1) };
  const from = num(2), to = num(3), v0 = num(4);
  for (const t of times(5)) rows.push([t, springValue(s, from, to, v0, t)]);
}

if (!compare) {
  for (const [t, r] of rows) console.log(`${t.toFixed(6)} ${r.value.toFixed(15)} ${r.velocity.toFixed(15)}`);
} else {
  const ref = readFileSync(compare, 'utf8').trim().split('\n').map(l => l.trim().split(/\s+/).map(Number));
  if (ref.length !== rows.length) { console.error(`row count: swift ${ref.length}, js ${rows.length}`); process.exit(1); }
  let maxV = 0, maxDv = 0, bad = 0;
  rows.forEach(([t, r], i) => {
    const [rt, rv, rdv] = ref[i];
    if (Math.abs(rt - t) > 1e-6) { console.error(`row ${i}: swift t=${rt}, js t=${t}`); process.exit(1); }
    const dv = Math.abs(rv - r.value), ddv = Math.abs(rdv - r.velocity);
    maxV = Math.max(maxV, dv); maxDv = Math.max(maxDv, ddv);
    const flag = dv > tol || ddv > tol ? ' FAIL' : '';
    if (flag) bad++;
    console.log(`t=${t.toFixed(6)} value swift=${rv} js=${r.value} |d|=${dv.toExponential(2)}  velocity swift=${rdv} js=${r.velocity} |d|=${ddv.toExponential(2)}${flag}`);
  });
  console.log(`max |value diff| ${maxV.toExponential(3)}, max |velocity diff| ${maxDv.toExponential(3)}, tol ${tol}: ${bad ? 'FAIL' : 'PASS'}`);
  if (bad) process.exitCode = 1;
}
