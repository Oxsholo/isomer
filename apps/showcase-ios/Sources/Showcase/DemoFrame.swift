import SwiftUI

/// App-wide clock switches. `ISOMER_T` (the test-mode time) freezes every card and the detail stage at that moment,
/// so a home screenshot is the same frame every run. The test-mode contract itself is unchanged.
enum Showcase {
    static let frozen: Double? = TestMode.env["ISOMER_T"] != nil ? TestMode.tDouble : nil
}

/// Everything a demo draws from, for one moment. Cards build it from a looping clock (`ambient`); the detail view
/// builds it from touches, the tilt and its own clock (LiveModel).
struct DemoFrame {
    let effect: CatalogEffect
    /// The effect clock, seconds.
    var t: Float
    /// Knobs plus this frame's live inputs.
    var k: KnobReader
    /// Keeps the content clear of the bars and the panel. The effect layer ignores it and runs full-bleed.
    var insets = EdgeInsets(top: 12, leading: 0, bottom: 12, trailing: 0)
    var live = false
    /// Oxide and Shallows lean their card with the inputs while a finger (or a card's sway) drives them. On a phone
    /// the screen is already turning in the hand, so the card does not lean on top of the tilt.
    var lean = true
    var rows: [BearingRow] = BearingRow.initial
    var lock: LockState = .idle
    /// Local Sky: the hour the sky is drawing, and the hour the scrubber sits at (the sky follows it on a spring).
    var hour: Double = 18.6
    var hourTarget: Double = 18.6
    var now = Date()
    /// Bumped by every replay on the detail page; demos that keep their own one-shot state watch it.
    var replays = 0
    var actions = DemoActions()

    var accent: Color { k.color("accent") }
}

struct BearingRow {
    var on: Bool
    var t: Float

    /// Wi-Fi on, haptics off, night shift on, all settled.
    static let initial = [BearingRow(on: true, t: 3), BearingRow(on: false, t: 3), BearingRow(on: true, t: 3)]
}

/// Newton's lock button: what the label says and how far the ring has filled.
enum LockState: Equatable {
    case idle
    case pressing(Double)
    case armed
    case open
}

struct DemoActions {
    var replay: () -> Void = {}
    var toggleRow: (Int) -> Void = { _ in }
    /// Local Sky's scrubber writes the `hour` knob; nil on cards.
    var setHour: ((Double) -> Void)?
    /// A demo's pause (Orb's Stop listening) holds the stage clock; nil on cards, where the demo keeps its own.
    var hold: ((Bool) -> Void)?
}

extension DemoFrame {
    /// A card's frame at `clock` seconds: inputs at rest (tilt effects sway slowly around it), one-shots replayed
    /// on a loop, Local Sky sweeping through dusk. `still` (reduced motion) is the poster moment, nothing moving.
    static func ambient(_ e: CatalogEffect, clock: Double, values: KnobValues, still: Bool = false) -> DemoFrame {
        let c = max(0, clock)
        var f = DemoFrame(effect: e, t: Float(c), k: KnobReader(effect: e, values: values))
        if let rig = InputRig.of(e.name) {
            var p = rig.rest
            var inputs: [String: Float] = [:]
            if let attract = rig.attract, !still {
                // The demo's own attract motion, straight from the clock; cards skip the follow spring.
                p = attract.at(c)
                if let name = rig.moveT, let since = attract.since { inputs[name] = Float(since(c)) }
            } else if !still && rig.sway > 0 {
                // Two slow, unrelated cycles (14 s and 19 s), so the sway never reads as a loop.
                p += rig.sway * SIMD2<Float>(Float(sin(2 * .pi * c / 14)), Float(sin(2 * .pi * c / 19 + 1)))
            }
            f.k = f.k.with(rig.values(p).merging(inputs) { a, _ in a })
        }
        if TrailRig.has(e.name) {
            f.k.trail = TrailRig.attract(e.name, clock: c, still: still, f.k)
        }
        switch e.name {
        case "waxseal", "eulercoin":
            let settled = OneShot.settled(e.name, f.k)
            f.t = Float(still ? settled : c.truncatingRemainder(dividingBy: settled + 1.6))
        case "wetink":
            let settled = OneShot.settled(e.name, f.k)
            let loop = c.truncatingRemainder(dividingBy: OneShot.inkLead + settled + 1.6)
            f.t = Float(still ? settled : min(max(loop - OneShot.inkLead, 0), settled))
        case "bearing":
            // The first row flips every 3.4 s; the others sit settled.
            let cycle = 3.4
            let n = Int((c / cycle).rounded(.down))
            let rowT = still ? 3 : c - Double(n) * cycle
            f.rows[0] = BearingRow(on: still || n % 2 == 0, t: Float(rowT))
            f.t = Float(rowT)
        case "newton":
            f = newtonLoop(f, clock: c, still: still)
        case "localsky":
            f.hour = still ? 18.6 : 17.2 + 1.8 * (0.5 - 0.5 * cos(2 * .pi * c / 24))
            f.hourTarget = f.hour
            f.k = f.k.with(["hour": Float(f.hour)])
        default:
            break
        }
        return f
    }

    /// A press at the lock button held 2.2 s every 5 s, then released on the slow return spring.
    private static func newtonLoop(_ frame: DemoFrame, clock c: Double, still: Bool) -> DemoFrame {
        var f = frame
        let press = NewtonPress(f.k)
        let held = 2.2
        let tc = still ? 2 : c.truncatingRemainder(dividingBy: 5)
        let point: [String: Float] = ["px": 0.5, "py": 0.2]
        if still {
            f.t = 2
            f.k = f.k.with(point.merging(["pressure": 1]) { a, _ in a })
        } else if tc < held {
            f.t = Float(tc)
            f.k = f.k.with(point.merging(["pressure": 1]) { a, _ in a })
            f.lock = tc >= NewtonPress.hold ? .armed : .pressing(tc / NewtonPress.hold)
        } else {
            let tau = tc - held
            f.t = Float(held)
            f.k = f.k.with(point.merging(["pressure": Float(press.releasePressure(tau))]) { a, _ in a })
            f.lock = tau < 1.4 ? .open : .idle
        }
        return f
    }
}

/// One demo: the effect on the thing it is for, as effects/<name>/web/demo.js shows it.
struct DemoScene: View {
    let frame: DemoFrame

    var body: some View {
        switch frame.effect.name {
        case "ember": DuskDemo(f: frame)
        case "shallows": BookingDemo(f: frame)
        case "komorebi": JournalDemo(f: frame)
        case "rainpane": WeatherDemo(f: frame)
        case "localsky": AlarmDemo(f: frame)
        case "strata": TripsDemo(f: frame)
        case "newton": LockDemo(f: frame)
        case "glasscast": PricingDemo(f: frame)
        case "oxide": PassDemo(f: frame)
        case "guilloche": MemberCardDemo(f: frame)
        case "waxseal": ReceiptDemo(f: frame)
        case "bearing": SettingsDemo(f: frame)
        case "eulercoin": RewardDemo(f: frame)
        case "lathe": LatheDemo(f: frame)
        case "gilt": ShopSignDemo(f: frame)
        case "letterpress": InvitationDemo(f: frame)
        case "wetink": ThankYouDemo(f: frame)
        case "aurora": AuroraDemo(f: frame)
        case "tideline": TidelineDemo(f: frame)
        case "frost": FrostDemo(f: frame)
        case "stormglass": StormglassDemo(f: frame)
        case "beams": BeamsDemo(f: frame)
        case "ripples": RipplesDemo(f: frame)
        case "halftone": HalftoneDemo(f: frame)
        case "prism": PrismDemo(f: frame)
        case "nightwater": NightwaterDemo(f: frame)
        case "smoke": SmokeDemo(f: frame)
        case "orb": OrbDemo(f: frame)
        case "silk": SilkDemo(f: frame)
        case "velvet": VelvetDemo(f: frame)
        case "lantern": LanternDemo(f: frame)
        case "inkdrop": InkdropDemo(f: frame)
        case "filament": FilamentDemo(f: frame)
        case "mercury": MercuryDemo(f: frame)
        case "embers": EmbersDemo(f: frame)
        case "level": LevelDemo(f: frame)
        case "parallax": ParallaxDemo(f: frame)
        case "lacquer": LacquerDemo(f: frame)
        case "terrazzo": TerrazzoDemo(f: frame)
        case "grainient": GrainientDemo(f: frame)
        case "breath": BreathDemo(f: frame)
        case "crackle": CrackleDemo(f: frame)
        case "chalk": ChalkDemo(f: frame)
        case "leather": LeatherDemo(f: frame)
        case "dotgrid": DotgridDemo(f: frame)
        case "typewriter": LetterDemo(f: frame)
        case "embroidery": LinenDemo(f: frame)
        case "watercolour": DaybookDemo(f: frame)
        case "sandscript": PostcardDemo(f: frame)
        case "stencil": GigListingDemo(f: frame)
        case "vapour": TeaHeroDemo(f: frame)
        case "bulbs": MarqueeDemo(f: frame)
        case "engrave": DigitalKeyDemo(f: frame)
        case "fireflies": FirefliesDemo(f: frame)
        case "dunes": DunesDemo(f: frame)
        case "snowfall": SnowfallDemo(f: frame)
        case "thunderhead": ThunderheadDemo(f: frame)
        case "lightleak": LightleakDemo(f: frame)
        case "washi": WashiDemo(f: frame)
        case "obsidian": ObsidianDemo(f: frame)
        case "carbon": CarbonDemo(f: frame)
        case "origami": OrigamiDemo(f: frame)
        case "glitter": GlitterDemo(f: frame)
        case "contour": ContourDemo(f: frame)
        case "marble": MarbleDemo(f: frame)
        case "foil": FoilDemo(f: frame)
        case "rubber": RubberDemo(f: frame)
        case "paperfall": PaperfallDemo(f: frame)
        case "matchstrike": MatchstrikeDemo(f: frame)
        case "shimmer": ShimmerDemo(f: frame)
        case "compass": CompassDemo(f: frame)
        case "orbit": OrbitDemo(f: frame)
        case "tick": TickDemo(f: frame)
        case "ruler": RulerDemo(f: frame)
        case "lens": LensDemo(f: frame)
        case "beacon": BeaconDemo(f: frame)
        case "taffy": TaffyDemo(f: frame)
        case "swing": SwingDemo(f: frame)
        default: Theme.demo
        }
    }

    /// Whether the demo draws a pale page with these knobs, so the detail bar switches to dark controls over it.
    /// Each test is the one its demo (and demo.js) uses to pick the light variant.
    static func paper(_ name: String, _ k: KnobReader) -> Bool {
        func luma(_ c: SIMD3<Float>) -> Float { 0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z }
        func spread(_ c: SIMD3<Float>) -> Float { max(c.x, c.y, c.z) - min(c.x, c.y, c.z) }
        switch name {
        case "komorebi": return luma(k.c("paper")) > 0.5
        case "halftone": return luma(k.c("ink")) <= 0.65
        case "ripples", "dotgrid": return luma(k.c("accent")) < 0.4
        case "prism", "nightwater": return luma(k.c("accent")) < 0.25
        case "smoke": return luma(k.c("accent")) < 0.45
        case "aurora": return luma(k.c("accent")) < 0.43
        case "grainient": return luma(k.c("accent")) > 0.8
        case "breath": return luma(k.c("accent")) > 0.86
        case "velvet": return luma(k.c("accent")) > 0.5
        case "silk":
            let c = k.c("light")
            return c.z - c.x > 0.09
        case "beams":
            let c = k.c("accent")
            return c.z - c.x > 0.06 && luma(c) > 0.7
        case "frost":
            let c = k.c("accent")
            return spread(c) < 0.12 && (c.x + c.y + c.z) / 3 > 0.8
        case "stormglass":
            // The shader's own neutral-and-bright test.
            func smooth(_ a: Float, _ b: Float, _ x: Float) -> Float {
                let u = min(max((x - a) / (b - a), 0), 1)
                return u * u * (3 - 2 * u)
            }
            let c = k.c("accent")
            return (1 - smooth(0.025, 0.12, spread(c))) * smooth(0.7, 0.9, luma(c)) > 0.5
        case "shimmer":
            // demo.js's sm-light test: the block colour's mean channel over 0.65.
            let c = k.c("block")
            return (c.x + c.y + c.z) / 3 > 0.65
        case "compass": return luma(k.c("accent")) < 0.32
        case "contour": return luma(k.c("paper")) > 0.5
        default: return false
        }
    }

    /// The size each demo's content was laid out for. Cards draw it at this size and scale it to their width.
    static func nominal(_ name: String) -> CGSize {
        switch name {
        case "ember": return CGSize(width: 390, height: 520)
        case "oxide", "guilloche": return CGSize(width: 390, height: 400)
        case "bearing": return CGSize(width: 390, height: 440)
        case "lathe", "gilt": return CGSize(width: 390, height: 520)
        case "wetink": return CGSize(width: 390, height: 620)
        case "komorebi", "strata": return CGSize(width: 390, height: 600)
        case "glasscast": return CGSize(width: 390, height: 700)
        case "waxseal": return CGSize(width: 390, height: 740)
        case "filament": return CGSize(width: 390, height: 400)
        case "level": return CGSize(width: 390, height: 440)
        case "leather": return CGSize(width: 390, height: 420)
        case "mercury": return CGSize(width: 390, height: 500)
        case "lacquer": return CGSize(width: 390, height: 520)
        case "tideline": return CGSize(width: 390, height: 560)
        case "halftone": return CGSize(width: 390, height: 620)
        case "stormglass": return CGSize(width: 390, height: 640)
        case "chalk": return CGSize(width: 390, height: 600)
        case "frost", "inkdrop", "prism", "terrazzo", "breath", "dotgrid": return CGSize(width: 390, height: 700)
        case "parallax": return CGSize(width: 390, height: 720)
        case "grainient": return CGSize(width: 390, height: 760)
        case "typewriter", "embroidery", "watercolour", "sandscript": return CGSize(width: 390, height: 620)
        case "stencil": return CGSize(width: 390, height: 610)
        case "vapour", "bulbs": return CGSize(width: 390, height: 620)
        case "engrave": return CGSize(width: 390, height: 600)
        case "fireflies", "thunderhead": return CGSize(width: 390, height: 720)
        case "washi": return CGSize(width: 390, height: 620)
        case "carbon", "origami", "glitter": return CGSize(width: 390, height: 420)
        case "contour": return CGSize(width: 390, height: 700)
        case "obsidian": return CGSize(width: 390, height: 460)
        case "foil": return CGSize(width: 390, height: 520)
        case "marble": return CGSize(width: 390, height: 540)
        case "rubber": return CGSize(width: 390, height: 600)
        case "paperfall": return CGSize(width: 390, height: 700)
        case "matchstrike": return CGSize(width: 390, height: 720)
        case "shimmer": return CGSize(width: 390, height: 660)
        case "compass": return CGSize(width: 390, height: 640)
        case "tick": return CGSize(width: 390, height: 520)
        case "ruler": return CGSize(width: 390, height: 740)
        case "lens", "beacon": return CGSize(width: 390, height: 680)
        default: return CGSize(width: 390, height: 660)
        }
    }
}

/// A card's live window onto a demo: drawn at the demo's own size, scaled to fit, and only animating while on screen.
struct EffectPreview: View {
    let effect: CatalogEffect
    @State private var visible = false
    @State private var start = Date()
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let nominal = DemoScene.nominal(effect.name)
        GeometryReader { geo in
            let scale = geo.size.width / nominal.width
            TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: !visible || reduceMotion || Showcase.frozen != nil)) { context in
                let clock = Showcase.frozen ?? (reduceMotion ? effect.posterT : context.date.timeIntervalSince(start))
                DemoScene(frame: .ambient(effect, clock: clock, values: effect.defaults, still: reduceMotion))
                    .frame(width: nominal.width, height: nominal.height)
                    .scaleEffect(scale)
                    .frame(width: geo.size.width, height: geo.size.height)
            }
        }
        .aspectRatio(nominal.width / nominal.height, contentMode: .fit)
        .background(Theme.demo)
        .clipShape(RoundedRectangle(cornerRadius: Theme.Radius.card, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Theme.Radius.card, style: .continuous)
                .strokeBorder(Color.white.opacity(0.05), lineWidth: 1)
        )
        // A window, not a control: taps belong to the card's link.
        .allowsHitTesting(false)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(effect.title): \(effect.caption)")
        .onAppear { visible = true }
        .onDisappear { visible = false }
    }
}
