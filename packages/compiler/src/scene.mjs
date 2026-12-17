// The scene kind (micro): a few shapes on a black screen, placed relative to its centre and moved by springs.
//
//   motion:      named canonical springs, { stiffness, dampingRatio } (mass 1)
//   animations:  named values; each is a list of spring segments
//                  { spring, from, to, at, carryVelocity }
//                the first starts at rest at `at` (default 0) from `from`; a later one starts at its `at`, from the
//                previous segment's value there unless it gives `from`, at rest unless carryVelocity: true
//   scene:       shapes, painted in order: { rect: { w, h, radius } } or { circle: { d } }, plus
//                  id, x, y            layout centre, points from the screen centre, y down (default 0)
//                  offsetX, offsetY    moved after layout (CSS transform, SwiftUI offset); animate these, not x/y
//                  scale, scaleX, scaleY   about the anchor (the shape's centre unless anchor is given)
//                  rotate              degrees, clockwise, about the anchor
//                  anchor              "center" (default) or [x, y]: the pivot of rotate and scale, in points from the
//                                      shape's own top-left corner, y down
//                The transform order is fixed, identical in CSS and SwiftUI: translate by x, y and offset, then rotate
//                about the anchor, then scale about the same anchor (CSS: translate() rotate() scale(); SwiftUI:
//                .scaleEffect, .rotationEffect, .offset, applied in that order)
//                  fill                a colour knob, "#RRGGBB", mix(a, b, f), or
//                                      { gradient: { stops: [[colour, 0..1], ...], sweep: { period, length, angle } } }
//
// Numbers are expressions: a number, or a string using float knobs, animation names (their value),
// <animation>.velocity, + - * /, parentheses and min, max, abs, clamp(x, lo, hi). Each one is emitted with the
// same operations in the same order on both sides, so JS and Swift compute the same doubles.

export const SCENE_FIELDS = ['motion', 'animations', 'scene', 'rules', 'loop'];

const IDENT = /^[a-z][A-Za-z0-9]*$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const FUNCS = { min: [2, Infinity], max: [2, Infinity], abs: [1, 1], clamp: [3, 3] };
const SHAPES = { rect: { need: ['w', 'h'], may: ['radius'] }, circle: { need: ['d'], may: [] }, text: { need: ['w', 'h', 'sizePts'], may: ['weight'] } };
const PLACEMENT = ['x', 'y', 'offsetX', 'offsetY', 'scale', 'scaleX', 'scaleY', 'rotate'];
const SEGMENT_FIELDS = ['spring', 'from', 'to', 'at', 'carryVelocity', 'initialVelocity'];

// ---------------------------------------------------------------- expressions

// AST: { num } | { knob } | { anim, field: 'value' | 'velocity' } | { neg } | { op, a, b } | { call, args }
export function parseExpr(input, scope, where) {
  const fail = m => { throw new Error(`${where}: ${m} in ${JSON.stringify(input)}`); };
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) fail('not a finite number');
    return { num: input };
  }
  if (typeof input !== 'string' || !input.trim()) fail('expected a number or an expression string');
  const toks = [];
  const re = /\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)?)|([-+*/(),]))/y;
  let i = 0;
  while (i < input.length) {
    if (/^\s*$/.test(input.slice(i))) break;
    re.lastIndex = i;
    const m = re.exec(input);
    if (!m) fail(`unexpected character ${JSON.stringify(input.slice(i).trim()[0])}`);
    if (m[1] && !Number.isFinite(Number(m[1]))) fail(`${m[1]} is not a finite number`);
    toks.push(m[1] ? { num: Number(m[1]) } : m[2] ? { id: m[2] } : { p: m[3] });
    i = re.lastIndex;
  }
  let k = 0;
  const peek = () => toks[k];
  const take = p => (toks[k]?.p === p ? (k++, true) : false);
  function expr() {
    let a = term();
    for (;;) {
      if (take('+')) a = { op: '+', a, b: term() };
      else if (take('-')) a = { op: '-', a, b: term() };
      else return a;
    }
  }
  function term() {
    let a = unary();
    for (;;) {
      if (take('*')) a = { op: '*', a, b: unary() };
      else if (take('/')) a = { op: '/', a, b: unary() };
      else return a;
    }
  }
  function unary() {
    if (take('-')) return { neg: unary() };
    return primary();
  }
  function primary() {
    const t = toks[k++];
    if (!t) fail('expression ends early');
    if (t.num !== undefined) return { num: t.num };
    if (t.p === '(') { const e = expr(); if (!take(')')) fail('missing ")"'); return e; }
    if (t.id) {
      if (peek()?.p === '(') {
        k++;
        if (!FUNCS[t.id]) fail(`unknown function ${t.id}() (functions: ${Object.keys(FUNCS).join(', ')})`);
        const args = [];
        if (!take(')')) {
          do args.push(expr()); while (take(','));
          if (!take(')')) fail('missing ")"');
        }
        const [lo, hi] = FUNCS[t.id];
        if (args.length < lo || args.length > hi) fail(`${t.id}() takes ${lo === hi ? lo : `${lo} or more`} argument(s)`);
        return { call: t.id, args };
      }
      return resolve(t.id);
    }
    fail(`unexpected "${t.p}"`);
  }
  function resolve(id) {
    const [base, field] = id.split('.');
    if (scope.anims?.has(base)) {
      if (field && field !== 'value' && field !== 'velocity') fail(`${base}.${field}: an animation has .value and .velocity`);
      return { anim: base, field: field ?? 'value' };
    }
    if (field) fail(`"${id}": only animations have fields (.value, .velocity)`);
    const knob = scope.knobs.find(x => x.name === id);
    if (knob?.type === 'float') return { knob: id };
    if (knob) fail(`"${id}" is a colour knob; use it as a fill`);
    if (scope.allowAnims === false && scope.allAnims?.has(id)) fail(`"${id}" is an animation; springs, segments and times may only use knobs and numbers`);
    fail(`"${id}" is not a float knob${scope.anims ? ' or an animation' : ''}`);
  }
  const ast = expr();
  if (k !== toks.length) fail(`unexpected "${toks[k].p ?? toks[k].id ?? toks[k].num}"`);
  return ast;
}

const PREC = { '+': 1, '-': 1, '*': 2, '/': 2 };
const prec = e => (e.op ? PREC[e.op] : 3);

// Emit an expression. lang: { knob: name => text, anim: (name, field) => text, call: (fn, args) => text }.
// The right operand keeps its parentheses at equal precedence so floating point evaluates in the same order.
export function emitExpr(e, lang) {
  if (e.num !== undefined) return String(e.num);
  if (e.knob) return lang.knob(e.knob);
  if (e.anim) return lang.anim(e.anim, e.field);
  // -(-x), never --x (a decrement in JS and Swift); a negative number literal gets the same parentheses
  if (e.neg) { const x = emitExpr(e.neg, lang); return prec(e.neg) < 3 || x.startsWith('-') ? `-(${x})` : `-${x}`; }
  if (e.call) return lang.call(e.call, e.args.map(a => emitExpr(a, lang)));
  const a = emitExpr(e.a, lang), b = emitExpr(e.b, lang);
  return `${prec(e.a) < PREC[e.op] ? `(${a})` : a} ${e.op} ${prec(e.b) <= PREC[e.op] ? `(${b})` : b}`;
}

export const isLiteral = e => e.num !== undefined;
export const isZero = e => e.num === 0;
// true for a number, a knob or an animation field: short enough to write inline instead of as a named local
export const isSimple = e => e.num !== undefined || Boolean(e.knob) || Boolean(e.anim);

// ---------------------------------------------------------------- colours and fills

function parseColor(v, knobs, where) {
  if (typeof v === 'string' && HEX.test(v)) return { hex: v.toUpperCase() };
  const knob = knobs.find(k => k.name === v);
  if (knob?.type === 'color') return { knob: v };
  throw new Error(`${where}: ${JSON.stringify(v)} is not a colour knob or "#RRGGBB"`);
}

function parseFill(v, scope, where) {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const g = v.gradient;
    if (Object.keys(v).join() !== 'gradient' || !g || typeof g !== 'object') throw new Error(`${where}: an object fill must be { gradient: { stops, sweep } }`);
    for (const key of Object.keys(g)) if (!['stops', 'sweep'].includes(key)) throw new Error(`${where}.gradient: unknown field "${key}" (stops, sweep)`);
    if (!Array.isArray(g.stops) || g.stops.length < 2) throw new Error(`${where}.gradient.stops must list at least two [colour, location] pairs`);
    const stops = g.stops.map((s, i) => {
      if (!Array.isArray(s) || s.length !== 2 || typeof s[1] !== 'number' || s[1] < 0 || s[1] > 1) throw new Error(`${where}.gradient.stops[${i}] must be [colour, location 0..1]`);
      return { color: parseColor(s[0], scope.knobs, `${where}.gradient.stops[${i}]`), at: s[1] };
    });
    for (let i = 1; i < stops.length; i++) if (stops[i].at < stops[i - 1].at) throw new Error(`${where}.gradient.stops: locations must not decrease`);
    const sw = g.sweep;
    if (!sw || typeof sw !== 'object') throw new Error(`${where}.gradient.sweep must be { period, length, angle } (the only gradient placement in v0)`);
    for (const key of Object.keys(sw)) if (!['period', 'length', 'angle'].includes(key)) throw new Error(`${where}.gradient.sweep: unknown field "${key}" (period, length, angle)`);
    const knobsOnly = { knobs: scope.knobs, allAnims: scope.anims, allowAnims: false };
    const [period, length, angle] = ['period', 'length', 'angle'].map(n => {
      if (sw[n] === undefined) throw new Error(`${where}.gradient.sweep needs ${n}`);
      return parseExpr(sw[n], knobsOnly, `${where}.gradient.sweep.${n}`);
    });
    return { kind: 'sweep', stops, period, length, angle };
  }
  const m = typeof v === 'string' && /^mix\((.*)\)$/s.exec(v.trim());
  if (m) {
    const parts = m[1].split(',');
    if (parts.length < 3) throw new Error(`${where}: mix(a, b, f) takes two colours and a fraction`);
    const [a, b] = parts.slice(0, 2).map(s => parseColor(s.trim(), scope.knobs, `${where} mix()`));
    return { kind: 'mix', a, b, f: parseExpr(parts.slice(2).join(','), scope, `${where} mix() fraction`) };
  }
  return { kind: 'color', color: parseColor(v, scope.knobs, where) };
}

// ---------------------------------------------------------------- the scene

export function validateScene(raw, knobs, fail, reserved = new Set()) {
  if (raw.scene === undefined) fail(`a ${raw.kind} spec needs scene`);
  const guard = fn => { try { return fn(); } catch (e) { fail(e.message); } };
  const knobsOnly = { knobs, allowAnims: false };

  if (raw.rules !== undefined && (!Array.isArray(raw.rules) || !raw.rules.every(r => typeof r === 'string'))) fail('rules must be a list of strings');
  if (raw.loop !== undefined && !(typeof raw.loop === 'number' && Number.isFinite(raw.loop) && raw.loop > 0)) fail('loop must be a number of seconds > 0');

  const motion = {};
  if (raw.motion != null && (typeof raw.motion !== 'object' || Array.isArray(raw.motion))) fail('motion must map names to { stiffness, dampingRatio }');
  for (const [name, s] of Object.entries(raw.motion ?? {})) {
    if (!IDENT.test(name)) fail(`motion name "${name}" must be a lowerCamelCase identifier`);
    if (!s || typeof s !== 'object') fail(`motion.${name} must be { stiffness, dampingRatio }`);
    for (const key of Object.keys(s)) {
      if (key === 'mass' && s.mass === 1) continue;
      if (key === 'initialVelocity' && s.initialVelocity === 0) continue;
      if (!['stiffness', 'dampingRatio'].includes(key)) fail(`motion.${name}: "${key}" is not part of a canonical spring (stiffness, dampingRatio; mass is 1, springs start at rest, carried velocity is a segment's carryVelocity)`);
    }
    motion[name] = guard(() => ({
      stiffness: parseExpr(s.stiffness, knobsOnly, `motion.${name}.stiffness`),
      dampingRatio: parseExpr(s.dampingRatio, knobsOnly, `motion.${name}.dampingRatio`),
    }));
  }

  const anims = new Map();
  if (raw.animations != null && (typeof raw.animations !== 'object' || Array.isArray(raw.animations))) fail('animations must map names to lists of spring segments');
  const animNames = new Set(Object.keys(raw.animations ?? {}));
  for (const [name, segs] of Object.entries(raw.animations ?? {})) {
    if (!IDENT.test(name) || reserved.has(name) || knobs.some(k => k.name === name) || motion[name] || /^seg\d+$/.test(name)) fail(`animation name "${name}" must be a lowerCamelCase identifier that is not a reserved word, a knob, a motion name or seg<N>`);
    if (!Array.isArray(segs) || !segs.length) fail(`animations.${name} must be a list of segments`);
    const scope = { knobs, allAnims: animNames, allowAnims: false };
    const segments = segs.map((s, i) => {
      const at = `animations.${name}[${i}]`;
      if (!s || typeof s !== 'object') fail(`${at} must be { spring, from, to, at, carryVelocity }`);
      for (const key of Object.keys(s)) if (!SEGMENT_FIELDS.includes(key)) fail(`${at}: unknown field "${key}" (${SEGMENT_FIELDS.join(', ')})`);
      if (!motion[s.spring]) fail(`${at}: spring "${s.spring}" is not in motion (${Object.keys(motion).join(', ') || 'none'})`);
      if (s.to === undefined) fail(`${at} needs to`);
      if (i === 0 && s.from === undefined) fail(`${at}: the first segment needs from`);
      if (i === 0 && s.carryVelocity) fail(`${at}: the first segment starts at rest; carryVelocity needs a previous segment`);
      if (i > 0 && s.at === undefined) fail(`${at}: a later segment needs at (its start time)`);
      if (s.carryVelocity !== undefined && typeof s.carryVelocity !== 'boolean') fail(`${at}: carryVelocity must be true or false`);
      if (s.carryVelocity && s.initialVelocity !== undefined) fail(`${at}: use initialVelocity or carryVelocity, not both`);
      return guard(() => ({
        spring: s.spring,
        from: s.from === undefined ? null : parseExpr(s.from, scope, `${at}.from`),
        to: parseExpr(s.to, scope, `${at}.to`),
        at: parseExpr(s.at ?? 0, scope, `${at}.at`),
        carryVelocity: s.carryVelocity === true,
        ...(s.initialVelocity !== undefined && { initialVelocity: parseExpr(s.initialVelocity, scope, `${at}.initialVelocity`) }),
      }));
    });
    anims.set(name, { name, segments });
  }

  if (!Array.isArray(raw.scene) || !raw.scene.length) fail('scene must be a list of shapes');
  const scope = { knobs, anims: new Set(anims.keys()) };
  const ids = new Set();
  const shapes = raw.scene.map((item, i) => {
    const where = `scene[${i}]`;
    const keys = item && typeof item === 'object' ? Object.keys(item) : [];
    if (keys.length !== 1 || !SHAPES[keys[0]]) fail(`${where} must be one of { rect: {...} }, { circle: {...} } or { text: {...} }`);
    const shape = keys[0], props = item[shape] ?? {};
    const rule = SHAPES[shape];
    const allowed = ['id', 'fill', ...rule.need, ...rule.may, ...PLACEMENT, 'anchor', ...(shape === 'text' ? ['string', 'font'] : [])];
    for (const key of Object.keys(props)) if (!allowed.includes(key)) fail(`${where}.${shape}: unknown field "${key}" (${allowed.join(', ')})`);
    for (const key of rule.need) if (props[key] === undefined) fail(`${where}.${shape} needs ${key}`);
    if (props.fill === undefined) fail(`${where}.${shape} needs fill`);
    if (shape === 'text') {
      if (typeof props.string !== 'string' || !props.string.length || [...props.string].length > 64 || /[\u0000-\u001f\u007f]/.test(props.string)) fail(`${where}.text.string must be one line of 1 to 64 characters`);
      if (props.font !== 'Mona Sans') fail(`${where}.text.font must be Mona Sans`);
      for (const [key, lo, hi] of [['sizePts', Number.MIN_VALUE, 1024], ['weight', 200, 900], ['w', Number.MIN_VALUE, Infinity], ['h', Number.MIN_VALUE, Infinity]]) {
        const v = props[key];
        if (typeof v === 'number' && (!Number.isFinite(v) || v < lo || v > hi)) fail(`${where}.text.${key} must be ${key === 'weight' ? '200 to 900' : key === 'sizePts' ? 'above 0 and at most 1024' : 'above 0'}`);
      }
    }
    const id = props.id ?? `${shape}${i}`;
    if (!IDENT.test(id) || reserved.has(id) || ids.has(id) || knobs.some(k => k.name === id) || anims.has(id)) fail(`${where}: id "${id}" must be a unique lowerCamelCase identifier that is not a reserved word, a knob or an animation`);
    ids.add(id);
    if (props.scale !== undefined && (props.scaleX !== undefined || props.scaleY !== undefined)) fail(`${where}: use scale or scaleX/scaleY, not both`);
    const pivots = ['rotate', 'scale', 'scaleX', 'scaleY'].some(k => props[k] !== undefined);
    if (props.anchor !== undefined && props.anchor !== 'center' && !pivots) fail(`${where}.${shape}: anchor is the pivot of rotate and scale; this shape has neither`);
    return guard(() => {
      const out = { id, shape, fill: parseFill(props.fill, scope, `${where}.${shape}.fill`) };
      if (shape === 'text') { out.string = props.string; out.font = props.font; out.weight = { num: 400 }; }
      for (const key of [...rule.need, ...rule.may, ...PLACEMENT]) {
        if (props[key] !== undefined) out[key] = parseExpr(props[key], scope, `${where}.${shape}.${key}`);
      }
      if (props.anchor !== undefined && props.anchor !== 'center') {
        const a = props.anchor;
        if (!Array.isArray(a) || a.length !== 2) throw new Error(`${where}.${shape}.anchor must be "center" or [x, y], points from the shape's top-left corner`);
        out.anchor = a.map((v, k) => parseExpr(v, scope, `${where}.${shape}.anchor[${k}]`));
      }
      if (shape === 'circle') { out.w = out.d; out.h = out.d; }
      return out;
    });
  });

  // generated code names a local <id><Prop> per computed property; none may hide a knob or an animation
  const taken = new Set([...knobs.map(k => k.name), ...anims.keys()]);
  for (const s of shapes) for (const p of ['W', 'H', 'X', 'Y', 'D', 'Radius', 'OffsetX', 'OffsetY', 'Scale', 'ScaleX', 'ScaleY', 'Rotate', 'AnchorX', 'AnchorY', 'Anchor', 'Mix', 'Fill', 'Period', 'Length', 'Angle', 'SizePts', 'Weight']) {
    if (taken.has(s.id + p)) fail(`shape id "${s.id}" would name a local ${s.id + p}, which is also a knob or animation; rename the shape`);
  }
  return { motion, animations: [...anims.values()], shapes };
}
