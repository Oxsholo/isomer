// isomer build: one spec in, every generated file out (as { path, content }, paths relative to the repo root).
import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve, sep, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSpec, shaderParams, SpecError, SCENE_KINDS } from './spec.mjs';
import { glslToMsl, GlslError } from './glsl-to-msl.mjs';
import { emitMetal } from './emit-metal.mjs';
import { emitGlslModule, emitRuntime, emitIndexHtml, emitGlsl, emitKnobsJson, emitKnobGroupsJson, emitImageModule, fragmentParts, fragmentShader } from './emit-web.mjs';
import { emitSwiftView, emitSwiftShim } from './emit-swift.mjs';
import { emitDomRuntime, emitDomIndexHtml } from './emit-dom.mjs';
import { emitSceneView, emitSceneShim } from './emit-swiftui-scene.mjs';
import { emitRegistryItem } from './emit-registry.mjs';
import { upsertSkillLine } from './emit-skill.mjs';
import { emitFixture } from './emit-fixture.mjs';
import { validateGlsl, validateMetal } from './validate.mjs';
import { shaderHelpers, shaderSource } from './shader-helpers.mjs';
import { prepareImage } from './emit-image.mjs';
import { pngInfo } from './png.mjs';

export const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url)).replace(/[\\/]$/, '');
export const SWIFT_DIR = 'apps/showcase-ios/Sources/Generated';
export const SKILL_FILE = 'skill/EFFECTS.md';
// Every scene that animates vendors this file unchanged (packages/runtime-web tests that the copies match).
export const SPRING_JS = 'packages/runtime-web/spring.js';
// A shader spec with `live:` ships this hand-written file next to its view (IsomerMotion, IsomerLive, IsomerSpring).
export const LIVE_SWIFT = 'apps/showcase-ios/Sources/Native/IsomerMotion.swift';
// A spec with live.inputs.trail also vendors the web recorder next to its runtime and ships the SwiftUI one.
export const TRAIL_JS = 'packages/runtime-web/trail.js';
export const TRAIL_SWIFT = 'apps/showcase-ios/Sources/Native/IsomerTrail.swift';

export function build(specPath, { root = REPO_ROOT } = {}) {
  const spec = loadSpec(specPath);
  const rel = relative(root, resolve(specPath)).split(sep).join('/');
  spec.rel = rel.startsWith('../') ? resolve(specPath) : rel; // banner path; specs outside the repo keep their absolute path
  spec.dir = dirname(resolve(specPath)); // fixture.image is relative to the spec
  return SCENE_KINDS.includes(spec.kind) ? buildScene(spec, root) : buildShader(spec, root);
}

function finish(spec, files, root) {
  const iosExtra = [...(spec.live && !SCENE_KINDS.includes(spec.kind) ? [LIVE_SWIFT] : []), ...(spec.live?.trail ? [TRAIL_SWIFT] : [])]
    .map(path => ({ path, content: readFileSync(join(REPO_ROOT, path), 'utf8') }));
  files.push({ path: `effects/${spec.name}/registry-item.json`, content: emitRegistryItem(spec, files, iosExtra) });
  const skillPath = join(root, SKILL_FILE);
  files.push({ path: SKILL_FILE, content: upsertSkillLine(existsSync(skillPath) ? readFileSync(skillPath, 'utf8') : undefined, spec) });
  return files;
}

function buildScene(spec, root) {
  const { name } = spec;
  const dir = `effects/${name}`;
  const files = [
    { path: `${dir}/knobs.json`, content: emitKnobsJson(spec.knobs) },
    { path: `${dir}/knob-groups.json`, content: emitKnobGroupsJson(spec.knobs) },
    { path: `${dir}/fixture.json`, content: emitFixture(spec) },
    { path: `${dir}/web/${name}.js`, content: emitDomRuntime(spec) },
    { path: `${dir}/web/index.html`, content: emitDomIndexHtml(spec) },
    { path: `${SWIFT_DIR}/${spec.view}.swift`, content: emitSceneView(spec) },
    { path: `${SWIFT_DIR}/${spec.view}+TestMode.swift`, content: emitSceneShim(spec) },
  ];
  if (spec.animations.length) files.splice(3, 0, { path: `${dir}/web/spring.js`, content: readFileSync(join(REPO_ROOT, SPRING_JS), 'utf8') });
  if (spec.live) files.push({ path: `${dir}/web/scene-live.js`, content: readFileSync(new URL('./scene-live.js', import.meta.url), 'utf8') });
  if (spec.shapes.some(s => s.shape === 'text')) {
    // A data URL keeps the shared font available after registry installation, without a site-relative URL.
    const font = readFileSync(join(REPO_ROOT, 'effects/_shared/fonts/MonaSans-latin.woff2')).toString('base64');
    const license = readFileSync(join(REPO_ROOT, 'effects/_shared/fonts/MonaSans-OFL.txt'), 'utf8');
    files.push({ path: `${dir}/web/scene-font.js`, content: `/* ${license.replaceAll('*/', '* /')} */
const source = 'url(data:font/woff2;base64,${font})';
const key = Symbol.for('isomer.scene.monaSans');
export function loadSceneFont() {
  if (!document[key]) {
    const face = new FontFace('Mona Sans', source, { weight: '200 900', stretch: '75% 125%' });
    document.fonts.add(face);
    document[key] = face.load();
  }
  return document[key];
}
` });
  }
  return { spec, files: finish(spec, files, root), warnings: [] };
}

// The fixture PNG of an image spec: 8-bit RGB or RGBA of exactly the declared size.
function readFixtureImage(spec) {
  const path = resolve(spec.dir, spec.fixture.image);
  if (!existsSync(path)) throw new SpecError(spec.file, `fixture.image ${spec.fixture.image} does not exist (${path})`);
  const png = readFileSync(path);
  let info;
  try { info = pngInfo(png); } catch { throw new SpecError(spec.file, `fixture.image ${spec.fixture.image} is not a PNG file`); }
  if (info.width !== spec.image.width || info.height !== spec.image.height) throw new SpecError(spec.file, `fixture.image is ${info.width} x ${info.height}, image says ${spec.image.width} x ${spec.image.height}`);
  if (info.bitDepth !== 8 || ![2, 6].includes(info.colorType)) throw new SpecError(spec.file, 'fixture.image must be an 8-bit RGB or RGBA PNG');
  return png;
}

function buildShader(spec, root) {
  let image;
  try { image = prepareImage(spec, () => readFixtureImage(spec)); } catch (e) { throw e instanceof SpecError ? e : new SpecError(spec.file, `text: ${e.message}`); }
  const source = shaderSource(spec);
  const helperLines = shaderHelpers(spec).split('\n').length - 1;
  const where = n => n <= helperLines ? `compiler shader helper line ${n}` : `${spec.rel}:${spec.sourceLine + n - helperLines - 1}`;
  const warnings = [];

  let translated;
  try {
    // a float knob with min and max is trusted to stay within them (the signed overflow check uses that)
    const bounds = Object.fromEntries(spec.knobs.filter(k => k.type === 'float' && (k.min !== undefined || k.max !== undefined))
      .map(k => [k.name, [k.min ?? -Infinity, k.max ?? Infinity]]));
    translated = glslToMsl(source, { name: spec.name, geometry: spec.geometry, bounds, image: !!spec.image, trail: spec.live?.trail ?? null, sharedLines: helperLines });
  } catch (e) {
    if (e instanceof GlslError && e.line) throw new SpecError(spec.file, `shader.source (${where(e.line)}) ${e.message.replace(/^line \d+, col \d+: /, '')}`);
    throw e;
  }
  // undefined maths (pow of a negative base, sqrt of a negative...) fails the build, naming every site
  const fatal = translated.warnings.filter(w => w.fatal);
  if (fatal.length) throw new SpecError(spec.file, `shader.source has ${fatal.length === 1 ? 'a site' : `${fatal.length} sites`} where the maths may be undefined:\n${fatal.map(w => `  ${where(w.line)}: ${w.message}`).join('\n')}`);
  for (const w of translated.warnings) warnings.push(`${where(w.line)} ${w.message}`);
  spec.geometry = translated.geometry;
  const params = shaderParams(spec, translated.params);
  for (const p of params) {
    if ([...translated.helpers, ...translated.consts].includes(p.name)) throw new SpecError(spec.file, `"${p.name}" is both a knob or input and a shader function or constant`);
  }

  const glsl = validateGlsl(fragmentShader(spec, params), {
    mapLine: n => {
      const headLines = fragmentParts(spec, params).head.split('\n').length - 1;
      const line = n - headLines;
      return line >= 1 && line <= source.split('\n').length ? where(line) : `fragment shader line ${n}`;
    },
  });
  if (glsl.error) throw new SpecError(spec.file, glsl.error);
  if (glsl.skipped) warnings.push(glsl.skipped);
  warnings.push(...glsl.warnings ?? []);

  const { name } = spec;
  const dir = `effects/${name}`;
  const metal = emitMetal(spec, translated);
  const files = [
    { path: `${dir}/${name}.glsl`, content: emitGlsl(spec) },
    { path: `${dir}/${name}.metal`, content: metal },
    { path: `${dir}/knobs.json`, content: emitKnobsJson(params) },
    { path: `${dir}/knob-groups.json`, content: emitKnobGroupsJson(spec.knobs) },
    { path: `${dir}/fixture.json`, content: emitFixture(spec) },
    { path: `${dir}/web/${name}.glsl.js`, content: emitGlslModule(spec) },
    { path: `${dir}/web/${name}.js`, content: emitRuntime(spec, params) },
    { path: `${dir}/web/index.html`, content: emitIndexHtml(spec) },
    { path: `${SWIFT_DIR}/${spec.view}.swift`, content: emitSwiftView(spec, params) },
    { path: `${SWIFT_DIR}/${spec.view}+TestMode.swift`, content: emitSwiftShim(spec, params) },
  ];
  // the image both platforms read: next to the effect for the web page, and in the showcase bundle for iOS
  // and as a data URL module for the React component and the registry, which carry text only
  if (image) {
    files.push({ path: `${dir}/${image.file}`, content: image.png }, { path: `${SWIFT_DIR}/${image.file}`, content: image.png });
    files.splice(6, 0, { path: `${dir}/web/${name}.image.js`, content: emitImageModule(spec, image.png) });
  }
  if (spec.live?.trail) files.splice(6, 0, { path: `${dir}/web/trail.js`, content: readFileSync(join(REPO_ROOT, TRAIL_JS), 'utf8') });
  finish(spec, files, root);

  const mtl = validateMetal(metal);
  if (mtl.error) throw new SpecError(spec.file, mtl.error);
  if (mtl.skipped) warnings.push(mtl.skipped);
  warnings.push(...mtl.warnings ?? []);

  return { spec, files, warnings };
}
