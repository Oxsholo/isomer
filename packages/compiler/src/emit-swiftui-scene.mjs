// <Name>View.swift for a scene: plain SwiftUI shapes in a ZStack, springs through SwiftUI's Spring, Double
// precision throughout. Installable on its own. <Name>View+TestMode.swift gives the showcase Router its
// no-argument initialiser, which reads ISOMER_T and ISOMER_KNOBS through TestMode.
import { generatedBy } from './banner.mjs';
import { floatLit } from './spec.mjs';
import { emitExpr, isZero, isSimple, isLiteral } from './scene.mjs';
import { describeAnimation } from './emit-dom.mjs';
import { swiftColor, swiftInit, swiftBody, emitTestModeShim } from './emit-swift.mjs';

const SWIFT = {
  knob: n => n,
  anim: (n, f) => `${n}.${f}`,
  call: (fn, a) => (fn === 'clamp' ? `min(${a[2]}, max(${a[1]}, ${a[0]}))` : `${fn}(${a.join(', ')})`),
};
const sw = e => emitExpr(e, SWIFT);
const minus = (a, b) => `${a} - ${isSimple(b) ? sw(b) : `(${sw(b)})`}`;

const swiftProp = k => (k.type === 'color'
  ? { type: 'SIMD3<Float>', value: swiftColor(k.default) }
  : { type: 'Double', value: floatLit(k.default) });

// a colour as SIMD3<Float> (for mix) or as a Color (for fills and stops)
const simd = c => (c.knob ? c.knob : swiftColor(c.hex));
const color = c => {
  if (c.knob) return `Self.srgb(${c.knob})`;
  const [r, g, b] = [1, 3, 5].map(i => `0x${c.hex.slice(i, i + 2)} / 255.0`);
  return `Color(.sRGB, red: ${r}, green: ${g}, blue: ${b}, opacity: 1)`;
};

const SPRING = `    /// Spec springs are (stiffness, dampingRatio, mass 1); SwiftUI wants damping = 2 * ratio * sqrt(stiffness * mass).
    static func spring(_ stiffness: Double, _ ratio: Double) -> Spring {
        Spring(mass: 1, stiffness: stiffness, damping: 2 * ratio * stiffness.squareRoot(), allowOverDamping: true)
    }

    /// One spring segment from \`from\` toward \`to\` with initial velocity v0, read \`time\` seconds in (clamped to >= 0).
    /// Spring.value measures change from 0 toward \`target\`, so \`target\` is the distance to travel. Velocity is the
    /// closed-form derivative (velocity below), not Spring.velocity, whose value is off by a
    /// constant in the over-damped case.
    static func segment(_ stiffness: Double, _ ratio: Double, from: Double, to: Double, v0: Double, time: Double) -> (value: Double, velocity: Double) {
        let value = from + spring(stiffness, ratio).value(target: to - from, initialVelocity: v0, time: max(time, 0))
        return (value, velocity(stiffness, ratio, from: from, to: to, v0: v0, time: time))
    }

    /// d/dt of m x'' + c x' + k x = 0 (mass 1) at \`time\`, x = value - to: the formula of packages/runtime-web/spring.js,
    /// line for line, so a carried velocity is the same number on both sides. v0 exactly at time <= 0.
    static func velocity(_ stiffness: Double, _ ratio: Double, from: Double, to: Double, v0: Double, time t: Double) -> Double {
        if t <= 0 { return v0 }
        let x0 = from - to
        let w0 = stiffness.squareRoot()
        let z = ratio
        // slowest decay rate; once exp(-rate * t) underflows to 0 the spring is at rest
        let q = z > 1 ? (z * z - 1).squareRoot() : 0
        let rate = z > 1 ? w0 / (z + q) : z * w0
        if t == .infinity || exp(-rate * t) == 0 { return 0 }
        if abs(z - 1) < 1e-9 {
            // critical: x = e^(-w0 t) (x0 + (v0 + w0 x0) t)
            let e = exp(-w0 * t), b = v0 + w0 * x0
            return e * (v0 - w0 * b * t)
        } else if z < 1 {
            // under: a = zeta w0, wd = w0 sqrt(1 - zeta^2)
            let a = z * w0, wd = w0 * (1 - z * z).squareRoot()
            let e = exp(-a * t), c = cos(wd * t), s = sin(wd * t)
            return e * (v0 * c - ((a * v0 + w0 * w0 * x0) / wd) * s)
        } else {
            // over: r = -w0 (zeta -/+ sqrt(zeta^2 - 1)), the slow root without cancellation
            let r1 = -w0 / (z + q), r2 = -w0 * (z + q)
            let c2 = (v0 - r1 * x0) / (r2 - r1), c1 = x0 - c2
            let e1 = exp(r1 * t), e2 = exp(r2 * t)
            return c1 * r1 * e1 + c2 * r2 * e2
        }
    }`;

const SRGB = `    static func srgb(_ c: SIMD3<Float>) -> Color {
        Color(.sRGB, red: Double(c.x), green: Double(c.y), blue: Double(c.z), opacity: 1)
    }`;

const MIX = `    /// Per-channel lerp of two sRGB colours, the same numbers the web side gives CSS rgb().
    static func mix(_ a: SIMD3<Float>, _ b: SIMD3<Float>, _ m: Double) -> Color {
        Color(.sRGB,
              red: Double(a.x) + (Double(b.x) - Double(a.x)) * m,
              green: Double(a.y) + (Double(b.y) - Double(a.y)) * m,
              blue: Double(a.z) + (Double(b.z) - Double(a.z)) * m,
              opacity: 1)
    }`;

const SWEEP = `    /// A band sweeping across a w x h shape once per period, along the axis angle degrees below horizontal.
    /// Start and end points are explicit, in the shape's own points, so no angle rules are involved.
    static func sweep(_ stops: [Gradient.Stop], w: Double, h: Double, period: Double, length: Double, angle: Double, t: Double) -> LinearGradient {
        let th = angle * Double.pi / 180
        let dx = cos(th), dy = sin(th)
        let half = (w * abs(cos(th)) + h * abs(sin(th))) / 2
        let x = max(t, 0) / period
        let f = x - x.rounded(.down)
        let c = -half - length / 2 + f * (2 * half + length)
        let s0 = c - length / 2, s1 = c + length / 2
        let cx = w / 2, cy = h / 2
        return LinearGradient(stops: stops,
                              startPoint: UnitPoint(x: (cx + dx * s0) / w, y: (cy + dy * s0) / h),
                              endPoint: UnitPoint(x: (cx + dx * s1) / w, y: (cy + dy * s1) / h))
    }`;

function animationFunction(spec, anim) {
  const spring = s => `${sw(spec.motion[s.spring].stiffness)}, ${sw(spec.motion[s.spring].dampingRatio)}`;
  const call = (i, time) => {
    const s = anim.segments[i];
    let from = s.from ? sw(s.from) : `seg${i}.value`;
    let velocity = s.carryVelocity ? `seg${i}.velocity` : s.initialVelocity ? sw(s.initialVelocity) : '0';
    if (spec.live && i === 0) { from = `initial?.value ?? (${from})`; velocity = `initial?.velocity ?? (${velocity})`; }
    return `Self.segment(${spring(s)}, from: ${from}, to: ${sw(s.to)}, v0: ${velocity}, time: ${time})`;
  };
  const since = (time, at) => (isZero(at) ? time : minus(time, at));
  const segs = anim.segments;
  const lines = [];
  for (let i = 0; i < segs.length; i++) {
    if (i === segs.length - 1) { lines.push(`        return ${call(i, since('t', segs[i].at))}`); break; }
    const next = segs[i + 1];
    lines.push(`        if t < ${sw(next.at)} {`, `            return ${call(i, since('t', segs[i].at))}`, `        }`);
    if (!next.from || next.carryVelocity) {
      const at = isSimple(next.at) ? sw(next.at) : `(${sw(next.at)})`;
      lines.push(`        let seg${i + 1} = ${call(i, since(at, segs[i].at))}`);
    }
  }
  return [
    `    /// ${describeAnimation(anim)}`,
    `    func ${anim.name}At(_ t: Double${spec.live ? ', initial: (value: Double, velocity: Double)? = nil, inputValue: Double? = nil' : ''}) -> (value: Double, velocity: Double) {`,
    ...(spec.live ? [`        let ${spec.live.inputs[0].name} = inputValue ?? self.${spec.live.inputs[0].name}`] : []),
    ...lines,
    `    }`,
  ].join('\n');
}

// Locals before the ZStack for compound expressions; numbers, knobs and animation fields go inline.
function shapeView(s, locals) {
  const ref = (e, suffix) => {
    if (isSimple(e)) return { text: sw(e), literal: isLiteral(e) };
    locals.push(`        let ${s.id}${suffix}: Double = ${sw(e)}`);
    return { text: `${s.id}${suffix}`, literal: false };
  };
  const cg = r => (r.literal ? r.text : `CGFloat(${r.text})`);
  const lines = [`            // ${s.id}`];
  const f = s.fill;
  let fill;
  if (s.shape === 'text') {
    lines.push(`            Text(verbatim: ${JSON.stringify(s.string)})`,
      `                .font(Self.sceneFont(size: ${cg(ref(s.sizePts, 'SizePts'))}, weight: ${ref(s.weight, 'Weight').text}))`,
      '                .lineLimit(1)', '                .fixedSize()');
  } else if (s.shape === 'circle') {
    lines.push('            Circle()');
  } else {
    const r = s.radius ? cg(ref(s.radius, 'Radius')) : '0';
    lines.push(`            RoundedRectangle(cornerRadius: ${r}, style: .circular)  // .circular: CSS border-radius is a circular arc`);
  }
  const w = s.shape === 'circle' ? ref(s.d, 'D') : ref(s.w, 'W');
  const h = s.shape === 'circle' ? w : ref(s.h, 'H');
  if (f.kind === 'color') fill = color(f.color);
  else if (f.kind === 'mix') fill = `Self.mix(${simd(f.a)}, ${simd(f.b)}, ${ref(f.f, 'Mix').text})`;
  else {
    // a typed local keeps the ZStack builder small enough for the Swift type checker
    const stops = f.stops.map(x => `            .init(color: ${color(x.color)}, location: ${x.at}),`).join('\n');
    const args = `w: ${w.text}, h: ${h.text}, period: ${ref(f.period, 'Period').text}, length: ${ref(f.length, 'Length').text}, angle: ${ref(f.angle, 'Angle').text}, t: t`;
    locals.push(`        let ${s.id}Fill: LinearGradient = Self.sweep([\n${stops}\n        ], ${args})`);
    fill = `${s.id}Fill`;
  }
  lines.push(`                .${s.shape === 'text' ? 'foregroundStyle' : 'fill'}(${fill})`);
  lines.push(`                .frame(width: ${cg(w)}, height: ${cg(h)})`);
  // the pivot of scale and rotation: points from the shape's own top-left corner, as the fraction SwiftUI wants
  let pivot = '';
  if (s.anchor) {
    const ax = ref(s.anchor[0], 'AnchorX'), ay = ref(s.anchor[1], 'AnchorY');
    locals.push(`        let ${s.id}Anchor = UnitPoint(x: CGFloat(${ax.text}) / CGFloat(${w.text}), y: CGFloat(${ay.text}) / CGFloat(${h.text}))`);
    pivot = `, anchor: ${s.id}Anchor`;
  }
  // order: scale, then rotation, then offset: the point mapping translate(rotate(scale(p))) of CSS's translate() rotate() scale()
  if (s.scale) lines.push(`                .scaleEffect(${cg(ref(s.scale, 'Scale'))}${pivot})`);
  else if (s.scaleX || s.scaleY) lines.push(`                .scaleEffect(x: ${s.scaleX ? cg(ref(s.scaleX, 'ScaleX')) : '1'}, y: ${s.scaleY ? cg(ref(s.scaleY, 'ScaleY')) : '1'}${pivot})`);
  if (s.rotate) lines.push(`                .rotationEffect(.degrees(${ref(s.rotate, 'Rotate').text})${pivot})`);
  const ox = sumOf(s.x, s.offsetX, 'X', ref, cg), oy = sumOf(s.y, s.offsetY, 'Y', ref, cg);
  if (ox && oy) lines.push(`                .offset(x: ${ox}, y: ${oy})`);
  else if (ox) lines.push(`                .offset(x: ${ox})`);
  else if (oy) lines.push(`                .offset(y: ${oy})`);
  return lines.join('\n');
}

// layout position plus offset, in that order (the order the web adds margin and transform)
function sumOf(pos, offset, axis, ref, cg) {
  const parts = [pos && !isZero(pos) ? ref(pos, axis) : null, offset ? ref(offset, `Offset${axis}`) : null].filter(Boolean);
  if (!parts.length) return null;
  if (parts.length === 1) return cg(parts[0]);
  return `CGFloat(${parts.map(p => p.text).join(' + ')})`;
}

const SCENE_FONT = `    /// The web ships shared Mona Sans WOFF2; the iOS host registers a TTF face (UIAppFonts). Without it this
    /// falls back to the system font; text scenes promise geometry and colour, not identical glyph pixels.
    static func sceneFont(size: CGFloat, weight: Double) -> Font {
        let weights: [Font.Weight] = [.ultraLight, .light, .regular, .medium, .semibold, .bold, .heavy, .black]
        let index = min(7, max(0, Int(((weight - 200) / 100).rounded())))
        #if canImport(UIKit)
        // The variable TTF names its family after its default instance ("Mona Sans ExtraLight"), so match the prefix.
        let names = UIFont.familyNames.filter { $0.replacingOccurrences(of: " ", with: "").lowercased().hasPrefix("monasans") }
            .flatMap { UIFont.fontNames(forFamilyName: $0) }
        if let name = names.first, let base = UIFont(name: name, size: size) {
            // wght variation axis, CSS 200...900. The host's registered Mona Sans is a variable font.
            let descriptor = base.fontDescriptor.addingAttributes([
                UIFontDescriptor.AttributeName(rawValue: kCTFontVariationAttribute as String): [NSNumber(value: 0x77676874): weight]
            ])
            return Font(UIFont(descriptor: descriptor, size: size))
        }
        #endif
        return .system(size: size, weight: weights[index])
    }`;

function sceneBody(spec) {
  const input = spec.live.inputs[0].name;
  const elapsed = `max(0, now.timeIntervalSince(start))${spec.loop ? `.truncatingRemainder(dividingBy: ${floatLit(spec.loop)})` : ''}`;
  return `    // The host supplies ${input} in points/second. A changed value adds an impulse and restarts the springs.
    // A fixed t and Reduce Motion never consume host impulses.
    var body: some View {
        Group {
            if let t {
                render(t)
            } else if reduceMotion {
                render(${floatLit(spec.poster?.t ?? 0)})
            } else {
                TimelineView(.animation) { context in
                    render(max(0, context.date.timeIntervalSince(start))${spec.loop ? `.truncatingRemainder(dividingBy: ${floatLit(spec.loop)})` : ''}, initial: sceneInitial)
                }
            }
        }
        .onChange(of: ${input}) { oldValue, newValue in
            guard t == nil, !reduceMotion, newValue.isFinite else { return }
            let now = Date()
            let elapsed = ${elapsed}
${spec.animations.map(a => `            let ${a.name}Now = ${a.name}At(elapsed, initial: sceneInitial["${a.name}"], inputValue: oldValue)
            let ${a.name}Kick = ${a.name}At(0, inputValue: newValue)
            sceneInitial["${a.name}"] = (value: ${a.name}Now.value, velocity: ${a.name}Now.velocity + ${a.name}Kick.velocity)`).join('\n')}
            start = now
        }
    }`;
}

export function emitSceneView(spec) {
  const T = spec.view;
  const text = spec.shapes.some(s => s.shape === 'text');
  const fills = spec.shapes.map(s => s.fill.kind);
  const colorRefs = spec.shapes.flatMap(s => (s.fill.kind === 'color' ? [s.fill.color] : s.fill.kind === 'sweep' ? s.fill.stops.map(x => x.color) : []));
  const helpers = [
    ...(text ? [SCENE_FONT] : []),
    ...(spec.animations.length ? [SPRING] : []),
    ...(colorRefs.some(c => c.knob) ? [SRGB] : []),
    ...(fills.includes('mix') ? [MIX] : []),
    ...(fills.includes('sweep') ? [SWEEP] : []),
    ...spec.animations.map(a => animationFunction(spec, a)),
  ];
  const locals = [];
  // Detailed signs have many links. Keep each result-builder expression small for Swift's type checker.
  const views = [];
  if (text && spec.shapes.length > 10) {
    const params = spec.animations.map(a => `${a.name}: (value: Double, velocity: Double)`);
    const args = spec.animations.map(a => `${a.name}: ${a.name}`);
    for (let i = 0; i < spec.shapes.length; i += 8) {
      const local = [], part = spec.shapes.slice(i, i + 8).map(s => shapeView(s, local));
      const name = `scenePart${i / 8}`;
      helpers.push(`    func ${name}(_ t: Double${params.length ? ', ' + params.join(', ') : ''}) -> some View {\n${local.join('\n')}\n        return ZStack {\n${part.join('\n')}\n        }\n    }`);
      views.push(`            ${name}(t${args.length ? ', ' + args.join(', ') : ''})`);
    }
  } else views.push(...spec.shapes.map(s => shapeView(s, locals)));
  const props = spec.knobs.map(k => `    var ${k.name}: ${swiftProp(k).type}\n`).join('');
  return `${generatedBy(spec, '//')}
import SwiftUI${text ? '\n#if canImport(UIKit)\nimport UIKit\nimport CoreText\n#endif' : ''}

/// ${spec.title}, a micro interaction. Pass t (seconds) to draw that one frame; leave it nil and the view
/// plays from when it appears${spec.loop ? `, starting over every ${floatLit(spec.loop)} s` : ''}.
struct ${T}: View {
    var t: Double?
${props}    @State private var start = Date()${spec.live ? '\n    @State private var sceneInitial: [String: (value: Double, velocity: Double)] = [:]' : ''}${spec.live || spec.poster ? '\n    @Environment(\\.accessibilityReduceMotion) private var reduceMotion' : ''}

${swiftInit(spec.knobs, 'Double', swiftProp)}

${helpers.map(h => h + '\n\n').join('')}${spec.live ? sceneBody(spec) : spec.poster ? swiftBody('Double', spec.loop).replace('} else {', `} else if reduceMotion {\n            render(${floatLit(spec.poster.t)})\n        } else {`) : swiftBody('Double', spec.loop)}

    func render(_ t: Double${spec.live ? ', initial: [String: (value: Double, velocity: Double)] = [:]' : ''}) -> some View {
${spec.animations.map(a => `        let ${a.name} = ${a.name}At(t${spec.live ? `, initial: initial["${a.name}"]` : ''})\n`).join('')}${locals.map(l => l + '\n').join('')}        // The scene is laid over a screen-filling base so it centres on the full screen, as the browser centres
        // on the full viewport. A ZStack alone grows to fit a shape larger than the screen (a full wall) and is
        // then centred in the safe area instead.
        return Color.black.overlay {
            ZStack {
                Color.black
${views.map(v => v.replace(/^(?=.)/gm, '    ')).join('\n')}
            }
        }
        .ignoresSafeArea()
        .background(Color.black)
    }
}
`;
}

// The Router calls <Name>View() with no arguments; that overload has no defaulted parameters, so Swift
// prefers it to the standalone init(t: Double? = nil, ...).
export function emitSceneShim(spec) {
  const args = spec.knobs.map(k => (k.type === 'color'
    ? `${k.name}: TestMode.hex("${k.name}", "${k.default}")`
    : `${k.name}: TestMode.d("${k.name}", ${floatLit(k.default)})`));
  return emitTestModeShim(spec, 'init()', 't: TestMode.tDouble', args);
}
