import SwiftUI

// Skies: full-bleed night and dusk backgrounds behind an app screen, each recreating effects/<name>/web/demo.js.
// Fireflies (a sleep app's wind-down) and Dunes (a desert hotel booking) move with the phone's tilt or a finger;
// Snowfall (a chalet booking) leans its wind with the finger's side of the screen or the sideways tilt; Thunderhead
// (a severe-storm alert) moves the storm's light with a finger and keeps it where the finger lifts; Light Leak (a
// photo app's Memories) runs on the clock, turning a page every nine seconds until the first tap of your own. The
// inputs reach the effects through their InputRigs (follow spring and the demo.js attract motion); these views draw
// the content over them. No text sits over moving light without a scrim or its own panel, as on the web. None of
// the web pages has a light variant, so the detail bar stays light over all five.

/// A fade from the top of the screen over `share` of its height (the web pages' `::before`), stops (opacity,
/// location) in one colour.
private func skiesTopFade(_ hex: UInt32, share: CGFloat, _ stops: [(Double, CGFloat)]) -> some View {
    GeometryReader { geo in
        LinearGradient(stops: stops.map { Gradient.Stop(color: Color(hex: hex, opacity: $0.0), location: $0.1) },
                       startPoint: .top, endPoint: .bottom)
            .frame(height: geo.size.height * share)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
    }
    .allowsHitTesting(false)
}

/// The page padding of the web demos: `max(edge, safe area)` top and bottom, `edge` at the sides.
private func skiesPadding(_ f: DemoFrame, _ edge: CGFloat) -> EdgeInsets {
    EdgeInsets(top: max(edge, f.insets.top), leading: edge, bottom: max(edge, f.insets.bottom), trailing: edge)
}

/// A round 40 point glass button in the top bar (`.ff-icon`, `.du-icon`, `.sn-icon`).
private struct SkiesIcon: View {
    let symbol: String
    var tint: Color
    var fill: Color

    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: 16, weight: .medium))
            .foregroundStyle(tint)
            .frame(width: 40, height: 40)
            .background(Circle().fill(fill))
            .overlay(Circle().strokeBorder(Color.white.opacity(0.08), lineWidth: 1))
            .contentShape(Circle())
    }
}

/// The dark panel the booking and the routine sit on (`.ff-sheet`, `.du-sheet`, `.sn-sheet`): radius 20, a faint
/// lit edge, a deep soft shadow. The web blurs what is behind it; here the panel is the same colour, unblurred.
private struct SkiesPanel: ViewModifier {
    let fill: Color
    let padding: EdgeInsets

    func body(content: Content) -> some View {
        content
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .fill(fill)
                    .shadow(color: .black.opacity(0.5), radius: 24, y: 24)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.06), lineWidth: 1)
            )
    }
}

/// A list dot in the effect's colour with its soft glow (`.ff-steps i`, `.du-list i`, `.sn-list i`).
private struct SkiesDot: View {
    let color: Color

    var body: some View {
        Circle()
            .fill(color)
            .frame(width: 6, height: 6)
            .shadow(color: color.opacity(0.65), radius: 5)
    }
}

/// The booking sheet Dunes and Snowfall share: the room, three inclusions, the price, the button and the note.
private struct SkiesBooking: View {
    let room: String
    let roomNote: String
    let items: [String]
    var showItems = true
    let price: String
    let priceNote: String
    let note: String
    let ink: UInt32
    let accent: Color
    let fill: Color
    let cta: String
    let ctaInk: Color
    var reserved = false
    var action: () -> Void = {}

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(room)
                    .font(cssFont(17, 600))
                    .tracking(-0.01 * 17)
                Spacer(minLength: 0)
                Text(roomNote)
                    .font(cssFont(13))
                    .foregroundStyle(Color(hex: ink, opacity: 0.55))
                    .lineLimit(1)
            }
            if showItems {
                VStack(alignment: .leading, spacing: 9) {
                    ForEach(items, id: \.self) { item in
                        HStack(spacing: 10) {
                            SkiesDot(color: accent)
                            Text(item)
                        }
                    }
                }
                .font(cssFont(14))
                .foregroundStyle(Color(hex: ink, opacity: 0.8))
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, 14)
                .overlay(alignment: .top) { Hairline(color: Color.white.opacity(0.075)) }
                .padding(.top, 14)
            }
            HStack(alignment: .firstTextBaseline) {
                Text(price)
                    .font(cssFont(26, 600))
                    .tracking(-0.02 * 26)
                Spacer(minLength: 8)
                Text(priceNote)
                    .font(cssFont(13))
                    .foregroundStyle(Color(hex: ink, opacity: 0.55))
                    .lineLimit(1)
                    .minimumScaleFactor(0.85)
            }
            .padding(.top, showItems ? 16 : 12)
            DemoButton(title: cta, font: cssFont(15.5, 620),
                       foreground: reserved ? Color(hex: ink) : ctaInk,
                       background: reserved ? Color.white.opacity(0.1) : accent,
                       height: 48, radius: 12,
                       stroke: reserved ? Color.white.opacity(0.12) : .clear,
                       action: action)
                .shadow(color: accent.opacity(reserved ? 0 : 0.35), radius: 14, y: 10)
                .padding(.top, 14)
            Text(note)
                .font(cssFont(12.5))
                .foregroundStyle(Color(hex: ink, opacity: 0.5))
                .frame(maxWidth: .infinity)
                .multilineTextAlignment(.center)
                .padding(.top, 10)
        }
        .foregroundStyle(Color(hex: ink))
        .modifier(SkiesPanel(fill: fill, padding: EdgeInsets(top: 20, leading: 20, bottom: 18, trailing: 20)))
    }
}

// MARK: - Fireflies

/// Fireflies: "Wind down", a sleep app at bedtime (effects/fireflies/web/demo.js). The title sits high in the dusk
/// sky where no firefly flies; tonight's length and the Begin button sit on a dark panel over the grass. The
/// phone's tilt (or a finger) shifts the meadow's layers; until the first real input the view drifts to and fro.
/// The length chips set the length on the button, Begin toggles to Pause and back, the moon toggles Do not disturb.
struct FirefliesDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var minutes = 25
    @State private var running = false
    @State private var quiet = true

    private let ink = Color(hex: 0xF1F0E8)

    /// The web starts its clock at the poster second, so the first frame is the one reduced motion shows.
    /// Screenshots and reduced motion already sit at the frame they mean.
    private var meadowT: Float {
        if Showcase.frozen != nil || reduceMotion { return f.t }
        return f.t + 6
    }

    var body: some View {
        let accent = f.k.color("firefly")
        ZStack {
            EffectLayer(f: DemoFrame(effect: f.effect, t: meadowT, k: f.k),
                        extra: reduceMotion ? ["tiltX": 0, "tiltY": 0] : [:])
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Fireflies over a meadow at dusk")
            skiesTopFade(0x03050E, share: 0.42, [(0.5, 0), (0.2, 0.6), (0, 1)])
            GeometryReader { geo in
                let pad = skiesPadding(f, 20)
                // .ff-steps hide under 700 px of viewport height; measured here inside the bars.
                let room = geo.size.height - pad.top - pad.bottom
                VStack(alignment: .leading, spacing: 0) {
                    bar(accent)
                    head(accent, steps: room > 660)
                        .padding(.top, min(max(22, geo.size.height * 0.06), 64))
                    Spacer(minLength: 24)
                    sheet(accent)
                }
                .foregroundStyle(ink)
                .padding(pad)
                .frame(width: geo.size.width, height: geo.size.height, alignment: .top)
            }
        }
    }

    private func bar(_ accent: Color) -> some View {
        HStack(spacing: 12) {
            Text("Tuesday \u{00B7} lights out 22:45")
                .font(cssFont(13, 520))
                .foregroundStyle(Color(hex: 0xF1F0E8, opacity: 0.66))
            Spacer(minLength: 0)
            Button { quiet.toggle() } label: {
                SkiesIcon(symbol: "moon", tint: quiet ? accent : ink, fill: Color(hex: 0x080C1A, opacity: 0.42))
            }
            .buttonStyle(PressStyle())
            .accessibilityLabel("Do not disturb")
            .accessibilityValue(quiet ? "On" : "Off")
            .accessibilityAddTraits(.isToggle)
        }
    }

    private func head(_ accent: Color, steps: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Tonight")
                .font(cssFont(14, 500))
                .foregroundStyle(Color(hex: 0xF1F0E8, opacity: 0.6))
                .padding(.bottom, 10)
            Text("Wind down")
                .font(Theme.Fonts.display(44))
                .tracking(-0.04 * 44)
            Text("A meadow at dusk. Breathe slower than the fireflies blink.")
                .font(cssFont(15))
                .lineSpacing(15 * 0.6)
                .foregroundStyle(Color(hex: 0xF1F0E8, opacity: 0.74))
                .frame(maxWidth: 260, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 14)
            if steps {
                VStack(alignment: .leading, spacing: 10) {
                    step("Screen dims to warm light", "now", accent)
                    step("4-7-8 breathing, four rounds", "2 min", accent)
                    step("Crickets and a far stream", "until asleep", accent)
                }
                .font(cssFont(14))
                .foregroundStyle(Color(hex: 0xF1F0E8, opacity: 0.82))
                .padding(.top, 16)
                .frame(maxWidth: 330, alignment: .leading)
                .overlay(alignment: .top) { Hairline(color: Color.white.opacity(0.075)) }
                .padding(.top, 22)
                .accessibilityElement(children: .contain)
                .accessibilityLabel("Tonight's routine")
            }
        }
        .frame(maxWidth: 560, alignment: .leading)
    }

    private func step(_ text: String, _ when: String, _ accent: Color) -> some View {
        HStack(spacing: 10) {
            SkiesDot(color: accent)
            Text(text)
            Spacer(minLength: 0)
            Text(when)
                .font(cssFont(13))
                .foregroundStyle(Color(hex: 0xF1F0E8, opacity: 0.5))
        }
    }

    /// The start panel: three length chips, Begin (or Pause) with the length, and the note.
    private func sheet(_ accent: Color) -> some View {
        VStack(spacing: 0) {
            HStack(spacing: 6) {
                ForEach([15, 25, 45], id: \.self) { m in
                    Button { minutes = m } label: {
                        Text("\(m) min")
                            .font(cssFont(13.5, 560))
                            .foregroundStyle(minutes == m ? ink : Color(hex: 0xF1F0E8, opacity: 0.66))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 8)
                            .background(
                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                    .fill(Color.white.opacity(minutes == m ? 0.1 : 0))
                            )
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(minutes == m ? AccessibilityTraits.isSelected : AccessibilityTraits())
                }
            }
            .padding(4)
            .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.white.opacity(0.05)))
            .padding(.bottom, 12)
            DemoButton(title: "\(running ? "Pause" : "Begin") \u{00B7} \(minutes) min",
                       systemImage: running ? "pause.fill" : "play.fill", font: cssFont(15.5, 620),
                       foreground: Color(hex: 0x10140A), background: accent, height: 48, radius: 12) {
                running.toggle()
            }
            .shadow(color: accent.opacity(0.35), radius: 14, y: 10)
            Text("Sounds fade out on their own")
                .font(cssFont(12.5))
                .foregroundStyle(Color(hex: 0xF1F0E8, opacity: 0.5))
                .multilineTextAlignment(.center)
                .padding(.top, 10)
                .padding(.bottom, 2)
        }
        .modifier(SkiesPanel(fill: Color(hex: 0x060810, opacity: 0.7),
                             padding: EdgeInsets(top: 12, leading: 12, bottom: 12, trailing: 12)))
    }
}

extension FirefliesDemo {
    /// The web demo's attract: the view drifts across and back (fourteen seconds a cycle) and a little up and down
    /// (nine), eased in from rest over two seconds.
    static func attract(_ t: Double) -> SIMD2<Float> {
        let s = max(0, t)
        let ease = min(1, s / 2)
        let grow = ease * ease * (3 - 2 * ease)
        let x = 0.7 * sin(s * Double.pi * 2 / 14) * grow
        let y = 0.25 * sin(s * Double.pi * 2 / 9) * grow
        return SIMD2<Float>(Float(x), Float(y))
    }
}

// MARK: - Dunes

/// Dunes: "Three nights in Merzouga", a desert hotel booking (effects/dunes/web/demo.js). The title sits in the dark
/// dusk sky and the booking sits on its own dark panel over the sand. The phone's tilt (or a finger) swings the low
/// sun; until the first real input it swings across and back on its own. Nothing on the page navigates.
struct DunesDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var saved = false
    @State private var reserved = false

    private let ink = Color(hex: 0xF6EFE6)

    var body: some View {
        let sun = f.k.color("sun")
        ZStack {
            EffectLayer(f: f, extra: reduceMotion ? ["tiltX": 0, "tiltY": 0] : [:])
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Sand dunes at dusk")
            // Keeps the sky behind the title dark when the sun swings the warm band up.
            skiesTopFade(0x040610, share: 0.46, [(0.55, 0), (0.3, 0.55), (0, 1)])
            GeometryReader { geo in
                VStack(alignment: .leading, spacing: 0) {
                    bar(sun)
                    head.padding(.top, min(max(18, geo.size.height * 0.04), 40))
                    Spacer(minLength: 24)
                    SkiesBooking(room: "Dune suite", roomNote: "Private terrace",
                                 items: ["Dinner under the stars, each night",
                                         "Camel trek to the high dune at sunrise",
                                         "Transfer from Rissani included"],
                                 price: "\u{20AC}645", priceNote: "\u{20AC}215 a night \u{00B7} taxes included",
                                 note: "Free cancellation until 5 March", ink: 0xF6EFE6, accent: sun,
                                 fill: Color(hex: 0x09090E, opacity: 0.72),
                                 cta: reserved ? "Reserved \u{00B7} tap to undo" : "Reserve",
                                 ctaInk: Color(hex: 0x1B0F05), reserved: reserved) {
                        reserved.toggle()
                    }
                        .accessibilityElement(children: .contain)
                        .accessibilityLabel("Booking")
                }
                .foregroundStyle(ink)
                .padding(skiesPadding(f, 20))
                .frame(width: geo.size.width, height: geo.size.height, alignment: .top)
            }
        }
        .sensoryFeedback(.selection, trigger: reserved)
    }

    // As Snowfall's sheet and the web demo: the place name and a save toggle; no Back (there is no page to go back to).
    private func bar(_ sun: Color) -> some View {
        HStack(spacing: 12) {
            Text("Erg Chebbi, Morocco")
                .font(cssFont(13, 520))
                .tracking(0.005 * 13)
                .foregroundStyle(Color(hex: 0xF6EFE6, opacity: 0.72))
            Spacer(minLength: 0)
            Button { saved.toggle() } label: {
                SkiesIcon(symbol: saved ? "heart.fill" : "heart", tint: saved ? sun : ink,
                          fill: Color(hex: 0x080A14, opacity: 0.42))
            }
            .buttonStyle(PressStyle())
            .accessibilityLabel("Save")
            .accessibilityValue(saved ? "Saved" : "Not saved")
            .accessibilityAddTraits(.isToggle)
        }
    }

    /// The phone layout's 40 point title (the web's under-560 px rule).
    private var head: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Dar Rimal desert camp")
                .font(cssFont(14, 500))
                .foregroundStyle(Color(hex: 0xF6EFE6, opacity: 0.62))
                .padding(.bottom, 10)
            Text("Three nights in Merzouga")
                .font(Theme.Fonts.display(40))
                .tracking(-0.04 * 40)
                .fixedSize(horizontal: false, vertical: true)
            Text("Thu 12 Mar \u{2192} Sun 15 Mar \u{00B7} 2 guests")
                .font(cssFont(15))
                .foregroundStyle(Color(hex: 0xF6EFE6, opacity: 0.78))
                .padding(.top, 14)
        }
        .frame(maxWidth: 640, alignment: .leading)
    }
}

extension DunesDemo {
    /// The web demo's attract: the sun swings left and dips a little, then back, eleven seconds a cycle, eased in from
    /// rest over two seconds.
    static func attract(_ t: Double) -> SIMD2<Float> {
        let s = max(0, t)
        let ease = min(1, s / 2)
        let grow = ease * ease * (3 - 2 * ease)
        let a = s * Double.pi * 2 / 11
        let x = -0.6 * sin(a) * grow
        let y = -0.25 * (1 - cos(a)) * grow
        return SIMD2<Float>(Float(x), Float(y))
    }
}

// MARK: - Snowfall

/// Snowfall: "Chalet Edelweiss", a three-night hotel booking (effects/snowfall/web/demo.js). The title sits in the
/// dark sky above the lamp's wire, over a scrim; the booking sits on its own dark panel over the snowfield. The
/// finger's side of the screen (or the phone's sideways tilt) leans the wind; until the first real input it veers
/// slowly from side to side. The heart saves and unsaves; Reserve toggles to Reserved and back.
struct SnowfallDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var saved = false
    @State private var reserved = false

    private let ink = Color(hex: 0xF2F1EC)

    /// The web starts its clock at the poster second, so the first frame is the one reduced motion shows.
    private var snowT: Float {
        if Showcase.frozen != nil || reduceMotion { return f.t }
        return f.t + 4
    }

    var body: some View {
        let lamp = f.k.color("lamp")
        ZStack {
            EffectLayer(f: DemoFrame(effect: f.effect, t: snowT, k: f.k), extra: reduceMotion ? ["px": 0.5] : [:])
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Snow falling under a street lamp at night")
            skiesTopFade(0x030409, share: 0.3, [(0.62, 0), (0.35, 0.6), (0, 1)])
            GeometryReader { geo in
                let pad = skiesPadding(f, 20)
                // .sn-list hides under 640 px of viewport height; measured here inside the bars.
                let room = geo.size.height - pad.top - pad.bottom
                VStack(alignment: .leading, spacing: 0) {
                    bar(lamp)
                    head.padding(.top, 14)
                    Spacer(minLength: 24)
                    SkiesBooking(room: "Pine suite", roomNote: "Wood stove, valley view",
                                 items: ["Sledge run from the front door",
                                         "Cheese fondue on the first night",
                                         "Ski room with boot warmers"],
                                 showItems: room > 600,
                                 price: "CHF 1,140", priceNote: "CHF 380 a night \u{00B7} taxes included",
                                 note: "Free cancellation until 2 January", ink: 0xF2F1EC, accent: lamp,
                                 fill: Color(hex: 0x07080E, opacity: 0.74),
                                 cta: reserved ? "Reserved \u{00B7} tap to undo" : "Reserve",
                                 ctaInk: Color(hex: 0x1C1206), reserved: reserved) {
                        reserved.toggle()
                    }
                    .accessibilityElement(children: .contain)
                    .accessibilityLabel("Booking")
                }
                .foregroundStyle(ink)
                .padding(pad)
                .frame(width: geo.size.width, height: geo.size.height, alignment: .top)
            }
        }
        .sensoryFeedback(.selection, trigger: reserved)
    }

    private func bar(_ lamp: Color) -> some View {
        HStack(spacing: 12) {
            Text("Saas-Fee, Switzerland")
                .font(cssFont(13, 520))
                .foregroundStyle(Color(hex: 0xF2F1EC, opacity: 0.7))
            Spacer(minLength: 0)
            Button { saved.toggle() } label: {
                SkiesIcon(symbol: saved ? "heart.fill" : "heart", tint: saved ? lamp : ink,
                          fill: Color(hex: 0x080A12, opacity: 0.45))
            }
            .buttonStyle(PressStyle())
            .accessibilityLabel("Save")
            .accessibilityValue(saved ? "Saved" : "Not saved")
            .accessibilityAddTraits(.isToggle)
        }
    }

    private var head: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("3 nights \u{00B7} 2 guests")
                .font(cssFont(14, 500))
                .foregroundStyle(Color(hex: 0xF2F1EC, opacity: 0.62))
                .padding(.bottom, 6)
            Text("Chalet Edelweiss")
                .font(Theme.Fonts.display(36))
                .tracking(-0.04 * 36)
            Text("Fri 9 Jan \u{2192} Mon 12 Jan")
                .font(cssFont(15))
                .foregroundStyle(Color(hex: 0xF2F1EC, opacity: 0.76))
                .padding(.top, 10)
        }
        .frame(maxWidth: 520, alignment: .leading)
    }
}

extension SnowfallDemo {
    /// The web demo's attract: the wind veers from one side to the other, sixteen seconds a cycle, eased in from
    /// still air over two seconds. px is 0.5 plus half the lean.
    static func attract(_ t: Double) -> SIMD2<Float> {
        let s = max(0, t)
        let ease = min(1, s / 2)
        let grow = ease * ease * (3 - 2 * ease)
        let lean = 0.8 * sin(s * Double.pi * 2 / 16) * grow
        return SIMD2<Float>(Float(0.5 + 0.5 * lean), 0)
    }
}

// MARK: - Thunderhead

/// Thunderhead: a severe-storm alert in a weather app (effects/thunderhead/web/demo.js). The temperature sits in the
/// dark sky at the top, the alert at the foot of the screen over the stage's own dark fades. A finger moves the
/// storm's light and the layers' parallax and leaves it where it lifts; until then it drifts on its own. The
/// footer's Replay starts the storm's clock again, as the web's does.
struct ThunderheadDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            EffectLayer(f: f, extra: reduceMotion ? ["px": 0.62, "py": 0.56] : [:])
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("A towering night storm lit from within by lightning")
            // .th-stage's background: dark at the top, clear through the middle, dark under the alert.
            LinearGradient(stops: [
                .init(color: Color(hex: 0x080B13, opacity: 0.6), location: 0),
                .init(color: Color(hex: 0x080B13, opacity: 0), location: 0.35),
                .init(color: Color(hex: 0x080B13, opacity: 0), location: 0.48),
                .init(color: Color(hex: 0x080B13, opacity: 0.72), location: 0.82),
                .init(color: Color(hex: 0x080B13, opacity: 0.72), location: 1),
            ], startPoint: .top, endPoint: .bottom)
            .allowsHitTesting(false)
            GeometryReader { geo in
                // The web's under-650 px rule, measured here inside the bars.
                let compact = geo.size.height - max(32, f.insets.top) - max(32, f.insets.bottom) < 586
                let pad = skiesPadding(f, compact ? 24 : 32)
                VStack(alignment: .leading, spacing: 0) {
                    top
                    weather(compact: compact).padding(.top, compact ? 10 : 20)
                    Spacer(minLength: compact ? 24 : 120)
                    alert(compact: compact)
                    footer
                }
                .frame(maxWidth: 400)
                .padding(pad)
                .frame(width: geo.size.width, height: geo.size.height, alignment: .top)
            }
        }
    }

    private var top: some View {
        HStack {
            Text("Hudson")
                .font(cssFont(16, 550))
                .foregroundStyle(Color(hex: 0xECECF3))
            Spacer(minLength: 12)
            Text("Tonight \u{00B7} 9:41 pm")
                .font(cssFont(14))
                .foregroundStyle(Color(hex: 0xB1B6C4))
        }
    }

    private func weather(compact: Bool) -> some View {
        let size: CGFloat = compact ? 44 : 64
        return VStack(alignment: .leading, spacing: 0) {
            Text("19\u{00B0}")
                .font(cssFont(size, 350))
                .tracking(-0.06 * size)
                .foregroundStyle(Color(hex: 0xF0EFF5))
            Text("Thunderstorms nearby")
                .font(cssFont(14))
                .foregroundStyle(Color(hex: 0xB1B6C4))
                .padding(.top, 4)
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Current weather: 19 degrees, thunderstorms nearby")
    }

    private func alert(compact: Bool) -> some View {
        let size: CGFloat = compact ? 28 : 34
        return VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 8) {
                Circle().frame(width: 6, height: 6)
                Text("Severe weather \u{00B7} Until 11 pm")
            }
            .font(cssFont(13))
            .foregroundStyle(Color(hex: 0xC7C6E2))
            Text("A storm is\nmoving through.")
                .font(cssFont(size, 560))
                .tracking(-0.035 * size)
                .foregroundStyle(Color(hex: 0xF0EFF5))
                .fixedSize(horizontal: false, vertical: true)
                .padding(.vertical, compact ? 12 : 16)
            Text("Frequent lightning and strong winds. Stay indoors until the storm has passed.")
                .font(cssFont(15))
                .lineSpacing(15 * 0.6)
                .foregroundStyle(Color(hex: 0xAAAFBF))
                .frame(maxWidth: 340, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
            HStack(alignment: .top, spacing: 32) {
                fact("Wind gusts", "65 km/h")
                fact("Rain in the next hour", "24 mm")
            }
            .padding(.top, 20)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlay(alignment: .top) { Hairline(color: Color.white.opacity(0.07)) }
            .padding(.vertical, compact ? 16 : 24)
        }
        .accessibilityElement(children: .combine)
    }

    private func fact(_ term: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(term)
                .font(cssFont(12))
                .foregroundStyle(Color(hex: 0x898FA1))
            Text(value)
                .font(cssFont(17, 500))
                .foregroundStyle(Color(hex: 0xE1E2ED))
        }
    }

    private var footer: some View {
        HStack {
            Text("Updated just now")
                .font(cssFont(12))
                .foregroundStyle(Color(hex: 0x72798C))
            Spacer(minLength: 12)
            Button { f.actions.replay() } label: {
                Text("Replay")
                    .font(cssFont(12))
                    .foregroundStyle(Color(hex: 0xC3C7D3))
                    .padding(.vertical, 10)
                    .padding(.horizontal, 16)
                    .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(Color.white.opacity(0.035)))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .strokeBorder(Color.white.opacity(0.07), lineWidth: 1)
                    )
            }
            .buttonStyle(PressStyle())
        }
    }
}

extension ThunderheadDemo {
    /// The web demo's attract: the light wanders on two slow, unrelated sines round the middle of the screen.
    static func attract(_ t: Double) -> SIMD2<Float> {
        SIMD2<Float>(Float(0.5 + 0.2 * sin(t * 0.24)), Float(0.55 + 0.12 * cos(t * 0.18)))
    }
}

// MARK: - Light Leak

/// One page of Memories, and the leak edge and colour it brings when the host left those knobs at their defaults.
private struct LightleakMemory {
    let when: String
    let title: String
    let meta: String
    var leak: String?
    var edge: Float?
}

/// A page turn in progress on the detail page: when the light began to dip, and the memory it lands on.
private struct LightleakShutter {
    let at: Date
    let to: Int
}

/// What the frame shows at one moment: the memory, how much of the light is up, and the caption's fade.
private struct LightleakShot {
    var memory: Int
    var light: Double
    var caption: Double
}

/// demo.js `ease`: a cubic ease-out on 0...1.
private func lightleakEase(_ x: Double) -> Double {
    1 - pow(1 - min(1, max(0, x)), 3)
}

/// Light Leak: Memories, a photo app screen with a caption over the film frame (effects/lightleak/web/demo.js). The
/// effect is the film. Next memory (or a tap on the right of the frame, or a swipe) runs a shutter: the light dips
/// to black, the next memory takes the frame with its own leak edge and colour, and the light comes back. The left
/// third goes back. Until the first input of your own a page turns every nine seconds; cards run that on a loop.
/// Replay runs the same shutter on the current memory.
struct LightleakDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Set by the first Next memory, Replay, tap or swipe: the nine-second pages stop for good.
    @State private var used = false
    /// The memory showing before the current shutter (or the one showing, with none).
    @State private var memory = 0
    @State private var shutter: LightleakShutter?

    private static let memories = [
        LightleakMemory(when: "Three summers ago", title: "Lisbon, late light",
                        meta: "47 photos \u{00B7} Sam, Priya and 2 others"),
        LightleakMemory(when: "Last Christmas", title: "Nan\u{2019}s kitchen",
                        meta: "112 photos \u{00B7} The whole family", leak: "#FF6B3D", edge: 0.02),
        LightleakMemory(when: "Four years ago", title: "The last day of term",
                        meta: "29 photos \u{00B7} Class 6B", leak: "#FFB347", edge: 0.4),
        LightleakMemory(when: "Two summers ago", title: "Dune du Pilat",
                        meta: "63 photos \u{00B7} Just the two of us", leak: "#FF7A54", edge: 0.7),
    ]
    /// Seconds: the light down, the light back up, and between pages until the first input.
    private static let down = 0.28
    private static let back = 0.9
    private static let every = 9.0
    /// Each memory starts the leak somewhere else along its drift.
    private static let phase = 9.3
    private let ink = Color(hex: 0xF3F1EC)

    var body: some View {
        let now = shot(at: f.now)
        let k = knobs(now.memory)
        let page = Self.memories[now.memory]
        let clock = Showcase.frozen != nil || reduceMotion ? Double(f.t) : Double(f.t) + Double(now.memory) * Self.phase
        GeometryReader { geo in
            ZStack {
                EffectLayer(f: DemoFrame(effect: f.effect, t: Float(clock), k: k),
                            extra: ["strength": k.f("strength") * Float(now.light)])
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("A warm light leak drifting across a film frame")
                // .lk-scrim: the bottom 62%, so the caption never sits on bare leak.
                LinearGradient(stops: [
                    .init(color: Color(hex: 0x070708, opacity: 0), location: 0),
                    .init(color: Color(hex: 0x070708, opacity: 0.5), location: 0.55),
                    .init(color: Color(hex: 0x070708, opacity: 0.78), location: 1),
                ], startPoint: .top, endPoint: .bottom)
                .frame(height: geo.size.height * 0.62)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                .allowsHitTesting(false)
                VStack(alignment: .leading, spacing: 0) {
                    top(now.memory)
                    Spacer(minLength: 24)
                    caption(page, accent: k.color("leak"))
                        .opacity(now.caption)
                        .offset(y: 8 * (1 - now.caption))
                }
                .foregroundStyle(ink)
                .padding(EdgeInsets(top: max(18, f.insets.top), leading: 20, bottom: max(24, f.insets.bottom), trailing: 20))
                .frame(width: geo.size.width, height: geo.size.height, alignment: .top)
            }
            .contentShape(Rectangle())
            // Tap the right of the frame for the next memory, the left third for the one before; swipe the same way.
            .gesture(DragGesture(minimumDistance: 0).onEnded { v in
                let dx = v.translation.width
                let dy = v.translation.height
                if abs(dx) > 48 && abs(dx) > abs(dy) * 1.5 {
                    go(dx < 0 ? 1 : -1)
                } else if abs(dx) < 10 && abs(dy) < 10 {
                    go(v.startLocation.x < geo.size.width / 3 ? -1 : 1)
                }
            }, including: f.live ? .all : .subviews)
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Memories")
    }

    private func top(_ shown: Int) -> some View {
        HStack {
            Text("Memories")
                .font(cssFont(15, 580))
                .tracking(-0.02 * 15)
            Spacer(minLength: 12)
            HStack(spacing: 6) {
                ForEach(Self.memories.indices, id: \.self) { i in
                    RoundedRectangle(cornerRadius: 2, style: .continuous)
                        .fill(i == shown ? ink : Color(hex: 0xF3F1EC, opacity: 0.28))
                        .frame(width: 18, height: 2)
                }
            }
            .accessibilityHidden(true)
        }
        .shadow(color: .black.opacity(0.5), radius: 6, y: 1)
    }

    /// The caption at the phone sizes (the web's under-480 px rule: a 36 point title).
    private func caption(_ page: LightleakMemory, accent: Color) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(page.when)
                .font(cssFont(14))
                .foregroundStyle(Color(hex: 0xF3F1EC, opacity: 0.7))
                .padding(.bottom, 8)
            Text(page.title)
                .font(Theme.Fonts.display(36))
                .tracking(-0.04 * 36)
                .fixedSize(horizontal: false, vertical: true)
            Text(page.meta)
                .font(cssFont(14))
                .foregroundStyle(Color(hex: 0xF3F1EC, opacity: 0.66))
                .padding(.top, 12)
            HStack(spacing: 8) {
                DemoButton(title: "Next memory", font: cssFont(14, 580), foreground: Color(hex: 0x1A0D04),
                           background: accent, height: 44, radius: 10, fullWidth: false) { go(1) }
                DemoButton(title: "Replay", font: cssFont(14, 580), foreground: Color(hex: 0xF3F1EC, opacity: 0.74),
                           background: .clear, height: 44, radius: 10, fullWidth: false) { replay() }
            }
            .padding(.top, 26)
        }
        .frame(maxWidth: 460, alignment: .leading)
    }

    /// The memory's knobs: its own leak colour and edge wherever the host left those at their defaults.
    private func knobs(_ m: Int) -> KnobReader {
        var k = f.k
        let page = Self.memories[m]
        if let leak = page.leak, k.hex("leak").lowercased() == "#ff8a24" {
            k.values["leak"] = .color(leak)
        }
        if let edge = page.edge, abs(k.f("edge") - 0.5) < 0.0001 {
            k = k.with(["edge": edge])
        }
        return k
    }

    /// The frame at `now`: a pure function of the clock on cards and before the first input; afterwards from the
    /// shutter this demo keeps. Screenshots show the first memory; reduced motion swaps pages with no shutter.
    private func shot(at now: Date) -> LightleakShot {
        if Showcase.frozen != nil { return LightleakShot(memory: 0, light: 1, caption: 1) }
        if reduceMotion { return LightleakShot(memory: used ? memory : 0, light: 1, caption: 1) }
        if !f.live || !used { return Self.attract(Double(f.t)) }
        guard let shutter else { return LightleakShot(memory: memory, light: 1, caption: 1) }
        return Self.through(now.timeIntervalSince(shutter.at), from: memory, to: shutter.to)
    }

    /// demo.js until the first input: a page turn every nine seconds, through the shutter.
    private static func attract(_ clock: Double) -> LightleakShot {
        let c = max(0, clock)
        let n = Int((c / every).rounded(.down))
        let tau = c - Double(n) * every
        let count = memories.count
        if n >= 1 && tau < down + back { return through(tau, from: (n - 1) % count, to: n % count) }
        return LightleakShot(memory: n % count, light: 1, caption: 1)
    }

    /// `tau` seconds into a shutter: the light eases down, the memory swaps at the bottom, the light eases back up.
    /// The caption fades out over 0.4 s from the start and back in over 0.4 s from the swap.
    private static func through(_ tau: Double, from: Int, to: Int) -> LightleakShot {
        let s = max(0, tau)
        if s < down {
            return LightleakShot(memory: from, light: 1 - lightleakEase(s / down), caption: 1 - lightleakEase(s / 0.4))
        }
        let low = 1 - lightleakEase(down / 0.4)
        let caption = low + (1 - low) * lightleakEase((s - down) / 0.4)
        return LightleakShot(memory: to, light: lightleakEase((s - down) / back), caption: caption)
    }

    /// Go `step` pages on (wrapping) through the shutter; under reduced motion, straight there. A shutter still on its
    /// way down (the demo's own or the attract's) lands on the new page instead, as demo.js retargets it.
    private func go(_ step: Int) {
        let now = Date()
        let count = Self.memories.count
        var base = memory
        var falling: Date?
        if !used {
            let c = max(0, Double(f.t))
            let n = Int((c / Self.every).rounded(.down))
            let tau = c - Double(n) * Self.every
            if !reduceMotion && n >= 1 && tau < Self.down {
                base = (n - 1) % count
                falling = now.addingTimeInterval(-tau)
            } else {
                base = reduceMotion ? 0 : n % count
            }
        } else if let shutter {
            if now.timeIntervalSince(shutter.at) < Self.down {
                falling = shutter.at
            } else {
                base = shutter.to
            }
        }
        used = true
        let target = ((base + step) % count + count) % count
        if reduceMotion {
            memory = target
            shutter = nil
            return
        }
        memory = base
        shutter = LightleakShutter(at: falling ?? now, to: target)
    }

    /// Replay: the same shutter on the memory showing now. Under reduced motion it does nothing, as on the web.
    private func replay() {
        let now = Date()
        let showing = shot(at: now).memory
        used = true
        guard !reduceMotion else { return }
        memory = showing
        shutter = LightleakShutter(at: now, to: showing)
    }
}
