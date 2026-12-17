// After `next build`: every poster is a capture of the site's own live view, so poster and live are one picture.
//
// For each effect, each shape it is shown in (scripts/poster-shapes.mjs) and each browser engine, the built site's
// /capture page shows that effect live in a box exactly the shape's layout size (scale 1), through the same engine,
// demo host and code as every page, with no poster. The engine holds the view on its first shown frame (holdOnShow):
// the frame pinned to the poster moment, which is the frame every view of it shows first when it plays
// (src/fx/engine.ts, shown). That frame is captured at each of three pixel densities (DENSITIES: the browser draws
// it at that density, as it draws the live view at the size it shows it), and
// a shape whose content runs taller than the box is laid out again at the height it needs, wider in proportion, as the
// live view lays it out. Written to public/posters (JPEG; the home page's lettering PNG, transparent) with a manifest,
// public/posters/capture.json, that sync-effects.mjs puts into site.json; when anything was captured, the site is
// synced and built again so its pages carry the new posters. The /capture page is then removed from out/.
//
// Captures are kept while nothing they depend on changes: the site's view code, this script, the shapes, the effect's
// own files, the browsers. FORCE=1 captures everything again; NAMES=a,b only those effects.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_DEMO_HEIGHT, DEMO_SHAPES, DENSITIES, DPR, NATURAL, NATURAL_SHAPES, PHONE_SHAPE, PLAIN, densityFile } from './poster-shapes.mjs';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(site, '..', '..');
const outDir = join(site, 'out');
const posterDir = join(site, 'public', 'posters');
const manifestPath = join(posterDir, 'capture.json');
const { chromium, webkit } = createRequire(join(repo, 'packages', 'checker', 'web', 'package.json'))('playwright');
const PARALLEL = 2;

if (!existsSync(join(outDir, 'capture.html'))) { console.error('capture-posters: no out/capture.html (run next build first)'); process.exit(1); }
const generated = JSON.parse(readFileSync(join(site, 'src', 'generated', 'site.json'), 'utf8'));
const notes = JSON.parse(readFileSync(join(site, 'src', 'lib', 'effect-notes.json'), 'utf8'));
const only = process.env.NAMES ? new Set(process.env.NAMES.split(',')) : null;

// What a capture depends on.
const hashFiles = (files) => {
  const h = createHash('sha256');
  for (const f of files) if (existsSync(f)) h.update(f.slice(repo.length)).update(readFileSync(f));
  return h.digest('hex').slice(0, 16);
};
const viewCode = [
  'src/fx/engine.ts', 'src/fx/EffectView.tsx', 'src/app/capture/page.tsx', 'src/app/globals.css', 'src/app/layout.tsx',
  'scripts/capture-posters.mjs', 'scripts/poster-shapes.mjs', 'scripts/sync-effects.mjs', 'src/lib/effect-notes.json',
].map((f) => join(site, f));
const browsersOf = () => [chromium.executablePath(), webkit.executablePath()].join('|');
const globalHash = hashFiles(viewCode) + ':' + createHash('sha256').update(browsersOf()).digest('hex').slice(0, 8);
const effectHash = (name) => {
  const dir = join(repo, 'effects', name);
  const web = join(dir, 'web');
  const files = existsSync(web) ? readdirSync(web).sort().map((f) => join(web, f)) : [];
  return hashFiles([...files, join(repo, 'specs', `${name}.yaml`)]);
};

// The captures to make: [{ name, kind: 'demo'|'plain', key, w, h, grow, dpr, png }]
const jobsFor = (e) => {
  const h0 = notes[e.name]?.demoMinHeight ?? DEFAULT_DEMO_HEIGHT;
  const out = [];
  if (e.demo) {
    const grow = e.mount !== 'dom';
    for (const [key, a] of DEMO_SHAPES) out.push({ kind: 'demo', key, w: Math.round(h0 * a), h: h0, grow, dpr: DPR.card });
    out.push({ kind: 'demo', key: PHONE_SHAPE.key, w: PHONE_SHAPE.width, h: PHONE_SHAPE.height, grow: false, fixed: true, dpr: DPR.phone });
    if (NATURAL.includes(e.name)) for (const n of NATURAL_SHAPES) out.push({ kind: 'demo', key: n.key, w: n.width, h: h0, grow: true, natural: true, dpr: DPR.natural });
  }
  const plain = PLAIN[e.name];
  if (plain) {
    const extra = { ...plain, grow: false, dpr: DPR.plain };
    for (const [key, a] of DEMO_SHAPES) out.push({ kind: 'plain', key, w: Math.round(h0 * a), h: h0, ...extra });
    out.push({ kind: 'plain', key: PHONE_SHAPE.key, w: PHONE_SHAPE.width, h: PHONE_SHAPE.height, ...extra });
  }
  return out.map((j) => ({ ...j, name: e.name }));
};
const effects = (generated.effects ?? generated).filter((e) => !only || only.has(e.name));
const work = effects.flatMap(jobsFor);
// The home page's heading: Gilt compiled with its line, the sign alone (transparent), in the shapes a wide band takes.
if (generated.lettering?.name && (!only || only.has('lettering'))) {
  for (const [key, a] of DEMO_SHAPES) work.push({ name: 'lettering', kind: 'plain', key, w: Math.round(200 * a), h: 200, grow: false, dpr: 2, png: true });
}

const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { posters: {}, inputs: {} };
const force = process.env.FORCE === '1' || manifest.global !== globalHash;
const baseOf = (j, engine) => `${j.name}-${j.kind === 'plain' ? 'plain-' : ''}${j.key}${engine ? `-${engine}` : ''}`;
const fileOf = (j, engine, d = 2) => `${densityFile(baseOf(j, engine), d)}.${j.png ? 'png' : 'jpg'}`;
const stale = (j) => force || manifest.inputs[j.name] !== (j.name === 'lettering' ? globalHash : effectHash(j.name))
  || !['', 'wk'].every((en) => DENSITIES.every((d) => existsSync(join(posterDir, fileOf(j, en, d)))) && manifest.posters[j.name]?.[j.kind]?.[j.key]?.[en || 'c']);
const todo = work.filter(stale);
console.log(`capture-posters: ${todo.length} of ${work.length} shapes to capture${force ? ' (the view code or the browsers changed)' : ''}`);

if (todo.length) {
  const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    const file = [join(outDir, path), join(outDir, path + '.html'), join(outDir, path, 'index.html')].find((f) => f.startsWith(outDir) && existsSync(f) && statSync(f).isFile());
    if (!file) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  mkdirSync(posterDir, { recursive: true });
  const failures = [];
  const capture = async (page, j, engine, density, size = null) => {
    let w = size?.w ?? j.w, h = size?.h ?? j.h;
    for (let round = 0; round < 3; round++) {
      await page.setViewportSize({ width: Math.max(w, 64), height: Math.max(h, 64) });
      await page.goto(`${base}/capture?fx=${j.name}&w=${w}&h=${h}&dpr=${j.dpr}${j.kind === 'plain' ? '&plain=1' : ''}${j.fixed ? '&fixed=1' : ''}${j.offset ? `&offset=${j.offset}` : ''}${j.preset !== undefined ? `&preset=${j.preset}` : ''}`, { waitUntil: 'load' });
      const state = await page.waitForFunction(() => {
        const v = document.querySelector('#capture .fxv');
        if (!v) return false;
        if (v.hasAttribute('data-fx-failed')) return { failed: v.getAttribute('data-fx-failed') };
        return v.hasAttribute('data-live') ? { live: true } : false;
      }, null, { timeout: 30000, polling: 'raf' }).then((x) => x.jsonValue(), () => ({ failed: 'not shown within 30 s' }));
      if (state.failed) throw new Error(state.failed);
      // its fonts in, its layout settled (the view is held: nothing moves)
      await page.evaluate(async () => {
        const f = document.querySelector('#capture iframe');
        try { await f?.contentDocument?.fonts?.ready; } catch {}
        await document.fonts.ready;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      });
      // its content ran taller than the box: laid out again at the size it needs, as the live view does
      const laid = await page.evaluate(() => { const d = document.querySelector('#capture .demo-scale'); return d ? [parseFloat(d.style.width), parseFloat(d.style.height)] : null; });
      if (!size && j.grow && laid && (laid[1] > h + 0.5)) {
        if (j.natural) h = Math.ceil(laid[1]);
        else { w = Math.round(laid[0]); h = Math.ceil(laid[1]); }
        continue;
      }
      const shot = await page.locator('#capture').screenshot(j.png ? { type: 'png', omitBackground: true } : { type: 'jpeg', quality: 82 });
      writeFileSync(join(posterDir, fileOf(j, engine, density)), shot);
      return { base: baseOf(j, engine), ext: j.png ? 'png' : 'jpg', w, h };
    }
    throw new Error('its layout kept growing');
  };
  const runEngine = async (engine) => {
    const b = await (engine ? webkit.launch() : chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] }));
    const ctxs = Object.fromEntries(await Promise.all(DENSITIES.map(async (d) => [d, await b.newContext({ deviceScaleFactor: d, viewport: { width: 1200, height: 800 } })])));
    const queue = [...todo];
    await Promise.all(Array.from({ length: PARALLEL }, async () => {
      const pages = Object.fromEntries(await Promise.all(DENSITIES.map(async (d) => [d, await ctxs[d].newPage()])));
      for (let j = queue.shift(); j; j = queue.shift()) {
        try {
          // the layout (and any growth) found at 2x; the other densities at exactly that layout
          const got = await capture(pages[2], j, engine, 2);
          for (const d of DENSITIES) if (d !== 2) await capture(pages[d], j, engine, d, got);
          ((manifest.posters[j.name] ??= {})[j.kind] ??= {})[j.key] ??= {};
          manifest.posters[j.name][j.kind][j.key][engine || 'c'] = got;
        } catch (e) { failures.push(`${j.name} ${j.kind} ${j.key} ${engine || 'chromium'}: ${String(e.message ?? e).split('\n')[0]}`); }
      }
      for (const p of Object.values(pages)) await p.close();
    }));
    await b.close();
  };
  await Promise.all([runEngine(''), runEngine('wk')]);
  server.close();
  // A placeholder per effect: its card-shaped poster (the shape nearest a card's 1.6, Chromium's, at 0.7) drawn 32 px
  // wide, as a WebP in the page itself (site.json). It is under every poster of the effect (globals.css, .fxv), so a
  // view whose poster image has not been decoded yet (WebKit, a reload) shows its picture, blurred, never a flat box.
  {
    const b = await chromium.launch();
    const page = await b.newPage();
    manifest.placeholders ??= {};
    for (const name of new Set(todo.map((j) => j.name))) {
      const demo = manifest.posters[name]?.demo ?? manifest.posters[name]?.plain;
      if (!demo) continue;
      const key = Object.keys(demo).filter((k) => demo[k].c).sort((a, z) => Math.abs(demo[a].c.w / demo[a].c.h - 1.6) - Math.abs(demo[z].c.w / demo[z].c.h - 1.6))[0];
      if (!key) continue;
      const x = demo[key].c, file = join(posterDir, `${densityFile(x.base, 0.7)}.${x.ext}`);
      if (!existsSync(file)) continue;
      const src = `data:image/${x.ext === 'png' ? 'png' : 'jpeg'};base64,${readFileSync(file).toString('base64')}`;
      manifest.placeholders[name] = await page.evaluate(async (src) => { const im = new Image(); im.src = src; await im.decode(); const w = 32, h = Math.max(1, Math.round((32 * im.height) / im.width)); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h); return c.toDataURL('image/webp', 0.5); }, src).catch(() => null);
    }
    await b.close();
  }
  for (const j of todo) manifest.inputs[j.name] = j.name === 'lettering' ? globalHash : effectHash(j.name);
  manifest.global = globalHash;
  // A shape that failed is not kept: its effect then has no posters of that kind (sync-effects.mjs).
  for (const f of failures) console.error(`capture-posters: FAILED ${f}`);
  for (const f of failures) { const [name, kind, key, en] = f.split(' '); delete manifest.posters[name]?.[kind]?.[key]?.[en === 'chromium' ? 'c' : 'wk']; delete manifest.inputs[name]; }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 1) + '\n');
  console.log(`capture-posters: captured ${(todo.length * 2 - failures.length) * DENSITIES.length} posters${failures.length ? `, ${failures.length} failed` : ''}; building the site again with them`);
  // The site again, so its pages carry the new posters and their sizes.
  execFileSync(process.execPath, [join(site, 'scripts', 'sync-effects.mjs')], { cwd: site, stdio: 'inherit' });
  execFileSync(process.execPath, [join(site, 'scripts', 'verify-output.mjs')], { cwd: site, stdio: 'inherit' });
  execFileSync(join(site, 'node_modules', '.bin', 'next'), ['build'], { cwd: site, stdio: 'inherit' });
  if (failures.length) process.exitCode = 1;
}
// The capture page is a build tool, not part of the site.
// (kept in .capture/, out of the site, for scripts/poster-check.mjs: the phone frame against its own layout)
const keep = join(site, '.capture');
rmSync(keep, { recursive: true, force: true });
mkdirSync(keep, { recursive: true });
for (const f of ['capture.html', 'capture.txt', 'capture']) if (existsSync(join(outDir, f))) cpSync(join(outDir, f), join(keep, f), { recursive: true });
for (const f of ['capture.html', 'capture.txt']) rmSync(join(outDir, f), { force: true });
rmSync(join(outDir, 'capture'), { recursive: true, force: true });
