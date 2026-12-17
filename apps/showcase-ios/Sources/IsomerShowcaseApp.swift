import SwiftUI

/// Test-mode contract (all via `SIMCTL_CHILD_` env):
///   ISOMER_EFFECT  which effect to show; absent means the showcase home ("gate" is the Phase 0 gate shader)
///   ISOMER_T       frozen time in seconds (default 1.05); when absent in a real app, TimelineView drives t
///   ISOMER_KNOBS   JSON object of knob overrides
@main
struct IsomerShowcaseApp: App {
    var body: some Scene {
        WindowGroup { Router() }
    }
}

struct TestMode {
    static let env = ProcessInfo.processInfo.environment
    static var effect: String { env["ISOMER_EFFECT"] ?? "home" }
    static var t: Float { Float(env["ISOMER_T"] ?? "") ?? 1.05 }
    /// Same time, parsed straight to Double so springs and layout never see a Float round trip.
    static var tDouble: Double { Double(env["ISOMER_T"] ?? "") ?? 1.05 }
    static let knobs: [String: Any] = {
        guard let s = env["ISOMER_KNOBS"], let d = s.data(using: .utf8),
              let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return [:] }
        return o
    }()
    static func f(_ k: String, _ d: Float) -> Float {
        if let v = knobs[k] as? Double { return Float(v) }
        if let v = knobs[k] as? Int { return Float(v) }
        return d
    }
    /// Knob read as Double directly (no Float widening); use for anything that feeds a spring or layout.
    static func d(_ k: String, _ d: Double) -> Double {
        if let v = knobs[k] as? Double { return v }
        if let v = knobs[k] as? Int { return Double(v) }
        return d
    }
    static func hex(_ k: String, _ d: String) -> SIMD3<Float> {
        let s = (knobs[k] as? String) ?? d
        let n = UInt32(s.dropFirst(), radix: 16) ?? 0
        return SIMD3(Float((n >> 16) & 255) / 255, Float((n >> 8) & 255) / 255, Float(n & 255) / 255)
    }
}

struct Router: View {
    var body: some View {
        switch TestMode.effect {
        case "aurora": AuroraView(t: TestMode.t)
        case "ember": EmberView(t: TestMode.t)
        case "komorebi": KomorebiView(t: TestMode.t)
        case "glasscast": GlasscastView(t: TestMode.t)
        case "oxide": OxideView(t: TestMode.t)
        case "rainpane": RainpaneView(t: TestMode.t)
        case "strata": StrataView(t: TestMode.t)
        case "localsky": LocalSkyView(t: TestMode.t)
        case "guilloche": GuillocheView(t: TestMode.t)
        case "waxseal": WaxsealView(t: TestMode.t)
        case "bearing": BearingView(t: TestMode.t)
        case "newton": NewtonView(t: TestMode.t)
        case "eulercoin": EulercoinView(t: TestMode.t)
        case "gilt": GiltView(t: TestMode.t)
        case "lathe": LatheView(t: TestMode.t)
        case "letterpress": LetterpressView(t: TestMode.t)
        case "wetink": WetinkView(t: TestMode.t)
        case "filament": FilamentView(t: TestMode.t)
        case "lightleak": LightleakView(t: TestMode.t)
        case "taffy": TaffyView(t: TestMode.t)
        case "orbit": OrbitView(t: TestMode.t)
        case "rubber": RubberView(t: TestMode.t)
        case "tick": TickView(t: TestMode.t)
        case "swing": SwingView()
        case "carbon": CarbonView(t: TestMode.t)
        case "origami": OrigamiView(t: TestMode.t)
        case "glitter": GlitterView(t: TestMode.t)
        case "fireflies": FirefliesView(t: TestMode.t)
        case "snowfall": SnowfallView(t: TestMode.t)
        case "contour": ContourView(t: TestMode.t)
        case "obsidian": ObsidianView(t: TestMode.t)
        case "washi": WashiView(t: TestMode.t)
        case "bulbs": BulbsView(t: TestMode.t).accessibilityLabel("NOW SHOWING")
        case "sandscript": SandscriptView(t: TestMode.t).accessibilityLabel("Wish you were here")
        case "vapour": VapourView(t: TestMode.t).accessibilityLabel("Smoked oolong")
        case "typewriter": TypewriterView(t: TestMode.t).accessibilityLabel("Dear June,")
        case "embroidery": EmbroideryView(t: TestMode.t).accessibilityLabel("Hand finished")
        case "watercolour": WatercolourView(t: TestMode.t).accessibilityLabel("Spring notes")
        case "ruler": RulerView(t: TestMode.t)
        case "engrave": EngraveView(t: TestMode.t)
        case "marble": MarbleView(t: TestMode.t)
        case "dunes": DunesView(t: TestMode.t)
        case "thunderhead": ThunderheadView(t: TestMode.t)
        case "lens": LensView(t: TestMode.t)
        case "paperfall": PaperfallView(t: TestMode.t)
        case "beacon": BeaconView(t: TestMode.t)
        case "shimmer": ShimmerView(t: TestMode.t)
        case "foil": FoilView(t: TestMode.t)
        case "stencil": StencilView(t: TestMode.t)
        case "lacquer": LacquerView(t: TestMode.t)
        case "matchstrike": MatchstrikeView(t: TestMode.t)
        case "leather": LeatherView(t: TestMode.t)
        case "crackle": CrackleView(t: TestMode.t)
        case "breath": BreathView(t: TestMode.t)
        case "terrazzo": TerrazzoView(t: TestMode.t)
        case "chalk": ChalkView(t: TestMode.t)
        case "smoke": SmokeView(t: TestMode.t)
        case "compass": CompassView(t: TestMode.t)
        case "inkdrop": InkdropView(t: TestMode.t)
        case "nightwater": NightwaterView(t: TestMode.t)
        case "stormglass": StormglassView(t: TestMode.t)
        case "parallax": ParallaxView(t: TestMode.t)
        case "embers": EmbersView(t: TestMode.t)
        case "mercury": MercuryView(t: TestMode.t)
        case "lantern": LanternView(t: TestMode.t)
        case "level": LevelView(t: TestMode.t)
        case "tideline": TidelineView(t: TestMode.t)
        case "frost": FrostView(t: TestMode.t)
        case "velvet": VelvetView(t: TestMode.t)
        case "press": PressView()
        case "togglespring": ToggleSpringView()
        case "sliderrubber": SliderRubberView()
        case "shimmerloader": ShimmerLoaderView()
        case "halftone": HalftoneView(t: TestMode.t)
        case "counterroll": CounterRollView()
        case "metallic": MetallicView(t: TestMode.t)
        case "glassglow": GlassGlowView(t: TestMode.t)
        case "holo": HoloView(t: TestMode.t)
        case "beams": BeamsView(t: TestMode.t)
        case "plasma": PlasmaView(t: TestMode.t)
        case "grainient": GrainientView(t: TestMode.t)
        case "silk": SilkView(t: TestMode.t)
        case "orb": OrbView(t: TestMode.t)
        case "native-hapticspring": NativeHapticSpringView()
        case "native-tiltcard": NativeTiltCardView()
        case "native-liquidglass": NativeLiquidGlassView()
        case "native-island": NativeIslandView()
        case "voronoi": VoronoiView(t: TestMode.t)
        case "dotgrid": DotgridView(t: TestMode.t)
        case "ripples": RipplesView(t: TestMode.t)
        case "prism": PrismView(t: TestMode.t)
        case "lightning": LightningView(t: TestMode.t)
        case "shallows": ShallowsView(t: TestMode.t)
        case "gate": GateView()
        default: ShowcaseHome()
        }
    }
}

struct GateView: View {
    var body: some View {
        GeometryReader { geo in
            Rectangle().fill(.black)
                .colorEffect(ShaderLibrary.gate(.float2(geo.size), .float(TestMode.t)))
        }
        .ignoresSafeArea()
    }
}
