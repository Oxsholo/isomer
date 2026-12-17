import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve, join, extname, sep } from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { createServer } from 'node:http';

export const root = resolve(fileURLToPath(new URL('../../', import.meta.url)));
export const { chromium } = createRequire(new URL('../checker/web/package.json', import.meta.url))('playwright');
export const launchOptions = { args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--disable-lcd-text'] };
export function identifier(value) {
  if (!/^[a-zA-Z0-9_-]+$/.test(value ?? '')) throw new Error(`Invalid effect or variant: ${value}`);
  return value;
}
export function argumentsFor(defaults, boolean = []) {
  const options = { ...defaults }, positional = [];
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('--')) { positional.push(arg); continue; }
    const key = arg.slice(2);
    if (boolean.includes(key)) options[key] = true;
    else if (Object.hasOwn(defaults, key) && args[i + 1] && !args[i + 1].startsWith('--')) options[key] = args[++i];
    else throw new Error(`Unknown option or missing value: ${arg}`);
  }
  return { options, positional };
}
export async function effectNames() {
  const entries = await readdir(join(root, 'effects'), { withFileTypes: true });
  const names = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    try { await readFile(join(root, 'effects', entry.name, 'web/index.html')); names.push(entry.name); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  return names.sort();
}
export async function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
  const server = createServer(async (req, res) => {
    try {
      const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
      if (!path.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
      const data = await readFile(path);
      res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }); res.end(data);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((resolve, reject) => server.close(e => e ? reject(e) : resolve())) };
}
