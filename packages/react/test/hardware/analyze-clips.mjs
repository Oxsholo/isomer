// Looks through every frame of every clip (25 per second, scaled down) for: a blank box (page magenta or white
// showing where an effect should be), a one-frame flash (brightness jumps and comes straight back), and a cut
// (a whole-picture change far bigger than the neighbouring ones, outside of scrolling steps).
import { spawn } from 'node:child_process';
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OUT } from './lib.mjs';
const W = 160;
async function frames(file) {
  const probe = await new Promise((res) => { const p = spawn('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]); let o = ''; p.stdout.on('data', (d) => o += d); p.on('close', () => res(o.trim().split(',').map(Number))); });
  const [w, h] = probe; const H = Math.round(W * h / w / 2) * 2;
  const chunks = []; await new Promise((res) => { const p = spawn('ffmpeg', ['-v', 'error', '-i', file, '-vf', `fps=25,scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']); p.stdout.on('data', (d) => chunks.push(d)); p.on('close', res); });
  const buf = Buffer.concat(chunks), fs = W * H * 3, n = Math.floor(buf.length / fs), out = [];
  for (let f = 0; f < n; f++) { let mag = 0, white = 0, luma = 0; const o = f * fs;
    for (let i = 0; i < fs; i += 3) { const r = buf[o + i], g = buf[o + i + 1], b = buf[o + i + 2]; if (r > 230 && g < 40 && b > 230) mag++; else if (r > 245 && g > 245 && b > 245) white++; luma += 0.2126 * r + 0.7152 * g + 0.0722 * b; }
    out.push({ mag: mag / (W * H), white: white / (W * H), luma: luma / (W * H), off: o }); }
  return { frames: out, buf, fs, n };
}
const dirs = process.argv.slice(2); const report = {};
for (const d of dirs) for (const f of readdirSync(d).filter((x) => x.endsWith('.webm'))) {
  const { frames: fr, buf, fs, n } = await frames(join(d, f)); if (n < 5) { report[f] = { frames: n, note: 'too short' }; continue; }
  const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const mMag = med(fr.map((x) => x.mag)), mWhite = med(fr.map((x) => x.white));
  const flags = [];
  fr.forEach((x, i) => {
    const t = +(i / 25).toFixed(2);
    if (x.mag > mMag + 0.25) flags.push({ t, kind: 'much more page-magenta than usual (a blank box?)', mag: +x.mag.toFixed(2) });
    if (x.white > mWhite + 0.2) flags.push({ t, kind: 'white box / white flash', white: +x.white.toFixed(2) });
    if (i > 0 && i < n - 1) { const a = fr[i - 1].luma, b = x.luma, c = fr[i + 1].luma; if (Math.abs(b - a) > 25 && Math.abs(b - c) > 25 && Math.abs(a - c) < 10) flags.push({ t, kind: 'one-frame brightness flash', luma: [a, b, c].map((v) => +v.toFixed(0)) }); }
  });
  // cuts: frame-to-frame mean abs difference far above its neighbourhood
  const diffs = []; for (let i = 1; i < n; i++) { let s = 0; for (let k = 0; k < fs; k += 7) s += Math.abs(buf[fr[i].off + k] - buf[fr[i - 1].off + k]); diffs.push(s / (fs / 7)); }
  const md = med(diffs);
  diffs.forEach((v, i) => { if (v > 12 && v > md * 8) flags.push({ t: +((i + 1) / 25).toFixed(2), kind: 'big sudden change between two frames', diff: +v.toFixed(1), median: +md.toFixed(2) }); });
  report[f] = { frames: n, seconds: +(n / 25).toFixed(1), usualMagenta: +mMag.toFixed(2), flagged: flags.length, flags: flags.slice(0, 40) };
  console.log(f, n, 'flags', flags.length);
}
writeFileSync(join(OUT, 'clip-analysis.json'), JSON.stringify(report, null, 1));
