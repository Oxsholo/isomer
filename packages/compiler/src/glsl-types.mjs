// Statement and expression parser over one GLSL function, for the rules that need types or values:
//   vector == and != become all(...) and any(...)        (marks tokens with pre/post text)
//   mix() with a bool selector becomes select()          (marks the mix token with mixArg, the selector's type)
//   signed int arithmetic must provably fit in 32 bits   (GLSL wraps on overflow, Metal leaves it undefined)
//   fract() must not be a float hash                     (sin, cos or a constant >= 100 in its argument)
//   undefined maths must be provably impossible           (pow of a base that may be negative, sqrt of a value that may
//                                                          be negative, log, log2 or inversesqrt of one that may not be
//                                                          positive, atan(y, x) with both possibly zero), unless a
//                                                          person marked the line `isomer: checked <why>`
// The emitter in glsl-to-msl.mjs stays token based; this file only checks and marks tokens.
//
// Ranges. Every int and float expression carries the interval its value lies in, or null when unknown.
// Ranges flow through sequential writes; an if merges its branches; a loop or switch forgets (null) every
// variable written inside it, apart from a recognised for-loop counter. Float ranges are widened by 2^-20 of
// each bound after every rounded operation, which covers float32 rounding (2^-24, and monotonic).
//
// Float ranges are the values a 32-bit float can hold (f32 below). Every generated shader computes in 32 bits: the web
// shaders declare highp float and int, and the Metal shaders use float (half only for the colour handed back). A
// bound beyond the largest float32 is infinite, and a bound nearer zero than FLOOR may be zero: products and
// exp/exp2 underflow, hardware may flush values below 2^-126 (the smallest normal float32) to zero, and transcendental
// built-ins are approximate near the bottom of the range. FLOOR is 2^-100, 26 powers of two above 2^-126, so "at least
// FLOOR" is a value every such chip keeps away from zero. The analysis only ever proves "not zero" from at least FLOOR.

export class GlslError extends Error {
  constructor(message, at) {
    super(at ? `line ${at.line}, col ${at.col}: ${message}` : message);
    this.name = 'GlslError';
    if (at) { this.line = at.line; this.col = at.col; }
  }
}

const VEC = /^([biu]?)vec([234])$/;
const MAT = /^mat([234])(?:x([234]))?$/;
const COMP = { '': 'float', b: 'bool', i: 'int', u: 'uint' };
const PREFIX = { float: '', bool: 'b', int: 'i', uint: 'u' };
export const TYPE_NAMES = new Set(['float', 'int', 'uint', 'bool',
  ...['', 'b', 'i', 'u'].flatMap(p => [2, 3, 4].map(n => `${p}vec${n}`)),
  'mat2', 'mat3', 'mat4', ...[2, 3, 4].flatMap(c => [2, 3, 4].map(r => `mat${c}x${r}`))]);

const isArray = ty => !!ty && ty.endsWith('[]');
const comp = ty => (ty && VEC.test(ty) ? COMP[VEC.exec(ty)[1]] : ty && MAT.test(ty) ? 'float' : ty);
const width = ty => (ty && VEC.test(ty) ? Number(VEC.exec(ty)[2]) : 1);
const vecOf = (c, n) => (n === 1 ? c : `${PREFIX[c]}vec${n}`);
const isVec = ty => !!ty && VEC.test(ty);
const isMat = ty => !!ty && MAT.test(ty);
const isSigned = ty => comp(ty) === 'int';
const isBool = ty => comp(ty) === 'bool';

const I32 = [-2147483648, 2147483647];
const U32 = [0, 4294967295];
const ANY = [-Infinity, Infinity];
// A value that may be infinite or not-a-number because the analysis saw it happen: an overflow from known bounds, a
// division by a range that holds zero, a literal past the largest float. Nothing computed from it proves anything,
// min, max, clamp, abs and mix included (none of them reliably turns a NaN or an infinity back into a usable
// number), so it is carried through every operation and no domain proof may start from it.
export const UNSAFE = Object.freeze(Object.assign([-Infinity, Infinity], { unsafe: true }));
const isUnsafe = r => !!r && r.unsafe === true;
// an integer / or % (int, uint and their vectors)
const intDivision = (op, type) => (op === '/' || op === '%') && (comp(type) === 'int' || comp(type) === 'uint');
// While helper ranges are being settled (analyseSource), nothing is made unsafe: a value that would be is just unknown.
let taintOn = true;
const unsafe = () => (taintOn ? UNSAFE : null);
const finiteRange = r => !!r && !isUnsafe(r) && Number.isFinite(r[0]) && Number.isFinite(r[1]);
const anyUnsafe = (...rs) => rs.some(isUnsafe);
// a divisor that may be zero: its range holds zero, or is unknown
const mayBeZero = r => !r || (r[0] <= 0 && r[1] >= 0);
// The integer the pcg2d hash adds to a lattice coordinate may be at most this (where a float holds every integer).
const LATTICE_OFFSET = 16777216;
const fits = r => !!r && r[0] >= I32[0] && r[1] <= I32[1];
// null for unknown: a range that is NaN anywhere or unbounded on both sides tells nothing
const norm = r => (isUnsafe(r) ? r : !r || r.some(Number.isNaN) || (r[0] === -Infinity && r[1] === Infinity) ? null : r);
// The bounds of a product or quotient of intervals. 0 x inf and inf / inf have no value as numbers but, as limits at
// interval ends, are covered by the other corners, so they are left out.
const span = vals => { const v = vals.filter(x => !Number.isNaN(x)); return v.length ? norm([Math.min(...v), Math.max(...v)]) : null; };
const union = (a, b) => (anyUnsafe(a, b) ? UNSAFE : a && b ? [Math.min(a[0], b[0]), Math.max(a[1], b[1])] : null);
// float32 rounds a result to within 2^-24 of itself and rounding is monotonic, so 2^-20 per bound covers it
const REL = 2 ** -20;
const nudge = (x, dir) => (Number.isFinite(x) ? x + dir * Math.abs(x) * REL : x);
const widen = r => (isUnsafe(r) ? r : r && [nudge(r[0], -1), nudge(r[1], 1)]);
const truncInt = x => Math.trunc(x) || 0;
export const FLOOR = 2 ** -100;
const FLT_MAX = 3.4028234663852886e38;
// A float range as 32-bit hardware may hold it: past FLT_MAX is infinite; nearer zero than FLOOR may be zero.
const f32 = r => {
  if (!r || isUnsafe(r)) return r;
  let [lo, hi] = r;
  if (lo > FLT_MAX) lo = Infinity; else if (lo < -FLT_MAX) lo = -Infinity; else if (lo > 0 && lo < FLOOR) lo = 0;
  if (hi < -FLT_MAX) hi = -Infinity; else if (hi > FLT_MAX) hi = Infinity; else if (hi < 0 && hi > -FLOOR) hi = 0;
  return norm([lo, hi]);
};

// Value of an unsuffixed integer literal as GLSL reads it: the 32-bit pattern, signed.
export function intLiteral(text) {
  const v = /^0[xX]/.test(text) ? parseInt(text, 16) : /^0[0-7]+$/.test(text) ? parseInt(text, 8) : Number(text);
  return v > I32[1] ? v - 4294967296 : v;
}
const literalType = text => (/^0[xX][0-9a-fA-F]+[uU]?$|^\d+[uU]?$/.test(text) ? (/[uU]$/.test(text) ? 'uint' : 'int') : 'float');

// return types of built-ins, given the argument types
const SAME_AS = (k) => args => args[k]?.type ?? null;
const BUILTIN = {
  length: () => 'float', distance: () => 'float', dot: () => 'float', determinant: () => 'float',
  cross: () => 'vec3', all: () => 'bool', any: () => 'bool',
  isnan: a => vecOf('bool', width(a[0]?.type)), isinf: a => vecOf('bool', width(a[0]?.type)),
  step: SAME_AS(1), smoothstep: SAME_AS(2),
  mix: a => (isVec(a[1]?.type) ? a[1].type : a[0]?.type ?? a[1]?.type ?? null),
  texelFetch: () => 'vec4',
};
for (const f of ('sin cos tan asin acos atan sinh cosh tanh asinh acosh atanh pow exp log exp2 log2 sqrt inversesqrt ' +
  'abs sign floor ceil fract trunc mod min max clamp normalize reflect refract faceforward transpose').split(' ')) BUILTIN[f] = SAME_AS(0);

const BIN = { '||': 1, '^^': 2, '&&': 3, '|': 4, '^': 5, '&': 6, '==': 7, '!=': 7, '<': 8, '>': 8, '<=': 8, '>=': 8,
  '<<': 9, '>>': 9, '+': 10, '-': 10, '*': 11, '/': 11, '%': 11 };
const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=', '<<=', '>>=', '&=', '^=', '|=']);
const LOGIC = new Set(['||', '^^', '&&', '==', '!=', '<', '>', '<=', '>=']);
const QUALIFIERS = new Set(['const', 'highp', 'in']);

const overflow = (node, S) => new GlslError(`signed integer arithmetic that can overflow: "${text(node, S)}". ` +
  'GLSL wraps on overflow and Metal leaves it undefined; do it in uint, or keep the operands bounded (literals, consts, clamp, for-loop counters, knobs with min and max)', node.first);
// the source text of a node, with the spacing between its tokens collapsed to one space
const text = (node, S) => S.slice(node.first.k, node.last.k + 1)
  .map((t, j, a) => (j && !(t.line === a[j - 1].line && t.col === a[j - 1].col + a[j - 1].text.length) ? ' ' : '') + t.text).join('');
const unparen = n => (n.k === 'paren' ? unparen(n.kids[0]) : n);

// range of an int-typed binary operation, or throws when it can overflow
function intBinary(op, l, r, node, S) {
  const a = l.range, b = r.range;
  switch (op) {
    case '+': case '-': case '*': {
      if (!a || !b) throw overflow(node, S);
      const res = op === '+' ? [a[0] + b[0], a[1] + b[1]] : op === '-' ? [a[0] - b[1], a[1] - b[0]]
        : span([a[0] * b[0], a[0] * b[1], a[1] * b[0], a[1] * b[1]]);
      if (!fits(res)) throw overflow(node, S);
      return res;
    }
    case '/': case '%': {
      // INT_MIN / -1 is the one quotient that overflows
      if ((!a || a[0] <= I32[0]) && (!b || (b[0] <= -1 && b[1] >= -1))) throw overflow(node, S);
      if (op === '/') {
        if (!a) return null;
        if (b && (b[0] > 0 || b[1] < 0)) return span([a[0] / b[0], a[0] / b[1], a[1] / b[0], a[1] / b[1]].map(truncInt));
        const m = Math.max(-a[0], a[1]);
        return norm([-m, m]);
      }
      if (!b) return null;
      const m = Math.max(-b[0], b[1]) - 1;
      return norm([-m, m]);
    }
    case '<<': {
      if (!a || !b || a[0] < 0 || b[0] < 0 || b[1] > 31) throw overflow(node, S);
      const res = [a[0] * 2 ** b[0], a[1] * 2 ** b[1]];
      if (!fits(res)) throw overflow(node, S);
      return res;
    }
    case '>>': return a ? norm([Math.min(a[0], 0), Math.max(a[1], 0)]) : null;
    case '&': return a && b && a[0] >= 0 && b[0] >= 0 ? [0, Math.min(a[1], b[1])] : I32;
    default: return I32; // | ^
  }
}

// range of a float binary operation (never throws: float arithmetic is the same on both sides)
const finite = r => !!r && Number.isFinite(r[0]) && Number.isFinite(r[1]);
// from known finite bounds to a result past the largest float32: an overflow the analysis can see
const overflows = (inputs, out) => inputs.every(finite) && !!out && (Math.abs(out[0]) > FLT_MAX || Math.abs(out[1]) > FLT_MAX);
function floatBinary(op, a, b) {
  if (anyUnsafe(a, b)) return UNSAFE;
  // a divisor whose range holds zero gives an infinity, or NaN for 0 / 0
  if (op === '/' && mayBeZero(b)) return unsafe();
  const out = rawFloatBinary(op, a, b);
  return overflows([a, b], out) ? unsafe() : out;
}
function rawFloatBinary(op, a, b) {
  if (!a || !b) return null;
  switch (op) {
    case '+': return widen(norm([a[0] + b[0], a[1] + b[1]]));
    case '-': return widen(norm([a[0] - b[1], a[1] - b[0]]));
    case '*': return widen(span([a[0] * b[0], a[0] * b[1], a[1] * b[0], a[1] * b[1]]));
    case '/': return b[0] > 0 || b[1] < 0 ? widen(span([a[0] / b[0], a[0] / b[1], a[1] / b[0], a[1] / b[1]])) : null;
    default: return null;
  }
}

// range of `l op r` with result type ty; throws for signed overflow
function arith(op, l, r, ty, node, S) {
  if (isMat(l.type) || isMat(r.type)) return null; // matrix products are sums of products
  switch (comp(ty)) {
    case 'int': return intBinary(op, l, r, node, S);
    case 'uint': return U32;
    case 'float': return f32(floatBinary(op, l.range, r.range));
    default: return null;
  }
}

// range of one constructor argument converted to the component type c
function converted(c, a) {
  const from = comp(a.type);
  if (from === 'bool') return [0, 1];
  if (from === 'uint') return c === 'int' ? I32 : widen(U32); // uint to int keeps the bit pattern
  if (from === 'int') return c === 'int' ? a.range : widen(a.range);
  if (from === 'float') {
    if (c !== 'int') return a.range;
    const r = a.range;
    if (!r) return null;
    // a float outside the int range converts to an undefined int: any int at all
    if (r[0] <= I32[0] - 1 || r[1] >= I32[1] + 1) return I32;
    return [truncInt(r[0]), truncInt(r[1])];
  }
  return null;
}

function constructorRange(to, args) {
  const c = comp(to);
  if (isMat(to) || c === 'bool' || !args.length) return null;
  if (c === 'uint') return U32;
  const r = args.map(a => converted(c, a)).reduce((r, x, k) => (k ? union(r, x) : x), null);
  return c === 'float' ? f32(r) : r;
}

// Every float result is clipped to 32-bit float, and is unsafe when known finite inputs give a result past the largest
// float (pow(1e20, 2.0), length(vec2(3e38))): an overflow the analysis can see.
function builtinRange(name, a, type) {
  const res = rawBuiltinRange(name, a, type);
  if (comp(type) !== 'float') return res;
  if (!isUnsafe(res) && a.every(x => comp(x.type) !== 'float' || finite(x.range)) && overflows([[0, 0]], res)) return unsafe();
  return f32(res);
}
function rawBuiltinRange(name, a, type) {
  const r = a.map(x => x.range);
  if (anyUnsafe(...r)) return UNSAFE;
  if ((name === 'exp' || name === 'exp2') && finite(r[0]) && (name === 'exp' ? Math.exp(r[0][1]) : 2 ** r[0][1]) > FLT_MAX) return unsafe();
  const R = k => r[k] ?? ANY;
  const int = isSigned(type);
  switch (name) {
    case 'abs': {
      if (!r[0]) return int ? null : [0, Infinity];
      if (int && r[0][0] <= I32[0]) return null; // abs(INT_MIN) is INT_MIN
      return [r[0][0] <= 0 && r[0][1] >= 0 ? 0 : Math.min(Math.abs(r[0][0]), Math.abs(r[0][1])), Math.max(-r[0][0], r[0][1])];
    }
    case 'sign': return [-1, 1];
    case 'min': return a.length === 2 ? norm([Math.min(R(0)[0], R(1)[0]), Math.min(R(0)[1], R(1)[1])]) : null;
    case 'max': return a.length === 2 ? norm([Math.max(R(0)[0], R(1)[0]), Math.max(R(0)[1], R(1)[1])]) : null;
    // clamp(x, lo, hi) = min(max(x, lo), hi), increasing in all three: the bounds are its value at the bounds
    case 'clamp': return a.length === 3 ? norm([Math.min(Math.max(R(0)[0], R(1)[0]), R(2)[0]), Math.min(Math.max(R(0)[1], R(1)[1]), R(2)[1])]) : null;
    case 'floor': case 'ceil': case 'trunc': return r[0] && norm([Math[name](r[0][0]), Math[name](r[0][1])]);
    case 'fract': case 'step': case 'smoothstep': return widen([0, 1]);
    case 'sin': case 'cos': case 'tanh': return widen([-1, 1]);
    // |v| <= sqrt(n) max|component|; a dot product is a sum of n products; unknown inputs give an unknown upper bound
    case 'length': case 'distance': {
      const v = name === 'length' ? r[0] : rawFloatBinary('-', r[0], r[1]);
      if (!finite(v)) return [0, Infinity];
      return widen([0, Math.sqrt(width(a[0].type)) * Math.max(Math.abs(v[0]), Math.abs(v[1]))]);
    }
    case 'dot': {
      const prod = finite(r[0]) && finite(r[1]) ? rawFloatBinary('*', r[0], r[1]) : null;
      const n = width(a[0].type);
      return prod ? widen([n * prod[0], n * prod[1]]) : null;
    }
    // pow of a known non-negative base and a known exponent: its extremes are at the corners. pow(0, y < 0) is infinite.
    case 'pow': {
      if (!finite(r[0]) || !finite(r[1]) || r[0][0] < 0) return null;
      if (r[0][0] === 0 && r[1][0] < 0) return unsafe();
      const c = [r[0][0], r[0][1]].flatMap(x => [r[1][0], r[1][1]].map(y => x ** y)).filter(v => !Number.isNaN(v));
      return widen([Math.min(...c), Math.max(...c)]);
    }
    case 'exp': case 'exp2': { const f = name === 'exp' ? Math.exp : (x) => 2 ** x; return r[0] ? widen([Math.max(0, f(r[0][0])), f(r[0][1])]) : [0, Infinity]; }
    case 'sqrt': return r[0] ? widen([Math.sqrt(Math.max(r[0][0], 0)), Math.sqrt(Math.max(r[0][1], 0))]) : [0, Infinity];
    case 'mix': return r[0] && r[1] && r[2] && r[2][0] >= 0 && r[2][1] <= 1 ? widen(union(r[0], r[1])) : null;
    default: return null;
  }
}

// The pcg2d lattice step, `ivec2(p) + ivec2(16384)` (or int(p.x) + 16384) with p a variable, its swizzle or a floor(),
// directly inside uvec2(...) or uint(...). p is the lattice coordinate of the caller: int() of a float outside the
// int range is undefined in GLSL itself, so a shader can only rely on p staying well inside it, and then the sum
// fits. Its value is used only as uint bits. Such a sum is held back (pending) until its uint conversion clears it.
function latticeSum(n) {
  if (n.k !== 'bin' || (n.op !== '+' && n.op !== '-')) return false;
  const coord = x => x.k === 'var' || (x.k === 'member' && coord(unparen(x.kids[0])));
  const conv = x => x.k === 'call' && (x.name === 'int' || /^ivec[234]$/.test(x.name)) && x.kids.length === 1 &&
    comp(x.kids[0].type) === 'float' && (coord(unparen(x.kids[0])) || (unparen(x.kids[0]).k === 'call' && unparen(x.kids[0]).name === 'floor'));
  const lit = x => {
    const y = unparen(x);
    if (y.k === 'lit') return y.type === 'int' && Math.abs(y.range[0]) <= LATTICE_OFFSET;
    return y.k === 'call' && (y.name === 'int' || /^ivec[234]$/.test(y.name)) && y.kids.length >= 1 && y.kids.every(lit);
  };
  const [l, r] = n.kids.map(unparen);
  return (conv(l) && lit(r)) || (n.op === '+' && lit(l) && conv(r));
}

// Parses one function body or const declaration. S is its significant tokens, each with k = its index in S.
// env: { vars: Map name -> variable, funcs: Map name -> return type, rets: Map name -> return range }.
// Pass 1 records in info where each variable is written and with what, and which variables each loop and
// switch writes; pass 2 checks and marks, reading those.
function analyse(S, env, pass, info, warn) {
  let i = 0;
  const scopes = [new Map(env.vars)];
  const at = () => S[Math.min(i, S.length - 1)];
  const is = txt => S[i]?.text === txt;
  const eat = txt => { if (!is(txt)) throw new GlslError(`expected "${txt}"${S[i] ? ` before "${S[i].text}"` : ''}`, at()); return S[i++]; };
  const lookup = name => { for (let s = scopes.length - 1; s >= 0; s--) if (scopes[s].has(name)) return scopes[s].get(name); return null; };
  const node = (k, first, last, extra) => ({ k, first, last, kids: [], type: null, range: null, ...extra });
  const checks = pass === 2;

  // the current range of every variable this function may write, keyed by its declaring token
  let state = new Map([...env.vars.values()].filter(v => v.param).map(v => [v.decl, v.range]));
  const rangeOf = v => (state.has(v.decl) ? state.get(v.decl) : v.range);
  const snap = () => new Map(state);
  const merge = (a, b) => {
    const m = new Map(a);
    for (const [k, r] of b) m.set(k, a.has(k) ? union(a.get(k), r) : r);
    return m;
  };
  const returns = [];
  const pending = new Map(); // lattice sums waiting for their uint conversion (latticeSum)
  const switches = [];

  function declare(nameTok, type, init, isConst, array) {
    const v = { name: nameTok.text, decl: nameTok, type: array ? `${type}[]` : type, init, range: null };
    if (isConst) v.range = init?.range ?? null;
    if (checks) state.set(v.decl, init?.range ?? null);
    scopes[scopes.length - 1].set(v.name, v);
    if (!checks && init) record(v, init);
    return v;
  }
  // Conditions must not write: a test narrows the variables it compares (refine), and a write inside the test would
  // change the value after it was checked. Any =, op=, ++ or -- inside the condition of ?:, if, for, while or do is a
  // build error.
  let writes = 0;
  const pure = (parse) => {
    const at = S[i], before = writes;
    const c = parse();
    if (writes !== before) throw new GlslError(`a condition must not change a variable ("${text(c, S)}"): make the change before the test, so the value the test checks is the value the branch uses`, at);
    return c;
  };
  function record(v, rhs) { if (!info.writes.has(v.decl)) info.writes.set(v.decl, []); info.writes.get(v.decl).push(rhs); }
  // a write to target; range is the value written (pass 2). A write to part of a vector or array widens.
  function mutate(target, opTok, rhs, range) {
    writes++;
    let base = target;
    while (base.k === 'member' || base.k === 'index' || base.k === 'paren') base = base.kids[0];
    if (base.k !== 'var' || !base.v) return;
    if (!checks) {
      if (!info.mutations.has(base.v.decl)) info.mutations.set(base.v.decl, []);
      info.mutations.get(base.v.decl).push(opTok);
      if (rhs) record(base.v, rhs);
      return;
    }
    state.set(base.v.decl, unparen(target) === base ? range : union(rangeOf(base.v), range));
  }

  // Loops and switches: pass 1 records which variables the statement starting at token k writes; pass 2
  // forgets their ranges on the way in and out (and at every case label).
  function region(k, fn) {
    if (!checks) {
      fn(() => {});
      info.regions.set(k, new Set([...info.mutations].filter(([, ops]) => ops.some(o => o.k >= k && o.k < i)).map(([d]) => d)));
      return;
    }
    const written = info.regions.get(k) ?? new Set();
    // forgotten, unless already unsafe: an infinity or NaN stays one round the loop
    const forget = () => { for (const d of written) if (!isUnsafe(state.get(d))) state.set(d, null); };
    forget();
    fn(forget);
    forget();
  }

  const isDeclStart = () => {
    let j = i;
    while (QUALIFIERS.has(S[j]?.text)) j++;
    return TYPE_NAMES.has(S[j]?.text) && S[j + 1]?.type === 'ident';
  };

  function decl() {
    let isConst = false;
    while (QUALIFIERS.has(S[i]?.text)) if (S[i++].text === 'const') isConst = true;
    const type = S[i++].text;
    const vars = [];
    for (;;) {
      const nameTok = S[i++];
      if (nameTok?.type !== 'ident') throw new GlslError('expected a variable name', nameTok ?? at());
      let array = false;
      if (is('[')) { i++; if (!is(']')) expr(); eat(']'); array = true; }
      let init = null;
      if (is('=')) { i++; init = assign(); }
      vars.push(declare(nameTok, type, init, isConst, array));
      if (!is(',')) break;
      i++;
    }
    return vars;
  }

  // Inside the branch a test chose, a simple test of a float variable against a number holds: `v > c`, `v >= c`,
  // `c < v`, `c <= v` raise v's lower bound to c; `v < c`, `v <= c` (and the mirrored forms) lower its upper bound.
  // `a && b` holds both. Other tests tell nothing. Only the true branch is narrowed.
  function refine(cond) {
    if (!checks || !cond) return;
    const c = unparen(cond);
    if (c.k === 'bin' && c.op === '&&') { refine(c.kids[0]); refine(c.kids[1]); return; }
    if (c.k !== 'bin' || !['<', '<=', '>', '>='].includes(c.op)) return;
    let [l, r] = c.kids.map(unparen), op = c.op;
    // the other side must be a known number (a literal or a const); a rounded literal counts at its far end
    const known = x => (x.k === 'lit' || (x.k === 'var' && x.v && !x.v.param && !(x.v.decl && state.has(x.v.decl)))) && finiteRange(x.range);
    if (l.k !== 'var' && r.k === 'var') { [l, r] = [r, l]; op = { '<': '>', '<=': '>=', '>': '<', '>=': '<=' }[op]; }
    if (l.k !== 'var' || !l.v || comp(l.type) !== 'float' || isVec(l.type) || !known(r)) return;
    const k = op === '>' || op === '>=' ? r.range[0] : r.range[1], now = rangeOf(l.v);
    if (isUnsafe(now)) return;
    const [lo, hi] = now ?? ANY;
    const next = op === '>' || op === '>=' ? [Math.max(lo, k), hi] : [lo, Math.min(hi, k)];
    if (next[0] <= next[1]) state.set(l.v.decl, norm(next));
  }

  function block() {
    eat('{');
    scopes.push(new Map());
    while (!is('}')) { if (i >= S.length) throw new GlslError('"{" is never closed', at()); stmt(); }
    scopes.pop();
    i++;
  }

  function stmt() {
    statement();
    // a held-back lattice sum that never reached its uint conversion is an ordinary overflow
    if (pending.size) throw [...pending.values()].sort((a, b) => a.line - b.line || a.col - b.col)[0];
  }

  function statement() {
    const t = S[i];
    const k = i;
    switch (t.text) {
      case '{': return block();
      case ';': i++; return;
      case 'if': {
        i++; eat('('); const cond = pure(expr); eat(')');
        const before = snap();
        refine(cond);
        stmt();
        if (is('else')) {
          const then = state;
          state = new Map(before);
          i++;
          stmt();
          state = merge(then, state);
        } else state = merge(state, before);
        return;
      }
      case 'while': return region(k, () => { i++; eat('('); pure(expr); eat(')'); stmt(); });
      case 'do': return region(k, () => { i++; stmt(); eat('while'); eat('('); pure(expr); eat(')'); eat(';'); });
      case 'return': {
        i++;
        const e = is(';') ? null : expr();
        returns.push(e?.range ?? null);
        eat(';');
        return;
      }
      case 'break': case 'continue': i++; eat(';'); return;
      case 'case': i++; expr(); eat(':'); switches.at(-1)?.(); return;
      case 'default': i++; eat(':'); switches.at(-1)?.(); return;
      case 'switch': return region(k, forget => {
        i++; eat('('); expr(); eat(')');
        switches.push(forget);
        try { block(); } finally { switches.pop(); }
      });
      case 'for': return region(k, forLoop);
    }
    if (isDeclStart()) { decl(); eat(';'); return; }
    expr();
    eat(';');
  }

  // for (int i = A; i < B; i++): when A and B are bounded, the step moves i towards B and only the step writes i,
  // i stays within [A, B]. The step is analysed after the body, where it runs.
  function forLoop(forget) {
    i++;
    eat('(');
    scopes.push(new Map());
    let counter = null;
    if (is(';')) i++;
    else if (isDeclStart()) { const vs = decl(); eat(';'); if (vs.length === 1 && vs[0].type === 'int') counter = vs[0]; }
    else { expr(); eat(';'); }
    forget(); // the initialiser ran once; everything the loop writes is unknown from here
    const cond = is(';') ? null : pure(expr);
    eat(';');
    const from = i;
    let to = i;
    for (let depth = 0; to < S.length && !(depth === 0 && S[to].text === ')'); to++) {
      if (S[to].text === '(') depth++; else if (S[to].text === ')') depth--;
    }
    if (checks && counter && counter.init?.range && cond?.k === 'bin' && cond.kids[0].k === 'var' && cond.kids[0].v === counter &&
        cond.kids[1].range && (info.mutations.get(counter.decl) ?? []).every(s => s.k >= from && s.k < to)) {
      const up = cond.op === '<' || cond.op === '<=', down = cond.op === '>' || cond.op === '>=';
      const st = S.slice(from, to).map(t => t.text);
      const name = counter.name;
      const dir = (st.length === 2 && ((st[0] === name && st[1] === '++') || (st[0] === '++' && st[1] === name))) ? 1
        : (st.length === 2 && ((st[0] === name && st[1] === '--') || (st[0] === '--' && st[1] === name))) ? -1
        : st.length === 3 && st[0] === name && /^\d+$/.test(st[2]) && Number(st[2]) > 0 ? { '+=': 1, '-=': -1 }[st[1]] ?? 0 : 0;
      if ((up && dir === 1) || (down && dir === -1)) state.set(counter.decl, span([...counter.init.range, ...cond.kids[1].range]));
    }
    i = to;
    eat(')');
    stmt();
    const end = i;
    i = from;
    if (!is(')')) expr();
    if (i !== to) throw new GlslError(`unexpected "${S[i].text}" in the for-loop step`, S[i]);
    i = end;
    scopes.pop();
  }

  function expr() {
    let e = assign();
    while (is(',')) { i++; const r = assign(); e = { ...node('comma', e.first, r.last), kids: [e, r], type: r.type, range: r.range }; }
    return e;
  }

  function assign() {
    const left = ternary();
    if (!ASSIGN_OPS.has(S[i]?.text)) return left;
    const op = S[i++];
    const right = assign();
    const n = node('assign', left.first, right.last, { op: op.text });
    n.kids = [left, right];
    n.type = left.type;
    // x /= y is a division too: the same rule as a / b (binary)
    const zeroDiv = checks && (op.text === '/=' && comp(left.type) === 'float' && (isUnsafe(right.range) || mayBeZero(right.range)) ||
      intDivision(op.text.slice(0, -1), left.type) && mayBeZero(right.range));
    if (zeroDiv) info.divisions.push({ node: n, line: op.line, why: `a ${op.text === '%=' ? 'remainder' : 'division'} by "${text(right, S)}", which is not proved non-zero` });
    if (zeroDiv && env.marked?.has(op.line) && comp(left.type) === 'float') n.range = null;
    else if (checks) n.range = op.text === '=' ? right.range : arith(op.text.slice(0, -1), left, right, left.type, n, S);
    mutate(left, op, right, n.range);
    return n;
  }

  function ternary() {
    const at = S[i], writesBefore = writes;
    const c = binary(1);
    if (!is('?')) return c;
    if (writes !== writesBefore) throw new GlslError(`a condition must not change a variable ("${text(c, S)}"): make the change before the test, so the value the test checks is the value the branch uses`, at);
    i++;
    const before = snap();
    refine(c);
    const a = assign();
    eat(':');
    const afterA = state;
    state = before;
    const b = assign();
    state = merge(afterA, state);
    const n = node('ternary', c.first, b.last);
    n.kids = [c, a, b];
    n.type = a.type ?? b.type;
    n.range = union(a.range, b.range);
    return n;
  }

  function binary(min) {
    let left = unary();
    for (;;) {
      const op = S[i];
      const p = op?.type === 'punct' ? BIN[op.text] : undefined;
      if (!p || p < min) return left;
      i++;
      // the right side of && and || may not run
      const before = op.text === '&&' || op.text === '||' ? snap() : null;
      const right = binary(p + 1);
      if (before) state = merge(before, state);
      const n = node('bin', left.first, right.last, { op: op.text });
      n.kids = [left, right];
      n.type = binaryType(op.text, left.type, right.type);
      if (checks) {
        if (op.text === '==' || op.text === '!=') compare(n, left, right, op);
        else if (!LOGIC.has(op.text)) {
          // A divisor not proved non-zero (its range holds zero, or is unknown) is a site that fails the build, and its
          // result is unsafe (an infinity, or NaN for 0 / 0), unless a person marked the line of the operator: then the
          // mark says the divisor is never zero, and the result is merely unknown.
          // The divisor is judged on its own: an unsafe dividend (one that may overflow) does not excuse it, and an unsafe
          // divisor (one that may overflow or be not-a-number) is never proved non-zero, so it is a finding too.
          // An int or uint divisor (/ and %) that may be zero is a site too: the result is undefined in GLSL and Metal.
          // A mark there leaves the integer range as computed (an integer quotient is never larger than its dividend).
          const zeroDiv = op.text === '/' && comp(n.type) === 'float' && (isUnsafe(right.range) || mayBeZero(right.range)) ||
            intDivision(op.text, n.type) && mayBeZero(right.range);
          if (zeroDiv) info.divisions.push({ node: n, line: op.line, why: `a ${op.text === '%' ? 'remainder' : 'division'} by "${text(right, S)}", which is not proved non-zero` });
          if (zeroDiv && env.marked?.has(op.line) && comp(n.type) === 'float') n.range = null;
          else try { n.range = arith(op.text, left, right, n.type, n, S); }
          catch (e) { if (!(e instanceof GlslError) || !latticeSum(n)) throw e; pending.set(n, e); }
          // x * x of the same float or float vector (no assignment inside it) is never negative. Not for matrices:
          // a matrix times itself is a matrix product (sums of products), which can be negative.
          if (op.text === '*' && squarable(left.type) && left.type === right.type && sameText(left, right, S)) n.range = squared(left.range);
          // -x * x is minus a square: never positive
          else if (op.text === '*' && squarable(left.type) && left.type === right.type && unparen(left).k === 'unary' && unparen(left).op === '-' &&
            sameText(unparen(left).kids[0], right, S)) { const q = squared(right.range); n.range = isUnsafe(q) ? q : q && [-q[1], -q[0]]; }
        }
      }
      left = n;
    }
  }

  // GLSL == on vectors is one bool; Metal compares per component, so wrap it in all() or any()
  function compare(n, l, r, op) {
    if (isMat(l.type) || isMat(r.type)) throw new GlslError('matrix comparison is not in the v0 subset; compare the columns', op);
    if (isArray(l.type) || isArray(r.type)) throw new GlslError('array comparison is not in the v0 subset; compare the elements', op);
    if (isVec(l.type) || isVec(r.type)) {
      if (!env.mark) return; // a rehearsal round (analyseSource) marks nothing
      n.first.pre = (op.text === '==' ? 'all(' : 'any(') + (n.first.pre ?? '');
      n.last.post = (n.last.post ?? '') + ')';
    } else if (!l.type || !r.type) {
      const unknown = !l.type ? l : r;
      throw new GlslError(`cannot tell whether "${text(n, S)}" compares vectors: the type of "${text(unknown, S)}" is unknown. ` +
        'Declare it with a type, or write all(a == b) or any(a != b) for vectors', op);
    }
  }

  function unary() {
    const t = S[i];
    if (t?.type === 'punct' && ['-', '+', '!', '~', '++', '--'].includes(t.text)) {
      i++;
      const e = unary();
      const n = node('unary', t, e.last, { op: t.text });
      n.kids = [e];
      n.type = t.text === '!' ? 'bool' : e.type;
      if (checks) {
        const c = comp(n.type);
        if (t.text === '++' || t.text === '--') n.range = arith(t.text[0], e, ONE[c] ?? {}, n.type, n, S);
        else if (c === 'uint') n.range = U32;
        else if (t.text === '+') n.range = e.range;
        else if (t.text === '-' && c === 'float') n.range = isUnsafe(e.range) ? e.range : e.range && [-e.range[1], -e.range[0]];
        else if (t.text === '-' && c === 'int') { if (!e.range || !fits([-e.range[1], -e.range[0]])) throw overflow(n, S); n.range = [-e.range[1], -e.range[0]]; }
        else if (t.text === '~' && c === 'int') n.range = e.range && [-e.range[1] - 1, -e.range[0] - 1];
      }
      if (t.text === '++' || t.text === '--') mutate(e, t, null, n.range);
      return n;
    }
    return postfix(primary());
  }

  function postfix(e) {
    for (;;) {
      if (is('.')) {
        i++;
        const m = S[i++];
        const n = node('member', e.first, m);
        n.kids = [e];
        n.type = isVec(e.type) ? vecOf(comp(e.type), m.text.length) : null;
        n.range = e.range;
        e = n;
      } else if (is('[')) {
        i++;
        const idx = expr();
        const close = eat(']');
        const n = node('index', e.first, close);
        n.kids = [e, idx];
        n.type = isArray(e.type) ? e.type.slice(0, -2) : isVec(e.type) ? comp(e.type)
          : isMat(e.type) ? vecOf('float', Number(MAT.exec(e.type)[2] ?? MAT.exec(e.type)[1])) : null;
        n.range = isMat(e.type) ? (isUnsafe(e.range) ? UNSAFE : null) : e.range;
        e = n;
      } else if ((is('++') || is('--')) && S[i].type === 'punct') {
        const op = S[i++];
        const n = node('postfix', e.first, op, { op: op.text });
        n.kids = [e];
        n.type = e.type;
        let after = null;
        if (checks) { after = arith(op.text[0], e, ONE[comp(e.type)] ?? {}, e.type, n, S); n.range = e.range; }
        mutate(e, op, null, after);
        e = n;
      } else return e;
    }
  }

  function primary() {
    const t = S[i];
    if (!t) throw new GlslError('unexpected end of expression', at());
    if (t.type === 'number') {
      i++;
      const n = node('lit', t, t);
      n.type = literalType(t.text);
      if (n.type === 'int') n.range = [intLiteral(t.text), intLiteral(t.text)];
      else if (n.type === 'uint') { const v = Number(t.text.replace(/[uU]$/, '')); n.range = Number.isInteger(v) && v >= 0 && v <= U32[1] ? [v, v] : U32; }
      // a literal float32 holds exactly (1.0, 0.5, 2.0) is exact; others round to the nearest float32, which may be
      // zero (1e-50) or infinite (1e39)
      else { const v = parseFloat(t.text); n.range = !Number.isFinite(v) || Math.abs(v) > FLT_MAX ? unsafe() : f32(Math.fround(v) === v ? [v, v] : widen([v, v])); }
      return n;
    }
    if (t.text === '(') {
      i++;
      const e = expr();
      const n = node('paren', t, eat(')'));
      n.kids = [e];
      n.type = e.type;
      n.range = e.range;
      return n;
    }
    if (t.type !== 'ident') throw new GlslError(`unexpected "${t.text}"`, t);
    i++;
    if (t.text === 'true' || t.text === 'false') return { ...node('lit', t, t), type: 'bool' };
    if (TYPE_NAMES.has(t.text) && is('[')) {
      // an array constructor T[N](a, b, ...); its range covers every element, and one unsafe element makes the whole
      // array unsafe (indexing gives the array's range, so every element read is unsafe), whatever the others are
      i++;
      if (!is(']')) expr();
      eat(']');
      eat('(');
      const args = [];
      if (!is(')')) for (;;) { args.push(assign()); if (!is(',')) break; i++; }
      const n = node('call', t, eat(')'), { name: `${t.text}[]` });
      n.kids = args;
      n.type = `${t.text}[]`;
      if (checks) n.range = args.some(a => isUnsafe(a.range)) ? UNSAFE : args.length && args.every(a => a.range) ? args.map(a => a.range).reduce(union) : null;
      return n;
    }
    if (!is('(')) {
      const v = lookup(t.text);
      const n = node('var', t, t, { v });
      n.type = v?.type ?? null;
      n.range = v ? rangeOf(v) : null;
      return n;
    }
    i++;
    const args = [];
    if (!is(')')) for (;;) { args.push(assign()); if (!is(',')) break; i++; }
    const n = node('call', t, eat(')'), { name: t.text });
    n.kids = args;
    if (TYPE_NAMES.has(t.text)) {
      n.type = t.text;
      if (checks) {
        n.range = constructorRange(t.text, args);
        if (comp(t.text) === 'uint' && args.length === 1) pending.delete(unparen(args[0]));
      }
    } else if (env.funcs.has(t.text)) {
      n.type = env.funcs.get(t.text);
      if (checks) n.range = env.rets.get(t.text) ?? null;
      // a helper's stated preconditions (`// isomer: requires <param> > <number>`) must be proved at every call
      if (checks && env.mark) for (const r of env.requires?.get(t.text) ?? []) {
        const a = args[r.k];
        if (!a || !meets(a.range, r)) warn(`${t.text}() requires ${r.param} ${r.op} ${r.value}, and this call's "${a ? text(a, S) : '?'}" is not proved to be: ` +
          `give it a range that meets it (a knob's min and max, max(x, ${r.op === '>' ? 'a positive floor' : r.value}), clamp) or call the helper only where it holds`, t, true);
      }
      // what this call passes, for the helper's parameter ranges in the next round (analyseSource)
      if (checks && env.calls) {
        const seen = env.calls.get(t.text) ?? [];
        args.forEach((x, k) => { seen[k] = k < seen.length && seen[k] !== undefined ? union(seen[k], x.range) : x.range ?? null; });
        env.calls.set(t.text, seen);
      }
    } else if (BUILTIN[t.text]) {
      n.type = BUILTIN[t.text](args);
      if (checks) n.range = builtinRange(t.text, args, n.type);
    }
    if (t.text === 'mix' && args.length === 3) t.mixArg = args[2].type;
    if (t.text === 'fract' && checks) info.fracts.push(n);
    // dot(v, v) of the same vector is a sum of squares
    if (checks && t.text === 'dot' && args.length === 2 && sameText(args[0], args[1], S)) n.range = isUnsafe(n.range) ? UNSAFE : [0, n.range ? n.range[1] : Infinity];
    // An unsafe argument makes every float result unsafe: constructors (matrices included), helpers and built-ins alike.
    // The one exception is a conversion to int or uint, and a bool result: their ranges are checked as integers
    // (int() of an unsafe float may be any int) or not at all.
    if (checks && args.some(x => isUnsafe(x.range)) && comp(n.type) === 'float') n.range = UNSAFE;
    if (checks && BUILTIN[t.text]) { const why = domainProblem(t.text, args); if (why) info.domains.push({ node: n, why }); }
    return n;
  }

  return { stmt, decl, eat, is, done: () => i >= S.length, scopes, at, returns };
}

// the value 1 as an operand, for ++ and --
const ONE = { int: { range: [1, 1] }, float: { range: [1, 1] }, uint: { range: U32 } };

function binaryType(op, l, r) {
  if (LOGIC.has(op)) return 'bool';
  if (op === '<<' || op === '>>') return l;
  if (isMat(l) && isVec(r)) return vecOf('float', Number(MAT.exec(l)[2] ?? MAT.exec(l)[1]));
  if (isVec(l) && isMat(r)) return vecOf('float', Number(MAT.exec(r)[1]));
  if (isMat(l) || isMat(r)) return isMat(l) ? l : r;
  if (isVec(l)) return l;
  if (isVec(r)) return r;
  return l && r ? l : null; // a known scalar with an unknown operand may still give a vector
}

// true when an expression looks like a float hash: a sin or cos call, a constant >= 100 or a tainted variable,
// outside the approved integer-to-float conversion float(<uint>) * (1.0 / 4294967296.0)
function hashy(n, S, tainted) {
  if (n.k === 'bin' && n.op === '*' && n.kids[0].k === 'call' && n.kids[0].name === 'float' && n.kids[0].kids.length === 1 &&
      comp(n.kids[0].kids[0].type) === 'uint' && text(n.kids[1], S).replace(/\s/g, '') === '(1.0/4294967296.0)') return false;
  if (n.k === 'lit' && n.type !== 'uint' && n.type !== 'bool' && Math.abs(Number(n.type === 'int' ? intLiteral(n.first.text) : parseFloat(n.first.text))) >= 100) return true;
  if (n.k === 'call' && (n.name === 'sin' || n.name === 'cos')) return true;
  if (n.k === 'var' && n.v && tainted.has(n.v.decl)) return true;
  return n.kids.some(c => hashy(c, S, tainted));
}

// Two operands that are the same expression, with nothing in them that writes.
function sameText(a, b, S) {
  const ta = text(a, S).replace(/\s+/g, ''), tb = text(b, S).replace(/\s+/g, '');
  return ta === tb && !/\+\+|--|[^=!<>]=[^=]/.test(ta);
}
// A float scalar or float vector, where * multiplies component by component.
const squarable = ty => ty === 'float' || /^vec[234]$/.test(ty ?? '');
// Rounding is monotonic, so where the largest square is a float32 exactly (1.0 for |x| <= 1) it is the bound itself.
const squared = (r) => {
  if (isUnsafe(r)) return r;
  if (!r) return [0, Infinity];
  const lo = r[0] <= 0 && r[1] >= 0 ? 0 : Math.min(r[0] * r[0], r[1] * r[1]), hi = Math.max(r[0] * r[0], r[1] * r[1]);
  const out = [lo === 0 ? 0 : nudge(lo, -1), Math.fround(hi) === hi ? hi : nudge(hi, 1)];
  return overflows([r], out) ? unsafe() : f32(out);
};

// A vector written as a constructor, vec3(x, y, 1.0), with one argument whose range keeps away from zero, is never the
// zero vector: that argument is one of its components.
function someComponentNonZero(arg) {
  const n = unparen(arg);
  return n.k === 'call' && VEC.test(n.name ?? '') && n.kids.length > 1 &&
    n.kids.some(k => finiteRange(k.range) && (k.range[0] >= FLOOR || k.range[1] <= -FLOOR));
}

// What makes a builtin's result undefined (GLSL ES 3.00 section 8): a reason when its argument may land there, the
// argument's range being what the analysis can prove. The values happened to come out right in software rendering and
// came out wrong on real graphics cards (Level's black water was pow of a negative base).
function domainProblem(name, args) {
  const r = (k) => args[k]?.range ?? null;
  if (['pow', 'sqrt', 'log', 'log2', 'inversesqrt', 'normalize'].includes(name) || (name === 'atan' && args.length === 2)) {
    if (args.some(x => isUnsafe(x.range))) return `${name}() of a value that may be infinite or not-a-number (an overflow, a division by a range holding zero, or something computed from one) proves nothing`;
  }
  const below = (k, v) => !r(k) || r(k)[0] < v;   // may be less than v
  // may be zero: within FLOOR of it (see f32)
  const holdsZero = (k) => !r(k) || (r(k)[0] < FLOOR && r(k)[1] > -FLOOR);
  switch (name) {
    case 'pow': return below(0, 0) ? 'pow() of a base that may be negative is undefined' : null;
    case 'sqrt': return below(0, 0) ? 'sqrt() of a value that may be negative is undefined' : null;
    case 'log': case 'log2': return below(0, FLOOR) ? `${name}() of a value that may be zero or negative is undefined` : null;
    case 'inversesqrt': return below(0, FLOOR) ? 'inversesqrt() of a value that may be zero or negative is undefined' : null;
    case 'atan': return args.length === 2 && holdsZero(0) && holdsZero(1) ? 'atan(y, x) with y and x both possibly zero is undefined' : null;
    // a zero vector has no direction: its range must keep away from zero in every component (the ranges here are one
    // interval for all components, so that is the same as at least one)
    case 'normalize': return holdsZero(0) && !someComponentNonZero(args[0]) ? 'normalize() of a vector that may be zero is undefined' : null;
    default: return null;
  }
}
const DOMAIN_RULE = 'make the argument provably safe (x * x for a square, max(x, 0.0), abs(x), or a guard), or, where a person ' +
  'has checked it cannot happen, end the line with a comment `// isomer: checked <why>` (for a value that may be infinite or ' +
  'not-a-number, mark the division or call it came from)';
const CHECKED = /isomer:\s*checked\b(.*)/;
// A reason is at least three words with letters in them ("x > 0 here" is not; "k is a positive stiffness" is).
const REASON_WORDS = 3;
const reasonOf = (t) => CHECKED.exec(t.text)?.[1].replace(/\*\/\s*$/, '').trim() ?? '';
const goodReason = (why) => why.split(/\s+/).filter(w => /[A-Za-z]/.test(w)).length >= REASON_WORDS;
// A mark is a `//` comment on the line of the call it covers. Anywhere else (a block comment, a line of its own) it
// covers nothing.
const isMark = (t) => t.type === 'comment' && CHECKED.test(t.text);
const lineMark = (t) => isMark(t) && t.text.startsWith('//') && goodReason(reasonOf(t));
// The lines that carry a valid mark, for the analysis (a marked division is taken as never by zero).
// A helper states what its callers must pass: `// isomer: requires <param> > <number>` (or >=) inside its body.
// Marks inside the helper may then rely on it, because the build checks it at every call (above).
const REQUIRES = /^\s*(\w+)\s*(>=|>)\s*(-?\d+(?:\.\d+)?)\s*$/;
export function helperRequires(funcs) {
  const out = new Map();
  for (const f of funcs) {
    if (!f.name) continue;
    for (const t of f.bodyToks) {
      if (t.type !== 'comment' || !/isomer:\s*requires/.test(t.text)) continue;
      for (const part of t.text.replace(/^\/\/\s*isomer:\s*requires/, '').split(',')) {
        const m = REQUIRES.exec(part);
        const k = m ? f.params.findIndex(p => p.name === m[1]) : -1;
        if (k < 0) throw new GlslError(`"${part.trim()}": a requirement names one of ${f.name}'s parameters, > or >=, and a number`, t);
        if (!out.has(f.name)) out.set(f.name, []);
        out.get(f.name).push({ k, param: m[1], op: m[2], value: Number(m[3]) });
      }
    }
  }
  return out;
}
// Where the two directives may stand, and what a mark inside a helper may lean on:
// - `isomer:` is followed by `checked` or `requires`; any other word is a mistake and fails the build.
// - `isomer: requires` only inside a helper's body; anywhere else it would be silently unenforced, so it fails.
// - a mark whose reason says it relies on a requirement needs its helper to declare one;
// - in a helper that lives in the compiler's shared code or is called from more than one place, a mark may name one of
//   the helper's parameters only if that parameter has a requirement (the build checks those at every call).
export function checkDirectives({ funcs, toks, sharedLines = 0, requires, warn }) {
  const helperOf = new Map();
  for (const f of funcs) if (f.name) for (const t of f.bodyToks) helperOf.set(t, f);
  const calls = new Map();
  const all = toks.filter(t => t.type !== 'ws' && t.type !== 'comment');
  // a call is the name followed by ( that is not the helper's own definition (whose name follows its return type)
  all.forEach((t, k) => { if (t.type === 'ident' && all[k + 1]?.text === '(' && !(TYPE_NAMES.has(all[k - 1]?.text) && all[k - 2]?.text !== '=')) calls.set(t.text, (calls.get(t.text) ?? 0) + 1); });
  for (const t of toks) {
    if (t.type !== 'comment') continue;
    const word = /isomer:\s*([A-Za-z]+)/.exec(t.text)?.[1];
    if (!word) continue;
    if (word !== 'checked' && word !== 'requires') { warn(`"isomer: ${word}" is not a directive: write "isomer: checked <why>" for a mark or "isomer: requires <param> > <number>" inside a helper`, t, true); continue; }
    const f = helperOf.get(t);
    if (word === 'requires') {
      if (!f) warn('"isomer: requires" must stand inside the body of the helper it is for (after its opening brace); here nothing would enforce it', t, true);
      continue;
    }
    if (!f) continue;
    const why = t.text.replace(/^\/\/\s*isomer:\s*checked\s*/, '');
    const declared = requires.get(f.name) ?? [];
    if (/\b(requires?|required|requirements?|preconditions?)\b/i.test(why) && !declared.length)
      warn(`this mark relies on a requirement, and ${f.name}() declares none: add "// isomer: requires <param> > <number>" inside it`, t, true);
    const shared = t.line <= sharedLines || (calls.get(f.name) ?? 0) > 1;
    if (!shared) continue;
    for (const p of f.params) {
      // the parameter itself, not a member of something else (k.x) or a field of it (p.x names p)
      if (new RegExp(`(?<![.\\w])${p.name}\\b`).test(why) && !declared.some(r => r.param === p.name))
        warn(`this mark in ${f.name}(), which ${t.line <= sharedLines ? 'is shared code' : 'is called from more than one place'}, relies on its parameter "${p.name}": state that as a requirement (// isomer: requires ${p.name} > <number>) so every call is checked, or guard the line`, t, true);
    }
  }
}

const meets = (r, { op, value }) => !!r && !isUnsafe(r) && (op === '>' ? r[0] > value : r[0] >= value);

export function markedLines(toks) {
  return new Set((toks ?? []).filter(lineMark).map(t => t.line));
}
// A person's mark, a comment `// isomer: checked <why>`, covers exactly one thing on its own line that the analysis
// could not prove safe: a call to pow, sqrt, log, log2, inversesqrt or atan(y, x), or a division by a value that may
// be zero. Every mark needs its reason. A mark on a line with two such things is refused (split the line, one mark
// each), and so is a mark on a line with none (a stale mark, or one meant for another line), and so is a mark in a
// block comment.
// sites, divisions: [{ node, why, S }] from the whole source; toks: every token of the source, comments included.
// sharedLines: the first lines are the compiler's shared helper code, used by many effects with different arguments;
// a mark there may be needed by some effects and not others, so one this effect does not need is not an error.
function judgeDomains(sites, divisions, toks, warn, sharedLines = 0) {
  const marks = new Map(); // line -> the mark's comment token
  for (const t of toks ?? []) {
    if (!isMark(t)) continue;
    if (!t.text.startsWith('//')) {
      warn('an "isomer: checked" mark must be a // comment on the line of the call it covers, not a block comment', t, true);
      continue;
    }
    if (!goodReason(reasonOf(t))) {
      warn(`an "isomer: checked" mark needs the reason the value is safe, at least ${REASON_WORDS} words, written after it`, t, true);
      continue;
    }
    marks.set(t.line, t);
  }
  const onLine = new Map();
  for (const site of sites) {
    const line = site.node.first.line;
    if (!onLine.has(line)) onLine.set(line, { sites: [], divisions: [] });
    onLine.get(line).sites.push(site);
  }
  // a division belongs to the line of its operator: that is where its mark must be
  for (const d of divisions) {
    if (!onLine.has(d.line)) onLine.set(d.line, { sites: [], divisions: [] });
    onLine.get(d.line).divisions.push(d);
  }
  for (const [line, here] of onLine) {
    const all = [...here.sites, ...here.divisions];
    if (marks.has(line) && all.length === 1) continue;
    if (marks.has(line)) {
      warn(`an "isomer: checked" mark covers one call or division, and this line has ${all.length} that need it: ` +
        `${all.map(x => `"${text(x.node, x.S)}"`).join(', ')}. Split the line so each has its own line and its own mark`, marks.get(line), true);
      continue;
    }
    for (const { node: n, why, S } of here.sites) warn(`${why}: "${text(n, S)}". ${DOMAIN_RULE}`, n.first, true);
    for (const { node: n, why, line, S } of here.divisions) warn(`${why}: "${text(n, S)}". Guard the divisor (max(d, 0.0001), a test like d > 0.0001 ? x / d : ...), or, where a person has checked it is never zero, end the line of the / with a comment \`// isomer: checked <why>\``, { ...n.first, line }, true);
  }
  for (const [line, t] of marks) {
    if (!onLine.has(line) && line > sharedLines) warn('this "isomer: checked" mark has no call or division on its line that needs it (it must be on the same ' +
      'line, and something the build proves safe needs no mark). Remove it, or move it onto the line of the call it is for', t, true);
  }
}

const HASH_RULE = 'fract() of a float hash (sin, cos or a constant >= 100 in its argument, directly or through a local variable): integer hashes only, see AGENTS.md';

/**
 * Checks and marks every function of a source, in source order. consts: the tokens of each `const ...;` in
 * order. funcs: [{ name, params: [{ type, name, at, range? }], bodyToks }]; a parameter's range is what the
 * caller guarantees (uv, knobs with min and max), else unknown. returnTypes: Map helper name -> return type.
 * A helper's return range is the union of its returns, known to the functions after it.
 * implicit: [{ name, type }], globals the host supplies that the source never declares (the pointer trail's arrays).
 * Returns warnings as [{ message, at }].
 */
export function analyseSource({ funcs, consts, returnTypes, implicit = [], toks = null, sharedLines = 0 }) {
  const warnings = [];
  const warn = (message, at, fatal = false) => warnings.push({ message, at, fatal });
  const quiet = () => {};
  const sigOf = toks => toks.filter(t => t.type !== 'ws' && t.type !== 'comment').map((t, k) => Object.assign(t, { k }));
  const fresh = () => ({ mutations: new Map(), writes: new Map(), regions: new Map(), fracts: [], domains: [], divisions: [] });
  const marked = markedLines(toks ?? [...consts.flat(), ...funcs.flatMap(f => f.bodyToks)]);
  const requires = helperRequires(funcs);
  const rets = new Map();
  const sites = []; // calls whose maths the analysis could not prove defined
  const divisions = []; // divisions by a value that may be zero: a mark may cover one

  // const globals cannot be written, so one checking pass each, in order (each may use the ones before it)
  const globals = new Map(implicit.map(g => [g.name, { name: g.name, decl: { text: g.name, line: 0, col: 0 }, type: g.type, range: null }]));
  for (const toks of consts) {
    const S = sigOf(toks);
    const info = fresh();
    const a = analyse(S, { vars: globals, funcs: returnTypes, rets, marked, mark: true, requires }, 2, info, warn);
    a.decl();
    a.eat(';');
    for (const [name, v] of a.scopes[0]) globals.set(name, v);
    for (const n of info.fracts) if (n.kids.some(x => hashy(x, S, new Set()))) throw new GlslError(HASH_RULE, n.first);
    for (const d of info.domains) sites.push({ ...d, S });
    for (const d of info.divisions) divisions.push({ ...d, S });
  }

  // Helper parameters take the union of what every call passes. A first round assumes nothing about them (unknown);
  // each later round uses what the calls passed in the round before, which only ever narrows, until nothing changes.
  // Only the last round marks tokens and reports. GLSL has no recursion, so this settles within one round per helper.
  let params = new Map(); // helper name -> [range per parameter]
  const callOf = new Map(funcs.filter(f => f.name).map(f => [f.name, f]));
  const round = (final) => {
    rets.clear();
    const calls = new Map();
    const found = [], foundDivisions = [];
    for (const f of funcs) {
      const S = sigOf(f.bodyToks);
      const given = params.get(f.name);
      const run = (pass, info) => {
        const vars = new Map(globals);
        f.params.forEach((p, k) => vars.set(p.name, { name: p.name, decl: p.at, type: p.type, range: (f.name ? given?.[k] : p.range) ?? null, param: true }));
        const a = analyse(S, { vars, funcs: returnTypes, rets, calls, mark: final, marked, requires }, pass, info, pass === 2 && final ? warn : quiet);
        a.stmt();
        if (!a.done()) throw new GlslError('unexpected text after the function body', a.at());
        return a;
      };
      // pass 1 finds where each variable is written; pass 2 checks with that knowledge. Both passes key
      // variables by their declaring token, which the two passes share.
      const info = fresh();
      run(1, info);
      const tainted = new Set();
      for (let grew = true; grew;) {
        grew = false;
        for (const [decl, rhs] of info.writes) {
          if (!tainted.has(decl) && rhs.some(r => hashy(r, S, tainted))) { tainted.add(decl); grew = true; }
        }
      }
      const a = run(2, info);
      if (f.name) rets.set(f.name, a.returns.length ? a.returns.reduce(union) : null);
      for (const n of info.fracts) if (n.kids.some(x => hashy(x, S, tainted))) throw new GlslError(HASH_RULE, n.first);
      for (const d of info.domains) found.push({ ...d, S });
      for (const d of info.divisions) foundDivisions.push({ ...d, S });
    }
    return { calls, found, foundDivisions };
  };
  const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
  // Ranges first: an unsafe argument counts as unknown here, so a guess from an early round cannot keep itself alive
  // round a loop (a ray march feeding its own helper). Then unsafe values spread forward only from what really makes
  // them: a helper parameter becomes unsafe when some call passes it an unsafe value, and the rounds repeat until no
  // new parameter turns unsafe.
  const numeric = calls => new Map([...calls].filter(([name]) => callOf.has(name)).map(([n, rs]) => [n, rs.map(r => (isUnsafe(r) ? null : r))]));
  taintOn = false;
  try {
    for (let k = 0; k <= funcs.length; k++) {
      const next = numeric(round(false).calls);
      if (same(next, params)) break;
      params = next;
    }
  } finally { taintOn = true; }
  for (let k = 0; k <= funcs.length; k++) {
    const { calls } = round(false);
    let grew = false;
    for (const [name, rs] of calls) {
      if (!callOf.has(name)) continue;
      const now = params.get(name) ?? [];
      rs.forEach((r, j) => { if (isUnsafe(r) && !isUnsafe(now[j])) { now[j] = UNSAFE; grew = true; } });
      params.set(name, now);
    }
    if (!grew) break;
  }
  const last = round(true);
  sites.push(...last.found);
  divisions.push(...last.foundDivisions);
  // toks is the whole source, so a mark outside every function is seen too; without it, the functions' own tokens
  const allToks = toks ?? [...consts.flat(), ...funcs.flatMap(f => f.bodyToks)];
  checkDirectives({ funcs, toks: allToks, sharedLines, requires, warn });
  judgeDomains(sites, divisions, allToks, warn, sharedLines);
  return warnings;
}
