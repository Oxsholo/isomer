import SwiftUI

// Small pieces the demo scenes share. The demos copy effects/<name>/web/demo.js: the same words, sizes and colours,
// laid out for a phone. The web demos use Inter (Mona Sans for Dusk); here SF stands in, at the same sizes.

/// The CSS weight scale onto SF's named weights.
func cssFont(_ size: CGFloat, _ weight: Int = 420) -> Font {
    let w: Font.Weight
    switch weight {
    case ..<150: w = .ultraLight
    case ..<250: w = .thin
    case ..<350: w = .light
    case ..<480: w = .regular
    case ..<560: w = .medium
    case ..<680: w = .semibold
    default: w = .bold
    }
    return .system(size: size, weight: w)
}

/// The effect layer of a demo: the generated view at this frame, full-bleed.
struct EffectLayer: View {
    let f: DemoFrame
    var extra: [String: Float] = [:]

    var body: some View {
        EffectRenderer.view(f.effect.name, t: f.t, extra.isEmpty ? f.k : f.k.with(extra))
    }
}

/// A 1 point line in the demo's own ink.
struct Hairline: View {
    var color = Color.white.opacity(0.07)

    var body: some View {
        Rectangle().fill(color).frame(height: 1)
    }
}

/// A demo button: a filled shape with a title, pressed on the shared spring.
struct DemoButton: View {
    let title: String
    var systemImage: String?
    var trailingImage: String?
    var font: Font = cssFont(14.5, 600)
    var foreground: Color
    var background: Color
    var height: CGFloat = 44
    var radius: CGFloat = 12
    var stroke: Color = .clear
    var fullWidth = true
    var action: () -> Void = {}

    var body: some View {
        Button(action: action) {
            HStack(spacing: 8) {
                if let systemImage { Image(systemName: systemImage).font(.system(size: 13, weight: .semibold)) }
                Text(title).font(font).tracking(0.15)
                if let trailingImage { Image(systemName: trailingImage).font(.system(size: 12, weight: .semibold)) }
            }
            .foregroundStyle(foreground)
            .padding(.horizontal, 16)
            .frame(maxWidth: fullWidth ? .infinity : nil)
            .frame(height: height)
            .background(RoundedRectangle(cornerRadius: radius, style: .continuous).fill(background))
            .overlay(RoundedRectangle(cornerRadius: radius, style: .continuous).strokeBorder(stroke, lineWidth: 1))
        }
        .buttonStyle(PressStyle(scale: 0.985))
    }
}

/// The radial dark room the object demos (pass, card, settings, reward) stand in.
struct DemoRoom: View {
    var center = UnitPoint(x: 0.5, y: 0.46)

    var body: some View {
        RadialGradient(stops: [
            .init(color: Color(hex: 0x121214), location: 0),
            .init(color: Color(hex: 0x0A0A0B), location: 0.55),
            .init(color: Color(hex: 0x070708), location: 1),
        ], center: center, startRadius: 0, endRadius: 520)
    }
}

/// 1250 as "1,250", the same in every locale (the web demo formats en-US).
func grouped(_ n: Int) -> String {
    n >= 1000 ? "\(n / 1000),\(String(format: "%03d", n % 1000))" : String(n)
}

/// x mod n into 0..<n, negatives included.
func wrap(_ x: Double, _ n: Double) -> Double {
    let r = x.truncatingRemainder(dividingBy: n)
    return r < 0 ? r + n : r
}

/// A credit-card shaped object whose surface is the effect (Oxide, Guilloche): sized to the stage, 1.586 wide,
/// with its face drawn on top and a hint line under it.
struct CardStage<Face: View>: View {
    let f: DemoFrame
    var lean: SIMD2<Float> = .zero
    let hint: String
    @ViewBuilder let face: () -> Face

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: geo.size.height - f.insets.top - f.insets.bottom)
            let width = min(500, inner.width - 40)
            let radius = CGFloat(f.k.f("cornerRadius"))
            VStack(spacing: 30) {
                ZStack {
                    EffectLayer(f: f)
                    face()
                }
                .frame(width: width, height: width / 1.586)
                .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
                .shadow(color: .black.opacity(0.9), radius: 35, y: 34)
                .rotation3DEffect(.degrees(Double(atan(lean.x * 0.5)) * 180 / .pi), axis: (x: 0, y: 1, z: 0), perspective: 0.35)
                .rotation3DEffect(.degrees(Double(atan(lean.y * 0.5)) * 180 / .pi), axis: (x: -1, y: 0, z: 0), perspective: 0.35)
                Text(hint)
                    .font(cssFont(13.5))
                    .foregroundStyle(Color(hex: 0x6F6C67))
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(DemoRoom())
    }
}
