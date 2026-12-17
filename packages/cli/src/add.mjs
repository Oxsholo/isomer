// isomer add: fetch a registry item and write its files. Zero dependencies.
import { mkdirSync, readFileSync, writeFileSync, existsSync, lstatSync, realpathSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

const DEFAULT_REGISTRY = 'https://isomer.sh/r';
const USAGE = 'usage: isomer add <name> [--web <dir>] [--swift <dir>] [--registry <url-or-dir>] [--overwrite] [--insecure]';

const FETCH_TIMEOUT_MS = 20_000;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_HOPS = 5;
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

export class CliError extends Error {}

function parseArgs(argv) {
  const o = { registry: process.env.ISOMER_REGISTRY || DEFAULT_REGISTRY };
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new CliError(`${a} needs a value\n${USAGE}`);
      return argv[++i];
    };
    if (a === '--web') o.web = val();
    else if (a === '--swift') o.swift = val();
    else if (a === '--registry') o.registry = val();
    else if (a === '--overwrite') o.overwrite = true;
    else if (a === '--insecure') o.insecure = true;
    else if (a === '--help' || a === '-h') o.help = true;
    else if (a.startsWith('--')) throw new CliError(`unknown flag ${a}\n${USAGE}`);
    else pos.push(a);
  }
  return { o, pos };
}

const isUrl = s => /^https?:\/\//.test(s);

const sizeText = n => (n >= 1024 * 1024 ? `${n / (1024 * 1024)} MB` : `${n} bytes`);

// https always; plain http only for a loopback host and only when the caller passed --insecure.
function checkUrl(href, insecure) {
  const u = new URL(href);
  if (u.protocol === 'https:') return u;
  if (u.protocol === 'http:') {
    if (!LOCAL_HOSTS.has(u.hostname)) throw new CliError(`refusing plain http for ${u.host}: registries must use https (http is allowed only for 127.0.0.1 or localhost with --insecure)`);
    if (!insecure) throw new CliError(`refusing plain http registry ${u.origin}: use https, or pass --insecure to allow http for ${u.hostname}`);
    return u;
  }
  throw new CliError(`refusing ${u.protocol} registry URL ${href}: registries must use https`);
}

// Redirects are followed by hand so every hop is checked against the same https rule.
async function get(href, { insecure, signal }) {
  let url = checkUrl(href, insecure);
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const res = await fetch(url, { redirect: 'manual', signal });
    if (res.status >= 300 && res.status < 400 && res.headers.has('location')) {
      await res.body?.cancel();
      if (hop === MAX_HOPS) break;
      url = checkUrl(new URL(res.headers.get('location'), url).href, insecure);
      continue;
    }
    return res;
  }
  throw new CliError(`registry redirected more than ${MAX_HOPS} times for ${href}`);
}

async function readCapped(res, file, maxBytes, signal) {
  const declared = Number(res.headers.get('content-length'));
  const tooBig = () => new CliError(`registry response for ${file} is larger than the ${sizeText(maxBytes)} limit`);
  if (declared > maxBytes) { await res.body?.cancel(); throw tooBig(); }
  const chunks = [];
  let total = 0;
  if (res.body) {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); throw tooBig(); }
      chunks.push(value);
    }
  }
  signal.throwIfAborted();
  return Buffer.concat(chunks).toString('utf8');
}

async function load(registry, file, { insecure, timeoutMs, maxBytes }) {
  if (isUrl(registry)) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await get(`${registry.replace(/\/+$/, '')}/${file}`, { insecure, signal: ctl.signal });
      if (res.status === 404) { await res.body?.cancel(); return null; }
      if (!res.ok) { await res.body?.cancel(); throw new CliError(`registry answered ${res.status} for ${file}`); }
      return JSON.parse(await readCapped(res, file, maxBytes, ctl.signal));
    } catch (e) {
      if (ctl.signal.aborted) throw new CliError(`registry did not finish answering for ${file} within the ${timeoutMs / 1000} s limit`);
      throw e;
    } finally { clearTimeout(timer); }
  }
  // a registry build that did not finish leaves INCOMPLETE in its folder (packages/checker/lib/outputs.mjs): never install from it
  if (existsSync(join(resolve(registry), 'INCOMPLETE'))) throw new CliError(`${registry} holds INCOMPLETE: the registry build that wrote it did not finish; build it again (node registry/build.mjs)`);
  const p = join(resolve(registry), file);
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
}

async function fetchItem(registry, name, net) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new CliError(`"${name}" is not a valid effect name (lowercase letters, digits, dashes)`);
  let item;
  try {
    item = await load(registry, `${name}.json`, net);
  } catch (e) {
    if (e instanceof CliError) throw e;
    throw new CliError(`could not read ${registry}/${name}.json: ${e.message}`);
  }
  if (item) return item;
  let available = '';
  try {
    const index = await load(registry, 'index.json', net);
    if (index?.items?.length) available = ` Available: ${index.items.map(i => i.name).join(', ')}.`;
  } catch { /* the list is a courtesy */ }
  throw new CliError(`unknown effect "${name}" in ${registry}.${available}`);
}

// Nearest existing ancestor resolved through symlinks, plus the part that does not exist yet.
function realPlanned(path) {
  const rest = [];
  let p = resolve(path);
  while (!existsSync(p) && dirname(p) !== p) { rest.unshift(basename(p)); p = dirname(p); }
  return join(realpathSync(p), ...rest);
}

const inside = (root, p) => p === root || p.startsWith(root.endsWith(sep) ? root : root + sep);

// A registry file's path is `isomer/<rel>` (web) or `Isomer/<rel>` (iOS); the file lands at <rel> under the
// install folder, so the relative imports the item was built with keep working (the web runtime sits under
// runtimes/<name>/, the React files beside it). Nothing is written here: this decides what would happen and
// refuses anything unsafe.
function plan(root, dir, file, seen) {
  const parts = String(file.path).split(/[\\/]+/).filter(Boolean);
  const rel = parts.slice(1);
  if (!rel.length || rel.some(p => p === '.' || p === '..')) throw new CliError(`registry file has a bad path: ${file.path}`);
  const name = rel.join('/');
  const dest = join(dir, ...rel);
  dir = dirname(dest);
  const realRoot = realPlanned(root);
  if (!inside(realRoot, realPlanned(dir))) throw new CliError(`refusing to write ${dest}: ${dir} resolves outside ${root} (symlink?)`);
  // content is text, or a Buffer for a binary file (the image PNG); either is compared byte for byte
  const bytes = Buffer.isBuffer(file.content) ? file.content : Buffer.from(file.content, 'utf8');
  if (seen.has(dest) && !seen.get(dest).equals(bytes)) throw new CliError(`registry has two different files named ${name}`);
  seen.set(dest, bytes);
  let st = null;
  try { st = lstatSync(dest); } catch { /* does not exist yet */ }
  if (st?.isSymbolicLink()) throw new CliError(`refusing to write ${dest}: it is a symlink`);
  if (st && !st.isFile()) throw new CliError(`refusing to write ${dest}: it is not a regular file`);
  const before = st ? readFileSync(dest) : null;
  return { dir, dest, content: bytes, before, same: before !== null && before.equals(bytes) };
}

function apply(p, wrote) {
  if (!p.same) { mkdirSync(p.dir, { recursive: true }); writeFileSync(p.dest, p.content); }
  wrote.push(`${p.before === null ? 'wrote    ' : p.same ? 'unchanged' : 'updated  '} ${p.dest}`);
}

// The image an effect reads (a text effect's glyph atlas, or a host image's sample) travels base64 in
// isomer.image.png; on iOS it is a PNG file the view loads from the app bundle by name.
function iosImage(name, image) {
  if (!image) return [];
  const { file, png } = image;
  if (typeof file !== 'string' || png?.encoding !== 'base64' || typeof png.content !== 'string') {
    throw new CliError(`${name}: the registry item's isomer.image has no base64 PNG, so the SwiftUI view would have no image`);
  }
  return [{ path: `Isomer/${basename(file)}`, content: Buffer.from(png.content, 'base64') }];
}

// tsconfig and jsconfig files may carry comments and trailing commas.
function readLooseJson(file) {
  try {
    const text = readFileSync(file, 'utf8')
      .replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, str) => str ?? '')
      .replace(/,(\s*[}\]])/g, '$1');
    return JSON.parse(text);
  } catch { return null; }
}

// What the usage hint needs to know about the project the files went into: the folder its package.json is in
// (else the --web folder itself), where an `@/` import points if the project has one, and whether it uses Tailwind.
function projectFacts(webDir) {
  let root = webDir;
  for (let d = webDir; ; d = dirname(d)) {
    if (existsSync(join(d, 'package.json'))) { root = d; break; }
    if (dirname(d) === d) break;
  }
  let alias = null;
  for (const f of ['tsconfig.json', 'tsconfig.app.json', 'jsconfig.json']) {
    const options = readLooseJson(join(root, f))?.compilerOptions;
    const target = options?.paths?.['@/*']?.[0];
    if (typeof target !== 'string' || !target.endsWith('*')) continue;
    alias = resolve(root, options.baseUrl ?? '.', target.slice(0, -1));
    break;
  }
  const pkg = readLooseJson(join(root, 'package.json')) ?? {};
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const tailwind = Object.keys(deps).some(d => d === 'tailwindcss' || d.startsWith('@tailwindcss/'))
    || ['js', 'cjs', 'mjs', 'ts'].some(ext => existsSync(join(root, `tailwind.config.${ext}`)));
  return { root, alias, tailwind };
}

// The registry's usage lines assume a shadcn project: an `@/` import and a Tailwind height class. Rewrite them
// for the project at hand: the `@/` path only where that alias reaches the installed files, otherwise a path
// relative to the --web folder; a plain style height where there is no Tailwind (h-96 is 384 px).
export function webUsage(lines, webDir, name, shown = webDir) {
  const installed = join(webDir, 'components', 'isomer');
  const { alias, tailwind } = projectFacts(webDir);
  const posix = p => p.split(sep).join('/');
  const underAlias = alias !== null && inside(alias, installed);
  const from = underAlias ? `@/${posix(relative(alias, installed))}/${name}` : `./components/isomer/${name}`;
  const out = lines.map(l => l
    .replace(`"@/components/isomer/${name}"`, `"${from}"`)
    .replace('<div className="h-96">', tailwind ? '<div className="h-96">' : '<div style={{ height: 384 }}>'));
  if (!underAlias && out.some(l => l.includes(`"${from}"`))) out.push(`(the import path is relative to ${shown}; adjust it for files in other folders)`);
  return out;
}

export async function add(argv, { log = console.log, timeoutMs = FETCH_TIMEOUT_MS, maxBytes = MAX_BYTES } = {}) {
  const { o, pos } = parseArgs(argv);
  if (o.help) { log(USAGE); return 0; }
  if (pos[0] !== 'add' || pos.length !== 2) throw new CliError(USAGE);
  const name = pos[1];
  const item = await fetchItem(o.registry, name, { insecure: o.insecure, timeoutMs, maxBytes });
  const meta = item.isomer ?? {};
  const iosFiles = meta.platforms?.ios?.files ?? [];

  if (!o.web && !o.swift) {
    log(`${item.title ?? name}: ${item.description ?? ''}`);
    log('Nothing written. Pass --web <project dir> and/or --swift <app target dir>.');
    log(`Web users can equally run: npx shadcn@latest add ${o.registry.replace(/\/+$/, '')}/${name}.json`);
    return 1;
  }
  if (o.web && !(item.files ?? []).length) throw new CliError(`${name} is iOS only: use --swift, not --web`);
  if (o.swift && !iosFiles.length) throw new CliError(`${name} has no SwiftUI files in this registry`);

  const plans = [], seen = new Map();
  if (o.web) for (const f of item.files ?? []) plans.push(plan(resolve(o.web), join(resolve(o.web), 'components', 'isomer'), f, seen));
  if (o.swift) for (const f of [...iosFiles, ...iosImage(name, meta.image)]) plans.push(plan(resolve(o.swift), join(resolve(o.swift), 'Isomer'), f, seen));
  const edited = plans.filter(p => p.before !== null && !p.same);
  if (edited.length && !o.overwrite) {
    throw new CliError(`${edited.length} file(s) already exist with different content, so nothing was written:\n${edited.map(p => `  ${p.dest}`).join('\n')}\nPass --overwrite to replace them.`);
  }
  const wrote = [];
  for (const p of plans) apply(p, wrote);
  for (const w of wrote) log(w);

  if (o.web) { log('\nWeb:'); for (const l of webUsage(meta.usage?.web ?? [], resolve(o.web), name, o.web)) log(`  ${l}`); }
  if (o.swift) {
    const metal = iosFiles.some((f) => /\.metal$/.test(f.path ?? f.target ?? f.name ?? ''));
    log(`\nSwiftUI (Isomer/ must be in your app target${metal ? ', .metal file included' : ''}: automatic in a synced folder, else drag it into Xcode):`);
    if (meta.image) log(`  ${meta.image.file} must be in the target's Copy Bundle Resources: the view loads it by name${meta.image.text ? ' as its default image' : ' (a sample of the image the view takes)'}.`);
    for (const l of meta.usage?.ios ?? []) log(`  ${l}`);
  }
  for (const n of meta.notes ?? []) log(`note: ${n}`);
  if (meta.parity) log(`\nParity ${meta.parity.headline}/100 (web vs iPhone simulator): ${meta.parity.url}`);
  return 0;
}
