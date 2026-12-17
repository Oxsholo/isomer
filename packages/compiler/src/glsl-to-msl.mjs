// GLSL ES 3.00 subset to Metal, for SwiftUI [[ stitchable ]] functions.
// A tokenizer, a top-level parser (functions, const globals, precision lines) and rule tables.
// To support one more construct, add one entry to TYPES, SAME, CALLS, BANNED or SWIZZLE below.
// Rules that need types or values (vector ==, mix with bools, signed overflow, float hashes) live in glsl-types.mjs.
import { GlslError, analyseSource, intLiteral, TYPE_NAMES } from './glsl-types.mjs';

export { GlslError };

// ---------------------------------------------------------------- rules

// GLSL type name -> Metal type name.
export const TYPES = {
  vec2: 'float2', vec3: 'float3', vec4: 'float4',
  ivec2: 'int2', ivec3: 'int3', ivec4: 'int4',
  uvec2: 'uint2', uvec3: 'uint3', uvec4: 'uint4',
  bvec2: 'bool2', bvec3: 'bool3', bvec4: 'bool4',
  mat2: 'float2x2', mat3: 'float3x3', mat4: 'float4x4',
};
for (const c of [2, 3, 4]) for (const r of [2, 3, 4]) TYPES[`mat${c}x${r}`] = `float${c}x${r}`;

const SCALARS = new Set(['float', 'int', 'uint', 'bool', 'void']);

// GLSL built-ins that exist in Metal with the same name, arguments and meaning. Anything called
// that is not here, not a type, not a CALLS rule and not a function in the source is an error.
export const SAME = new Set(('sin cos tan asin acos sinh cosh tanh asinh acosh atanh pow exp log exp2 log2 sqrt ' +
  'abs sign floor ceil fract trunc min max clamp mix step smoothstep length distance dot cross normalize ' +
  'reflect refract faceforward transpose determinant all any isnan isinf').split(' '));

// Calls that need rewriting. Each gets its translated arguments as { text, atomic, pure }, the call's
// token and the emit context, and returns Metal source.
export const CALLS = {
  // GLSL mod is x - y * floor(x / y); Metal fmod truncates instead, so expand it.
  mod: (a, at) => {
    arity(a, [2], 'mod', at);
    if (!a.every(x => x.pure)) throw new GlslError('mod() arguments are evaluated twice after translation; move the side effect out', at);
    const [x, y] = a.map(wrap);
    return `(${x} - ${y} * floor(${x} / ${y}))`;
  },
  atan: (a, at) => (arity(a, [1, 2], 'atan', at), a.length === 2 ? `atan2(${a[0].text}, ${a[1].text})` : `atan(${a[0].text})`),
  inversesqrt: (a, at) => (arity(a, [1], 'inversesqrt', at), `rsqrt(${a[0].text})`),
  // the image input only (precheck bans it otherwise): Metal read() at the same integer texel, level 0.
  // SwiftUI's texture is half, which cannot hold c / 255 exactly (128 / 255 reads 0.501953125, not
  // 0.50196081), so snap back to the 8-bit value in float, the number WebGL's texelFetch returns.
  texelFetch: (a, at) => {
    arity(a, [3], 'texelFetch', at);
    if (a[2].text !== '0') throw new GlslError('texelFetch reads level 0 only: the image has no mipmaps', at);
    return `(floor(float4(${a[0].text}.read(uint2(${a[1].text}))) * 255.0 + 0.5) / 255.0)`;
  },
  // GLSL mix with a bool selector picks a or b: Metal select. With a float t it is a * (1 - t) + b * t for
  // every t; Metal mix leaves t outside [0, 1] undefined, so call a helper that spells the formula out.
  mix: (a, at, ctx) => {
    arity(a, [3], 'mix', at);
    if (at.mixArg === 'bool' || /^bvec/.test(at.mixArg ?? '')) return `select(${a[0].text}, ${a[1].text}, ${a[2].text})`;
    ctx.mix.used = true;
    return `${ctx.mix.name}(${a[0].text}, ${a[1].text}, ${a[2].text})`;
  },
};

// The helper float mix calls, emitted once at the top of a file that needs it.
// The weighted sum the GLSL spec gives, not a + (b - a) * t, which loses b when a is huge (mix(1e20, 1.0, 1.0)).
const MIX_HELPER = name => `// GLSL mix: a * (1 - t) + b * t for any t (Metal mix is undefined outside 0..1)
template <typename T, typename U> static inline T ${name}(T a, T b, U t) { return a * (1.0 - t) + b * t; }

`;

// Unsuffixed integer literals are signed in GLSL: 0xffffffff is -1. In Metal (C++) a literal that does not
// fit in int is unsigned or wider, so spell those as the signed bit pattern.
const metalInt = text => (/^(0[xX][0-9a-fA-F]+|\d+)$/.test(text) && intLiteral(text) < 0 ? `as_type<int>(${text}u)` : text);

const INTEGER_HASHES = 'integer hashes only, see AGENTS.md';
const NO_TEXTURES = 'textures are not in the v1 subset (AGENTS.md shader rule 3)';
const NO_DERIVATIVES = 'derivatives are not allowed (AGENTS.md shader rule 3)';
const HIGHP = 'highp only, no mediump or lowp (AGENTS.md shader rule 1)';
const SHADERTOY = 'Shadertoy globals do not exist here: use the uv and t arguments of the entry function';
const NO_OUT = 'out and inout parameters are not in the v0 subset';

// Identifiers the subset rejects, with the reason.
export const BANNED = {
  texture: NO_TEXTURES, texture2D: NO_TEXTURES, textureLod: NO_TEXTURES, textureGrad: NO_TEXTURES,
  textureProj: NO_TEXTURES, textureOffset: NO_TEXTURES, texelFetch: NO_TEXTURES, textureSize: NO_TEXTURES,
  sampler2D: NO_TEXTURES, sampler3D: NO_TEXTURES, samplerCube: NO_TEXTURES, sampler2DArray: NO_TEXTURES,
  sampler2DShadow: NO_TEXTURES, isampler2D: NO_TEXTURES, usampler2D: NO_TEXTURES,
  dFdx: NO_DERIVATIVES, dFdy: NO_DERIVATIVES, fwidth: NO_DERIVATIVES,
  mediump: HIGHP, lowp: HIGHP,
  out: NO_OUT, inout: NO_OUT,
  uniform: 'inputs are knobs in the spec, not uniforms',
  discard: 'discard has no stitchable equivalent; return vec4(0.0) instead',
  struct: 'structs are not in the v0 subset',
  round: 'round() breaks ties differently in GLSL and Metal; use floor(x + 0.5)',
  iTime: SHADERTOY, iResolution: SHADERTOY, iMouse: SHADERTOY, iFrame: SHADERTOY, iTimeDelta: SHADERTOY,
  iChannel0: SHADERTOY, iChannel1: SHADERTOY, iChannel2: SHADERTOY, iChannel3: SHADERTOY,
};

// What the image input unbans: its type and its one read. sampler2D becomes SwiftUI's texture2d<half>.
const IMAGE_ALLOWED = new Set(['sampler2D', 'texelFetch']);
const IMAGE_TYPE = 'texture2d<half>';

// Qualifiers with no Metal meaning, dropped with the space after them.
const DROP = new Set(['highp', 'in']);

// GLSL swizzle letters Metal lacks (Metal has xyzw and rgba).
const SWIZZLE = { s: 'x', t: 'y', p: 'z', q: 'w' };

// Words that are fine identifiers in GLSL but break the Metal (C++) build.
const METAL_RESERVED = new Set(('half constant device thread threadgroup threadgroup_imageblock ray_data object_data ' +
  'kernel vertex fragment using namespace template typename class private public protected ' +
  'new delete this operator auto static extern register volatile union enum typedef sizeof char short long ' +
  'double unsigned signed goto nullptr size_t ptrdiff_t sampler metal friend virtual explicit mutable ' +
  'constexpr decltype noexcept static_assert thread_local alignas alignof asm catch try throw wchar_t select as_type').split(' '));
const METAL_VECTOR = /^(half|float|int|uint|short|ushort|char|uchar|bool|long|ulong)[234](x[234])?$/;

// Parameter names the stitchable signature takes for itself. Its colour argument is called `color`,
// or `sourceColor` when the shader uses `color` as a name of its own (a knob called color, say).
export const STITCHABLE_PARAMS = ['position', 'size'];

// The entry may take one vec2 between uv and t that describes the drawing. Its kind is the spec's
// shader.geometry, or else the parameter's name when that is one of these:
//   size     drawing size: pixels on the web, points on iOS (only good for aspect ratios)
//   sizePts  drawing size in points on both sides (the web divides by devicePixelRatio)
//   pixel    physical pixel coordinate with y up (gl_FragCoord.xy; iOS multiplies by the display scale)
// web: the argument the WebGL main() passes. metal: its value in the stitchable body (a parameter called
// size whose value is size is the stitchable argument itself). arg: an extra float after t in the signature.
export const GEOMETRY = {
  size: { web: 'r', metal: () => 'size' },
  sizePts: { web: 'r / dpr', metal: () => 'size', uniform: 'dpr' },
  pixel: { web: 'gl_FragCoord.xy', metal: uv => `max(${uv} * size * displayScale, float2(0.5))`, arg: 'displayScale' },
};

const KEYWORDS = new Set(['if', 'for', 'while', 'switch', 'return', 'do', 'else']);

// The pointer trail (live.inputs.trail): the shader reads two global arrays, isomer_trail (vec2 positions) and
// isomer_trailT (seconds ago). GLSL has uniforms; Metal has no per-draw globals, so the translator threads them
// through the call graph: the stitchable entry receives the two device arrays SwiftUI's .floatArray hands it
// (a pointer and a count each), copies them into local arrays, and every function that reads the arrays, or calls
// one that does, gets two extra reference parameters that every call passes on.
export const TRAIL_NAMES = ['isomer_trail', 'isomer_trailT'];
// The entry's raw arguments, after t (and displayScale and the image): xy interleaved, then ages.
export const TRAIL_ARGS = ['isomer_trailXY', 'isomer_trailXYCount', 'isomer_trailAge', 'isomer_trailAgeCount'];
const trailParams = n => `thread const float2 (&isomer_trail)[${n}], thread const float (&isomer_trailT)[${n}]`;
const TRAIL_PASS = 'isomer_trail, isomer_trailT';

// Names of the functions that read the trail arrays, directly or through a call.
function trailFunctions(items) {
  const funcs = items.filter(x => x.kind === 'func');
  const uses = new Set();
  const reads = (f, names) => f.bodyToks.some((t, k) => t.type === 'ident' && names(t.text, k, f.bodyToks) && f.bodyToks[prevSig(f.bodyToks, k)]?.text !== '.');
  for (const f of funcs) if (reads(f, n => TRAIL_NAMES.includes(n))) uses.add(f.name);
  for (let grew = true; grew;) {
    grew = false;
    for (const f of funcs) {
      if (uses.has(f.name) || !reads(f, (n, k, toks) => uses.has(n) && toks[nextSig(toks, k)]?.text === '(')) continue;
      uses.add(f.name);
      grew = true;
    }
  }
  return uses;
}

// ---------------------------------------------------------------- tokens

const LEX = [
  ['ws', /\s+/y],
  ['comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
  ['directive', /#[^\n]*/y],
  ['number', /(?:0[xX][0-9a-fA-F]+|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?)[uUfF]?/y],
  ['ident', /[A-Za-z_][A-Za-z0-9_]*/y],
  ['punct', /<<=|>>=|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||\^\^|[-+*/%&|^]=|[(){}[\];,.?:+\-*/%<>=!~&|^]/y],
];

export function tokenize(src) {
  const out = [];
  let i = 0, line = 1, col = 1;
  scan: while (i < src.length) {
    for (const [type, re] of LEX) {
      re.lastIndex = i;
      const m = re.exec(src);
      if (!m) continue;
      out.push({ type, text: m[0], line, col });
      for (const ch of m[0]) { if (ch === '\n') { line++; col = 1; } else col++; }
      i += m[0].length;
      continue scan;
    }
    throw new GlslError(`unexpected character ${JSON.stringify(src[i])}`, { line, col });
  }
  return out;
}

const trivia = t => t.type === 'ws' || t.type === 'comment';
const OPEN = { '(': ')', '[': ']', '{': '}' };
const CLOSE = new Set([')', ']', '}']);
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=', '++', '--']);

function nextSig(toks, i) { for (let j = i + 1; j < toks.length; j++) if (!trivia(toks[j])) return j; return -1; }
function prevSig(toks, i) { for (let j = i - 1; j >= 0; j--) if (!trivia(toks[j])) return j; return -1; }
const sig = toks => toks.filter(t => !trivia(t));

// index of the bracket that closes toks[i]
function matching(toks, i) {
  const want = [];
  for (let j = i; j < toks.length; j++) {
    const t = toks[j];
    if (t.type !== 'punct') continue;
    if (OPEN[t.text]) want.push(OPEN[t.text]);
    else if (CLOSE.has(t.text)) {
      if (t.text !== want.pop()) throw new GlslError(`unbalanced "${t.text}"`, t);
      if (!want.length) return j;
    }
  }
  throw new GlslError(`"${toks[i].text}" is never closed`, toks[i]);
}

// index of the ';' that ends the statement starting at i
function statementEnd(toks, i) {
  let depth = 0;
  for (let j = i; j < toks.length; j++) {
    const t = toks[j];
    if (t.type !== 'punct') continue;
    if (OPEN[t.text]) depth++;
    else if (CLOSE.has(t.text)) depth--;
    else if (t.text === ';' && depth === 0) return j;
  }
  throw new GlslError('missing ";"', toks[i]);
}

// split a token list on commas at bracket depth 0
function splitArgs(toks) {
  const parts = [[]];
  let depth = 0;
  for (const t of toks) {
    if (t.type === 'punct') {
      if (OPEN[t.text]) depth++;
      else if (CLOSE.has(t.text)) depth--;
      else if (t.text === ',' && depth === 0) { parts.push([]); continue; }
    }
    parts[parts.length - 1].push(t);
  }
  return parts;
}

// true when the expression needs no parentheses to be an operand: a name, number, call, member
// access or bracketed group, with no operator at depth 0
function atomic(toks) {
  let depth = 0;
  for (const t of sig(toks)) {
    if (t.type === 'punct') {
      if (OPEN[t.text]) { depth++; continue; }
      if (CLOSE.has(t.text)) { depth--; continue; }
      if (depth === 0 && t.text !== '.') return false;
    }
  }
  return true;
}

const wrap = a => (a.atomic ? a.text : `(${a.text})`);

function arity(args, counts, fn, at) {
  if (!counts.includes(args.length)) throw new GlslError(`${fn}() takes ${counts.join(' or ')} argument(s), got ${args.length}`, at);
}

// ---------------------------------------------------------------- checks over the whole source

function precheck(toks, allowed = new Set()) {
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.type === 'directive') throw new GlslError(`preprocessor directives are not in the v0 subset: ${t.text.trim()}`, t);
    if (t.type === 'number' && t.text.startsWith('43758.5453')) throw new GlslError(`sin-based hash constant 43758.5453: ${INTEGER_HASHES}`, t);
    if (t.type === 'punct' && t.text === '^^') throw new GlslError('^^ has no Metal equivalent; use (a != b)', t);
    if (t.type !== 'ident') continue;
    if (BANNED[t.text] && !allowed.has(t.text)) throw new GlslError(`${t.text}: ${BANNED[t.text]}`, t);
    if (t.text.startsWith('gl_')) throw new GlslError(`${t.text}: built-in variables are not available in a stitchable function; use the uv and t arguments`, t);
    if (METAL_RESERVED.has(t.text) || METAL_VECTOR.test(t.text)) throw new GlslError(`"${t.text}" is a reserved word in Metal; rename it`, t);
    if ((t.text === 'all' || t.text === 'any') && toks[nextSig(toks, i)]?.text !== '(') throw new GlslError(`"${t.text}" is a built-in the translation calls; rename it`, t);
    if (t.text === 'fract') {
      const open = nextSig(toks, i);
      const inner = open >= 0 && toks[open].text === '(' ? nextSig(toks, open) : -1;
      if (inner >= 0 && toks[inner].text === 'sin') throw new GlslError(`fract(sin(...)) hash: ${INTEGER_HASHES}`, t);
    }
  }
}

// ---------------------------------------------------------------- top level

function parseTop(toks) {
  const items = [];
  let i = 0;
  while (i < toks.length) {
    const t = toks[i];
    if (trivia(t)) { items.push({ kind: 'trivia', toks: [t] }); i++; continue; }
    if (t.text === 'precision' || t.text === 'const') {
      const end = statementEnd(toks, i);
      const body = toks.slice(i, end + 1);
      const names = t.text === 'const' ? constNames(body) : [];
      items.push({ kind: t.text, toks: body, names });
      i = end + 1;
      continue;
    }
    let j = i;
    while (j < toks.length && !['(', ';', '{', '='].includes(toks[j].text)) j++;
    if (toks[j]?.text !== '(') throw new GlslError('only functions, const globals and precision lines may appear at the top level (global variables must be const)', t);
    const n = prevSig(toks, j);
    if (n <= i || toks[n].type !== 'ident') throw new GlslError('expected a function definition: <type> <name>(<params>) { ... }', t);
    const pc = matching(toks, j);
    const b = nextSig(toks, pc);
    if (b < 0 || (toks[b].text !== '{' && toks[b].text !== ';')) throw new GlslError('expected "{" or ";" after the parameter list', toks[b] ?? toks[pc]);
    const end = toks[b].text === '{' ? matching(toks, b) : b;
    items.push({
      kind: toks[b].text === '{' ? 'func' : 'proto',
      name: toks[n].text, at: toks[n], nameAt: n - i, open: j - i, close: pc - i,
      typeToks: toks.slice(i, n), paramToks: toks.slice(j + 1, pc), bodyToks: toks.slice(b, end + 1),
      toks: toks.slice(i, end + 1),
    });
    i = end + 1;
  }
  return items;
}

// names declared by `const <type> A = ..., B = ...;`
function constNames(toks) {
  const names = [];
  let depth = 0;
  for (let k = 0; k < toks.length; k++) {
    const t = toks[k];
    if (t.type === 'punct') { if (OPEN[t.text]) depth++; else if (CLOSE.has(t.text)) depth--; continue; }
    if (t.type !== 'ident' || depth !== 0 || TYPES[t.text] || SCALARS.has(t.text)) continue; // T[N](...) is a constructor
    const n = nextSig(toks, k);
    if (n >= 0 && (toks[n].text === '=' || toks[n].text === '[')) names.push(t.text);
  }
  return names;
}

// helper parameters, for types only: "<qualifiers> <type> <name>", "<type> <name>[N]" or "<type>[N] <name>"
function helperParams(item) {
  return splitArgs(item.paramToks).map(p => sig(p)).filter(p => p.length && !(p.length === 1 && p[0].text === 'void')).map(p => {
    const ti = p.findIndex(t => TYPE_NAMES.has(t.text));
    const type = ti >= 0 ? p[ti].text : null;
    // the name is the first identifier after the type outside brackets (an array size may be a const)
    let depth = 0, at = null;
    for (const t of p.slice(ti + 1)) {
      if (t.text === '[') depth++; else if (t.text === ']') depth--;
      else if (!depth && t.type === 'ident') { at = t; break; }
    }
    at ??= p.findLast(t => t.type === 'ident') ?? p[0];
    return { type: type && p.some(t => t.text === '[') ? `${type}[]` : type, name: at.text, at };
  });
}

// A GLSL array parameter is a copy; a C array parameter in Metal decays to a pointer, which needs an address
// space. So an array parameter becomes a reference, `constant T (&a)[N]` or `thread const T (&a)[N]`, and the
// helper is emitted once per combination: a const global binds the constant overload, a local or another
// array parameter the thread one. A reference shares the caller's array, so the helper may not write to it.
function arrayParams(item) {
  return splitArgs(item.paramToks).map(part => {
    const p = sig(part).filter(t => !DROP.has(t.text) && t.text !== 'const');
    const open = p.findIndex(t => t.text === '[');
    if (open < 0) return null;
    const close = p.findIndex(t => t.text === ']');
    if (close < 0) throw new GlslError('an array parameter needs its size: T name[N]', p[open]);
    const name = open === 2 ? p[1] : p[close + 1];
    if (open < 1 || name?.type !== 'ident' || p.length !== (open === 2 ? close + 1 : close + 2)) {
      throw new GlslError('array parameters must be "<type> <name>[N]" or "<type>[N] <name>"', p[0]);
    }
    return { type: p[0], name, size: p.slice(open + 1, close) };
  });
}

// writes to an array parameter: name[...] = x, name[...].x += x, ++name[...], name = x
function rejectArrayWrites(item, arrays) {
  const names = new Set(arrays.filter(Boolean).map(a => a.name.text));
  const toks = item.bodyToks;
  for (let k = 0; k < toks.length; k++) {
    const t = toks[k];
    if (t.type !== 'ident' || !names.has(t.text) || toks[prevSig(toks, k)]?.text === '.') continue;
    const p = prevSig(toks, k);
    let e = k;
    for (;;) {
      const n = nextSig(toks, e);
      if (n >= 0 && toks[n].text === '[') { e = matching(toks, n); continue; }
      if (n >= 0 && toks[n].text === '.' && toks[nextSig(toks, n)]?.type === 'ident') { e = nextSig(toks, n); continue; }
      break;
    }
    const n = nextSig(toks, e);
    if ((n >= 0 && ASSIGN.has(toks[n].text)) || (p >= 0 && (toks[p].text === '++' || toks[p].text === '--'))) {
      throw new GlslError(`array parameter "${t.text}" is read only here (Metal passes it by reference); copy it into a local array first`, t);
    }
  }
}

// "static <head>(<params>)<tail>" once per address-space combination of the array parameters. A function that
// reads the pointer trail gets its two arrays as the last parameters.
function emitHelper(it, ctx) {
  const fn = it.kind === 'func' || it.kind === 'proto';
  const arrays = fn ? arrayParams(it) : [];
  const count = arrays.filter(Boolean).length;
  const trail = fn && ctx.trailFns?.has(it.name);
  if (!count && !trail) return 'static ' + emit(it.toks, ctx);
  if (count && it.kind === 'func') rejectArrayWrites(it, arrays);
  const parts = splitArgs(it.paramToks);
  // the name is followed by "(", which emit reads as a call to thread the trail through: write it by hand
  const head = trail
    ? emit(it.toks.slice(0, it.nameAt), ctx) + prefixed(it.name, ctx) + emit(it.toks.slice(it.nameAt + 1, it.open + 1), ctx)
    : emit(it.toks.slice(0, it.open + 1), ctx);
  const tail = emit(it.toks.slice(it.close), ctx);
  const none = parts.every(part => { const p = sig(part); return !p.length || (p.length === 1 && p[0].text === 'void'); });
  const out = [];
  for (let mask = 0; mask < 1 << count; mask++) {
    let bit = 0;
    const params = parts.map((part, k) => {
      const a = arrays[k];
      if (!a) return emit(part, ctx);
      const lead = part.slice(0, part.findIndex(t => !trivia(t))).map(t => t.text).join('');
      const space = mask & (1 << bit++) ? 'constant' : 'thread const';
      return `${lead}${space} ${TYPES[a.type.text] ?? a.type.text} (&${a.name.text})[${inner(a.size, ctx)}]`;
    });
    const list = trail ? (none ? trailParams(ctx.trail.samples) : `${params.join(',')}, ${trailParams(ctx.trail.samples)}`) : params.join(',');
    out.push(`static ${head}${list}${tail}`);
  }
  return out.join('\n');
}

// parameter types of a function or prototype, as one string ("vec2,float[]"), to tell overloads apart
const signature = item => helperParams(item).map(p => p.type).join(',');

function parseParams(item) {
  const parts = splitArgs(item.paramToks).map(p => sig(p).filter(t => !DROP.has(t.text)));
  if (parts.length === 1 && (parts[0].length === 0 || (parts[0].length === 1 && parts[0][0].text === 'void'))) return [];
  return parts.map(p => {
    if (p.length !== 2 || p[1].type !== 'ident') throw new GlslError(`entry parameters must be "<type> <name>"`, p[0] ?? item.at);
    return { type: p[0].text, name: p[1].text, at: p[1] };
  });
}

// ---------------------------------------------------------------- emission

// Helpers and constants carry the effect name so two effects can share one metallib; a name that already
// starts with it (grainient_hash in grainient) keeps it once. Every generated name is checked against every
// identifier in the source and gets _2, _3, ... when taken, so renaming never captures another binding.
function allocator(toks) {
  const taken = new Set(toks.filter(t => t.type === 'ident').map(t => t.text));
  return want => {
    let n = want;
    for (let k = 2; taken.has(n); k++) n = `${want}_${k}`;
    taken.add(n);
    return n;
  };
}

const prefixed = (n, ctx) => ctx.names.get(n);

// Translated text of a token run, trimmed for use inside generated brackets. A run that ends in a line
// comment keeps its newline, or the comment would swallow the bracket after it.
function inner(toks, ctx) {
  const text = emit(toks, ctx).trim();
  const last = toks.findLast(t => t.type !== 'ws');
  return last?.type === 'comment' && last.text.startsWith('//') ? `${text}\n` : text;
}

// Tokens carry text glsl-types.mjs asked for: pre before them and post after them (all( ... ) round a vector ==).
function emit(toks, ctx) {
  let s = '';
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    s += t.pre ?? '';
    const j = emitOne(toks, i, ctx, text => { s += text; });
    s += toks[j].post ?? '';
    i = j;
  }
  return s;
}

// emits toks[i] (and whatever it consumes) through out; returns the index of the last token consumed
function emitOne(toks, i, ctx, out) {
  const t = toks[i];
  if (t.type === 'number') { out(metalInt(t.text)); return i; }
  if (t.type !== 'ident') { out(t.text); return i; }
  const p = prevSig(toks, i), n = nextSig(toks, i);
  const before = p >= 0 ? toks[p].text : '', call = n >= 0 && toks[n].text === '(';
  if (before === '.') { out(/^[stpq]{1,4}$/.test(t.text) ? [...t.text].map(c => SWIZZLE[c]).join('') : t.text); return i; }
  if (ctx.entry && t.text === 'return') {
    const end = statementEnd(toks, i);
    const expr = inner(toks.slice(i + 1, end), ctx);
    if (!expr) throw new GlslError('the entry function must return a vec4', t);
    out(`return half4(${expr});`);
    return end;
  }
  if (call && CALLS[t.text]) {
    const c = matching(toks, n);
    const args = splitArgs(toks.slice(n + 1, c)).map(a => ({
      text: inner(a, ctx), atomic: atomic(a), pure: !a.some(x => ASSIGN.has(x.text)),
    }));
    out(CALLS[t.text](args, t, ctx));
    return c;
  }
  if (call && ctx.trailFns?.has(t.text)) {
    const c = matching(toks, n);
    const args = inner(toks.slice(n + 1, c), ctx);
    out(`${prefixed(t.text, ctx)}(${args}${args ? ', ' : ''}${TRAIL_PASS})`);
    return c;
  }
  if (DROP.has(t.text)) { if (toks[i + 1]?.type === 'ws') { out(''); return i + 1; } return i; }
  if ((TYPES[t.text] || SCALARS.has(t.text)) && n >= 0 && toks[n].text === '[') {
    const open = nextSig(toks, matching(toks, n));
    if (open >= 0 && toks[open].text === '(') {
      // an array constructor T[N](a, b) initialising a declaration `T name[N] = ...` becomes `= { a, b }`
      const eq = prevSig(toks, i);
      if (toks[eq]?.text !== '=' || toks[prevSig(toks, eq)]?.text !== ']') throw new GlslError('an array constructor may only initialise an array declaration: T name[N] = T[N](...)', t);
      const c = matching(toks, open);
      out(`{${emit(toks.slice(open + 1, c), ctx)}}`);
      return c;
    }
  }
  if (t.text === 'sampler2D') { out(IMAGE_TYPE); return i; }
  if (TYPES[t.text]) { out(TYPES[t.text]); return i; }
  if (call && ctx.helpers.has(t.text)) { out(prefixed(t.text, ctx)); return i; }
  if (!call && ctx.consts.has(t.text)) { out(prefixed(t.text, ctx)); return i; }
  if (call && !SAME.has(t.text) && !SCALARS.has(t.text) && !KEYWORDS.has(t.text)) {
    throw new GlslError(`${t.text}() is not in the GLSL subset the compiler translates`, t);
  }
  out(t.text);
  return i;
}

/**
 * Translate a GLSL shader body to a Metal source for SwiftUI.
 * The source holds helper functions, const globals and one entry function
 * `vec4 <name>(vec2 uv, float t, <knobs...>)` returning premultiplied colour, optionally with one GEOMETRY
 * vec2 between uv and t (its kind from options.geometry or its name, see GEOMETRY). Returns
 * { msl, warnings, uv, t, geometry, params, helpers, consts }; geometry is that kind or null, params come
 * after t, warnings are [{ message, line, col }]. trail: { samples } when the spec has the pointer trail.
 */
export function glslToMsl(src, { name, geometry, bounds = {}, image = false, trail = null, sharedLines = 0 }) {
  const toks = tokenize(src);
  precheck(toks, image ? IMAGE_ALLOWED : undefined);
  const items = parseTop(toks);
  // Overloads would need return types by name and argument types; v1 rejects them instead.
  const seen = new Map();
  for (const f of items.filter(x => x.kind === 'func' || x.kind === 'proto')) {
    const prev = seen.get(f.name);
    if (prev && ((prev.kind === 'func' && f.kind === 'func') || signature(prev) !== signature(f))) {
      throw new GlslError(`${f.name} is declared twice with ${prev.kind === 'func' && f.kind === 'func' && signature(prev) === signature(f) ? 'the same parameters' : 'different parameters'}; overloaded functions are not in the v1 subset, give each its own name`, f.at);
    }
    if (!prev || f.kind === 'func') seen.set(f.name, f);
  }
  const entry = items.find(x => x.kind === 'func' && x.name === name);
  if (!entry) throw new GlslError(`no entry function "vec4 ${name}(vec2 uv, float t, ...)" in the shader source`);
  if (items.some(x => x.kind === 'proto' && x.name === name)) throw new GlslError(`do not forward-declare the entry function ${name}`);
  const ret = sig(entry.typeToks).filter(t => !DROP.has(t.text));
  if (ret.length !== 1 || ret[0].text !== 'vec4') throw new GlslError(`the entry function ${name} must return vec4`, entry.at);

  const all = parseParams(entry);
  const geo = all[1]?.type === 'vec2' ? all[1] : null;
  const params = geo ? [all[0], ...all.slice(2)] : all;
  if (params.length < 2 || params[0].type !== 'vec2' || params[1].type !== 'float') {
    throw new GlslError(`the entry function must start with (vec2 uv, float t, ...) or (vec2 uv, vec2 <${Object.keys(GEOMETRY).join(' | ')}>, float t, ...)`, entry.at);
  }
  // the image input: one sampler2D right after t (and only there)
  const imageParam = image ? params[2] : null;
  if (image && imageParam?.type !== 'sampler2D') throw new GlslError('the spec has the image input: the entry takes sampler2D image right after t', entry.at);
  if (image) params.splice(2, 1);
  const kind = geo ? geometry ?? geo.name : null;
  if (geo && !GEOMETRY[kind]) {
    throw new GlslError(`the vec2 "${geo.name}" between uv and t needs a kind: name it ${Object.keys(GEOMETRY).join(', ')}, or set shader.geometry in the spec`, geo.at);
  }
  if (geometry && !geo) throw new GlslError(`shader.geometry is ${geometry} but the entry has no vec2 between uv and t`, entry.at);
  const define = geo && GEOMETRY[kind].metal('uv');
  if (geo?.name === 'size' && define !== 'size') throw new GlslError(`a ${kind} parameter cannot be called size, the stitchable function's own argument; rename it`, geo.at);
  const usesColor = toks.some((t, k) => t.type === 'ident' && t.text === 'color' && toks[prevSig(toks, k)]?.text !== '.');
  const colorName = usesColor ? 'sourceColor' : 'color';
  const extraArg = geo && GEOMETRY[kind].arg;
  const taken = [...STITCHABLE_PARAMS.filter(n => n !== geo?.name), ...(usesColor ? ['sourceColor'] : []), ...(extraArg ? [extraArg] : []), ...(trail ? TRAIL_ARGS : [])];
  for (const prm of params) {
    if (taken.includes(prm.name)) throw new GlslError(`parameter "${prm.name}" clashes with the stitchable signature; rename it`, prm.at);
  }
  for (const prm of params.slice(2)) {
    if (prm.type !== 'float' && prm.type !== 'vec3') throw new GlslError(`knob and input parameters must be float or vec3, got ${prm.type} ${prm.name}`, prm.at);
  }
  for (let k = 0; k < entry.bodyToks.length; k++) {
    const t = entry.bodyToks[k];
    const p = prevSig(entry.bodyToks, k);
    if (t.type === 'ident' && taken.includes(t.text) && entry.bodyToks[p]?.text !== '.') {
      throw new GlslError(`"${t.text}" clashes with the stitchable signature; rename it`, t);
    }
  }

  const ctx = {
    prefix: `${name}_`,
    helpers: new Set(items.filter(x => (x.kind === 'func' || x.kind === 'proto') && x.name !== name).map(x => x.name)),
    consts: new Set(items.filter(x => x.kind === 'const').flatMap(x => x.names)),
    ...(trail && { trail, trailFns: new Set([...trailFunctions(items)].filter(n => n !== name)) }),
  };
  const fresh = allocator(toks);
  ctx.names = new Map([...ctx.helpers, ...ctx.consts].map(n => [n, n.startsWith(ctx.prefix) ? n : fresh(ctx.prefix + n)]));
  ctx.mix = { name: fresh('isomer_mix'), used: false }; // shared by the entry's copy of ctx

  const funcs = items.filter(x => x.kind === 'func');
  // what the caller guarantees: uv is 0..1, a knob with min and max stays within them
  // The view's size (geometry size or sizePts) is at least 1/16 on each side while a fragment is drawn, and a pixel
  // position (geometry pixel) at least 0.5: every host holds these. The web runtime draws nothing on a canvas under one
  // pixel and holds its pixel ratio to 1/16..16 (emit-web.mjs); the SwiftUI view draws nothing under one pixel
  // (emit-swift.mjs), and the Metal entry clamps the pixel position to 0.5 (GEOMETRY.pixel). The upper end is unknown here.
  const viewSize = geo && kind !== 'pixel' ? geo : null;
  const pixel = geo && kind === 'pixel' ? geo : null;
  const entryParams = all.map((p, k) => ({ ...p, range: k === 0 ? [0, 1] : p === viewSize ? [1 / 16, Infinity] : p === pixel ? [0.5, Infinity]
    : bounds[p.name] ?? null }));
  const warnings = analyseSource({
    consts: items.filter(x => x.kind === 'const').map(x => x.toks),
    funcs: funcs.map(f => ({ name: f === entry ? null : f.name, params: f === entry ? entryParams : helperParams(f), bodyToks: f.bodyToks })),
    returnTypes: new Map(funcs.filter(f => f !== entry).map(f => [f.name, sig(f.typeToks).filter(t => !DROP.has(t.text)).at(-1)?.text])),
    toks,
    sharedLines,
    implicit: trail ? [{ name: 'isomer_trail', type: 'vec2[]' }, { name: 'isomer_trailT', type: 'float[]' }] : [],
  }).map(w => ({ message: w.message, line: w.at.line, col: w.at.col, fatal: w.fatal }));

  let msl = '';
  for (let k = 0; k < items.length; k++) {
    const it = items[k];
    if (it.kind === 'trivia') { msl += it.toks[0].text; continue; }
    if (it.kind === 'precision') {
      // drop the line, including the newline after it
      const nx = items[k + 1];
      if (nx?.kind === 'trivia' && nx.toks[0].type === 'ws' && nx.toks[0].text.includes('\n')) {
        items[k + 1] = { kind: 'trivia', toks: [{ ...nx.toks[0], text: nx.toks[0].text.slice(nx.toks[0].text.indexOf('\n') + 1) }] };
      }
      continue;
    }
    if (it.kind === 'const') { msl += 'constant' + emit(it.toks.slice(1), ctx); continue; }
    if (it !== entry) { msl += emitHelper(it, ctx); continue; }
    msl += emitEntry(name, params, entry, ctx, colorName, geo && { kind, name: geo.name }, imageParam?.name, trail);
  }
  if (ctx.mix.used) msl = MIX_HELPER(ctx.mix.name) + msl;
  return {
    msl,
    warnings,
    uv: params[0].name,
    t: params[1].name,
    geometry: kind,
    params: params.slice(2).map(({ type, name }) => ({ type, name })),
    image: imageParam?.name ?? null,
    trail,
    helpers: [...ctx.helpers],
    consts: [...ctx.consts],
  };
}

function emitEntry(name, params, entry, ctx, colorName, geometry, image, trail) {
  const [uv, t, ...knobs] = params;
  const g = geometry && GEOMETRY[geometry.kind];
  const head = `[[ stitchable ]] half4 ${name}(`;
  let sigText = `${head}float2 position, half4 ${colorName}, float2 size, float ${t.name}${g?.arg ? `, float ${g.arg}` : ''}${image ? `, ${IMAGE_TYPE} ${image}` : ''}`;
  const indent = ' '.repeat(head.length);
  // SwiftUI's .floatArray arrives as a device pointer and an int count
  if (trail) sigText += `,\n${indent}device const float *${TRAIL_ARGS[0]}, int ${TRAIL_ARGS[1]}, device const float *${TRAIL_ARGS[2]}, int ${TRAIL_ARGS[3]}`;
  if (knobs.length) sigText += `,\n${indent}${knobs.map(k => `${TYPES[k.type] ?? k.type} ${k.name}`).join(', ')}`;
  const body = emit(entry.bodyToks.slice(1), { ...ctx, entry: true });
  const value = g?.metal(uv.name);
  const define = g && !(geometry.name === 'size' && value === 'size') ? `\n    float2 ${geometry.name} = ${value};` : '';
  // the local copies every trail function receives; a host that passes short arrays leaves the rest unused
  const n = trail?.samples;
  const unpack = trail ? `
    float2 isomer_trail[${n}];
    float isomer_trailT[${n}];
    for (int isomer_k = 0; isomer_k < ${n}; isomer_k++) {
        bool isomer_have = isomer_k < ${TRAIL_ARGS[3]} && 2 * isomer_k + 1 < ${TRAIL_ARGS[1]};
        isomer_trail[isomer_k] = isomer_have ? float2(${TRAIL_ARGS[0]}[2 * isomer_k], ${TRAIL_ARGS[0]}[2 * isomer_k + 1]) : float2(-1.0);
        isomer_trailT[isomer_k] = isomer_have ? ${TRAIL_ARGS[2]}[isomer_k] : 1.0e9;
    }` : '';
  // The checks assume a drawn view is at least 1/16 of a point on each side: the generated SwiftUI view draws nothing
  // under one pixel (emit-swift.mjs). A test here at the top of the shader would hold it too, but it changes how the
  // Metal compiler lays out the whole shader and moved iPhone pixels by a level (a full run measured it), so it is not.
  return `${sigText}) {\n    float2 ${uv.name} = position / size;\n    ${uv.name}.y = 1.0 - ${uv.name}.y;${define}${unpack}${body}`;
}
