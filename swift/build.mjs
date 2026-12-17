#!/usr/bin/env node
// Builds the Swift package from the registry: swift/Sources/Isomer/ holds every shipped effect's SwiftUI view,
// its Metal shader and any image it reads, as one module named Isomer. Package.swift at the repo root points
// here, so `https://github.com/Oxsholo/isomer` is the package URL.
//   node registry/build.mjs && node swift/build.mjs
//   --check: build into a temporary folder and exit 1 if the committed package differs (npm test and
//   registry/build.mjs --release run it). --registry <dir>: read the registry from <dir> instead of registry/out.
// The registry's Swift files are written for copying into an app target: they are internal, they look their
// shader up in the app's default Metal library and their image in the main bundle. Inside a package each of
// those has to point at the package's own bundle, so this script makes the views public and rewrites the two
// lookups. The rewrites are exact strings; a view that does not match fails the build rather than ship broken.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { MARKER, markIncomplete, takeLock, unfinished } from '../packages/checker/lib/outputs.mjs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const k = process.argv.indexOf('--registry');
const REG = k > 0 ? resolve(process.argv[k + 1]) : join(ROOT, 'registry/out');
const COMMITTED = join(ROOT, 'swift/Sources/Isomer');
let OUT = COMMITTED;
// the registry must be a finished build; writing the committed package takes the outputs lock and marks it INCOMPLETE
const notReady = unfinished(REG, ['index.json'], ROOT);
if (notReady) { console.error(`swift/build.mjs: the registry ${notReady} (node registry/build.mjs)`); process.exit(1); }
if (!CHECK) { try { takeLock(ROOT, 'node swift/build.mjs'); } catch (e) { console.error(`swift/build.mjs: ${e.message}`); process.exit(1); } }
// --check builds into a temporary folder, made only now (after the refusals above) and removed at exit
if (CHECK) { OUT = join(mkdtempSync(join(tmpdir(), 'isomer-swift-check-')), 'Isomer'); process.on('exit', () => rmSync(join(OUT, '..'), { recursive: true, force: true })); }
const index = JSON.parse(readFileSync(join(REG, 'index.json'), 'utf8'));

// Replace every occurrence of `from`, and fail if it is not there at least `min` times.
function must(text, from, to, where, min = 1) {
  const n = text.split(from).length - 1;
  if (n < min) throw new Error(`${where}: expected ${from} (found ${n})`);
  return text.replaceAll(from, to);
}

function publicView(name, file, hasShader) {
  const view = basename(file.path, '.swift');
  let s = file.content;
  s = must(s, `\nstruct ${view}: View {`, `\npublic struct ${view}: View {`, file.path);
  s = must(s, '\n    init(', '\n    public init(', file.path);
  s = must(s, '\n    var body: some View {', '\n    public var body: some View {', file.path);
  // A scene (no .metal file) has no shader to look up.
  if (hasShader) s = must(s, `ShaderLibrary.${name}(`, `ShaderLibrary.bundle(.module).${name}(`, file.path);
  if (s.includes('bundleImage(')) {
    s = must(s, '\n    static func bundleImage(', '\n    public static func bundleImage(', file.path);
    s = must(s, 'UIImage(named: name)?.cgImage', 'UIImage(named: name, in: .module, with: nil)?.cgImage', file.path);
  }
  if (/\bUIImage\(named: [^,)]*\)/.test(s)) throw new Error(`${file.path}: an image is still loaded from the main bundle`);
  if (/ShaderLibrary\.(?!bundle)/.test(s)) throw new Error(`${file.path}: a shader is still looked up in the default library`);
  return s;
}

const finish = markIncomplete([OUT]);
for (const f of readdirSync(OUT)) if (f !== MARKER) rmSync(join(OUT, f), { recursive: true, force: true });
mkdirSync(join(OUT, 'Shaders'), { recursive: true });
mkdirSync(join(OUT, 'Resources'), { recursive: true });
const shared = new Map();   // IsomerMotion.swift and any other file shared between effects: identical or fail
const views = [];
let images = 0;
for (const { name } of index.items) {
  const item = JSON.parse(readFileSync(join(REG, `${name}.json`), 'utf8'));
  const hasShader = item.isomer.platforms.ios.files.some(f => f.path.endsWith('.metal'));
  for (const f of item.isomer.platforms.ios.files) {
    const b = basename(f.path);
    if (b.endsWith('.metal')) writeFileSync(join(OUT, 'Shaders', b), f.content);
    else if (b === `${item.isomer.platforms.ios.view}.swift`) { writeFileSync(join(OUT, b), publicView(name, f, hasShader)); views.push(item.isomer.platforms.ios.view); }
    else if (b.endsWith('.swift')) {
      if (shared.has(b) && shared.get(b) !== f.content) throw new Error(`${name}: ${b} differs from the copy another effect ships`);
      shared.set(b, f.content);
    } else throw new Error(`${name}: unexpected iOS file ${f.path}`);
  }
  const image = item.isomer.image;
  if (image) {
    if (image.png?.encoding !== 'base64') throw new Error(`${name}: isomer.image has no base64 PNG`);
    writeFileSync(join(OUT, 'Resources', basename(image.file)), Buffer.from(image.png.content, 'base64'));
    images++;
  }
}
for (const [b, content] of shared) writeFileSync(join(OUT, b), content);
// Without a resource the package has no Bundle.module, which every view needs for its shader.
if (!images) writeFileSync(join(OUT, 'Resources', 'isomer-package.txt'), 'Isomer package resources\n');

writeFileSync(join(OUT, 'Isomer.swift'), `// Generated by swift/build.mjs from registry/. Do not edit; run \`isomer registry\`.
// One SwiftUI view per effect, public, with the knobs as init arguments. The Metal shaders compile into this
// package's bundle; nothing has to be added to the app target.
import SwiftUI

public enum Isomer {
    /// Every effect in this package, by view name.
    public static let views: [String] = [
${views.map(v => `        "${v}",`).join('\n')}
    ]
}
`);
if (!CHECK) console.log(`wrote ${views.length} views, ${readdirSync(join(OUT, 'Shaders')).length} shaders, ${shared.size} shared files, ${images} images to swift/Sources/Isomer/`);

finish();
if (CHECK) {
  const files = (dir) => existsSync(dir) ? readdirSync(dir, { recursive: true }).filter((f) => statSync(join(dir, f)).isFile()).sort() : [];
  const want = files(OUT), have = files(COMMITTED);
  const differ = [...new Set([...want, ...have])].filter((f) => !want.includes(f) || !have.includes(f) || !readFileSync(join(OUT, f)).equals(readFileSync(join(COMMITTED, f))));
  rmSync(join(OUT, '..'), { recursive: true, force: true });
  if (differ.length) {
    console.error(`swift/Sources/Isomer is not what the registry gives (${differ.length} files, e.g. ${differ.slice(0, 3).join(', ')}); run isomer registry`);
    process.exit(1);
  }
  console.log(`swift/Sources/Isomer matches the registry (${have.length} files)`);
}
