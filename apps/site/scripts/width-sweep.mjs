// After a build: nothing on the docs, effect and catalogue pages gets smaller as the window gets wider.
// In Chromium and WebKit (Playwright build), at every width from 1440 to 1940 px in 1 px steps (and at 1280):
//   Ember's page: the browser frame (width, and its view's height), the phone frame (width, height), the Knobs panel,
//     the sidebar and the docs column;
//   the docs introduction: the docs column and the body text's width;
//   the catalogue: the first card's width and its picture's height.
// Each must never get smaller from one pixel to the next, must be a whole number of pixels (a demo at a fraction of a
// pixel is resampled; the body text, 68 characters wide, is exempt), and must be what it was before the wide layout at
// 1280 and 1440 (browser 636 x 446, phone 236 x 486, Knobs 904, sidebar 232, card 384 x 236, body text about 627).
// An earlier fault was the browser frame shrinking from 636 to 563 px between 1499 and 1500 px, as the wider spacing
// arrived all at once.
// Where the browser frame, the phone frame and the first card sit on the page must be whole pixels at every width too:
// at an odd window width a centred page was half a pixel over, and WebKit resampled Halftone's dots in the phone frame.
// The widths are measured by resizing one loaded page; a fresh load at 1499, 1500, 1536, 1597 and 1598 must measure
// the same.
// The homepage install command at 390, 1280, 1440 and 1920: shown whole (no ellipsis), the same as what the button
// copies, one line on a desktop, and `--web .` never split across lines (ONLY=command runs just this).
// Control (must fail): the wider spacing and a larger phone switched on at once from 1500 px (that earlier fault).
//   node scripts/width-sweep.mjs   BROWSERS=webkit   FROM=1440 TO=1940   CSV=path/to/widths.csv   ONLY=control
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(site, '..', '..');
const OUT = join(site, 'out');
const pw = createRequire(join(repo, 'packages', 'checker', 'web', 'package.json'))('playwright');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };
const server = createServer((rq, res) => { const p = normalize(decodeURIComponent(new URL(rq.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, ''); const f = [join(OUT, p), join(OUT, p + '.html'), join(OUT, p, 'index.html')].find((x) => x.startsWith(OUT) && existsSync(x) && statSync(x).isFile()); if (!f) { res.writeHead(404); res.end(); return; } res.setHeader('content-type', types[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f)); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}`;
let pass = 0, fail = 0;
const ok = (c, what, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${d ? `  (${d})` : ''}`); return c; };

const FROM = Number(process.env.FROM ?? 1440), TO = Number(process.env.TO ?? 1940);
const BROWSERS = (process.env.BROWSERS ?? 'chromium,webkit').split(',');
const only = process.env.ONLY;
const H = 900;

// what is measured on each page, in CSS pixels
const PAGES = {
  ember: { path: '/effects/ember', cols: ['browser_w', 'browser_view_h', 'phone_w', 'phone_h', 'knobs_w', 'side_w', 'doc_w'],
    read: () => { const r = (s) => document.querySelector(s)?.getBoundingClientRect(); const k = document.querySelector('.knobs-grid')?.parentElement?.getBoundingClientRect();
      return { browser_w: r('.doc .browser')?.width, browser_view_h: r('.doc .browser-view')?.height, phone_w: r('.doc .phone')?.width, phone_h: r('.doc .phone')?.height,
        knobs_w: k?.width, side_w: r('.docs > .side')?.width, doc_w: r('.docs > .doc')?.width,
        browser_x: r('.doc .browser')?.x, browser_y: r('.doc .browser')?.y + scrollY, phone_x: r('.doc .phone')?.x, phone_y: r('.doc .phone')?.y + scrollY }; } },
  docs: { path: '/docs', cols: ['doc_w', 'prose_w'],
    read: () => { const r = (s) => document.querySelector(s)?.getBoundingClientRect(); return { doc_w: r('.docs > .doc')?.width, prose_w: r('.doc .prose')?.width }; } },
  catalogue: { path: '/effects', cols: ['card_w', 'card_pic_h'],
    read: () => { const r = (s) => document.querySelector(s)?.getBoundingClientRect(); return { card_w: r('.grid[data-dense] .card')?.width, card_pic_h: r('.grid[data-dense] .card .preview')?.height,
      card_x: r('.grid[data-dense] .card .preview')?.x, card_y: r('.grid[data-dense] .card .preview')?.y + scrollY }; } },
};
// before the wide layout (1440 and below)
const BEFORE = { browser_w: 636, browser_view_h: 446, phone_w: 236, phone_h: 486, knobs_w: 904, side_w: 232, doc_w: 904, card_w: 384, card_pic_h: 236 };
// the body text is 68 characters wide, so a fraction of a pixel: it is held to never smaller and as before, not to whole pixels
const TEXT = { prose_w: 626.8 };
const WIDTHS = [1280, ...Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i)];
const FRESH = [1499, 1500, 1536, 1597, 1598].filter((w) => w >= FROM && w <= TO);

// the earlier 1500 px rule, as the control: everything wider at once
const FAULT = `@media (min-width: 1500px) { .docs { --side-w: 248px !important; gap: 96px !important; }
  .doc .stage { gap: 48px !important; --phone-pw: 245px !important; --phone-ph: 505px !important; } }`;

// the page's entrance (cards rising into place) over, so a position is where the card rests
const settled = (p) => p.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity), null, { timeout: 15000 }).catch(() => {});
async function sweep(b, name, page, widths, css) {
  const p = await b.newPage({ viewport: { width: widths[0], height: H } });
  await p.goto(url + page.path, { waitUntil: 'load' });
  if (css) await p.addStyleTag({ content: css });
  await settled(p);
  const rows = [];
  for (const w of widths) {
    await p.setViewportSize({ width: w, height: H });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    rows.push({ w, ...(await p.evaluate(page.read)) });
  }
  await p.close();
  return rows;
}

// where each demo sits: on a whole pixel at every width (half a pixel over, WebKit resamples it), not held to growing
const AT = { ember: ['browser_x', 'browser_y', 'phone_x', 'phone_y'], catalogue: ['card_x', 'card_y'], docs: [] };
// the faults in a series of rows: missing, a fraction of a pixel, smaller than at the narrower width, not as before
function faults(rows, cols, at = []) {
  const out = [];
  for (const c of at) for (const r of rows) { const v = r[c]; if (typeof v !== 'number') out.push(`${c} missing at ${r.w}`); else if (Math.abs(v - Math.round(v)) > 0.01) out.push(`${c} ${v} at ${r.w} is not a whole pixel`); }
  for (const c of cols) {
    let prev = null;
    for (const r of rows) {
      const v = r[c];
      if (typeof v !== 'number') { out.push(`${c} missing at ${r.w}`); continue; }
      if (!(c in TEXT) && Math.abs(v - Math.round(v)) > 0.01) out.push(`${c} ${v} at ${r.w} is not a whole pixel`);
      if (r.w <= 1440 && c in BEFORE && Math.abs(v - BEFORE[c]) > 0.01) out.push(`${c} ${v} at ${r.w}, was ${BEFORE[c]}`);
      if (r.w <= 1440 && c in TEXT && Math.abs(v - TEXT[c]) > 0.5) out.push(`${c} ${v} at ${r.w}, was about ${TEXT[c]}`);
      if (prev && r.w > prev.w && v < prev.v - 0.01) out.push(`${c} ${prev.v} at ${prev.w} -> ${v} at ${r.w}`);
      prev = { w: r.w, v };
    }
  }
  return out;
}

const csv = [];
const COLS = [...Object.keys(BEFORE), 'prose_w', 'browser_x', 'browser_y', 'phone_x', 'phone_y', 'card_x', 'card_y'];
for (const bn of BROWSERS) {
  const b = await pw[bn].launch(bn === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu'] } : {});
  if (!only || only === 'sweep') {
    for (const [name, page] of Object.entries(PAGES)) {
      const rows = await sweep(b, name, page, WIDTHS);
      for (const r of rows) csv.push([bn, name, r.w, ...COLS.map((c) => r[c] ?? '')]);
      const f = faults(rows, page.cols, AT[name]);
      const at = (w) => rows.find((r) => r.w === w);
      const show = [1440, 1499, 1500, 1536, 1597, 1598, 1728, 1920].filter((w) => at(w)).map((w) => `${w}: ${page.cols.map((c) => at(w)[c]).join(' ')}`).join('; ');
      ok(f.length === 0, `${bn} ${name}: ${page.cols.join(', ')} never smaller at a wider window, whole pixels, as before at 1280 and 1440${AT[name].length ? `; ${AT[name].join(', ')} on whole pixels` : ''}, ${WIDTHS.length} widths`, f.length ? f.slice(0, 6).join('; ') + (f.length > 6 ? `; ${f.length - 6} more` : '') : show);
      // a fresh load measures what the resized page measured
      for (const w of FRESH) {
        const p = await b.newPage({ viewport: { width: w, height: H } });
        await p.goto(url + page.path, { waitUntil: 'load' });
        await settled(p);
        const v = await p.evaluate(page.read); await p.close();
        const diff = page.cols.filter((c) => Math.abs((v[c] ?? NaN) - at(w)[c]) > 0.01);
        ok(diff.length === 0, `${bn} ${name} at ${w}: a fresh load measures the same as the resized page`, diff.map((c) => `${c} ${v[c]} vs ${at(w)[c]}`).join('; '));
      }
    }
  }
  if (!only || only === 'control') {
    const page = PAGES.ember;
    const rows = await sweep(b, 'ember', page, [1490, 1495, 1499, 1500, 1501, 1510], FAULT);
    const f = faults(rows, page.cols);
    ok(f.some((x) => x.startsWith('browser_w')) && f.some((x) => x.startsWith('knobs_w')), `${bn} control: the wider spacing switched on at once from 1500 px fails on the browser frame and Knobs`, f.join('; '));
  }
  if (!only || only === 'command') {
    // The homepage install command is typed by hand as often as it is copied: every character shows (no ellipsis,
    // nothing clipped), the visible text is the copied command, and a flag stays on one line with its value.
    for (const w of [390, 1280, 1440, 1920]) {
      const page = await b.newPage({ viewport: { width: w, height: w === 390 ? 844 : H } });
      await page.goto(`${url}/`, { waitUntil: 'load' });
      const c = await page.evaluate(() => {
        const btn = document.querySelector('.hero-cta .cmd'); const txt = btn?.querySelector('.txt');
        if (!btn || !txt) return null;
        const prompt = txt.querySelector('.prompt')?.textContent ?? '';
        const r = txt.getBoundingClientRect();
        // the lines each `--flag value` pair of the drawn text sits on, measured on the text itself
        const nodes = []; const walk = document.createTreeWalker(txt, NodeFilter.SHOW_TEXT); while (walk.nextNode()) nodes.push(walk.currentNode);
        const all = nodes.map((n) => n.data).join('');
        const at = (i) => { for (const n of nodes) { if (i <= n.data.length) return [n, i]; i -= n.data.length; } return [nodes.at(-1), nodes.at(-1).data.length]; };
        const flags = [...all.matchAll(/--[\w-]+ (?!--)\S+/g)].map((m) => {
          const range = document.createRange(); range.setStart(...at(m.index)); range.setEnd(...at(m.index + m[0].length));
          return [m[0], new Set([...range.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))).size];
        });
        return { copy: btn.getAttribute('data-copy'), shown: txt.textContent.slice(prompt.length).trim(), clipped: txt.scrollWidth - txt.clientWidth,
          inside: r.left >= 0 && r.right <= innerWidth, flags,
          lines: Math.round(r.height / parseFloat(getComputedStyle(txt).lineHeight || '20')) };
      });
      ok(c && c.shown === c.copy && c.clipped <= 0 && c.inside && c.flags.length > 0 && c.flags.every(([, n]) => n === 1),
        `${bn} ${w}: the homepage command shows whole and matches what it copies`, c ? `"${c.shown}", clipped ${c.clipped} px, flags ${c.flags.map(([t, n]) => `${t} on ${n} line(s)`).join(', ')}` : 'no command');
      if (w >= 1280) ok(c && c.lines === 1, `${bn} ${w}: the homepage command is on one line`, c ? `${c.lines} line(s)` : '');
      await page.close();
    }
  }
  await b.close();
}
if (process.env.CSV && csv.length) {
  writeFileSync(process.env.CSV, ['browser,page,width,' + COLS.join(','), ...csv.map((r) => r.join(','))].join('\n') + '\n');
  console.log(`wrote ${csv.length} rows to ${process.env.CSV}`);
}
server.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
