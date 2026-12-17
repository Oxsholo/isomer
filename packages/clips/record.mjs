import { readFile, mkdir, mkdtemp, rm, readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { root, chromium, launchOptions, argumentsFor, identifier, effectNames, serve } from './common.mjs';

function command(executable, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', b => output += b); child.stderr.on('data', b => output += b);
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve(output) : reject(new Error(`${executable} exited ${code}:\n${output.trim()}`)));
  });
}
async function encoder() {
  if (process.env.ISOMER_FFMPEG) {
    const path = process.env.ISOMER_FFMPEG;
    const encoders = await command(path, ['-hide_banner', '-encoders']);
    if (!/\blibx264\b/.test(encoders)) throw new Error(`ISOMER_FFMPEG=${path} does not provide libx264; use a full ffmpeg or unset it for VP9 fallback.`);
    return { path, full: true };
  }
  try { if (/\blibx264\b/.test(await command('ffmpeg', ['-hide_banner', '-encoders']))) return { path: 'ffmpeg', full: true }; } catch {}
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH && process.env.PLAYWRIGHT_BROWSERS_PATH !== '0' ? process.env.PLAYWRIGHT_BROWSERS_PATH : join(homedir(), '.cache/ms-playwright');
  const dirs = (await readdir(cache)).filter(n => n.startsWith('ffmpeg-')).sort().reverse();
  for (const dir of dirs) {
    const path = join(cache, dir, 'ffmpeg-linux');
    try { if (/\blibvpx-vp9\b/.test(await command(path, ['-hide_banner', '-encoders']))) {
      console.log('Note: using Playwright ffmpeg for VP9 WebM; mp4/gif need a full ffmpeg with libx264 and palette filters.');
      return { path, full: false };
    } } catch {}
  }
  throw new Error('No usable ffmpeg found. Set ISOMER_FFMPEG to a full ffmpeg executable.');
}
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function record(name, options, ffmpeg, browser, server) {
  const html = await readFile(join(root, 'effects', name, 'web/index.html'), 'utf8');
  const dom = !/<canvas\b/i.test(html);
  const temp = await mkdtemp(join(tmpdir(), 'isomer-clips-'));
  let context;
  try {
    context = await browser.newContext({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    let pageError;
    page.on('pageerror', e => { pageError = e; });
    await page.clock.install({ time: 0 });
    // Pause before loading so navigation and screenshot latency cannot change the timeline.
    await page.clock.pauseAt(0);
    const url = `${server.url}/effects/${name}/web/index.html`;
    const navigate = async time => {
      pageError = undefined;
      const response = await page.goto(time === undefined ? url : `${url}?t=${time}`);
      if (!response?.ok()) throw new Error(`${name}: page load failed (${response?.status() ?? 'no response'})`);
      if (pageError) throw pageError;
      // Navigation waits for modules and iframes. Fonts must also settle before capture.
      await page.evaluate(() => document.fonts.ready);
    };
    await navigate(dom ? 0 : undefined);
    const hasRender = () => page.evaluate(() => typeof window.__isomer?.render === 'function');
    let renderAPI = dom && await hasRender();
    const count = Math.round(options.duration * options.fps);
    const capture = async frozen => {
      let first, last, differs = false;
      for (let i = 0; i < count; i++) {
        if (frozen) {
          const time = i / options.fps;
          if (renderAPI) await page.evaluate(t => window.__isomer.render(t), time);
          else await navigate(time);
        } else await page.clock.runFor(1000 / options.fps);
        if (pageError) throw pageError;
        const bytes = await page.screenshot({ path: join(temp, `frame-${String(i).padStart(5, '0')}.png`), scale: 'css', fullPage: false, timeout: 60000 });
        last = hash(bytes); first ??= last; differs ||= first !== last;
        if ((i + 1) % options.fps === 0) console.log(`${name}: captured ${i + 1}/${count}`);
      }
      console.log(`${name}: first sha256 ${first}\n${name}: last  sha256 ${last}`);
      if (first === last) console.warn(`${name}: warning: first and last frame are identical.`);
      return differs;
    };
    if (dom) console.log(`${name}: frozen-time capture (${renderAPI ? 'render API' : 'reload per frame'})`);
    let differs = await capture(dom);
    if (!dom && !differs) {
      console.warn(`${name}: live frames did not change under the fake clock; falling back to window.__isomer.render(t) on ?t=0.`);
      await navigate(0);
      renderAPI = await hasRender();
      if (!renderAPI) throw new Error(`${name}: fixed-time render API is unavailable`);
      differs = await capture(true);
      if (!differs) console.warn(`${name}: warning: fixed-time frames are also identical.`);
    }
    await mkdir(options.out, { recursive: true });
    const input = ['-framerate', String(options.fps), '-i', join(temp, 'frame-%05d.png')];
    const output = join(options.out, `${name}.${ffmpeg.full ? 'mp4' : 'webm'}`);
    const codec = ffmpeg.full ? ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart'] : ['-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-crf', '30', '-b:v', '0'];
    await command(ffmpeg.path, ['-hide_banner', '-loglevel', 'error', '-y', ...input, ...codec, output]);
    const videoBytes = (await stat(output)).size;
    let gifBytes;
    console.log(`${output} (${videoBytes} bytes)`);
    if (ffmpeg.full) {
      const gif = join(options.out, `${name}-loop.gif`);
      await command(ffmpeg.path, ['-hide_banner', '-loglevel', 'error', '-y', ...input, '-t', String(Math.min(options.duration, options['loop-gif'])), '-filter_complex_threads', '1', '-filter_complex', 'fps=20,scale=360:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', '0', gif]);
      gifBytes = (await stat(gif)).size;
      console.log(`${gif} (${gifBytes} bytes)`);
    }
    return { name, frames: count, videoBytes, gifBytes };
  } finally {
    try { await context?.close(); } finally { await rm(temp, { recursive: true, force: true }); }
  }
}
try {
  const { options, positional } = argumentsFor({ duration: 4, fps: 60, out: 'clips', 'loop-gif': 2 }, ['all']);
  if (options.all ? positional.length !== 0 : positional.length !== 1) throw new Error('Usage: node packages/clips/record.mjs <name>|--all [--duration 4] [--fps 60] [--out clips] [--loop-gif 2]');
  for (const key of ['duration', 'fps', 'loop-gif']) {
    options[key] = Number(options[key]);
    if (!Number.isFinite(options[key]) || options[key] <= 0) throw new Error(`--${key} must be positive`);
  }
  if (!Number.isInteger(options.fps) || Math.round(options.duration * options.fps) < 2) throw new Error('Use an integer fps and a duration of at least two frames');
  options.out = resolve(root, options.out);
  const names = options.all ? await effectNames() : [identifier(positional[0])];
  const ffmpeg = await encoder();
  const server = await serve();
  let browser;
  try {
    browser = await chromium.launch(launchOptions);
    const results = [];
    for (const name of names) {
      try { results.push(await record(name, options, ffmpeg, browser, server)); }
      catch (e) {
        console.error(`${name}: ${e.message}`);
        results.push({ name, error: e.message });
        process.exitCode = 1;
      }
    }
    const rows = [
      ['effect', 'frames', ffmpeg.full ? 'mp4 bytes' : 'webm bytes', 'gif bytes', 'error'],
      ...results.map(r => [r.name, r.frames ?? '-', r.videoBytes ?? '-', r.gifBytes ?? '-', r.error?.replace(/\s+/g, ' ') ?? '-'].map(String))
    ];
    const widths = rows[0].map((_, i) => Math.max(...rows.map(row => row[i].length)));
    console.log('\n' + rows.map(row => row.map((cell, i) => cell.padEnd(widths[i])).join(' | ').trimEnd()).join('\n'));
  }
  finally { await browser?.close(); await server.close(); }
} catch (e) { console.error(e.message); process.exitCode = 1; }
