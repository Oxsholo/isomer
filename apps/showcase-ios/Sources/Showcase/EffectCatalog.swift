import SwiftUI

// The twenty original effects, now compiler fixtures only: the app UI no longer lists them (the public catalog is
// Sources/Generated/Catalog.swift, drawn by EffectRenderer.swift). This file stays so scripts/check-arg-order.mjs keeps
// checking the fixtures' knob order against their .metal signatures; their Router cases stay for the parity checker.
//
// Knob names, order and defaults come from effects/<name>/knobs.json (spring effects: the spec ranges in
// specs/<name>.yaml). Shader knob ranges are NOT in the specs; the min/max below are the showcase's own
// slider limits, picked to keep every effect looking sane. Knob order is the order of the .metal arguments
// after `float t` (plus `displayScale` for grainient). scripts/check-arg-order.mjs enforces both.
//
// Knob values travel as [String: Any]: floats as Double, colours as "#RRGGBB" strings (the ISOMER_KNOBS shape).

enum EffectKind: String, CaseIterable, Identifiable {
    case background, surface, micro
    var id: String { rawValue }
    var title: String { rawValue.capitalized }
}

enum KnobType { case float, color }

struct KnobDef: Identifiable {
    let name: String
    let type: KnobType
    let defaultFloat: Double
    let defaultHex: String
    let minValue: Double
    let maxValue: Double
    var id: String { name }

    /// Float knob: name, default, slider min, slider max.
    static func f(_ name: String, _ def: Double, _ lo: Double, _ hi: Double) -> KnobDef {
        KnobDef(name: name, type: .float, defaultFloat: def, defaultHex: "#000000", minValue: lo, maxValue: hi)
    }

    /// Colour knob: name, default "#RRGGBB".
    static func c(_ name: String, _ hex: String) -> KnobDef {
        KnobDef(name: name, type: .color, defaultFloat: 0, defaultHex: hex, minValue: 0, maxValue: 1)
    }
}

struct EffectDef: Identifiable {
    enum Engine {
        /// A Metal `.colorEffect` on a black rectangle; knobs are live.
        case shader
        /// A generated (or, for counterroll, hand-written) SwiftUI view built with explicit knob values; knobs are live.
        case spring
    }

    let name: String
    let title: String
    let kind: EffectKind
    let blurb: String
    var engine: Engine = .shader
    /// Grainient's shader takes the display scale right after `t`.
    var displayScale: Bool = false
    /// Spring effects play once from rest; live mode replays them every `loop` seconds. nil = runs continuously.
    var loop: Double? = nil
    /// Alternative to `loop` for effects whose cycle is the `period` knob: replay every this many periods, so the
    /// loop point always lands on a whole sweep.
    var loopPeriods: Double? = nil
    let knobs: [KnobDef]

    var id: String { name }

    var defaultKnobs: [String: Any] {
        var out: [String: Any] = [:]
        for k in knobs {
            switch k.type {
            case .float: out[k.name] = k.defaultFloat
            case .color: out[k.name] = k.defaultHex
            }
        }
        return out
    }

    func float(_ k: KnobDef, in knobs: [String: Any]) -> Double {
        if let v = knobs[k.name] as? Double { return v }
        if let v = knobs[k.name] as? Int { return Double(v) }
        return k.defaultFloat
    }

    func hex(_ k: KnobDef, in knobs: [String: Any]) -> String {
        (knobs[k.name] as? String) ?? k.defaultHex
    }

    /// Float knob by name (0 if the catalog has no such knob; check-arg-order.mjs keeps the names honest).
    func value(_ name: String, in values: [String: Any]) -> Double {
        guard let k = knobs.first(where: { $0.name == name }) else { return 0 }
        return float(k, in: values)
    }

    /// Colour knob by name, as the SIMD3<Float> the generated views take.
    func rgb(_ name: String, in values: [String: Any]) -> SIMD3<Float> {
        guard let k = knobs.first(where: { $0.name == name }) else { return SIMD3<Float>(0, 0, 0) }
        return Theme.rgb(hex: hex(k, in: values))
    }

    /// Seconds after which live mode replays a spring effect, with the current knob values. nil = never.
    func loopLength(in values: [String: Any]) -> Double? {
        if let periods = loopPeriods { return periods * value("period", in: values) }
        return loop
    }
}

enum EffectCatalog {
    static func def(named name: String) -> EffectDef? {
        all.first { $0.name == name }
    }

    // MARK: Factory

    /// Builds the view for `name`. With a `t` it draws that one moment (the caller drives the clock, e.g. from a
    /// TimelineView, or freezes it); with t == nil the view animates itself from when it appears.
    /// Knobs are live for every effect.
    static func makeView(name: String, t: Double?, knobs: [String: Any]) -> AnyView {
        guard let effect = Self.def(named: name) else { return AnyView(Color.black) }
        if let t { return frame(effect, t: t, knobs: knobs) }
        return AnyView(LiveEffectView(def: effect, knobs: knobs))
    }

    /// One frame of an effect at time `t` seconds.
    static func frame(_ def: EffectDef, t: Double, knobs: [String: Any]) -> AnyView {
        switch def.engine {
        case .shader:
            return AnyView(ShaderEffectView(def: def, t: t, knobs: knobs))
        case .spring:
            var tt = t
            if let loop = def.loopLength(in: knobs), loop > 0 { tt = t.truncatingRemainder(dividingBy: loop) }
            return springFrame(def, t: max(tt, 0), knobs: knobs)
        }
    }

    /// Spring effects: the view built with the live knob values, drawn at `t`. Every call labels each parameter of
    /// the generated `init(t:...)` (PressView.swift etc.); counterroll is hand-written with the same shape.
    private static func springFrame(_ def: EffectDef, t: Double, knobs k: [String: Any]) -> AnyView {
        switch def.name {
        case "press":
            return AnyView(PressView(
                t: t,
                color: def.rgb("color", in: k),
                radius: def.value("radius", in: k),
                pressDuration: def.value("pressDuration", in: k),
                pressedScale: def.value("pressedScale", in: k),
                downStiffness: def.value("downStiffness", in: k),
                downDamping: def.value("downDamping", in: k),
                upStiffness: def.value("upStiffness", in: k),
                upDamping: def.value("upDamping", in: k)))
        case "togglespring":
            return AnyView(ToggleSpringView(
                t: t,
                offColor: def.rgb("offColor", in: k),
                onColor: def.rgb("onColor", in: k),
                width: def.value("width", in: k),
                height: def.value("height", in: k),
                moveStiffness: def.value("moveStiffness", in: k),
                moveDamping: def.value("moveDamping", in: k)))
        case "sliderrubber":
            return AnyView(SliderRubberView(
                t: t,
                stiffness: def.value("stiffness", in: k),
                dampingRatio: def.value("dampingRatio", in: k),
                from: def.value("from", in: k),
                to: def.value("to", in: k),
                thumbColor: def.rgb("thumbColor", in: k),
                fillColor: def.rgb("fillColor", in: k)))
        case "shimmerloader":
            return AnyView(ShimmerLoaderView(
                t: t,
                period: def.value("period", in: k),
                baseColor: def.rgb("baseColor", in: k),
                highlightColor: def.rgb("highlightColor", in: k),
                angle: def.value("angle", in: k)))
        case "counterroll":
            return AnyView(CounterRollView(
                t: t,
                from: def.value("from", in: k),
                to: def.value("to", in: k),
                stiffness: def.value("stiffness", in: k),
                dampingRatio: def.value("dampingRatio", in: k),
                stagger: def.value("stagger", in: k)))
        default: return AnyView(Color.black)
        }
    }

    // MARK: The twenty effects

    static let all: [EffectDef] = [
        EffectDef(name: "aurora", title: "Aurora", kind: .background,
                  blurb: "A soft band of light drifting across the screen.",
                  knobs: [
                      .c("c0", "#2BD9FF"),
                      .c("c1", "#7C4DFF"),
                      .c("c2", "#FF4FD8"),
                      .f("amplitude", 0.25, 0.0, 0.6),
                      .f("speed", 1.0, 0.0, 3.0),
                      .f("blend", 1.0, 0.0, 1.0),
                  ]),
        EffectDef(name: "beams", title: "Beams", kind: .background,
                  blurb: "Shafts of light fanning out from a point.",
                  knobs: [
                      .f("count", 6.0, 1.0, 16.0),
                      .f("cx", 0.5, 0.0, 1.0),
                      .f("cy", 0.2, 0.0, 1.0),
                      .c("color", "#84C7FF"),
                      .f("glow", 0.55, 0.0, 1.5),
                      .f("speed", 1.0, 0.0, 3.0),
                  ]),
        EffectDef(name: "dotgrid", title: "Dot Grid", kind: .background,
                  blurb: "A grid of dots that swell near a moving point.",
                  knobs: [
                      .f("px", 0.5, 0.0, 1.0),
                      .f("py", 0.5, 0.0, 1.0),
                      .f("spacing", 28.0, 8.0, 64.0),
                      .c("dotColor", "#8DCFFF"),
                      .c("baseColor", "#080D18"),
                      .f("reach", 0.25, 0.05, 1.0),
                      .f("speed", 1.0, 0.0, 3.0),
                  ]),
        EffectDef(name: "grainient", title: "Grainient", kind: .background,
                  blurb: "A three-colour gradient with film grain.",
                  displayScale: true,
                  knobs: [
                      .c("c0", "#F49B82"),
                      .c("c1", "#6855C9"),
                      .c("c2", "#66C6B1"),
                      .f("grain", 0.28, 0.0, 1.0),
                      .f("speed", 1.0, 0.0, 3.0),
                  ]),
        EffectDef(name: "orb", title: "Orb", kind: .background,
                  blurb: "A glowing sphere with a bright rim.",
                  knobs: [
                      .f("radius", 0.3, 0.1, 0.5),
                      .c("coreColor", "#5943CF"),
                      .c("rimColor", "#79DEFF"),
                      .f("glow", 0.6, 0.0, 1.5),
                      .f("speed", 1.0, 0.0, 3.0),
                  ]),
        EffectDef(name: "plasma", title: "Plasma", kind: .background,
                  blurb: "Slow, swirling two-colour plasma with a hue shift.",
                  knobs: [
                      .c("c0", "#35206B"),
                      .c("c1", "#F28957"),
                      .f("hue", 0.0, 0.0, 1.0),
                      .f("scale", 2.5, 0.5, 6.0),
                      .f("speed", 1.0, 0.0, 3.0),
                  ]),
        EffectDef(name: "ripples", title: "Ripples", kind: .background,
                  blurb: "Rings spreading out from a point.",
                  knobs: [
                      .f("px", 0.5, 0.0, 1.0),
                      .f("py", 0.6, 0.0, 1.0),
                      .c("color", "#67CFFF"),
                      .f("speed", 1.0, 0.0, 3.0),
                      .f("frequency", 18.0, 4.0, 40.0),
                      .f("decay", 2.5, 0.0, 8.0),
                  ]),
        EffectDef(name: "silk", title: "Silk", kind: .background,
                  blurb: "Folded fabric that shifts between two colours.",
                  knobs: [
                      .c("colorA", "#29245C"),
                      .c("colorB", "#DFA3C8"),
                      .f("scale", 3.0, 0.5, 8.0),
                      .f("contrast", 1.15, 0.0, 2.5),
                      .f("speed", 1.0, 0.0, 3.0),
                  ]),
        EffectDef(name: "voronoi", title: "Voronoi", kind: .background,
                  blurb: "Drifting cells with glowing edges.",
                  knobs: [
                      .f("scale", 6.0, 2.0, 16.0),
                      .c("c0", "#163A5F"),
                      .c("c1", "#6755AC"),
                      .c("edgeColor", "#6AE4FF"),
                      .f("glow", 0.6, 0.0, 1.5),
                      .f("speed", 0.35, 0.0, 3.0),
                  ]),
        EffectDef(name: "prism", title: "Prism", kind: .background,
                  blurb: "Bands of colour split like light through glass.",
                  knobs: [
                      .c("c0", "#FF5E5E"),
                      .c("c1", "#5EFF8A"),
                      .c("c2", "#5E8AFF"),
                      .f("spread", 0.35, 0.0, 1.0),
                      .f("bands", 4.0, 1.0, 8.0),
                      .f("speed", 1.0, 0.0, 3.0),
                  ]),
        EffectDef(name: "lightning", title: "Lightning", kind: .background,
                  blurb: "Forked bolts that flash on a timer.",
                  knobs: [
                      .c("color", "#BFD8FF"),
                      .f("glow", 0.6, 0.0, 1.5),
                      .f("period", 1.6, 0.5, 5.0),
                      .f("jitter", 0.5, 0.0, 1.0),
                      .f("speed", 1.0, 0.0, 3.0),
                  ]),
        EffectDef(name: "holo", title: "Holo", kind: .surface,
                  blurb: "A holographic foil that shifts with tilt.",
                  knobs: [
                      .f("tiltX", 0.2, -1.0, 1.0),
                      .f("tiltY", -0.1, -1.0, 1.0),
                      .f("hue", 0.0, 0.0, 1.0),
                      .f("stripes", 60.0, 10.0, 120.0),
                      .f("shine", 0.7, 0.0, 1.5),
                      .f("speed", 1.0, 0.0, 3.0),
                  ]),
        EffectDef(name: "metallic", title: "Metallic", kind: .surface,
                  blurb: "Brushed metal with a highlight that follows tilt.",
                  knobs: [
                      .f("tiltX", 0.3, -1.0, 1.0),
                      .f("tiltY", -0.2, -1.0, 1.0),
                      .c("baseColor", "#8A8F9A"),
                      .c("highlightColor", "#F4F7FF"),
                      .f("brushStrength", 0.6, 0.0, 1.5),
                      .f("speed", 1.0, 0.0, 3.0),
                  ]),
        EffectDef(name: "glassglow", title: "Glass Glow", kind: .surface,
                  blurb: "A glass card with a glow that follows the pointer.",
                  knobs: [
                      .f("px", 0.5, 0.0, 1.0),
                      .f("py", 0.55, 0.0, 1.0),
                      .c("glowColor", "#7FB4FF"),
                      .f("glowRadius", 160.0, 40.0, 300.0),
                      .f("cornerRadius", 24.0, 0.0, 60.0),
                      .f("speed", 1.0, 0.0, 3.0),
                  ]),
        EffectDef(name: "halftone", title: "Halftone", kind: .surface,
                  blurb: "Print-style dots that grow and shrink.",
                  knobs: [
                      .c("ink", "#F4EBDD"),
                      .c("paper", "#15171F"),
                      .f("cellSize", 14.0, 6.0, 40.0),
                      .f("speed", 1.0, 0.0, 3.0),
                      .f("contrast", 1.4, 0.5, 3.0),
                  ]),
        EffectDef(name: "press", title: "Press", kind: .micro,
                  blurb: "A card that dips on press and springs back.",
                  engine: .spring, loop: 2.5,
                  knobs: [
                      .c("color", "#7C4DFF"),
                      .f("radius", 28.0, 0.0, 80.0),
                      .f("pressDuration", 0.25, 0.0, 2.0),
                      .f("pressedScale", 0.92, 0.5, 1.0),
                      .f("downStiffness", 600.0, 1.0, 2000.0),
                      .f("downDamping", 0.9, 0.0, 2.0),
                      .f("upStiffness", 220.0, 1.0, 2000.0),
                      .f("upDamping", 0.55, 0.0, 2.0),
                  ]),
        EffectDef(name: "togglespring", title: "Toggle Spring", kind: .micro,
                  blurb: "A pill toggle whose knob slides with a spring.",
                  engine: .spring, loop: 2.5,
                  knobs: [
                      .c("offColor", "#3A3A44"),
                      .c("onColor", "#34C759"),
                      .f("width", 120.0, 40.0, 300.0),
                      .f("height", 64.0, 20.0, 120.0),
                      .f("moveStiffness", 380.0, 1.0, 2000.0),
                      .f("moveDamping", 0.62, 0.0, 2.0),
                  ]),
        EffectDef(name: "sliderrubber", title: "Slider Rubber", kind: .micro,
                  blurb: "A slider thumb that stretches like rubber as it moves.",
                  engine: .spring, loop: 2.5,
                  knobs: [
                      .f("stiffness", 170.0, 1.0, 2000.0),
                      .f("dampingRatio", 0.5, 0.0, 2.0),
                      .f("from", 0.2, 0.0, 1.0),
                      .f("to", 0.8, 0.0, 1.0),
                      .c("thumbColor", "#FFFFFF"),
                      .c("fillColor", "#7C4DFF"),
                  ]),
        EffectDef(name: "shimmerloader", title: "Shimmer Loader", kind: .micro,
                  blurb: "Skeleton bars with a highlight sweeping across.",
                  engine: .spring, loopPeriods: 2,
                  knobs: [
                      .f("period", 1.4, 0.2, 10.0),
                      .c("baseColor", "#2A2A33"),
                      .c("highlightColor", "#6A6A7A"),
                      .f("angle", 20.0, -80.0, 80.0),
                  ]),
        EffectDef(name: "counterroll", title: "Counter Roll", kind: .micro,
                  blurb: "An odometer whose digits roll into place.",
                  engine: .spring, loop: 3.5,
                  knobs: [
                      .f("from", 128.0, 0.0, 999.0),
                      .f("to", 347.0, 0.0, 999.0),
                      .f("stiffness", 120.0, 1.0, 2000.0),
                      .f("dampingRatio", 0.8, 0.0, 2.0),
                      .f("stagger", 0.06, 0.0, 1.0),
                  ]),
    ]
}

/// A shader effect: Metal `.colorEffect` on a black rectangle, arguments in the .metal signature order
/// (size, t, [displayScale], knobs in catalog order). Built by name so the catalog is the single list.
struct ShaderEffectView: View {
    let def: EffectDef
    let t: Double
    let knobs: [String: Any]
    @Environment(\.displayScale) private var displayScale

    var body: some View {
        GeometryReader { geo in
            Rectangle().fill(.black)
                .colorEffect(Shader(function: ShaderFunction(library: ShaderLibrary.default, name: def.name),
                                    arguments: arguments(size: geo.size)))
        }
        .background(Color.black)
    }

    private func arguments(size: CGSize) -> [Shader.Argument] {
        var args: [Shader.Argument] = [.float2(size), .float(Float(t))]
        if def.displayScale { args.append(.float(Float(displayScale))) }
        for k in def.knobs {
            switch k.type {
            case .float:
                args.append(.float(Float(def.float(k, in: knobs))))
            case .color:
                let c = Theme.rgb(hex: def.hex(k, in: knobs))
                args.append(.float3(c.x, c.y, c.z))
            }
        }
        return args
    }
}

/// An effect that animates itself from the moment it appears (makeView with t == nil).
struct LiveEffectView: View {
    let def: EffectDef
    let knobs: [String: Any]
    @State private var start = Date()

    var body: some View {
        TimelineView(.animation) { context in
            EffectCatalog.frame(def, t: context.date.timeIntervalSince(start), knobs: knobs)
        }
    }
}
