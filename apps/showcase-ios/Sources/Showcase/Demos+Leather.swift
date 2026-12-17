import SwiftUI

// Leather: a members' club card in full-grain leather (effects/leather/web/demo.js). The effect is the card itself:
// the shader draws the hide, the pressed panel and the painted edge, clear outside its rounded corners. The club's
// name is blind-stamped on the grain and the member sits inside the panel, placed with the shader's own margins.
// The phone's tilt (or a finger) moves the lamp through the InputRig; until the first real input the rig runs the
// demo.js attract ellipse, and cards run it always. A pale hide (the Tan preset) gets dark stamped lettering, as
// the web's `lt-pale` card does; the page round it stays dark.

// MARK: Leather

/// Leather: Wexley House, a members' club card. The lamp rakes across the grain as the phone tilts.
struct LeatherDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// demo.js `luma`: relative luminance of the accent on linearised sRGB channels, over 0.12 (Tan is about 0.25).
    private var pale: Bool { leatherLuminance(f.k.c("accent")) > 0.12 }

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            // .lt-card: min(480px, 100vw - 40px) wide, 1.586 aspect.
            let width = max(0, min(480, inner.width - 40))
            VStack(spacing: 30) {
                card(width: width, height: width / 1.586)
                Text(f.live && !f.lean ? "Turn your phone" : "Drag across the card to move the light")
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

    /// .lt-room: radial-gradient(62% 56% at 50% 44%, #131112, #0A0A0B 56%, #070708).
    private var room: some View {
        Rectangle().fill(EllipticalGradient(stops: [
            .init(color: Color(hex: 0x131112), location: 0),
            .init(color: Color(hex: 0x0A0A0B), location: 0.56),
            .init(color: Color(hex: 0x070708), location: 1),
        ], center: UnitPoint(x: 0.5, y: 0.44), startRadiusFraction: 0, endRadiusFraction: 0.6))
    }

    /// The card: its shadows, the leather (the effect, transparent outside its corners) and the stamped face.
    private func card(width w: CGFloat, height h: CGFloat) -> some View {
        // demo.js fit(): the shader's corner radius and margin, from the short side.
        let s = min(w, h)
        let radius = min(24, max(10, 0.06 * s))
        let margin = min(28, max(12, 0.07 * s))
        // Reduced motion: the web's poster lamp, a little right of rest, raking across the grain.
        let still: [String: Float] = ["tiltX": 0.15, "tiltY": 0.1]
        return ZStack {
            shadows(width: w, height: h, radius: radius)
            EffectLayer(f: f, extra: reduceMotion ? still : [:])
                .frame(width: w, height: h)
            face(width: w, height: h, margin: margin)
        }
        .frame(width: w, height: h)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Wexley House membership card, Eleanor Vance, Reserve member")
    }

    /// .lt-card box-shadow: a 1 point lit lip, then 0 34 70 -28 black 0.9 and 0 12 24 -12 black 0.7 (blur as a
    /// Gaussian of half the CSS blur, the negative spread as an inset of the shape).
    private func shadows(width w: CGFloat, height h: CGFloat, radius r: CGFloat) -> some View {
        ZStack {
            RoundedRectangle(cornerRadius: r, style: .circular)
                .fill(Color.black.opacity(0.9))
                .frame(width: max(0, w - 56), height: max(0, h - 56))
                .blur(radius: 35)
                .offset(y: 34)
            RoundedRectangle(cornerRadius: r, style: .circular)
                .fill(Color.black.opacity(0.7))
                .frame(width: max(0, w - 24), height: max(0, h - 24))
                .blur(radius: 12)
                .offset(y: 12)
            RoundedRectangle(cornerRadius: r, style: .circular)
                .fill(Color.white.opacity(0.03))
                .frame(width: w, height: h)
                .offset(y: 1)
        }
        .allowsHitTesting(false)
    }

    /// The blind-stamped lettering at the web's under-480 sizes: the club along the top inside the margin, the
    /// member inside the pressed panel (0.42 of the height, inset by the margin, padded 0.9 margin across).
    private func face(width w: CGFloat, height h: CGFloat, margin m: CGFloat) -> some View {
        let ink = LeatherInk(pale: pale)
        return VStack(spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text("Wexley House")
                    .font(cssFont(16.5, 600))
                    .tracking(-0.015 * 16.5)
                    .foregroundStyle(ink.face)
                Spacer(minLength: 0)
                Text("Est. 1894")
                    .font(cssFont(12, 480))
                    .foregroundStyle(ink.est)
            }
            .padding(.top, 2)
            Spacer(minLength: 0)
            panel(ink: ink, margin: m)
                .frame(height: 0.42 * h)
        }
        .lineLimit(1)
        .padding(m)
        .frame(width: w, height: h)
        .shadow(color: ink.upper, radius: 0, x: 0, y: -1)
        .shadow(color: ink.lower, radius: 0, x: 0, y: 1)
        .allowsHitTesting(false)
    }

    private func panel(ink: LeatherInk, margin m: CGFloat) -> some View {
        HStack(alignment: .center, spacing: 16) {
            VStack(alignment: .leading, spacing: 2) {
                Text("Eleanor Vance")
                    .font(cssFont(17, 540))
                    .tracking(-0.015 * 17)
                    .foregroundStyle(ink.name)
                Text("Reserve member")
                    .font(cssFont(12.5, 460))
                    .foregroundStyle(ink.tier)
            }
            Spacer(minLength: 0)
            VStack(alignment: .trailing, spacing: 2) {
                Text("Member")
                    .font(cssFont(11.5))
                    .foregroundStyle(ink.member)
                Text("No. 0417")
                    .font(cssFont(13.5, 520))
                    .foregroundStyle(ink.number)
            }
            .multilineTextAlignment(.trailing)
        }
        .padding(.horizontal, 0.9 * m)
    }
}

extension LeatherDemo {
    /// The web demo's attract: an ellipse round the card's centre, about seven seconds a lap, starting at the upper
    /// left (three eighths of a turn) and eased in over the first second and a half.
    static func attract(_ t: Double) -> SIMD2<Float> {
        let s = max(0, t)
        let ease = min(1, s / 1.5)
        let grow = ease * ease * (3 - 2 * ease)
        let a = s * (2 * Double.pi / 7) + Double.pi * 0.75
        let x = 0.6 * cos(a) * grow
        let y = 0.45 * sin(a) * grow
        return SIMD2<Float>(Float(x), Float(y))
    }
}

/// demo.js `luma`: the accent's relative luminance with each channel taken out of sRGB first.
private func leatherLuminance(_ c: SIMD3<Float>) -> Float {
    func lin(_ v: Float) -> Float { v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4) }
    let r = lin(c.x)
    let g = lin(c.y)
    let b = lin(c.z)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/// The stamped lettering's colours: a shade lighter than a dark hide, or dark brown pressed into a pale one
/// (.lt-face and the .lt-pale rules in demo.js). `upper` and `lower` are the text-shadow's edges above and below.
private struct LeatherInk {
    let face: Color      // .lt-face (the club's name)
    let est: Color       // .lt-est
    let name: Color      // .lt-name
    let tier: Color      // .lt-tier
    let member: Color    // .lt-no
    let number: Color    // .lt-no b
    let upper: Color
    let lower: Color

    init(pale: Bool) {
        if pale {
            let ink = Color(red: 48 / 255, green: 26 / 255, blue: 12 / 255, opacity: 0.62)
            let strong = Color(red: 44 / 255, green: 24 / 255, blue: 10 / 255, opacity: 0.86)
            face = Color(red: 48 / 255, green: 26 / 255, blue: 12 / 255, opacity: 0.82)
            est = ink
            name = strong
            tier = ink
            member = ink
            number = strong
            upper = Color(red: 40 / 255, green: 20 / 255, blue: 8 / 255, opacity: 0.25)
            lower = Color(red: 255 / 255, green: 236 / 255, blue: 210 / 255, opacity: 0.28)
        } else {
            face = Color(red: 236 / 255, green: 214 / 255, blue: 190 / 255, opacity: 0.8)
            est = Color(red: 236 / 255, green: 214 / 255, blue: 190 / 255, opacity: 0.6)
            name = Color(red: 240 / 255, green: 222 / 255, blue: 200 / 255, opacity: 0.88)
            tier = Color(red: 236 / 255, green: 214 / 255, blue: 190 / 255, opacity: 0.62)
            member = Color(red: 236 / 255, green: 214 / 255, blue: 190 / 255, opacity: 0.55)
            number = Color(red: 240 / 255, green: 222 / 255, blue: 200 / 255, opacity: 0.82)
            upper = Color(red: 0, green: 0, blue: 0, opacity: 0.55)
            lower = Color(red: 255 / 255, green: 214 / 255, blue: 170 / 255, opacity: 0.07)
        }
    }
}
