// Spec loading and validation. Shader kinds (background, surface) are checked here; the scene kind
// (micro: shapes moved by springs) is checked in scene.mjs.
import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { parseDocument } from 'yaml';
import { validateScene, SCENE_FIELDS, parseExpr } from './scene.mjs';
import { validateImageFields } from './image-spec.mjs';

export class SpecError extends Error {
  constructor(file, message) { super(`${file}: ${message}`); this.name = 'SpecError'; }
}

export const KNOB_GROUPS = ['Colour', 'Light', 'Shape', 'Motion', 'Texture', 'Interaction'];

export function inferKnobGroup(knob) {
  if (knob.group !== undefined) return knob.group;
  if (knob.type === 'color') return 'Colour';
  if (/speed|drift|rate|weight|damping/i.test(knob.name)) return 'Motion';
  if (/grain|noise|wear/i.test(knob.name)) return 'Texture';
  if (/follow|tilt|depth|reach/i.test(knob.name)) return 'Interaction';
  if (/light|sheen|glow|gloss|intensity|exposure/i.test(knob.name)) return 'Light';
  return 'Shape';
}

export function knobGroups(knobs) {
  const explicitCore = knobs.some(k => k.core !== undefined);
  return Object.fromEntries(knobs.map((knob, index) => [knob.name, {
    group: inferKnobGroup(knob), core: explicitCore ? knob.core === true : index < 4,
  }]));
}

export const SHADER_KINDS = ['background', 'surface'];
export const SCENE_KINDS = ['micro'];
const KINDS = [...SHADER_KINDS, ...SCENE_KINDS];
const FIELDS = ['name', 'kind', 'description', 'knobs', 'inputs', 'live', 'shader', 'surface', 'platforms', 'fixture', 'image', 'text',
  'poster', 'settleAt', 'redraw'];
// Installed clock fields. Scenes also accept poster, while their clock repeats through loop.
const CLOCK_FIELDS = ['poster', 'settleAt', 'redraw'];
// Inputs the spec format knows but shader kinds do not emit yet. Scene kinds list them as documentation:
// in test mode the knobs fix them (a press at t = 0, a pointer jump at t = 0).
const LATER_INPUTS = ['pointer', 'tilt', 'scroll', 'haptic', 'press'];
// Names the generated web, Metal and Swift code use for themselves.
export const RESERVED = new Set([
  'r', 'o', 't', 'p', 'uv', 'main', 'position', 'size', 'sourceColor', 'body', 'geo', 'k', 'u', 'gl', 'render', 'canvas',
  'dpr', 'displayScale', 'start', 'context', 'root', 'value', 'velocity', 'spring', 'segment', 'sweep', 'srgb', 'rgb',
  'mount', 'hexToRgb', 'captureOnBlack', 'min', 'max', 'abs', 'clamp', 'mix', 'exp', 'sin', 'cos', 'Math', 'DEFAULTS',
  'live', 'liveInputs', 'fire', 'touching', 'reduceMotion', 'settled', 'preserveDrawingBuffer', 'scroll', 'trail',
  'sceneFont', 'sceneInitial', 'initial', 'inputValue', 'ready',
  // Swift keywords that would break a property name
  'as', 'any', 'break', 'case', 'catch', 'class', 'continue', 'default', 'defer', 'deinit', 'do', 'else', 'enum',
  'extension', 'fallthrough', 'false', 'for', 'func', 'guard', 'if', 'import', 'in', 'init', 'inout', 'internal',
  'is', 'let', 'nil', 'operator', 'private', 'protocol', 'public', 'repeat', 'return', 'self', 'some', 'static',
  'struct', 'subscript', 'super', 'switch', 'throw', 'throws', 'true', 'try', 'typealias', 'var', 'where', 'while',
  // GLSL and Metal words
  'const', 'uniform', 'out', 'half', 'constant', 'device', 'thread', 'kernel', 'vertex', 'fragment', 'float', 'int',
  'uint', 'bool', 'void', 'precision', 'highp', 'mediump', 'lowp', 'discard', 'mod', 'atan',
]);
const IDENT = /^[a-z][A-Za-z0-9]*$/;
const VIEW = /^[A-Z][A-Za-z0-9]*View$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

export function loadSpec(path) {
  const file = basename(path);
  const text = readFileSync(path, 'utf8');
  const doc = parseDocument(text);
  if (doc.errors.length) throw new SpecError(file, `not valid YAML: ${doc.errors[0].message}`);
  const spec = validateSpec(doc.toJS(), file, basename(path, extname(path)));
  // line in the YAML file of the first line of shader.source (a block scalar starts on the line after "|")
  const node = doc.getIn(['shader', 'source'], true);
  const at = node?.range?.[0] ?? 0;
  const indicatorLine = text.slice(0, at).split('\n').length;
  spec.sourceLine = node?.type === 'BLOCK_LITERAL' || node?.type === 'BLOCK_FOLDED' ? indicatorLine + 1 : indicatorLine;
  return spec;
}

export function validateSpec(raw, file = 'spec', stem) {
  const fail = m => { throw new SpecError(file, m); };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('expected a mapping at the top level');
  for (const key of Object.keys(raw)) if (!FIELDS.includes(key) && !SCENE_FIELDS.includes(key)) fail(`unknown field "${key}" (compiler v0 knows: ${[...FIELDS, ...SCENE_FIELDS].join(', ')})`);

  const { name, kind } = raw;
  if (typeof name !== 'string' || !IDENT.test(name)) fail(`name must be a lowerCamelCase identifier, got ${JSON.stringify(name)}`);
  if (stem && stem !== name) fail(`name "${name}" does not match the file name "${stem}"`);
  if (!KINDS.includes(kind)) fail(`kind "${kind}" is not supported by compiler v0 (shader kinds: ${SHADER_KINDS.join(', ')}; scene kinds: ${SCENE_KINDS.join(', ')})`);
  const scene = SCENE_KINDS.includes(kind);
  if (raw.surface !== undefined) {
    if (kind !== 'surface') fail('surface is only allowed on kind: surface');
    if (!raw.surface || typeof raw.surface !== 'object' || Array.isArray(raw.surface)) fail('surface must be { transparent: true | false }');
    for (const key of Object.keys(raw.surface)) if (key !== 'transparent') fail(`surface: unknown field "${key}" (transparent)`);
    if (raw.surface.transparent !== undefined && typeof raw.surface.transparent !== 'boolean') fail('surface.transparent must be a boolean');
  }
  for (const key of Object.keys(raw)) {
    if (!scene && SCENE_FIELDS.includes(key)) fail(`field "${key}" belongs to the scene kinds (${SCENE_KINDS.join(', ')}), not to kind ${kind}`);
    if (scene && key === 'shader') fail(`kind ${kind} is a scene: it has scene and animations, not a shader`);
  }
  if (raw.description !== undefined && typeof raw.description !== 'string') fail('description must be a string');

  const knobs = [];
  if (raw.knobs != null && (typeof raw.knobs !== 'object' || Array.isArray(raw.knobs))) fail('knobs must be a mapping of name to { type, default }');
  for (const [k, v] of Object.entries(raw.knobs ?? {})) {
    if (!IDENT.test(k) || RESERVED.has(k)) fail(`knob name "${k}" must be a lowerCamelCase identifier and not a reserved word`);
    if (!v || typeof v !== 'object') fail(`knob ${k} must be { type, default }`);
    if (v.group !== undefined && !KNOB_GROUPS.includes(v.group)) fail(`knob ${k}: group must be one of ${KNOB_GROUPS.join(', ')}, got ${JSON.stringify(v.group)}`);
    if (v.core !== undefined && typeof v.core !== 'boolean') fail(`knob ${k}: core must be a boolean`);
    const presentation = { ...(v.group !== undefined && { group: v.group }), ...(v.core !== undefined && { core: v.core }) };
    if (v.type === 'color') {
      if (typeof v.default !== 'string' || !HEX.test(v.default)) fail(`knob ${k}: a color default must be "#RRGGBB", got ${JSON.stringify(v.default)}`);
      knobs.push({ name: k, type: 'color', default: v.default, ...presentation });
    } else if (v.type === 'float') {
      if (typeof v.default !== 'number' || !Number.isFinite(v.default)) fail(`knob ${k}: a float default must be a number`);
      for (const b of ['min', 'max']) if (v[b] !== undefined && (typeof v[b] !== 'number' || !Number.isFinite(v[b]))) fail(`knob ${k}: ${b} must be a number`);
      if (v.min !== undefined && v.max !== undefined && v.min > v.max) fail(`knob ${k}: min is above max`);
      // the shipped default is a value the knob takes, so the min and max the compiler relies on must hold for it too
      if ((v.min !== undefined && v.default < v.min) || (v.max !== undefined && v.default > v.max)) fail(`knob ${k}: the default ${v.default} is outside min ${v.min ?? '-'} and max ${v.max ?? '-'}`);
      knobs.push({ name: k, type: 'float', default: v.default, min: v.min, max: v.max, ...presentation });
    } else {
      fail(`knob ${k}: type must be float or color (compiler v0), got ${JSON.stringify(v.type)}`);
    }
  }

  if (!Array.isArray(raw.inputs)) fail('inputs must be a list, e.g. [time, size]');
  const inputs = raw.inputs.map(x => (x && typeof x === 'object' && !Array.isArray(x) ? x.name : x));
  const fixture = validateFixture(raw.fixture, fail);
  if (scene && fixture?.trail) fail('fixture.trail is the pointer trail of a shader spec; a scene has none');
  const img = validateImageFields(raw, { scene, knobs, fixture, fail });

  if (scene) {
    if (!inputs.includes('time')) fail('inputs must include time');
    const live = validateSceneLive(raw.live, knobs, fail);
    for (const key of CLOCK_FIELDS) if (raw[key] !== undefined && key !== 'poster') fail(`${key} belongs to the shader kinds; a scene's clock is loop`);
    const clock = raw.poster !== undefined ? validateClock({ poster: raw.poster }, knobs, undefined, fail) : {};
    for (const input of inputs) if (input !== 'time' && !LATER_INPUTS.includes(input) && !live?.inputs.some(i => i.name === input)) fail(`input ${JSON.stringify(input)}: a scene lists time and, as documentation, ${LATER_INPUTS.join(', ')}; anything it reacts to in test mode is a knob`);
    const pl = raw.platforms;
    if (!pl?.ios || Object.keys(pl.ios).some(k => k !== 'view')) fail('platforms.ios must be {} or { view: <Name>View } for a scene');
    if (pl?.web?.mount !== 'dom') fail('platforms.web.mount must be dom for a scene');
    const view = swiftView(pl.ios.view, name, fail);
    const { motion, animations, shapes } = validateScene(raw, knobs, fail, RESERVED);
    const { demo, background } = webPage(pl.web, name, fail);
    if (live && !animations.length) fail('scene live.inputs needs at least one spring animation');
    const uses = (expression, name) => expression && typeof expression === 'object' && (expression.knob === name || Object.values(expression).some(value => Array.isArray(value) ? value.some(e => uses(e, name)) : uses(value, name)));
    if (live && !animations.some(a => uses(a.segments[0].initialVelocity, live.inputs[0].name))) fail(`scene live.inputs.${live.inputs[0].name} must drive a first segment's initialVelocity`);
    for (const v of fixtureSets(fixture)) for (const k of Object.keys(v.knobs)) if (!knobs.some(x => x.name === k)) fail(`fixture variant ${v.name}: "${k}" is not a knob`);
    variantBounds(fixture, knobs, fail);
    return {
      name, kind, description: raw.description,
      knobs, extraInputs: [], inputs, fixture,
      motion, animations, shapes,
      rules: raw.rules,
      loop: raw.loop,
      ...(live && { live }),
      ...(clock.poster && { poster: clock.poster }),
      ...(demo && { demo }),
      view, title: view.slice(0, -4),
      platforms: { ios: { view }, web: { mount: 'dom', ...(pl.web.background !== undefined && { background }) } },
      file,
    };
  }

  for (const need of ['time', 'size']) if (!inputs.includes(need)) fail(`inputs must include ${need}`);
  const extraInputs = [];
  for (const [i, input] of inputs.entries()) {
    if (input === 'time' || input === 'size' || input === 'image') continue;
    if (LATER_INPUTS.includes(input)) fail(`input "${input}" is not supported by compiler v0; declare float inputs such as tiltX, tiltY`);
    if (typeof input !== 'string' || !IDENT.test(input) || RESERVED.has(input)) fail(`input ${JSON.stringify(raw.inputs[i])} must be time, size, a lowerCamelCase float input name or { name, default }`);
    if (knobs.some(k => k.name === input)) fail(`input "${input}" has the same name as a knob`);
    if (extraInputs.some(x => x.name === input)) fail(`input "${input}" is listed twice`);
    // Any other input is a float argument. In test mode it reads like a knob; default 0 unless given.
    const def = typeof raw.inputs[i] === 'object' ? raw.inputs[i].default ?? 0 : 0;
    if (typeof def !== 'number' || !Number.isFinite(def)) fail(`input ${input}: default must be a number`);
    extraInputs.push({ name: input, type: 'float', default: def, input: true });
  }

  const sh = raw.shader;
  if (!sh || sh.lang !== 'glsl' || typeof sh.source !== 'string' || !sh.source.trim()) fail('shader must be { lang: glsl, source: | ... }');
  for (const key of Object.keys(sh)) if (!['lang', 'geometry', 'helpers', 'source'].includes(key)) fail(`shader: unknown field "${key}" (lang, geometry, helpers, source)`);
  if (sh.geometry !== undefined && !['size', 'sizePts', 'pixel'].includes(sh.geometry)) fail(`shader.geometry must be size, sizePts or pixel, got ${JSON.stringify(sh.geometry)}`);
  if (sh.helpers !== undefined && (!Array.isArray(sh.helpers) || sh.helpers.some(h => h !== 'spring'))) fail('shader.helpers must be a list of compiler helpers: [spring]');
  if (new Set(sh.helpers ?? []).size !== (sh.helpers ?? []).length) fail('shader.helpers must not repeat a helper');

  const pl = raw.platforms;
  if (pl?.ios?.effect !== 'colorEffect') fail('platforms.ios.effect must be colorEffect (compiler v0)');
  if (Object.keys(pl.ios).some(k => !['effect', 'view'].includes(k))) fail('platforms.ios has effect and optionally view (the SwiftUI type name)');
  const view = swiftView(pl.ios.view, name, fail);
  if (pl?.web?.mount !== 'canvas') fail('platforms.web.mount must be canvas (compiler v0)');
  // A hand-written demo module next to index.html that the page runs when there is no ?t (or with ?demo).
  // It is a page concern only: never in the registry item, never in the React component.
  const background = pl.web.background === undefined ? '#000000' : pl.web.background;
  if (typeof background !== 'string' || !HEX.test(background)) fail(`platforms.web.background must be a colour "#RRGGBB", got ${JSON.stringify(background)}`);
  const demo = pl.web.demo;
  if (demo !== undefined && (typeof demo !== 'string' || !/^[a-z][A-Za-z0-9-]*\.js$/.test(demo) || [`${name}.js`, `${name}.glsl.js`].includes(demo))) {
    fail(`platforms.web.demo must be the file name of a module next to index.html, such as demo.js, got ${JSON.stringify(demo)}`);
  }

  for (const v of fixtureSets(fixture)) for (const k of Object.keys(v.knobs)) if (![...knobs, ...extraInputs].some(x => x.name === k)) fail(`fixture variant ${v.name}: "${k}" is not a knob or input`);
  variantBounds(fixture, knobs, fail);
  const live = validateLive(raw.live, knobs, extraInputs, fail);
  if (fixture?.trail && !live?.trail) fail('fixture.trail draws the pointer trail: it needs live.inputs.trail');
  const clock = validateClock(raw, [...knobs, ...extraInputs], live, fail);

  return {
    name, kind, description: raw.description,
    knobs, extraInputs, inputs, fixture,
    source: sh.source,
    helpers: sh.helpers ?? [],
    transparent: raw.surface?.transparent ?? false,
    geometry: sh.geometry,
    view, title: view.slice(0, -4),
    demo,
    ...(live && { live }),
    ...clock,
    ...(img.image && { image: img.image }),
    ...(img.text && { text: img.text }),
    platforms: { ios: { effect: pl.ios.effect, ...(pl.ios.view && { view }) }, web: { mount: pl.web.mount, background } },
    file,
  };
}

// A scene kick is an impulse, not a smoothed shader input. Its value is also a normal
// float knob, so frozen frames need no live state or sensor. Other sources stay shader-only.
function validateSceneLive(live, knobs, fail) {
  if (live === undefined) return undefined;
  if (!live || typeof live !== 'object' || Array.isArray(live) || Object.keys(live).some(k => k !== 'inputs')) fail('scene live must be { inputs: { kick: scroll.velocity } }; impulses do not use follow or event');
  const pairs = live.inputs && typeof live.inputs === 'object' && !Array.isArray(live.inputs) ? Object.entries(live.inputs) : [];
  if (pairs.length !== 1) fail('scene live.inputs must map one float knob to scroll.velocity');
  const [name, source] = pairs[0];
  if (!knobs.some(k => k.name === name && k.type === 'float')) fail(`scene live.inputs.${name} must name a float knob`);
  if (source !== 'scroll.velocity') fail(`scene live.inputs.${name}: source must be scroll.velocity (points per second)`);
  return { inputs: [{ name, source }] };
}

function webPage(web, name, fail) {
  const background = web.background ?? '#000000';
  if (typeof background !== 'string' || !HEX.test(background)) fail('platforms.web.background must be a colour "#RRGGBB"');
  const demo = web.demo;
  if (demo !== undefined && (typeof demo !== 'string' || !/^[a-z][A-Za-z0-9-]*\.js$/.test(demo) || [`${name}.js`, `${name}.glsl.js`, 'spring.js', 'scene-live.js', 'scene-font.js'].includes(demo))) fail('platforms.web.demo must be the file name of a module next to index.html, such as demo.js');
  return { demo, background };
}

// live: where extra inputs come from outside test mode (G9), and the event that restarts t (G2).
//   inputs:  { <extra input>: tilt.x | tilt.y | pointer.x | pointer.y | press | scroll.y | scroll.overscroll,
//              trail: { samples } }   trail is not an input name: it gives the shader the pointer's last `samples`
//                                     positions as the uniform arrays isomer_trail and isomer_trailT
//   follow:  { stiffness, dampingRatio }, numbers; the one spring every live float input passes through
//   event:   { trigger: press, state?: <extra input>, from?: <extra input>, spring?: { stiffness, dampingRatio } }
// Test mode never reads it: a frozen t renders the knob values exactly as before.
export const LIVE_SOURCES = ['tilt.x', 'tilt.y', 'pointer.x', 'pointer.y', 'press', 'scroll.y', 'scroll.overscroll'];
// The pointer trail is a fixed-length history: this many samples at most (uniform arrays on the web, device arrays on Metal).
export const TRAIL_SAMPLES = [2, 64];
export const LIVE_TRIGGERS = ['press'];
// Critically damped, stiffness 1200: within 2% of a step in 5.83 / sqrt(1200) = 0.168 s.
export const FOLLOW_DEFAULT = { stiffness: 1200, dampingRatio: 1 };

function validateLive(lv, knobs, extraInputs, fail) {
  if (lv === undefined) return undefined;
  const isMap = x => x && typeof x === 'object' && !Array.isArray(x);
  if (!isMap(lv)) fail('live must be { inputs, follow, event }');
  for (const key of Object.keys(lv)) if (!['inputs', 'follow', 'event'].includes(key)) fail(`live: unknown field "${key}" (inputs, follow, event)`);
  if (lv.inputs === undefined && lv.event === undefined) fail('live needs inputs, event or both');
  const extra = name => {
    if (!extraInputs.some(x => x.name === name)) fail(`live: "${name}" is not an extra input of this spec (declare it in inputs, e.g. { name: ${name}, default: 0 })`);
    return name;
  };
  const inputs = [];
  let trail;
  if (lv.inputs !== undefined) {
    if (!isMap(lv.inputs) || !Object.keys(lv.inputs).length) fail(`live.inputs must map extra inputs to sources (${LIVE_SOURCES.join(', ')})`);
    for (const [name, source] of Object.entries(lv.inputs)) {
      if (name === 'trail') { trail = validateTrail(source, fail); continue; }
      extra(name);
      if (!LIVE_SOURCES.includes(source)) fail(`live.inputs.${name}: source must be one of ${LIVE_SOURCES.join(', ')}, got ${JSON.stringify(source)}`);
      if (inputs.some(x => x.source === source)) fail(`live.inputs: source ${source} is used twice`);
      inputs.push({ name, source });
    }
  }
  let follow = { ...FOLLOW_DEFAULT };
  if (lv.follow !== undefined) {
    if (!inputs.length) fail('live.follow smooths live.inputs; there are none (the pointer trail is not smoothed, only float inputs are)');
    if (!isMap(lv.follow)) fail('live.follow must be { stiffness, dampingRatio }');
    for (const key of Object.keys(lv.follow)) if (!['stiffness', 'dampingRatio'].includes(key)) fail(`live.follow: unknown field "${key}" (stiffness, dampingRatio; mass is 1)`);
    follow = { ...follow, ...lv.follow };
    if (!(typeof follow.stiffness === 'number' && Number.isFinite(follow.stiffness) && follow.stiffness > 0)) fail('live.follow.stiffness must be a number above 0');
    if (!(typeof follow.dampingRatio === 'number' && Number.isFinite(follow.dampingRatio) && follow.dampingRatio >= 0)) fail('live.follow.dampingRatio must be a number, 0 or more');
  }
  let event;
  if (lv.event !== undefined) {
    const ev = lv.event;
    if (!isMap(ev)) fail('live.event must be { trigger: press, state, from, spring }');
    for (const key of Object.keys(ev)) if (!['trigger', 'state', 'from', 'spring'].includes(key)) fail(`live.event: unknown field "${key}" (trigger, state, from, spring)`);
    if (!LIVE_TRIGGERS.includes(ev.trigger)) fail(`live.event.trigger must be ${LIVE_TRIGGERS.join(' or ')}, got ${JSON.stringify(ev.trigger)}`);
    const state = ev.state === undefined ? undefined : extra(ev.state);
    const from = ev.from === undefined ? undefined : extra(ev.from);
    for (const n of [state, from]) if (n && inputs.some(x => x.name === n)) fail(`live.event: "${n}" is already a live input`);
    if (state && state === from) fail('live.event.state and live.event.from must be two different inputs');
    if (from && !state) fail('live.event.from carries the position toward state; give live.event.state too');
    if (from && ev.spring === undefined) fail('live.event.from needs live.event.spring, the spring the shader runs from `from` to `state`');
    if (!from && ev.spring !== undefined) fail('live.event.spring is only used to carry the position into live.event.from');
    let spring;
    if (ev.spring !== undefined) {
      if (!isMap(ev.spring)) fail('live.event.spring must be { stiffness, dampingRatio }');
      for (const key of Object.keys(ev.spring)) if (!['stiffness', 'dampingRatio'].includes(key)) fail(`live.event.spring: unknown field "${key}" (stiffness, dampingRatio)`);
      const scope = { knobs, allowAnims: false };
      try {
        spring = {
          stiffness: parseExpr(ev.spring.stiffness, scope, 'live.event.spring.stiffness'),
          dampingRatio: parseExpr(ev.spring.dampingRatio, scope, 'live.event.spring.dampingRatio'),
        };
      } catch (e) { fail(e.message); }
    }
    event = { trigger: ev.trigger, ...(state && { state }), ...(from && { from }), ...(spring && { spring }) };
  }
  return { inputs, follow, ...(event && { event }), ...(trail && { trail }) };
}

// live.inputs.trail: { samples }, the number of pointer positions the shader sees (isomer_trail[samples]).
function validateTrail(tr, fail) {
  const [lo, hi] = TRAIL_SAMPLES;
  if (!tr || typeof tr !== 'object' || Array.isArray(tr)) fail(`live.inputs.trail must be { samples: <whole number, ${lo} to ${hi}> }`);
  for (const key of Object.keys(tr)) if (key !== 'samples') fail(`live.inputs.trail: unknown field "${key}" (samples)`);
  if (!Number.isInteger(tr.samples) || tr.samples < lo || tr.samples > hi) fail(`live.inputs.trail.samples must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(tr.samples)}`);
  return { samples: tr.samples };
}

// The installed host's clock:
//   poster:   { t }                  the one frame drawn under reduced motion, and when the clock is off.
//                                    Default: settleAt when given, else 0.
//   settleAt: <seconds>              a one-shot: the clock stops at this t and the frame stays.
//   redraw:   clock | inputs | { clockWhile: <float knob or input> }
//                                    inputs: the effect does not depend on t, so draw the poster once per knob,
//                                    input or size change. clockWhile: the same while that value is 0.
// Test mode never reads them: a frozen t renders exactly as before.
function validateClock(raw, floats, live, fail) {
  const out = {};
  if (raw.settleAt !== undefined) {
    if (typeof raw.settleAt !== 'number' || !Number.isFinite(raw.settleAt) || raw.settleAt <= 0) fail('settleAt must be a number of seconds above 0');
    out.settleAt = raw.settleAt;
  }
  if (raw.poster !== undefined) {
    const p = raw.poster;
    if (!p || typeof p !== 'object' || Array.isArray(p)) fail('poster must be { t: <seconds> }');
    for (const key of Object.keys(p)) if (key !== 't') fail(`poster: unknown field "${key}" (t)`);
    if (typeof p.t !== 'number' || !Number.isFinite(p.t) || p.t < 0) fail('poster.t must be a number of seconds, 0 or more');
    out.poster = { t: p.t };
  } else {
    out.poster = { t: out.settleAt ?? 0 };
  }
  const r = raw.redraw;
  if (r === undefined || r === 'clock') {
    out.redraw = { mode: 'clock' };
  } else if (r === 'inputs') {
    out.redraw = { mode: 'inputs' };
  } else if (r && typeof r === 'object' && !Array.isArray(r)) {
    for (const key of Object.keys(r)) if (key !== 'clockWhile') fail(`redraw: unknown field "${key}" (clockWhile)`);
    const f = floats.find(x => x.name === r.clockWhile && x.type === 'float');
    if (!f) fail(`redraw.clockWhile must name a float knob or input, got ${JSON.stringify(r.clockWhile)}`);
    out.redraw = { mode: 'clockWhile', name: f.name };
  } else {
    fail(`redraw must be clock, inputs or { clockWhile: <float knob> }, got ${JSON.stringify(r)}`);
  }
  if (out.redraw.mode !== 'clock' && live) fail('redraw draws only on input changes; a live spec follows its sensors every frame, so it keeps redraw: clock');
  if (out.redraw.mode === 'inputs' && out.settleAt !== undefined) fail('settleAt stops a clock; redraw: inputs has none');
  if (out.settleAt !== undefined && out.poster.t > out.settleAt) fail('poster.t is after settleAt, a frame the clock never reaches');
  return out;
}

// A float knob's min and max are a promise the compiler relies on (the signed overflow check), so a fixture
// variant may not break it.
// The base knobs (named "base" in messages) and every variant: each must name real knobs inside their bounds.
const fixtureSets = fixture => [...(fixture && Object.keys(fixture.knobs ?? {}).length ? [{ name: 'base', knobs: fixture.knobs }] : []), ...(fixture?.variants ?? [])];

function variantBounds(fixture, knobs, fail) {
  for (const v of fixtureSets(fixture)) {
    for (const [k, x] of Object.entries(v.knobs)) {
      const knob = knobs.find(y => y.name === k);
      if (knob?.type === 'float' && ((knob.min !== undefined && x < knob.min) || (knob.max !== undefined && x > knob.max))) {
        fail(`fixture variant ${v.name}: ${k} = ${x} is outside the knob's min and max`);
      }
    }
  }
}

// The SwiftUI type: platforms.ios.view when given (ToggleSpringView for togglespring), else <Name>View.
function swiftView(given, name, fail) {
  if (given === undefined) return `${typeName(name)}View`;
  if (typeof given !== 'string' || !VIEW.test(given)) fail(`platforms.ios.view must be a Swift type name ending in View, got ${JSON.stringify(given)}`);
  if (given.toLowerCase() !== `${name.toLowerCase()}view`) fail(`platforms.ios.view ${given} must spell the effect name ${name} (only the capitals may differ)`);
  return given;
}

// fixture: { times: [seconds...], knobs?: { knob: value }, variants: [{ name, knobs: { knob: value } }] }, or
// undefined for the default (FIXTURE_TIMES and a hue shift of the first colour knob, see emit-fixture.mjs).
// knobs are the base frame's knobs (both sides render them); variants merge over them.
function validateFixture(fx, fail) {
  if (fx === undefined) return undefined;
  if (!fx || typeof fx !== 'object' || Array.isArray(fx)) fail('fixture must be { times: [...], variants: [...] }');
  for (const key of Object.keys(fx)) if (!['times', 'knobs', 'variants', 'image', 'trail', 'parity'].includes(key)) fail(`fixture: unknown field "${key}" (times, knobs, variants, image, trail, parity)`);
  if (fx.parity !== undefined && fx.parity !== 'geometry') fail('fixture.parity must be geometry for native scene text');
  if (!Array.isArray(fx.times) || !fx.times.length || !fx.times.every(x => typeof x === 'number' && Number.isFinite(x) && x >= 0)) fail('fixture.times must be a list of seconds >= 0');
  const base = fx.knobs ?? {};
  if (!base || typeof base !== 'object' || Array.isArray(base)) fail('fixture.knobs must be { knob: value }');
  for (const [k, x] of Object.entries(base)) if (!(typeof x === 'number' && Number.isFinite(x)) && !(typeof x === 'string' && HEX.test(x))) fail(`fixture.knobs: ${k} must be a number or "#RRGGBB"`);
  const variants = fx.variants ?? [];
  if (!Array.isArray(variants)) fail('fixture.variants must be a list of { name, knobs }');
  for (const v of variants) {
    if (!v || typeof v.name !== 'string' || !v.name || !v.knobs || typeof v.knobs !== 'object' || Array.isArray(v.knobs)) fail('each fixture variant must be { name, knobs: { ... } }');
    for (const [k, x] of Object.entries(v.knobs)) if (!(typeof x === 'number' && Number.isFinite(x)) && !(typeof x === 'string' && HEX.test(x))) fail(`fixture variant ${v.name}: ${k} must be a number or "#RRGGBB"`);
  }
  if (new Set(variants.map(v => v.name)).size !== variants.length) fail('fixture variant names must be unique');
  return { times: fx.times, knobs: base, variants: variants.map(v => ({ name: v.name, knobs: v.knobs })), ...(fx.parity && { parity: fx.parity }), ...(fx.image !== undefined && { image: fx.image }), ...(fx.trail !== undefined && { trail: validateFixtureTrail(fx.trail, fail) }) };
}

// fixture.trail: [[x, y, t], ...] oldest first. x, y are 0..1 of the view with y up; t is the effect-clock second
// the sample was recorded at, so a frame at time T shows the samples with t <= T, each T - t seconds old.
function validateFixtureTrail(trail, fail) {
  if (!Array.isArray(trail) || !trail.length || trail.length > 256) fail('fixture.trail must be a list of 1 to 256 [x, y, t] samples');
  let prev = 0;
  trail.forEach((s, i) => {
    if (!Array.isArray(s) || s.length !== 3 || !s.every(v => typeof v === 'number' && Number.isFinite(v))) fail(`fixture.trail[${i}] must be [x, y, t], three numbers`);
    if (s[0] < 0 || s[0] > 1 || s[1] < 0 || s[1] > 1) fail(`fixture.trail[${i}]: x and y are 0..1 of the view (y up), got ${s[0]}, ${s[1]}`);
    if (s[2] < prev) fail(`fixture.trail[${i}]: t = ${s[2]} is before the sample above it; list the samples oldest first`);
    prev = s[2];
  });
  return trail.map(s => [...s]);
}

// Check the entry signature against the spec and return the shader parameters after uv and t,
// in signature order: [{ name, type: 'color' | 'float', default, input? }].
export function shaderParams(spec, entryParams) {
  const fail = m => { throw new SpecError(spec.file, m); };
  const declared = [...spec.knobs, ...spec.extraInputs];
  const expected = declared.map(d => `${d.type === 'color' ? 'vec3' : 'float'} ${d.name}`).join(', ');
  const want = `expected vec4 ${spec.name}(vec2 uv, float t${expected ? ', ' + expected : ''})`;
  const names = entryParams.map(p => p.name);
  for (const d of declared) if (!names.includes(d.name)) fail(`shader entry has no parameter "${d.name}"; ${want}`);
  for (const n of names) if (!declared.some(d => d.name === n)) fail(`shader entry parameter "${n}" is not a knob or input; ${want}`);
  if (new Set(names).size !== names.length) fail(`shader entry repeats a parameter; ${want}`);
  const knobOrder = names.filter(n => spec.knobs.some(k => k.name === n));
  if (knobOrder.join() !== spec.knobs.map(k => k.name).join()) fail(`knobs must appear in the entry signature in declared order; ${want}`);
  return entryParams.map(p => {
    const d = declared.find(x => x.name === p.name);
    const glsl = d.type === 'color' ? 'vec3' : 'float';
    if (p.type !== glsl) fail(`shader entry parameter ${p.name} is ${p.type}, the spec says ${d.type} (${glsl}); ${want}`);
    return d;
  });
}

// "Aurora" from "aurora", "GlowRing" from "glowRing"
export const typeName = name => name[0].toUpperCase() + name.slice(1);

// 1 -> "1.0", 0.25 -> "0.25": float literals that read the same in JS, JSON, GLSL and Swift
export function floatLit(v) {
  const s = String(v);
  return Number.isInteger(v) && !s.includes('e') ? `${s}.0` : s;
}
