import SwiftUI

// Text effects: the shader draws the one line in its own glyph atlas; everything round it is plain SwiftUI.
// Gilt and Letterpress take the light from the phone's tilt (or a finger) through their InputRig; Wet Ink is a
// one-shot that writes itself once and holds the dried frame. Sizes are the web demos' phone layout (max-width
// 600 and 480 queries), since the stage is always a phone.

/// The dark room a text demo stands in, its glow a little off centre.
private struct TextRoom: View {
    var center = UnitPoint(x: 0.5, y: 0.4)
    var glow = Color(hex: 0x17161A)
    var mid = Color(hex: 0x0C0C0E)
    var midAt: CGFloat = 0.52

    var body: some View {
        RadialGradient(stops: [
            .init(color: glow, location: 0),
            .init(color: mid, location: midAt),
            .init(color: Color(hex: 0x070708), location: 1),
        ], center: center, startRadius: 0, endRadius: 520)
    }
}

/// The hint under a tilt demo: what moves the light right now.
private func lightHint(_ f: DemoFrame, _ surface: String) -> String {
    // On the detail page `lean` is off exactly when the phone's tilt drives the inputs and no finger is down.
    f.live && !f.lean ? "Turn your phone" : "Drag across the \(surface) to move the light"
}

/// Gilt: a shop sign gilded on dark glass, with a line under it (effects/gilt/web/demo.js). The light on the
/// leaf follows the phone's tilt, or a finger; a faint reflection of it sits on the glass where the light is.
struct ShopSignDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        // Reduced motion parks the light up and to the left, where it lights the first letters.
        let light = reduceMotion ? SIMD2<Float>(-0.35, 0.15) : SIMD2<Float>(f.k.f("tiltX"), f.k.f("tiltY"))
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: geo.size.height - f.insets.top - f.insets.bottom)
            let width = max(0, min(1040, inner.width - 40))
            VStack(spacing: 28) {
                glass(width: width, height: width / 1.08, light: light)
                Text(lightHint(f, "sign"))
                    .font(cssFont(13.5))
                    .tracking(0.07)
                    .foregroundStyle(Color(hex: 0x6F6C67))
                    .frame(minHeight: 34)
                    .opacity(reduceMotion ? 0 : 1)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(TextRoom(center: UnitPoint(x: 0.5, y: 0.42), glow: Color(hex: 0x111012),
                             mid: Color(hex: 0x0A0A0B), midAt: 0.58))
    }

    private func glass(width: CGFloat, height: CGFloat, light: SIMD2<Float>) -> some View {
        let sign = width * 0.88
        return VStack(spacing: 14) {
            EffectLayer(f: f, extra: reduceMotion ? ["tiltX": light.x, "tiltY": light.y] : [:])
                .frame(width: sign, height: sign / 5.2)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Gilt & Co.")
            VStack(spacing: 5) {
                Text("Stationers and bookbinders since 1931.")
                    .font(cssFont(13.5, 440))
                    .foregroundStyle(Color(hex: 0xA6A29B))
                Text("Open today until six.")
                    .font(cssFont(13.5, 560))
                    .foregroundStyle(Color(hex: 0xD9D4CB))
            }
            .multilineTextAlignment(.center)
            .padding(.horizontal, 20)
        }
        .frame(width: width, height: height)
        .background(glassFill(width: width, height: height, light: light))
        .overlay(alignment: .top) { Rectangle().fill(Color.white.opacity(0.06)).frame(height: 1) }
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Color.white.opacity(0.045)))
        .background(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .fill(Color(hex: 0x0D0D0E))
                .shadow(color: .black.opacity(0.6), radius: 24, y: 30)
        )
    }

    /// The glass: a dark fill, one diagonal sheen, and the light's warm reflection, which moves the same way as
    /// the light on the leaf (the web's --lx, --ly).
    private func glassFill(width: CGFloat, height: CGFloat, light: SIMD2<Float>) -> some View {
        let spot = UnitPoint(x: 0.5 + CGFloat(light.x) * 0.34, y: 0.38 - CGFloat(light.y) * 0.22)
        let warm = Color(hex: 0xFFD696)
        return ZStack {
            LinearGradient(colors: [Color(hex: 0x0F0F11), Color(hex: 0x0B0B0C)], startPoint: .top, endPoint: .bottom)
            LinearGradient(stops: [
                .init(color: .white.opacity(0), location: 0.30),
                .init(color: .white.opacity(0.028), location: 0.44),
                .init(color: .white.opacity(0), location: 0.52),
            ], startPoint: UnitPoint(x: -0.08, y: 0.17), endPoint: UnitPoint(x: 1.08, y: 0.83))
            // An ellipse 42% by 70% of the glass, fading out by 70% of its radius.
            RadialGradient(colors: [warm.opacity(0.06), warm.opacity(0)], center: spot,
                           startRadius: 0, endRadius: max(1, width * 0.42 * 0.7))
                .scaleEffect(x: 1, y: (height * 0.7) / max(1, width * 0.42), anchor: spot)
        }
    }
}

/// Letterpress: an invitation on cotton stock (effects/letterpress/web/demo.js). The shader draws the paper and
/// presses "Atelier" into it at the centre; the set lines are printed over it with a multiply blend, so the grain
/// shows through the ink. The tilt (or a finger) carries the light across the card.
struct InvitationDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: geo.size.height - f.insets.top - f.insets.bottom)
            let width = max(0, min(440, inner.width - 40, (inner.height - 120) * 0.714))
            let height = width * 7 / 5
            VStack(spacing: 26) {
                ZStack {
                    EffectLayer(f: f)
                    face(width: width, height: height)
                }
                .frame(width: width, height: height)
                .clipShape(RoundedRectangle(cornerRadius: 3, style: .continuous))
                .background(
                    RoundedRectangle(cornerRadius: 3, style: .continuous)
                        .fill(f.k.color("paper"))
                        .shadow(color: .black.opacity(0.85), radius: 30, y: 26)
                )
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Invitation: the opening of Atelier, Friday 9 May, from seven, 14 Rue des Papetiers, Lyon")
                // The hint promises movement, so it goes while the light is held still.
                Text(lightHint(f, "card"))
                    .font(cssFont(13.5))
                    .tracking(0.07)
                    .foregroundStyle(Color(hex: 0x6F6C67))
                    .frame(minHeight: 34)
                    .opacity(reduceMotion ? 0 : 1)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(TextRoom(center: UnitPoint(x: 0.42, y: 0.4)))
    }

    /// The set lines, placed round the pressed heading as the web places them: the invitation ends 46 points
    /// above the centre, the line under it starts 48 below, a short rule at 90. CSS padding percentages are of the
    /// width, top and bottom included.
    private func face(width w: CGFloat, height h: CGFloat) -> some View {
        ZStack(alignment: .top) {
            VStack(spacing: 0) {
                PlatenMark()
                    .stroke(Color(hex: 0x8C8278), style: StrokeStyle(lineWidth: 1, lineJoin: .round))
                    .frame(width: 26, height: 26)
                Spacer(minLength: 0)
                VStack(spacing: 5) {
                    Text("Friday 9 May, from seven").font(cssFont(12.5, 560)).foregroundStyle(Color(hex: 0x3B352F))
                    Text("14 Rue des Papetiers, Lyon").font(cssFont(12.5, 420)).foregroundStyle(Color(hex: 0x5A5249))
                }
            }
            .padding(EdgeInsets(top: w * 0.11, leading: w * 0.1, bottom: w * 0.09, trailing: w * 0.1))
            .frame(width: w, height: h)
            Text("Marguerite Vallon invites you to the opening of her")
                .font(cssFont(13.5, 420))
                .lineSpacing(4)
                .foregroundStyle(Color(hex: 0x4A433B))
                .multilineTextAlignment(.center)
                .frame(maxWidth: 202)
                .padding(.horizontal, w * 0.1)
                .frame(width: w, height: max(0, h / 2 - 46), alignment: .bottom)
            Text("Paper, letterpress and binding")
                .font(cssFont(13.5, 450))
                .tracking(-0.07)
                .foregroundStyle(Color(hex: 0x3B352F))
                .multilineTextAlignment(.center)
                .padding(.horizontal, w * 0.1)
                .padding(.top, h / 2 + 48)
            Rectangle()
                .fill(Color(hex: 0x9C9388))
                .frame(width: 28, height: 1)
                .padding(.top, h / 2 + 90)
        }
        .frame(width: w, height: h, alignment: .top)
        .blendMode(.multiply)
        .allowsHitTesting(false)
    }
}

/// Wet Ink: the card that comes with an order, signed off by hand (effects/wetink/web/demo.js). "Thank you" writes
/// itself once, dries, and the clock stops; Replay writes it again. The set lines are printed with a multiply
/// blend and placed round the ink with the shader's own fit.
struct ThankYouDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// The shader's fit of the line (specs/wetink.yaml): view points per design point of the 84 point line, shrunk
    /// to keep a margin of a tenth of the width (at least 20 points) each side. 411.516 x 75.264 is the ink's box.
    static func fit(_ w: CGFloat, _ h: CGFloat) -> CGFloat {
        let margin = max(20, 0.1 * w)
        return min(max(min((w - 2 * margin) / 411.516, (h - 40) / 75.264), 0.05), 1)
    }

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: geo.size.height - f.insets.top - f.insets.bottom)
            let width = max(0, min(inner.width - 32, (inner.height - 150) * 0.8))
            let height = width / 0.8
            VStack(spacing: 28) {
                ZStack {
                    EffectLayer(f: f)
                    face(width: width, height: height)
                }
                .frame(width: width, height: height)
                .clipShape(RoundedRectangle(cornerRadius: 3, style: .continuous))
                .background(
                    RoundedRectangle(cornerRadius: 3, style: .continuous)
                        .fill(f.k.color("paper"))
                        .shadow(color: .black.opacity(0.85), radius: 30, y: 26)
                )
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Thank you card from Hale and Fern: for choosing us. Your order was wrapped by hand in our Bristol studio and leaves us on Thursday. Mara, at the studio.")
                // Reduced motion shows the dried card and nothing writes, so Replay goes too.
                DemoButton(title: "Replay", systemImage: "arrow.counterclockwise", font: cssFont(14, 550),
                           foreground: Color(hex: 0xF3F1EC), background: Color(hex: 0x19191C), height: 40,
                           stroke: Color.white.opacity(0.06), fullWidth: false, action: f.actions.replay)
                    .frame(minHeight: 40)
                    .opacity(reduceMotion ? 0 : 1)
                    .allowsHitTesting(!reduceMotion)
                    .accessibilityHidden(reduceMotion)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(TextRoom(center: UnitPoint(x: 0.46, y: 0.4)))
    }

    private func face(width w: CGFloat, height h: CGFloat) -> some View {
        let faint = Color(hex: 0x7A7168)
        let strong = Color(hex: 0x3B352F)
        return ZStack(alignment: .top) {
            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 9) {
                    NibMark()
                        .stroke(Color(hex: 0x8C8278), style: StrokeStyle(lineWidth: 1, lineJoin: .round))
                        .frame(width: 22, height: 22)
                    Text("Hale & Fern").font(cssFont(14, 600)).tracking(-0.14).foregroundStyle(strong)
                }
                Text("Order 4471, packed 14 October").font(cssFont(13, 440)).foregroundStyle(faint)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, w * 0.07)
            .padding(.top, h * 0.07)
            Text("for choosing us. Your order was wrapped by hand in our Bristol studio and leaves us on Thursday.")
                .font(cssFont(14, 420))
                .lineSpacing(5)
                .foregroundStyle(Color(hex: 0x4A433B))
                .multilineTextAlignment(.center)
                .frame(maxWidth: 350)
                .padding(.horizontal, w * 0.08)
                .padding(.top, h / 2 + 37.6 * Self.fit(w, h) + 20)
        }
        .frame(width: w, height: h, alignment: .top)
        .overlay(alignment: .bottomLeading) {
            VStack(alignment: .leading, spacing: 2) {
                HStack(alignment: .firstTextBaseline, spacing: 0) {
                    Text("Mara").font(cssFont(12.5, 560)).foregroundStyle(strong)
                    Text(", at the studio")
                }
                Text("halefern.co")
            }
            .font(cssFont(12.5, 420))
            .foregroundStyle(faint)
            .padding(.leading, w * 0.07)
            .padding(.bottom, h * 0.065)
        }
        .blendMode(.multiply)
        .allowsHitTesting(false)
    }
}

/// Letterpress' studio mark, the SVG in its demo.js on a 30 unit box: a press platen over a sheet, in a ring.
private struct PlatenMark: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.addEllipse(in: CGRect(x: 1.6, y: 1.6, width: 26.8, height: 26.8))
        p.move(to: CGPoint(x: 8.5, y: 11.5))
        p.addLine(to: CGPoint(x: 21.5, y: 11.5))
        p.move(to: CGPoint(x: 15, y: 6.5))
        p.addLine(to: CGPoint(x: 15, y: 11.5))
        p.addRect(CGRect(x: 9.5, y: 18.5, width: 11, height: 3.5))
        return p.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY)
            .scaledBy(x: rect.width / 30, y: rect.height / 30))
    }
}

/// Wet Ink's studio mark, the SVG in its demo.js on a 22 unit box: a nib in a ring.
private struct NibMark: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.addEllipse(in: CGRect(x: 0.6, y: 0.6, width: 20.8, height: 20.8))
        p.move(to: CGPoint(x: 11, y: 4.8))
        p.addLine(to: CGPoint(x: 14.2, y: 11.2))
        p.addLine(to: CGPoint(x: 11, y: 17.2))
        p.addLine(to: CGPoint(x: 7.8, y: 11.2))
        p.closeSubpath()
        p.move(to: CGPoint(x: 11, y: 11.4))
        p.addLine(to: CGPoint(x: 11, y: 17.2))
        return p.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY)
            .scaledBy(x: rect.width / 22, y: rect.height / 22))
    }
}
