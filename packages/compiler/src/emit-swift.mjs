// <Name>View.swift: the SwiftUI view for a shader effect, installable on its own (it needs only <name>.metal).
// <Name>View+TestMode.swift: the showcase's initialiser, which reads ISOMER_T and ISOMER_KNOBS through TestMode.
import { generatedBy } from './banner.mjs';
import { floatLit } from './spec.mjs';
import { GEOMETRY } from './glsl-to-msl.mjs';
import { emitExpr } from './scene.mjs';
import { swiftImageArg, swiftImageLoader } from './emit-image.mjs';

// "#2BD9FF" -> SIMD3<Float>(0x2B, 0xD9, 0xFF) / 255, the same floats TestMode.hex makes
export function swiftColor(hex) {
  const [r, g, b] = [1, 3, 5].map(i => `0x${hex.slice(i, i + 2).toUpperCase()}`);
  return `SIMD3<Float>(${r}, ${g}, ${b}) / 255`;
}

// init(t: T? = nil, knob: Type = default, ...), one parameter per line
export function swiftInit(params, timeType, prop) {
  const lines = [`t: ${timeType}? = nil`, ...params.map(p => `${p.name}: ${prop(p).type}${prop(p).value === undefined ? '' : ` = ${prop(p).value}`}`)];
  return `    init(${lines.join(',\n         ')}) {\n${['t', ...params.map(p => p.name)].map(n => `        self.${n} = ${n}\n`).join('')}    }`;
}

// The time-driven body: a frozen frame when t is given, else TimelineView from the view's first appearance,
// continuous, or wrapped every loop seconds (the remainder JS % gives on the web).
export function swiftBody(timeType, loop) {
  const elapsed = `context.date.timeIntervalSince(start)${loop ? `.truncatingRemainder(dividingBy: ${floatLit(loop)})` : ''}`;
  return `    var body: some View {
        if let t {
            render(t)
        } else {
            TimelineView(.animation) { context in
                render(${timeType === 'Double' ? elapsed : `${timeType}(${elapsed})`})
            }
        }
    }`;
}

// A shader view's body from the spec's clock fields: t given draws that frame; reduced motion (or redraw: inputs,
// or the clockWhile value at 0) draws the poster, and SwiftUI redraws it when a property changes; otherwise
// TimelineView runs from the view's first appearance, held at settleAt once it gets there.
export function shaderBody(spec) {
  const poster = floatLit(spec.poster.t);
  if (spec.redraw.mode === 'inputs') return `    var body: some View {
        render(t ?? ${poster})
    }`;
  const still = spec.redraw.mode === 'clockWhile' ? `reduceMotion || ${spec.redraw.name} == 0` : 'reduceMotion';
  const elapsed = 'Float(context.date.timeIntervalSince(start))';
  if (spec.settleAt === undefined) return `    var body: some View {
        if let t {
            render(t)
        } else if ${still} {
            render(${poster})
        } else {
            TimelineView(.animation) { context in
                render(${elapsed})
            }
        }
    }`;
  const settle = floatLit(spec.settleAt);
  return `    var body: some View {
        if let t {
            render(t)
        } else if ${still} {
            render(${poster})
        } else if settled {
            render(${settle})
        } else {
            TimelineView(.animation) { context in
                render(min(${elapsed}, ${settle}))
            }
            .task {
                // a one-shot: once it reaches settleAt the frame is drawn once and the clock stops
                let left = ${settle} - Date().timeIntervalSince(start)
                if left > 0 { try? await Task.sleep(nanoseconds: UInt64(left * 1_000_000_000)) }
                if !Task.isCancelled { settled = true }
            }
        }
    }`;
}

// The doc comment's clock sentence, from the same fields.
function clockDoc(spec) {
  const poster = `t = ${spec.poster.t}`;
  if (spec.redraw.mode === 'inputs') return `Pass t (seconds) to draw that one frame. The effect does not change with time, so with t nil it draws
/// ${poster} once and again only when a property changes.`;
  const still = spec.redraw.mode === 'clockWhile' ? ` (or while ${spec.redraw.name} is 0)` : '';
  const settle = spec.settleAt === undefined ? '' : ` It stops at t = ${spec.settleAt} and holds that frame.`;
  return `Pass t (seconds) to draw that one frame; leave it nil and the view
/// animates from when it appears.${settle} With Reduce Motion on${still} it draws ${poster} once.`;
}

// The showcase shim. args: the labelled arguments after t, already reading TestMode.
export function emitTestModeShim(spec, initHead, tArg, args, afterInit = '') {
  const T = spec.view;
  const all = [tArg, ...args];
  return `${generatedBy(spec, '//')}
// Showcase only, not installed with the effect: the Router in IsomerShowcaseApp.swift builds ${T}
// from the test-mode environment (ISOMER_T, ISOMER_KNOBS) through this initialiser.
import SwiftUI

extension ${T} {
    ${initHead} {
        self.init(${all.join(',\n                  ')})${afterInit}
    }
}
`;
}

const swiftProp = p => (p.type === 'color'
  ? { type: 'SIMD3<Float>', value: swiftColor(p.default) }
  : { type: 'Float', value: floatLit(p.default) });

export function emitSwiftView(spec, params) {
  const T = spec.view;
  const g = spec.geometry && GEOMETRY[spec.geometry];
  // one line of shader arguments per run of same-typed parameters
  const trail = spec.live?.trail;
  // the pointer trail's two arrays arrive in Metal as a device pointer and a count each (see TRAIL_ARGS in glsl-to-msl.mjs)
  const lines = [`.float2(geo.size), .float(t)${g?.arg ? `, .float(Float(${g.arg}))` : ''}${spec.image ? `, ${swiftImageArg()}` : ''}${trail ? ', .floatArray(pointerTrail.xy), .floatArray(pointerTrail.age)' : ''}`];
  let last;
  for (const p of params) {
    const arg = p.type === 'color' ? `.float3(${p.name}.x, ${p.name}.y, ${p.name}.z)` : `.float(${p.name})`;
    if (p.type === last) lines[lines.length - 1] += `, ${arg}`;
    else lines.push(arg);
    last = p.type;
  }
  const props = params.map(p => `    var ${p.name}: ${swiftProp(p).type}\n`).join('');
  // Paint a seed into a nonopaque Canvas so colorEffect receives every pixel. A clear-only shape
  // is not documented to rasterize. The shader ignores the seed and returns premultiplied RGBA.
  const drawing = spec.transparent ? `Group {
                if captureOnBlack {
                    Rectangle().fill(.black)
                } else {
                    Canvas(opaque: false, colorMode: .nonLinear) { context, size in
                        context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(.white))
                    }
                }
            }` : 'Rectangle().fill(.black)';
  const backing = spec.transparent ? `.ignoresSafeArea(.all, edges: captureOnBlack ? .all : [])
        .background(captureOnBlack ? Color.black : Color.clear)` : `.ignoresSafeArea()
        .background(Color.black)`;
  const clocked = spec.redraw.mode !== 'inputs';
  // displayScale: every view reads it, to draw nothing when it is under one pixel (the shader checks assume a drawn
  // view is at least 1/16 of a point), and the pixel geometry and image lookups use it too
  const env = (g?.arg && g.arg !== 'displayScale' ? `    @Environment(\\.${g.arg}) private var ${g.arg}\n` : '')
    + '    @Environment(\\.displayScale) private var displayScale\n'
    + (clocked ? '    @Environment(\\.accessibilityReduceMotion) private var reduceMotion\n' : '');
  const clockState = clocked ? `    @State private var start = Date()\n${spec.settleAt !== undefined ? '    @State private var settled = false\n' : ''}` : '';
  // the image comes right after t; a text spec defaults it to its baked atlas
  const initParams = spec.image ? [IMAGE_PARAM, ...params] : params;
  // optional so a PNG missing from the bundle draws a note (missingImage) instead of crashing at init
  const prop = p => (p === IMAGE_PARAM ? { type: 'CGImage?', value: spec.text ? `${T}.bundleImage("${spec.image.file}")` : undefined } : swiftProp(p));
  const live = spec.live && liveSwift(spec);
  const effect = `            ${drawing}
                .colorEffect(ShaderLibrary.${spec.name}(
${lines.map(l => '                    ' + l).join(',\n')}))${live ? live.gesture : ''}`;
  return `${generatedBy(spec, '//')}
import SwiftUI

/// ${spec.title}, a ${spec.kind} shader. ${clockDoc(spec)}
/// Needs ${spec.name}.metal in the same target.
${spec.image ? imageDoc(spec) : ''}${live ? live.doc : ''}struct ${T}: View {
    var t: Float?${spec.transparent ? '\n    var captureOnBlack = false' : ''}
${spec.image ? '    var image: CGImage?\n' : ''}${props}${live ? liveProps(spec) : ''}${env}${clockState}${live ? live.state : ''}
${live ? swiftInit([...initParams, ...liveInitParams(spec)], 'Float', p => (LIVE_PARAMS[p.name] === p ? LIVE_PROPS[p.name] : prop(p))) : swiftInit(initParams, 'Float', prop)}

${live ? live.body : shaderBody(spec)}
${live ? live.fire : ''}
    func render(_ t: Float${live ? live.params : ''}) -> some View {
        GeometryReader { geo in
            if geo.size.width * displayScale < 1 || geo.size.height * displayScale < 1 {
                Color.clear
            } else {
${indent(spec.image ? indent(effect, 4).replace(/^/, '            if let image {\n') + '\n            } else {\n                missingImage\n            }' : effect, 4)}
            }
        }
        ${backing}
    }
${spec.image ? swiftImageLoader(spec) : ''}}
`;
}

const indent = (text, n) => text.split('\n').map(l => (l ? ' '.repeat(n) + l : l)).join('\n');

// The image input: a stored CGImage after t (see emit-image.mjs).
const IMAGE_PARAM = { name: 'image' };
const imageDoc = spec => (spec.text
  ? `/// Draws ${JSON.stringify(spec.text.string)} from its glyph atlas, ${spec.image.file} (${spec.image.width} x ${spec.image.height}), which must be in the app bundle.\n`
  : `/// image: the picture the shader reads, exactly ${spec.image.width} x ${spec.image.height} pixels.\n`);

// The init flag that turns the live sources off, so a host can feed the inputs by hand as before. A trail spec
// also takes the strokes to draw while it is not live (a frozen frame), a scroll spec the scroll view's offset.
const LIVE_FLAG = { name: 'liveInputs' };
const LIVE_TRAIL = { name: 'trail' };
const LIVE_SCROLL = { name: 'scroll' };
const LIVE_PARAMS = { liveInputs: LIVE_FLAG, trail: LIVE_TRAIL, scroll: LIVE_SCROLL };
const LIVE_PROPS = {
  liveInputs: { type: 'Bool', value: 'true' },
  trail: { type: '[SIMD3<Float>]', value: '[]' },
  scroll: { type: 'Float', value: '0' },
};
const usesScroll = spec => spec.live.inputs.some(i => i.source.startsWith('scroll'));
// init parameters after the knobs: trail, scroll, then the flag (the order the TestMode shim passes them)
const liveInitParams = spec => [...(spec.live.trail ? [LIVE_TRAIL] : []), ...(usesScroll(spec) ? [LIVE_SCROLL] : []), LIVE_FLAG];
const liveProps = spec => liveInitParams(spec).map(p => `    var ${p.name}: ${LIVE_PROPS[p.name].type}\n`).join('');

// Swift for spec.live: the follow springs and sensors in an IsomerLive @StateObject, read by the existing
// TimelineView every frame (no timers); the press as a DragGesture, hover for the pointer, and the event
// that restarts t. A fixed t (test mode) renders the init values and starts nothing, exactly as before.
const SWIFT_TARGET = {
  'tilt.x': n => `self.${n} + live.tilt.x`,
  'tilt.y': n => `self.${n} + live.tilt.y`,
  'pointer.x': n => `live.pointer?.x ?? self.${n}`,
  'pointer.y': n => `live.pointer?.y ?? self.${n}`,
  press: () => 'live.pressed ? 1 : 0',
  // the host's scroll offset in points, y down: 0 at rest, negative while the top is pulled past rest
  'scroll.y': n => `self.${n} + scroll`,
  'scroll.overscroll': n => `self.${n} + max(0, -scroll)`,
};
const SWIFT_DOUBLE = {
  knob: n => `Double(self.${n})`,
  anim: () => { throw new Error('live.event.spring uses knobs only'); },
  call: (fn, a) => (fn === 'clamp' ? `min(${a[2]}, max(${a[1]}, ${a[0]}))` : `${fn}(${a.join(', ')})`),
};

function liveSwift(spec) {
  const { inputs, follow, event, trail } = spec.live;
  const driven = [...inputs.map(i => i.name), ...(event?.state ? [event.state] : []), ...(event?.from ? [event.from] : [])];
  const tilt = inputs.some(i => i.source.startsWith('tilt'));
  const pointer = inputs.some(i => i.source.startsWith('pointer'));
  const touch = pointer || inputs.some(i => i.source === 'press') || Boolean(event) || Boolean(trail);
  const plain = driven.map(n => `, ${n}`).join('');
  // the pointer trail is the last argument of render: the strokes frozen at time x, or the recorded ones
  const frozen = x => (trail ? `, IsomerTrail.frozen(trail, at: ${x}, count: ${trail.samples})` : '');
  const liveArgs = [...inputs.map((_, i) => `v[${i}]`), ...(event?.state ? [`live.state ?? self.${event.state}`] : []), ...(event?.from ? [`live.from ?? self.${event.from}`] : [])]
    .map(a => `, ${a}`).join('') + (trail ? ', strokes.arrays(at: context.date)' : '');
  const since = event ? 'live.since ?? start' : 'start';
  // a one-shot holds its last frame; the clock keeps running for the follow springs and the next press
  const held = x => (spec.settleAt === undefined ? x : `min(${x}, ${floatLit(spec.settleAt)})`);
  const follows = inputs.length ? `                let v = live.follow(context.date, [
${inputs.map(i => `                    ${SWIFT_TARGET[i.source](i.name)},`).join('\n')}
                ])
` : '';
  const names = prefix => inputs.filter(i => i.source.startsWith(prefix)).map(i => i.name).join(', ');
  const sources = [
    ...names('tilt') ? [`${names('tilt')} add the device tilt`] : [],
    ...names('pointer') ? [`${names('pointer')} follow the pointer (a touch or a hover)`] : [],
    ...inputs.filter(i => i.source === 'press').map(i => `${i.name} is 1 while pressed`),
    ...inputs.filter(i => i.source === 'scroll.y').map(i => `${i.name} adds the scroll offset the host passes in scroll`),
    ...inputs.filter(i => i.source === 'scroll.overscroll').map(i => `${i.name} adds how far the host's scroll view is pulled past its top (scroll below 0)`),
  ];
  const what = [
    ...sources.length ? [`${sources.join('; ')}, each through one follow spring; init values are the rest.`] : [],
    ...trail ? [`The shader reads the pointer's last ${trail.samples} positions (touch or hover); while not live it draws trail, the strokes (x, y, seconds) frozen at t.`] : [],
    ...event ? [`A press restarts t${event.state ? ` and flips ${event.state}` : ''}${event.from ? `, the shader starting from where its spring was (${event.from})` : ''}.`] : [],
  ].join(' ');
  const doc = wrapDoc(`Live, when t is nil, liveInputs is true and Reduce Motion is off: ${what} Needs IsomerMotion.swift${trail ? ' and IsomerTrail.swift' : ''} in the same target.`);

  const state = `    @StateObject private var live = IsomerLive(stiffness: ${floatLit(follow.stiffness)}, dampingRatio: ${floatLit(follow.dampingRatio)})
${trail ? `    @StateObject private var strokes = IsomerTrailRecorder(samples: ${trail.samples})\n` : ''}${touch ? '    @GestureState private var touching = false\n' : ''}`;

  // with liveInputs off nothing needs the clock after settleAt, so it stops there as a non-live one-shot does
  const settle = spec.settleAt !== undefined && floatLit(spec.settleAt);
  const still = settle ? `
        } else if !liveInputs && settled {
            render(${settle}${plain}${frozen(settle)})` : '';
  const stop = settle ? `
            .task {
                // with liveInputs off a one-shot stops at settleAt: the frame is drawn once and the clock stops
                let left = ${settle} - Date().timeIntervalSince(start)
                if left > 0 { try? await Task.sleep(nanoseconds: UInt64(left * 1_000_000_000)) }
                if !Task.isCancelled { settled = true }
            }` : '';
  const plainClock = held('Float(context.date.timeIntervalSince(start))');
  const plainFrame = trail
    ? `                let time = ${plainClock}
                render(time${plain}${frozen('time')})`
    : `                render(${plainClock}${plain})`;
  const body = `    var body: some View {
        if let t {
            render(t${plain}${frozen('t')})
        } else if reduceMotion {
            render(${floatLit(spec.poster.t)}${plain}${frozen(floatLit(spec.poster.t))})${still}
        } else if !liveInputs {
            TimelineView(.animation) { context in
${plainFrame}
            }${stop}
        } else {
            TimelineView(.animation) { context in
${follows}                render(${held(`Float(context.date.timeIntervalSince(${since}))`)}${liveArgs})
            }
${tilt ? '            .onAppear { live.start(tilt: true) }\n' : ''}            .onDisappear { live.stop() }${touch ? `
            .onChange(of: touching) { _, down in
                if !down { live.lift() }
            }` : ''}${event?.state ? `
            .onChange(of: ${event.state}) { _, value in
                fire(Date(), to: value)
            }` : ''}
        }
    }`;

  let fire = '';
  if (event) {
    const restart = event.state
      ? `live.restart(date, state: target ?? (state > 0.5 ? 0 : 1), from: ${event.from ? 'Float(carried.value)' : 'nil'})`
      : 'live.restart(date, state: nil, from: nil)';
    const lines = [
      ...event.state ? [`        let state = live.state ?? self.${event.state}`] : [],
      ...event.from ? [
        `        let carried = IsomerSpring.value(stiffness: ${emitExpr(event.spring.stiffness, SWIFT_DOUBLE)}, dampingRatio: ${emitExpr(event.spring.dampingRatio, SWIFT_DOUBLE)},`,
        `                                         from: Double(live.from ?? self.${event.from}), to: Double(state), velocity: 0,`,
        // the position the shader drew: a one-shot's run is held at settleAt, so the carried sample is too
        `                                         time: ${held('date.timeIntervalSince(live.since ?? start)')})`,
      ] : [],
      `        ${restart}`,
    ];
    const note = event.from
      ? ` The new run starts at the old run's position (${event.from}) but at rest: velocity is not carried.`
      : event.state ? ' An interrupted run starts again from the far end.' : '';
    fire = `
${wrapDoc(`The event: t restarts at 0${event.state ? `, and ${event.state} flips (or takes the value the host just passed)` : ''}.${note}`, '    ///')}    private func fire(_ date: Date${event.state ? ', to target: Float? = nil' : ''}) {
${lines.join('\n')}
    }
`;
  }

  // the stroke is recorded with the touch and the hover, in the view's own points
  const record = trail ? '\n                        strokes.record(drag.location, in: geo.size, at: Date())' : '';
  const gesture = touch ? `
                .contentShape(Rectangle())
                .simultaneousGesture(DragGesture(minimumDistance: 0)
                    .updating($touching) { _, touching, _ in touching = true }
                    .onChanged { drag in
                        ${event ? 'if live.touch(drag.location, in: geo.size) { fire(Date()) }' : '_ = live.touch(drag.location, in: geo.size)'}${record}
                    }, including: liveOn ? .all : .none)` : '';
  const hover = trail ? `
                .onContinuousHover { phase in
                    if case .active(let location) = phase, liveOn {
                        live.hover(location, in: geo.size)
                        strokes.record(location, in: geo.size, at: Date())
                    }
                }` : pointer ? `
                .onContinuousHover { phase in
                    if case .active(let location) = phase, liveOn { live.hover(location, in: geo.size) }
                }` : '';
  // the gestures run only in the live branch: a fixed t, Reduce Motion or liveInputs off draws plain inputs
  const on = touch || pointer ? `

    /// The live branch of body: the only one the press and hover feed.
    private var liveOn: Bool { t == nil && liveInputs && !reduceMotion }` : '';
  return { doc, state, body: body + on, fire, params: driven.map(n => `, _ ${n}: Float`).join('') + (trail ? ', _ pointerTrail: IsomerTrail' : ''), gesture: gesture + hover };
}

// "/// text" lines of at most 112 characters
function wrapDoc(text, lead = '///') {
  const out = [];
  let line = lead;
  for (const word of text.split(' ')) {
    if (line.length + 1 + word.length > 112 && line !== lead) { out.push(line); line = lead; }
    line += ' ' + word;
  }
  out.push(line);
  return out.join('\n') + '\n';
}

// The Router calls <Name>View(t: TestMode.t). That overload takes a plain Float, so it wins over the
// standalone init(t: Float? = nil, ...) without ambiguity.
export function emitSwiftShim(spec, params) {
  const args = params.map(p => (p.type === 'color'
    ? `${p.name}: TestMode.hex("${p.name}", "${p.default}")`
    : `${p.name}: TestMode.f("${p.name}", ${floatLit(p.default)})`));
  // a host image effect draws its fixture PNG in test mode; a text effect's default is already its atlas
  if (spec.image && !spec.text) args.unshift(`image: ${spec.view}.bundleImage("${spec.image.file}")`);
  // the strokes test mode draws: fixture.trail, frozen at t by IsomerTrail.frozen
  if (spec.live?.trail && spec.fixture?.trail) {
    args.push(`trail: [\n${spec.fixture.trail.map(([x, y, t]) => `                      SIMD3<Float>(${floatLit(x)}, ${floatLit(y)}, ${floatLit(t)})`).join(',\n')},\n                  ]`);
  }
  return emitTestModeShim(spec, 'init(t: Float)', 't: Optional(t)', args,
    spec.transparent ? '\n        self.captureOnBlack = true' : '');
}
