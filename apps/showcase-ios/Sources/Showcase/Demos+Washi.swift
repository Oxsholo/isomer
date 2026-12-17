import SwiftUI

// Washi: a tea ceremony booking card printed on handmade paper (effects/washi/web/demo.js). The effect is the sheet
// itself: the shader draws the paper, its fibres and the torn edge, clear outside it. Two still impressions of the
// same paper sit underneath, turned a little and dimmed, as on the web (its `wa-under` canvas). The booking is set
// on the sheet in a dark ink, multiplied into the paper so the fibres show through the print, with a small red seal.
// The phone's tilt (or a finger) moves the lamp behind the sheet through the InputRig; until the first real input
// the rig runs the demo.js attract (the lamp drifting round behind the sheet), and cards run it always. The guest
// count and the button are real, as on the web: one to four guests at 8,800 yen each, and the button toggles.

// MARK: Washi

/// Washi: Chanoyu at Kodai-ji, a tea ceremony booking on layered handmade paper lit from behind.
struct WashiDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var guests = 2
    @State private var requested = false

    /// The ink: #2B2119, and the title's #241A12.
    private let ink = Color(hex: 0x2B2119)
    private let titleInk = Color(hex: 0x241A12)

    /// demo.js REST: the lamp up and to the right of the middle (the spec's px, py rest).
    static let rest: [String: Float] = ["px": 0.66, "py": 0.64]

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            // .wa-card: min(380px, 100vw - 56px) wide; the title is clamp(30px, 8.6vw, 38px).
            let width = max(0, min(380, geo.size.width - 56))
            let titleSize = min(38, max(30, 0.086 * geo.size.width))
            VStack(spacing: 28) {
                card(width: width, titleSize: titleSize)
                Text(f.live && !f.lean ? "Turn your phone" : "Drag across the paper to move the lamp")
                    .font(cssFont(13.5))
                    .tracking(0.005 * 13.5)
                    .foregroundStyle(Color(hex: 0x6F6C67))
                    .multilineTextAlignment(.center)
                    .frame(minHeight: 34)
                    .opacity(reduceMotion ? 0 : 1)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(room)
    }

    /// .wa-stage: radial-gradient(70% 60% at 50% 42%, #15120F, #0B0A09 60%, #080707).
    private var room: some View {
        Rectangle().fill(EllipticalGradient(stops: [
            .init(color: Color(hex: 0x15120F), location: 0),
            .init(color: Color(hex: 0x0B0A09), location: 0.6),
            .init(color: Color(hex: 0x080707), location: 1),
        ], center: UnitPoint(x: 0.5, y: 0.42), startRadiusFraction: 0, endRadiusFraction: 0.65))
    }

    /// The card. A hidden copy of the face sets its size (at least 475 points tall, taller if the print needs it);
    /// over it sit the two under sheets, the live sheet, the printed face multiplied into it and the seal. The whole
    /// card casts the web's drop shadow, 0 30 50 black 0.6.
    private func card(width w: CGFloat, titleSize: CGFloat) -> some View {
        face(width: w, titleSize: titleSize)
            .frame(width: w)
            .frame(minHeight: 475, alignment: .top)
            .fixedSize(horizontal: false, vertical: true)
            .hidden()
            .accessibilityHidden(true)
            .overlay {
                GeometryReader { g in
                    ZStack(alignment: .topTrailing) {
                        sheets
                        face(width: w, titleSize: titleSize)
                            .frame(width: g.size.width, height: g.size.height, alignment: .top)
                            .blendMode(.multiply)
                        WashiSeal()
                            .padding(.top, 0.09 * g.size.height)
                            .padding(.trailing, 0.09 * g.size.width)
                    }
                    .frame(width: g.size.width, height: g.size.height, alignment: .topTrailing)
                }
            }
            .compositingGroup()
            .shadow(color: .black.opacity(0.6), radius: 25, x: 0, y: 30)
    }

    /// The paper: two still impressions underneath (demo.js fit(): t = 1, the lamp at 0.4, 0.6 and 0.65 strong,
    /// at brightness 0.8 with a small shadow, turned -3 and 2 degrees), then the live sheet on top. The live clock
    /// starts at the poster moment, as the web's does; reduced motion is the poster with the lamp at rest.
    private var sheets: some View {
        let still = DemoFrame(effect: f.effect, t: 1, k: f.k)
        let under: [String: Float] = ["backlightStrength": 0.65, "px": 0.4, "py": 0.6]
        let fixed = reduceMotion || Showcase.frozen != nil
        let paper = DemoFrame(effect: f.effect, t: fixed ? f.t : f.t + 1, k: f.k)
        return ZStack {
            EffectLayer(f: still, extra: under)
                .colorMultiply(Color(white: 0.8))
                .shadow(color: .black.opacity(0.2), radius: 2.5, x: 0, y: 3)
                .rotationEffect(.degrees(-3))
                .offset(x: -6, y: 8)
            EffectLayer(f: still, extra: under)
                .colorMultiply(Color(white: 0.8))
                .shadow(color: .black.opacity(0.2), radius: 2.5, x: 0, y: 3)
                .rotationEffect(.degrees(2))
                .offset(x: 7, y: 5)
            EffectLayer(f: paper, extra: reduceMotion ? Self.rest : [:])
        }
        .allowsHitTesting(false)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Tea ceremony booking, Chanoyu at K\u{14D}dai-ji, on handmade paper lit from behind")
    }

    /// .wa-face: padding 11% 10% 10% of the card's width; the facts in two equal columns; the guests and the total
    /// pushed to the foot with at least 24 points above them; then the button.
    private func face(width w: CGFloat, titleSize: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Afternoon tea gathering")
                .font(cssFont(12.5, 560))
                .tracking(0.01 * 12.5)
                .foregroundStyle(ink.opacity(0.66))
            Text("Chanoyu at K\u{14D}dai-ji")
                .font(cssFont(titleSize, 600))
                .tracking(-0.035 * titleSize)
                .foregroundStyle(titleInk)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 10)
            Text("Thick tea, then thin, in the garden tea house. Two hours, seated on tatami.")
                .font(cssFont(14.5))
                .lineSpacing(4.5)
                .foregroundStyle(ink.opacity(0.78))
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 218, alignment: .leading)
                .padding(.top, 10)
            Rectangle()
                .fill(ink.opacity(0.22))
                .frame(height: 1)
                .padding(.top, 18)
                .padding(.bottom, 14)
            VStack(alignment: .leading, spacing: 10) {
                HStack(alignment: .top, spacing: 16) {
                    fact("Date", "Sat 18 April")
                    fact("Time", "14:00")
                }
                HStack(alignment: .top, spacing: 16) {
                    fact("Host", "S\u{14D}sei Mori")
                    fact("Place", "Higashiyama, Kyoto")
                }
            }
            Spacer(minLength: 24)
            HStack(alignment: .center, spacing: 12) {
                HStack(alignment: .center, spacing: 10) {
                    step(-1)
                    Text("\(guests) \(guests == 1 ? "guest" : "guests")")
                        .font(cssFont(14, 560))
                        .foregroundStyle(ink)
                    step(1)
                }
                Spacer(minLength: 0)
                Text("\u{00A5}\(grouped(guests * 8800))")
                    .font(cssFont(15, 600))
                    .foregroundStyle(ink)
            }
            DemoButton(title: requested ? "Requested \u{00B7} tap to undo" : "Request seats", font: cssFont(15, 600),
                       foreground: requested ? ink : Color(hex: 0xF5EEE2), background: requested ? .clear : ink,
                       height: 44, radius: 10, stroke: requested ? ink.opacity(0.4) : .clear,
                       action: { requested.toggle() })
                .padding(.top, 14)
        }
        .lineLimit(nil)
        .padding(.top, 0.11 * w)
        .padding(.horizontal, 0.10 * w)
        .padding(.bottom, 0.10 * w)
    }

    /// One fact: .wa-facts dt over dd.
    private func fact(_ term: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(term)
                .font(cssFont(12))
                .foregroundStyle(ink.opacity(0.6))
            Text(value)
                .font(cssFont(14.5, 560))
                .foregroundStyle(ink)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// .wa-step: a 30 point ring with a minus or a plus; faded and inert at one guest and at four.
    private func step(_ d: Int) -> some View {
        let off = d < 0 ? guests <= 1 : guests >= 4
        return Button {
            guests = min(4, max(1, guests + d))
        } label: {
            Text(d < 0 ? "\u{2212}" : "+")
                .font(cssFont(16, 560))
                .foregroundStyle(ink)
                .frame(width: 30, height: 30)
                .overlay(Circle().strokeBorder(ink.opacity(0.35), lineWidth: 1))
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .disabled(off)
        .opacity(off ? 0.35 : 1)
        .accessibilityLabel(d < 0 ? "Fewer guests" : "More guests")
    }
}

extension WashiDemo {
    /// The web demo's attract: the lamp drifts round behind the sheet from its rest, about twelve seconds a lap,
    /// eased in over the first two seconds. 0...1 of the card, y up.
    static func attract(_ t: Double) -> SIMD2<Float> {
        let s = max(0, t)
        let ease = min(1, s / 2)
        let grow = ease * ease * (3 - 2 * ease)
        let a = s * (2 * Double.pi / 12)
        let x = 0.66 + (cos(a) - 1) * 0.28 * grow
        let y = 0.64 + 0.22 * sin(a) * grow
        return SIMD2<Float>(Float(x), Float(y))
    }
}

/// .wa-seal: a 38 point red square, rounded 7, at 0.86 and multiplied into the paper, turned -4 degrees, with the
/// cup cut into it.
private struct WashiSeal: View {
    var body: some View {
        RoundedRectangle(cornerRadius: 7, style: .circular)
            .fill(Color(hex: 0xB5361F))
            .frame(width: 38, height: 38)
            .overlay(
                WashiCup()
                    .stroke(Color(hex: 0xF2D9C6), style: StrokeStyle(lineWidth: 1.8, lineCap: .round, lineJoin: .round))
                    .frame(width: 24, height: 24)
            )
            .compositingGroup()
            .opacity(0.86)
            .rotationEffect(.degrees(-4))
            .blendMode(.multiply)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}

/// The seal's SVG on its 24 unit box: a cup seen from the side with a handle and two curls of steam.
private struct WashiCup: Shape {
    func path(in rect: CGRect) -> Path {
        let s = min(rect.width, rect.height) / 24
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: rect.minX + x * s, y: rect.minY + y * s) }
        var path = Path()
        // M5 11h12v2a6 6 0 0 1-12 0z: the bowl, a half circle under its rim. Angles grow downward on screen, so the
        // arc from 0 to 180 degrees with clockwise false passes under the centre.
        path.move(to: p(5, 11))
        path.addLine(to: p(17, 11))
        path.addLine(to: p(17, 13))
        path.addArc(center: p(11, 13), radius: 6 * s, startAngle: .degrees(0), endAngle: .degrees(180), clockwise: false)
        path.closeSubpath()
        // M17 12h1.5a2 2 0 0 1 0 4H16: the handle, round the right side.
        path.move(to: p(17, 12))
        path.addLine(to: p(18.5, 12))
        path.addArc(center: p(18.5, 14), radius: 2 * s, startAngle: .degrees(-90), endAngle: .degrees(90), clockwise: false)
        path.addLine(to: p(16, 16))
        // M10 4c-1 1 1 2 0 3.5 and M13 4c-1 1 1 2 0 3.5: the steam.
        path.move(to: p(10, 4))
        path.addCurve(to: p(10, 7.5), control1: p(9, 5), control2: p(11, 6))
        path.move(to: p(13, 4))
        path.addCurve(to: p(13, 7.5), control1: p(12, 5), control2: p(14, 6))
        return path
    }
}
