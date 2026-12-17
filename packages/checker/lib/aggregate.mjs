// Pairing and aggregation of score results. Pure: no files, no browsers.
export const PASS_LINE = 95;

// Reduce one score.mjs --json result to the published frame fields.
export function toFrame(score, { t, variant }) {
  for (const k of ['pixelRatio', 'chanP99', 'chanMax', 'regionDEmax', 'headline']) {
    if (typeof score[k] !== 'number' || Number.isNaN(score[k])) throw new Error(`score for ${variant} t=${t} is missing "${k}"`);
  }
  return {
    t, variant,
    pixelRatio: score.pixelRatio,
    chanP99: score.chanP99,
    chanMax: score.chanMax,
    regionDEmax: score.regionDEmax,
    headline: score.headline,
  };
}

const round1 = n => Math.round(n * 10) / 10;

export function aggregate(frames, { passLine = PASS_LINE, variantsRun = [] } = {}) {
  const base = frames.filter(f => f.variant === 'base');
  if (!base.length) throw new Error('no base frames to aggregate');
  const heads = base.map(f => f.headline);
  const minHeadline = Math.min(...heads);
  const meanHeadline = round1(heads.reduce((s, v) => s + v, 0) / heads.length);
  const basePass = minHeadline >= passLine;

  // Null prototype: a variant named "__proto__" must be an ordinary key, not dropped by Object.values.
  const variants = Object.create(null);
  const baseAt = new Map(base.map(f => [f.t, f.headline]));
  for (const name of variantsRun) {
    const vf = frames.filter(f => f.variant === name);
    if (!vf.length) throw new Error(`no frames for variant "${name}"`);
    const vmin = Math.min(...vf.map(f => f.headline));
    // Caught means: this frame fails AND the base frame at the same t passes. A control that fails
    // where base also fails shows nothing about whether the checker can tell the knobs apart.
    const caught = vf.some(f => f.headline < passLine && baseAt.has(f.t) && baseAt.get(f.t) >= passLine);
    variants[name] = { minHeadline: vmin, expectedToFail: true, fails: caught };
  }
  const controlsCaught = Object.values(variants).every(v => v.fails);
  return {
    summary: { minHeadline, meanHeadline, pass: basePass, passLine },
    variants,
    controlsRun: variantsRun.length > 0,
    pass: basePass && controlsCaught,
  };
}

export function verdictLine(agg) {
  const { summary, variants, controlsRun } = agg;
  const missed = Object.entries(variants).filter(([, v]) => !v.fails).map(([n]) => n);
  if (!summary.pass) return `FAIL: base frames fall below the pass line (min headline ${summary.minHeadline} < ${summary.passLine}).`;
  if (missed.length) return `FAIL: calibration control(s) not caught: ${missed.join(', ')}. The checker cannot tell these wrong knobs from a match.`;
  if (!controlsRun) return `PASS (base frames only): min headline ${summary.minHeadline} >= ${summary.passLine}. Calibration controls were not run.`;
  const n = Object.keys(variants).length;
  return `PASS: min headline ${summary.minHeadline} >= ${summary.passLine}, and ${n} wrong-knob control${n === 1 ? '' : 's'} caught.`;
}

const fmt = (n, d = 2) => Number(n).toFixed(d);

// One line for PARITY.md / stdout. Motion is reported, not scored (see README, "Motion layer").
export function motionLine(ms) {
  const rest = v => (v === 'n/a' ? 'n/a' : v === null ? 'not reached' : `${fmt(v, 2).replace(/0+$/, '').replace(/\.$/, '')} s`);
  return `Motion: max position error ${fmt(ms.maxPositionError, 1)} pt, max size error ${fmt(ms.maxSizeError, 1)} pt, time to rest web ${rest(ms.timeToRest.web)}, iOS ${rest(ms.timeToRest.ios)}`;
}

export function renderMarkdown(parity, agg) {
  const row = f => `| ${f.variant} t=${f.t} | ${f.headline} | ${fmt(f.pixelRatio * 100)}% | ${f.chanMax} | ${fmt(f.regionDEmax)} |`;
  const head = '| Frame | Headline | Pixels differing | Max channel | dE max |\n|---|---|---|---|---|';
  const base = parity.frames.filter(f => f.variant === 'base');
  const ctrl = parity.frames.filter(f => f.variant !== 'base');
  const lines = [
    `# ${parity.effect}: parity`,
    '',
    `**${verdictLine(agg)}**`,
    '',
    `- Date: ${parity.date}`,
    `- iOS: ${parity.device}`,
    `- Web: ${parity.web}`,
    ...(parity.run ? [`- Made in the full run ${parity.run.id} from commit ${parity.run.commit.slice(0, 7)}. Its score may be shown only while the repository is that commit apart from the run's own outputs (packages/checker/lib/proof.mjs).`] : ['- A debug run: not a record, and no score from it may be shown.']),
    `- Pass line: headline >= ${parity.summary.passLine} (min ${parity.summary.minHeadline}, mean ${parity.summary.meanHeadline})`,
    ...(parity.summary.motionSummary ? [`- ${motionLine(parity.summary.motionSummary)}`] : []),
    '',
    '## Frames',
    '',
    head,
    ...base.map(row),
  ];
  if (ctrl.length) {
    lines.push('', '## Calibration controls (wrong knobs; these must fail)', '', head, ...ctrl.map(row), '');
    lines.push('| Control | Min headline | Caught |', '|---|---|---|');
    for (const [n, v] of Object.entries(parity.variants)) lines.push(`| ${n} | ${v.minHeadline} | ${v.fails ? 'yes' : '**NO**'} |`);
  }
  lines.push('');
  return lines.join('\n');
}

// Plain-text table for stdout.
export function renderTable(parity, agg) {
  const rows = [['frame', 'headline', 'px diff', 'max ch', 'dE max'],
    ...parity.frames.map(f => [`${f.variant} t=${f.t}`, String(f.headline), `${fmt(f.pixelRatio * 100)}%`, String(f.chanMax), fmt(f.regionDEmax)])];
  const w = rows[0].map((_, i) => Math.max(...rows.map(r => r[i].length)));
  const line = r => r.map((c, i) => (i === 0 ? c.padEnd(w[i]) : c.padStart(w[i]))).join('  ');
  return [line(rows[0]), w.map(n => '-'.repeat(n)).join('  '), ...rows.slice(1).map(line), '', verdictLine(agg)].join('\n');
}
