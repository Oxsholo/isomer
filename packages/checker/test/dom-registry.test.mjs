import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, SWIFTSHADER_FLAGS } from '../live/runner.mjs';
import { pixels } from '../live/pixels.mjs';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const react = createRequire(new URL('../../react/package.json', import.meta.url));
const { build } = react('esbuild'), { chromium } = react('playwright');
const compiler = createRequire(new URL('../../compiler/package.json', import.meta.url));

test('the registry installs native Swing and its complete runtime, rendering the same frames as the raw scene', { timeout: 60000 }, async () => {
  const folder = mkdtempSync(join(tmpdir(), 'isomer-dom-registry-'));
  const put = (path, content) => { const full = join(folder, path); mkdirSync(dirname(full), { recursive: true }); writeFileSync(full, content); };
  const copy = path => put(path, readFileSync(join(REPO, path)));
  let browser, server, reference;
  try {
    // Build in isolation, so a test never rewrites another worker's delivery outputs.
    copy('registry/build.mjs'); copy('packages/compiler/package.json');
    // the registry asks the checker library what score may be shown
    for (const dir of ['packages/checker/lib']) for (const f of readdirSync(join(REPO, dir), { recursive: true })) {
      if (!statSync(join(REPO, dir, f)).isDirectory()) copy(`${dir}/${f}`);
    }
    // The registry builds what the catalog lists; this test's catalog is the two effects it copies.
    put('catalog.json', JSON.stringify({ effects: [{ name: 'swing' }, { name: 'ember' }] }));
    mkdirSync(join(folder, 'node_modules'));
    symlinkSync(dirname(compiler.resolve('yaml/package.json')), join(folder, 'node_modules/yaml'), 'dir');
    for (const name of ['swing', 'ember']) {
      // the item, its spec, and every file it embeds (the build checks the embedded copies against them); no parity
      // record, so no score: the test never depends on whether the iPhone run has happened
      copy(`effects/${name}/registry-item.json`); copy(`specs/${name}.yaml`);
      const ci = JSON.parse(readFileSync(join(REPO, `effects/${name}/registry-item.json`), 'utf8'));
      for (const f of [...ci.files, ...(ci.isomer?.platforms?.ios?.files ?? [])]) copy(f.path);
      copy(`packages/react/src/${name[0].toUpperCase() + name.slice(1)}.tsx`);
    }
    copy('packages/react/src/useIsomerCanvas.ts'); copy('packages/react/src/live.ts');
    const runtimeDir = 'packages/react/src/runtimes/swing';
    for (const file of readdirSync(join(REPO, runtimeDir))) copy(`${runtimeDir}/${file}`);
    execFileSync(process.execPath, [join(folder, 'registry/build.mjs')], { cwd: folder, stdio: 'pipe' });
    const item = JSON.parse(readFileSync(join(folder, 'registry/out/swing.json')));
    assert.equal(item.isomer.platforms.web.mount, 'dom');
    assert.equal(item.isomer.platforms.web.component, 'Swing');
    assert.ok(!item.files.some(f => /IsomerFrame|\.html$|\.glsl\.js$/.test(f.path)));
    const component = item.files.find(f => f.path.endsWith('/swing.tsx'));
    assert.match(component.content, /return <div ref=\{ref\}/);
    assert.doesNotMatch(component.content, /useIsomerCanvas\(/);
    for (const file of readdirSync(join(REPO, runtimeDir))) {
      assert.equal(item.files.find(f => f.path.endsWith('/' + file))?.content, readFileSync(join(REPO, runtimeDir, file), 'utf8'), `${file} matches the React package`);
    }
    const ember = JSON.parse(readFileSync(join(folder, 'registry/out/ember.json')));
    const compilerItem = JSON.parse(readFileSync(join(folder, 'effects/ember/registry-item.json')));
    for (const file of compilerItem.files) assert.equal(ember.files.find(f => f.path.endsWith('/' + file.path.split('/').pop())).content, file.content);
    assert.match(ember.files.find(f => f.path.endsWith('/ember.tsx')).content, /return <canvas/);

    const installed = join(folder, 'installed');
    const output = execFileSync(process.execPath, [join(REPO, 'packages/cli/bin/isomer.mjs'), 'add', 'swing', '--registry', join(folder, 'registry/out'), '--web', installed], { cwd: folder, encoding: 'utf8' });
    assert.match(output, /wrote .*swing\.tsx/);
    console.log(output.trim());
    put('installed/entry.tsx', `import { createRoot } from 'react-dom/client';import { flushSync } from 'react-dom';import { Swing } from './components/isomer/swing';
const root=createRoot(document.getElementById('root')!);
(window as any).show=(props:any)=>flushSync(()=>root.render(<Swing {...props}/>));
(window as any).show({time:0});`);
    put('installed/index.html', '<!doctype html><style>html,body,#root{margin:0;width:402px;height:874px;background:#111815;overflow:hidden}</style><div id="root"></div><script type="module" src="./bundle.js"></script>');
    await build({ entryPoints: [join(installed, 'entry.tsx')], outfile: join(installed, 'bundle.js'), bundle: true, format: 'esm', jsx: 'automatic', logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"' }, nodePaths: [dirname(dirname(react.resolve('react/package.json')))] });
    server = await serve(installed); reference = await serve(REPO);
    browser = await chromium.launch({ args: SWIFTSHADER_FLAGS });
    const context = await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1 });
    const page = await context.newPage(), raw = await context.newPage(), errors = [];
    for (const p of [page, raw]) {
      p.on('pageerror', e => errors.push(e.message));
      p.on('console', m => { if (m.type() === 'error' || /Too many active WebGL contexts/.test(m.text())) errors.push(m.text()); });
      p.on('requestfailed', r => errors.push(r.url()));
      p.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    }
    await page.goto(server.url + '/index.html');
    await page.waitForFunction(() => document.querySelector('#root > div > div')?.style.width);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('canvas, iframe').count(), 0);
    const outputDir = process.env.ISOMER_LIVE_TEST_ARTIFACTS && join(process.env.ISOMER_LIVE_TEST_ARTIFACTS, 'registry-swing');
    if (outputDir) mkdirSync(outputDir, { recursive: true });
    await raw.goto(`${reference.url}/effects/swing/web/index.html?raw&t=0`);
    await raw.waitForFunction(() => document.title === 'ready');
    for (const props of [{ time: 0 }, { time: 0.24 }, { time: 4 }, { time: 0.24, kick: -360 }]) {
      await page.evaluate(props => window.show(props), props);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await raw.evaluate(props => window.__isomer.render(props.time, props.kick === undefined ? {} : { kick: props.kick }), props);
      await raw.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const shapes = root => [...root.children].map(child => ({ style: child.style.cssText, text: child.textContent }));
      assert.deepEqual(await page.locator('#root > div').evaluate(shapes), await raw.locator('body > div').evaluate(shapes), `installed geometry ${JSON.stringify(props)}`);
      const suffix = `t${props.time}${props.kick ? '-kick' : ''}.png`;
      const shot = join(outputDir ?? folder, 'installed-' + suffix), expected = join(outputDir ?? folder, 'raw-' + suffix);
      await page.screenshot({ path: shot }); await raw.screenshot({ path: expected });
      // Native glyphs and promoted shape layers may rasterize slightly differently after
      // a prop update. Require exact shape geometry above and the existing parity gate here.
      const score = execFileSync(process.execPath, [join(REPO, 'packages/checker/score/score.mjs'), expected, shot], { encoding: 'utf8' });
      const headline = Number(/headline\s+([\d.]+)/.exec(score)?.[1]);
      assert.ok(headline >= 95, score);
      console.log(`installed Swing ${JSON.stringify(props)}: geometry identical; headline ${headline}`);
    }
    await page.evaluate(() => window.show({}));
    await page.waitForTimeout(200);
    const a = pixels(await page.screenshot()).hash;
    await page.waitForTimeout(250);
    assert.notEqual(pixels(await page.screenshot()).hash, a, 'installed native component plays');
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    if (server) await server.close();
    if (reference) await reference.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
