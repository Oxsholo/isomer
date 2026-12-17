import SwiftUI

// Surfaces: Obsidian, Carbon, Origami, Glitter, Marble and Foil (effects/<name>/web/demo.js). In each the effect is the
// card itself: the shader draws the material and its rounded corners and is clear outside them. The lettering is
// set on top in SwiftUI, the card leans a few degrees toward the light while a finger or the card loop drives it,
// and its shadows are the web's box-shadows. The phone's tilt (or a finger) moves the light through each InputRig;
// until the first real input the rig runs the demo.js attract motion, and cards run it always. Carbon,
// Origami and Glitter share one layout in their demo.js files, so they share one room here. Origami's dark
// sheet and Marble's pale stone switch the lettering the way the web's own luminance tests do; the rooms stay dark.
// Reduced motion shows each demo.js's poster light, the poster moment, no lean.

// MARK: Shared

/// The line under a card: the tilt line while the phone's tilt drives the light, otherwise the finger line.
/// Reduced motion hides it, as Leather does, since nothing moves.
private struct SurfacesHint: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        // On the detail page `lean` is off exactly when the phone's tilt drives the inputs and no finger is down.
        Text(f.live && !f.lean ? "Turn your phone" : "Drag across the card to move the light")
            .font(cssFont(13.5))
            .tracking(0.005 * 13.5)
            .foregroundStyle(Color(hex: 0x6F6C67))
            .multilineTextAlignment(.center)
            .frame(minHeight: 34)
            .opacity(reduceMotion ? 0 : 1)
    }
}

/// A room's radial background: the web's radial-gradient(<x>% <y>% at ..., glow, #0A0A0B mid, #070708).
private func surfacesRoom(_ glow: UInt32, center: UnitPoint, mid: CGFloat = 0.56, reach: CGFloat) -> some View {
    Rectangle().fill(EllipticalGradient(stops: [
        .init(color: Color(hex: glow), location: 0),
        .init(color: Color(hex: 0x0A0A0B), location: mid),
        .init(color: Color(hex: 0x070708), location: 1),
    ], center: center, startRadiusFraction: 0, endRadiusFraction: reach))
}

/// One layer of a CSS box-shadow under a card: moved down `y`, blurred `blur`, grown by `spread` (all in points).
private struct SurfacesShadow {
    let y: CGFloat
    let blur: CGFloat
    let spread: CGFloat
    let opacity: Double
}

/// A card's box-shadow layers drawn behind it: each a rounded shape grown by its spread (shrunk, for the negative
/// spreads these demos use), blurred by half the CSS blur and moved down; then the 1 point lit lip under the edge.
private func surfacesShadows(_ layers: [SurfacesShadow], width w: CGFloat, height h: CGFloat, radius r: CGFloat,
                             lip: Double) -> some View {
    ZStack {
        ForEach(0..<layers.count, id: \.self) { i in
            RoundedRectangle(cornerRadius: r, style: .circular)
                .fill(Color.black.opacity(layers[i].opacity))
                .frame(width: max(0, w + 2 * layers[i].spread), height: max(0, h + 2 * layers[i].spread))
                .blur(radius: layers[i].blur / 2)
                .offset(y: layers[i].y)
        }
        if lip > 0 {
            RoundedRectangle(cornerRadius: r, style: .circular)
                .fill(Color.white.opacity(lip))
                .frame(width: w, height: h)
                .offset(y: 1)
        }
    }
    .allowsHitTesting(false)
}

private extension View {
    /// The web's `rotateY(<y>deg) rotateX(<x>deg)` on the card, in the room's perspective (Lacquer's mapping).
    func surfacesLean(y: Double, x: Double) -> some View {
        rotation3DEffect(.degrees(y), axis: (x: 0, y: 1, z: 0), perspective: 0.3)
            .rotation3DEffect(.degrees(x), axis: (x: -1, y: 0, z: 0), perspective: 0.3)
    }
}

/// demo.js `luma` in Origami: relative luminance with each channel taken out of sRGB first.
private func surfacesLuma(_ c: SIMD3<Float>) -> Float {
    func lin(_ v: Float) -> Float { v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4) }
    return 0.2126 * lin(c.x) + 0.7152 * lin(c.y) + 0.0722 * lin(c.z)
}

/// The attract ellipse the card demos use: round the card's centre, one lap every `lap` seconds starting at angle
/// `from`, eased in from rest over the first second and a half.
private func surfacesEllipse(_ t: Double, lap: Double, from: Double, rx: Double, ry: Double) -> SIMD2<Float> {
    let s = max(0, t)
    let ease = min(1, s / 1.5)
    let grow = ease * ease * (3 - 2 * ease)
    let a = s * (2 * Double.pi / lap) + from
    return SIMD2<Float>(Float(rx * cos(a) * grow), Float(ry * sin(a) * grow))
}

/// The room Carbon, Origami and Glitter share (their demo.js files are one layout): a card min(480, stage - 40) wide
/// (Glitter's is min(520, ...))
/// at 1.586, its corner radius and lettering margin from the short side as the shader has them, its shadows, the
/// effect, the printed face, and the hint 30 points under it. The card leans rotateY(x * 4) rotateX(-y * 3.2).
private struct SurfacesCardRoom<Face: View>: View {
    let f: DemoFrame
    /// The room's centre colour (the first stop of .xx-room's gradient).
    let glow: UInt32
    let label: String
    /// The card's widest size: 480 for Carbon and Origami, 520 for Glitter.
    var maxWidth: CGFloat = 480
    @ViewBuilder let face: (_ margin: CGFloat, _ radius: CGFloat) -> Face
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            let width = max(0, min(maxWidth, inner.width - 40))
            VStack(spacing: 30) {
                card(width: width, height: width / 1.586)
                SurfacesHint(f: f)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        // radial-gradient(64% 56% at 50% 42%, glow, #0A0A0B 56%, #070708).
        .background(surfacesRoom(glow, center: UnitPoint(x: 0.5, y: 0.42), reach: 0.6))
    }

    private func card(width w: CGFloat, height h: CGFloat) -> some View {
        // demo.js fit(): the shader's corner radius and the lettering's margin, from the short side.
        let s = min(w, h)
        let radius = min(22, max(10, 0.06 * s))
        let margin = min(28, max(12, 0.07 * s))
        // Reduced motion: the web's poster lamp, up and to the right, and no lean.
        let still: [String: Float] = ["tiltX": 0.25, "tiltY": 0.12]
        let lean = (reduceMotion || !f.lean) ? SIMD2<Float>(0, 0) : SIMD2<Float>(f.k.f("tiltX"), f.k.f("tiltY"))
        return ZStack {
            surfacesShadows([SurfacesShadow(y: 34, blur: 70, spread: -26, opacity: 0.95),
                             SurfacesShadow(y: 12, blur: 24, spread: -12, opacity: 0.8)],
                            width: w, height: h, radius: radius, lip: 0.04)
            EffectLayer(f: f, extra: reduceMotion ? still : [:])
                .frame(width: w, height: h)
            face(margin, radius)
                .frame(width: w, height: h)
                .allowsHitTesting(false)
        }
        .frame(width: w, height: h)
        .surfacesLean(y: Double(lean.x) * 4, x: Double(-lean.y) * 3.2)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
    }
}

// MARK: Obsidian

/// Obsidian: Basalt, a black credit card cut from volcanic glass, out of a wallet with two plainer cards behind it.
/// The details are laser-etched in pale silver; a tap on the number shows it in full and the next hides it.
struct ObsidianDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shown = false
    private let silver = Color(hex: 0xD9DCE2)

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            // .ob-wallet: min(440px, 100vw - 40px) wide, 1.586 aspect, with 30 below it for the cards behind.
            let width = max(0, min(440, inner.width - 40))
            VStack(spacing: 52) {
                wallet(width: width, height: width / 1.586, stage: geo.size.width)
                    .padding(.bottom, 30)
                SurfacesHint(f: f)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        // .ob-stage: radial-gradient(70% 58% at 50% 38%, #151416, #0A0A0B 56%, #070708).
        .background(surfacesRoom(0x151416, center: UnitPoint(x: 0.5, y: 0.38), reach: 0.64))
    }

    /// The card and the two behind it. The corner radius is the shader's own (specs/obsidian.yaml): the smaller of
    /// 7% of the short side and 4.5% of the long side. Only the card leans: rotateY(x * 6) rotateX(y * 5).
    private func wallet(width w: CGFloat, height h: CGFloat, stage: CGFloat) -> some View {
        let r = min(0.07 * min(w, h), 0.045 * max(w, h))
        let lean = (reduceMotion || !f.lean) ? SIMD2<Float>(0, 0) : SIMD2<Float>(f.k.f("tiltX"), f.k.f("tiltY"))
        return ZStack {
            slab("Library", fill: Color(hex: 0x121215), width: w, height: h, radius: r)
                .scaleEffect(0.91)
                .offset(y: 30)
            slab("Transit", fill: Color(hex: 0x1A191C), width: w, height: h, radius: r)
                .scaleEffect(0.955)
                .offset(y: 15)
            card(width: w, height: h, radius: r, stage: stage)
                .surfacesLean(y: Double(lean.x) * 6, x: Double(lean.y) * 5)
        }
        .frame(width: w, height: h)
    }

    private func slab(_ label: String, fill: Color, width w: CGFloat, height h: CGFloat, radius r: CGFloat) -> some View {
        ZStack(alignment: .bottomLeading) {
            fill
            Text(label)
                .font(cssFont(11.5, 560))
                .tracking(0.115)
                .foregroundStyle(Color(hex: 0xF3F1EC, opacity: 0.34))
                .padding(.leading, 0.07 * w)
                .padding(.bottom, 7)
        }
        .frame(width: w, height: h)
        .overlay(alignment: .top) { Rectangle().fill(Color.white.opacity(0.05)).frame(height: 1) }
        .clipShape(RoundedRectangle(cornerRadius: r, style: .circular))
        .background(
            RoundedRectangle(cornerRadius: r, style: .circular)
                .fill(fill)
                .shadow(color: .black.opacity(0.45), radius: 12, y: 14)
        )
        .accessibilityHidden(true)
    }

    private func card(width w: CGFloat, height h: CGFloat, radius r: CGFloat, stage: CGFloat) -> some View {
        // Reduced motion: the light at rest.
        let still: [String: Float] = ["tiltX": 0, "tiltY": 0]
        // demo.js starts its clock at the poster moment (t = 2), so the first live frame is the one reduced motion
        // shows. Reduced motion is already at the poster moment, and a frozen clock draws exactly that moment.
        var glass = f
        if !reduceMotion && Showcase.frozen == nil { glass.t = f.t + 2 }
        return ZStack {
            surfacesShadows([SurfacesShadow(y: 36, blur: 70, spread: -26, opacity: 0.95),
                             SurfacesShadow(y: 14, blur: 26, spread: -14, opacity: 0.8)],
                            width: w, height: h, radius: r, lip: 0.04)
            EffectLayer(f: glass, extra: reduceMotion ? still : [:])
                .frame(width: w, height: h)
            face(stage: stage)
                .frame(width: w, height: h)
        }
        .frame(width: w, height: h)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Basalt Reserve credit card, Noor Haddad, ending 4821, valid through September 2029")
    }

    /// The etched details at the web's under-480 sizes. Padding is clamp(18px, 5.6vw, 28px) of the stage.
    private func face(stage: CGFloat) -> some View {
        let pad = min(28, max(18, 0.056 * stage))
        return VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .top, spacing: 8) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Basalt")
                        .font(cssFont(17, 600))
                        .tracking(-0.02 * 17)
                    Text("Reserve credit")
                        .font(cssFont(12.5, 460))
                        .tracking(0.01 * 12.5)
                        .foregroundStyle(silver.opacity(0.62))
                }
                Spacer(minLength: 0)
                ObsidianWave()
                    .stroke(silver.opacity(0.7), style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
                    .frame(width: 22, height: 22)
            }
            .accessibilityHidden(true)
            Spacer(minLength: 0)
            HStack(spacing: 14) {
                ObsidianChip()
                    .frame(width: 34, height: 26)
                    .accessibilityHidden(true)
                number
            }
            Spacer(minLength: 0)
            HStack(alignment: .bottom, spacing: 16) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Noor Haddad")
                        .font(cssFont(14.5, 520))
                        .tracking(0.01 * 14.5)
                    Text("Valid thru 09/29")
                        .font(cssFont(12.5, 440))
                        .tracking(0.04 * 12.5)
                        .foregroundStyle(silver.opacity(0.66))
                }
                Spacer(minLength: 0)
                ObsidianNet()
                    .stroke(silver.opacity(0.78), lineWidth: 1.5)
                    .frame(width: 46, height: 28)
            }
            .accessibilityHidden(true)
        }
        .lineLimit(1)
        .foregroundStyle(silver)
        .padding(pad)
        .shadow(color: .black.opacity(0.6), radius: 0, x: 0, y: 1)
        .shadow(color: .black.opacity(0.5), radius: 7)
    }

    /// The honest control: the number in full on a tap, hidden again on the next.
    private var number: some View {
        Button {
            shown.toggle()
        } label: {
            Text(shown ? "5412 7590 3318 4821" : "\u{2022}\u{2022}\u{2022}\u{2022} 4821")
                .font(cssFont(13.5, 460))
                .tracking(0.08 * 13.5)
                .padding(.horizontal, 6)
                .padding(.vertical, 4)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .padding(.horizontal, -6)
        .padding(.vertical, -4)
        .accessibilityLabel(shown ? "Hide card number" : "Show card number")
    }
}

extension ObsidianDemo {
    /// The web demo's attract: an ellipse round the card's centre, about nine seconds a lap, starting on the left
    /// and eased in over the first second and a half.
    static func attract(_ t: Double) -> SIMD2<Float> {
        surfacesEllipse(t, lap: 9, from: Double.pi, rx: 0.55, ry: 0.4)
    }
}

/// The contactless mark, the SVG in demo.js on a 24 unit box: three arcs, each drawn as one quadratic through the
/// arc's own tangents.
private struct ObsidianWave: Shape {
    func path(in rect: CGRect) -> Path {
        let s = min(rect.width, rect.height) / 24
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: rect.minX + x * s, y: rect.minY + y * s) }
        var path = Path()
        path.move(to: p(8.5, 7.5))
        path.addQuadCurve(to: p(8.5, 16.5), control: p(12.81, 12))
        path.move(to: p(12, 5))
        path.addQuadCurve(to: p(12, 19), control: p(18.86, 12))
        path.move(to: p(5, 10))
        path.addQuadCurve(to: p(5, 14), control: p(7.67, 12))
        return path
    }
}

/// The network mark: two overlapping rings on a 46 by 28 box.
private struct ObsidianNet: Shape {
    func path(in rect: CGRect) -> Path {
        let s = rect.width / 46
        var path = Path()
        for x in [16, 30] as [CGFloat] {
            path.addEllipse(in: CGRect(x: rect.minX + (x - 11) * s, y: rect.minY + 3 * s, width: 22 * s, height: 22 * s))
        }
        return path
    }
}

/// The chip: a 135 degree metal gradient, a dark hairline round it, one contact line across and two down.
private struct ObsidianChip: View {
    var body: some View {
        RoundedRectangle(cornerRadius: 6, style: .circular)
            .fill(LinearGradient(stops: [
                .init(color: Color(hex: 0x8E8A80), location: 0),
                .init(color: Color(hex: 0xCFC9BA), location: 0.38),
                .init(color: Color(hex: 0x7C786F), location: 0.62),
                .init(color: Color(hex: 0xB3AE9F), location: 1),
            ], startPoint: .topLeading, endPoint: .bottomTrailing))
            .overlay {
                Canvas { context, size in
                    let line = Color(red: 40 / 255, green: 38 / 255, blue: 34 / 255, opacity: 0.45)
                    context.fill(Path(CGRect(x: 0, y: size.height / 2, width: size.width, height: 1)), with: .color(line))
                    context.fill(Path(CGRect(x: 0.38 * size.width, y: 0, width: 1, height: size.height)), with: .color(line))
                    context.fill(Path(CGRect(x: 0.38 * size.width + 9, y: 0, width: 1, height: size.height)), with: .color(line))
                }
            }
            .overlay(RoundedRectangle(cornerRadius: 6, style: .circular).strokeBorder(Color.black.opacity(0.35), lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 6, style: .circular))
    }
}

// MARK: Carbon

/// Carbon: the Meridian GT's card in a car app's garage, in carbon fibre. The name and range sit over a dark band
/// printed on the card, so they read wherever the lamp is.
struct CarbonDemo: View {
    let f: DemoFrame
    private let ink = Color(hex: 0xECEFF4)

    var body: some View {
        SurfacesCardRoom(f: f, glow: 0x121314,
                         label: "Garage card for the Meridian GT, parked at home, 82% charged, range 412 km") { m, r in
            face(margin: m, radius: r)
        }
    }

    /// .cb-face at the web's under-480 sizes, over its band: dark at the top, clear through the middle, dark below.
    private func face(margin m: CGFloat, radius r: CGFloat) -> some View {
        VStack(spacing: 0) {
            HStack(alignment: .center, spacing: 8) {
                HStack(spacing: 9) {
                    CarbonCar().frame(width: 20, height: 20)
                    Text("Garage")
                        .font(cssFont(15.5, 600))
                        .tracking(-0.015 * 15.5)
                }
                Spacer(minLength: 0)
                Text("Car 2 of 3")
                    .font(cssFont(12, 480))
                    .foregroundStyle(ink.opacity(0.82))
            }
            Spacer(minLength: 0)
            HStack(alignment: .bottom, spacing: 16) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Meridian GT")
                        .font(cssFont(18, 580))
                        .tracking(-0.02 * 18)
                    Text("Parked at home, 82% charged")
                        .font(cssFont(12.5, 450))
                        .foregroundStyle(ink.opacity(0.72))
                }
                Spacer(minLength: 0)
                VStack(alignment: .trailing, spacing: 0) {
                    Text("Range")
                        .font(cssFont(11.5))
                        .foregroundStyle(ink.opacity(0.68))
                    Text("412 km")
                        .font(cssFont(18, 560))
                        .tracking(-0.02 * 18)
                        .foregroundStyle(Color(hex: 0xF3F5F9))
                }
            }
        }
        .lineLimit(1)
        .foregroundStyle(ink)
        .padding(m)
        .shadow(color: .black.opacity(0.6), radius: 1, x: 0, y: 1)
        .background(LinearGradient(stops: [
            .init(color: Color(red: 4 / 255, green: 5 / 255, blue: 6 / 255, opacity: 0.82), location: 0),
            .init(color: Color(red: 4 / 255, green: 5 / 255, blue: 6 / 255, opacity: 0.5), location: 0.12),
            .init(color: Color(red: 4 / 255, green: 5 / 255, blue: 6 / 255, opacity: 0), location: 0.32),
            .init(color: Color(red: 4 / 255, green: 5 / 255, blue: 6 / 255, opacity: 0), location: 0.44),
            .init(color: Color(red: 4 / 255, green: 5 / 255, blue: 6 / 255, opacity: 0.8), location: 1),
        ], startPoint: .top, endPoint: .bottom))
        .clipShape(RoundedRectangle(cornerRadius: r, style: .circular))
    }
}

extension CarbonDemo {
    /// The web demo's attract: an ellipse round the card's centre, about seven seconds a lap, starting at the upper
    /// left (three eighths of a turn) and eased in over the first second and a half.
    static func attract(_ t: Double) -> SIMD2<Float> {
        surfacesEllipse(t, lap: 7, from: Double.pi * 0.75, rx: 0.62, ry: 0.46)
    }
}

/// The garage's car mark, the SVG in demo.js on a 20 unit box: the body in a 1.4 line with its two rounded
/// shoulders (each arc drawn as one quadratic), the sill line, and two filled wheels.
private struct CarbonCar: View {
    var body: some View {
        Canvas { context, size in
            let s = size.width / 20
            func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x * s, y: y * s) }
            var outline = Path()
            outline.move(to: p(2, 14.5))
            outline.addLine(to: p(2, 9))
            outline.addLine(to: p(4.4, 4.8))
            outline.addQuadCurve(to: p(5.7, 4), control: p(4.86, 4))
            outline.addLine(to: p(14.3, 4))
            outline.addQuadCurve(to: p(15.6, 4.8), control: p(15.14, 4))
            outline.addLine(to: p(18, 9))
            outline.addLine(to: p(18, 14.5))
            outline.move(to: p(2, 11))
            outline.addLine(to: p(18, 11))
            context.stroke(outline, with: .foreground, style: StrokeStyle(lineWidth: 1.4 * s, lineJoin: .round))
            for x in [5.5, 14.5] as [CGFloat] {
                let wheel = Path(ellipseIn: CGRect(x: (x - 1.6) * s, y: (14.5 - 1.6) * s, width: 3.2 * s, height: 3.2 * s))
                context.fill(wheel, with: .foreground)
            }
        }
    }
}

// MARK: Origami

/// Origami: a Fern & Folk gift card folded from one sheet, printed in ink over the facets. A dark sheet (luminance
/// under 0.18) gets pale ink.
struct OrigamiDemo: View {
    let f: DemoFrame

    /// demo.js: `luma(knobs.paper) < 0.18` is the dark sheet.
    private var dark: Bool { surfacesLuma(f.k.c("paper")) < 0.18 }

    var body: some View {
        SurfacesCardRoom(f: f, glow: 0x141315,
                         label: "Fern and Folk gift card, 40 pounds: a small thank you, for Priya, with love from Sam") { m, r in
            face(margin: m, radius: r)
        }
    }

    /// .og-face at the web's under-480 sizes: the house and amount, the greeting, and who it is from.
    private func face(margin m: CGFloat, radius r: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text("Fern & Folk")
                    .font(cssFont(14, 600))
                    .tracking(-0.01 * 14)
                Spacer(minLength: 0)
                Text("Gift card, 40 pounds")
                    .font(cssFont(12, 520))
                    .opacity(0.74)
            }
            .lineLimit(1)
            Spacer(minLength: 0)
            Text("A small thank you")
                .font(cssFont(27, 570))
                .tracking(-0.035 * 27)
                .frame(maxWidth: 11 * 27, alignment: .leading)
            Spacer(minLength: 0)
            Text("For Priya, with love from Sam")
                .font(cssFont(12.5, 480))
                .opacity(0.88)
                .lineLimit(1)
        }
        .foregroundStyle(dark ? Color(hex: 0xEFEAE2) : Color(hex: 0x2A2320))
        .padding(m)
        .shadow(color: dark ? Color.black.opacity(0.5) : Color(red: 1, green: 252 / 255, blue: 246 / 255, opacity: 0.3),
                radius: dark ? 1 : 0, x: 0, y: 1)
        .clipShape(RoundedRectangle(cornerRadius: r, style: .circular))
    }
}

extension OrigamiDemo {
    /// The web demo's attract: Carbon's ellipse, seven seconds a lap from the upper left, eased in over 1.5 s.
    static func attract(_ t: Double) -> SIMD2<Float> {
        surfacesEllipse(t, lap: 7, from: Double.pi * 0.75, rx: 0.62, ry: 0.46)
    }
}

// MARK: Glitter

/// Glitter: a Lune Cosmetics gift card in pink glitter lacquer. The greeting and the amount sit over dark zones
/// printed on the card (a band at the top and bottom, a soft patch behind the greeting), so they read wherever the
/// flakes catch the lamp.
struct GlitterDemo: View {
    let f: DemoFrame
    private let ink = Color(hex: 0xF5E9EE)
    /// rgba(17, 9, 16) and rgba(20, 11, 19), the two printed darks.
    private let band = Color(red: 17 / 255, green: 9 / 255, blue: 16 / 255)
    private let patch = Color(red: 20 / 255, green: 11 / 255, blue: 19 / 255)

    var body: some View {
        SurfacesCardRoom(f: f, glow: 0x121314,
                         label: "Lune Cosmetics gift card, 100 dollars. A little sparkle, from all of us. For Maya, with love.",
                         maxWidth: 520) { m, r in
            face(margin: m, radius: r)
        }
    }

    /// .gg-face at the web's under-480 sizes: the house and the label, the greeting, the message and the amount.
    private func face(margin m: CGFloat, radius r: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .center, spacing: 16) {
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text("Lune")
                        .font(cssFont(18, 580))
                        .tracking(-0.04 * 18)
                    Text("Cosmetics")
                        .font(cssFont(10, 420))
                        .foregroundStyle(ink.opacity(0.72))
                }
                Spacer(minLength: 0)
                Text("A gift for you")
                    .font(cssFont(11))
                    .foregroundStyle(ink.opacity(0.72))
            }
            Spacer(minLength: 12)
            // clamp(24px, 5.8vw, 34px) is 24 on a phone.
            Text("A little sparkle,\nfrom all of us")
                .font(cssFont(24, 540))
                .tracking(-0.04 * 24)
                .frame(maxWidth: 300, alignment: .leading)
            Spacer(minLength: 12)
            HStack(alignment: .center, spacing: 16) {
                // Line height 1.5 at 11 points.
                VStack(alignment: .leading, spacing: 3) {
                    Text("For Maya, with love.")
                        .font(cssFont(11, 550))
                    Text("A little something just for you.")
                        .font(cssFont(11))
                        .foregroundStyle(ink.opacity(0.82))
                }
                Spacer(minLength: 0)
                Text("$100")
                    .font(cssFont(24, 450))
                    .tracking(-0.04 * 24)
            }
        }
        .lineLimit(2)
        .foregroundStyle(ink)
        .padding(m)
        .shadow(color: patch.opacity(0.6), radius: 1.5, x: 0, y: 1)
        .background(
            ZStack {
                // radial-gradient(ellipse at 24% 49%, rgba(20, 11, 19, 0.5), transparent 66%), farthest-corner.
                EllipticalGradient(stops: [
                    .init(color: patch.opacity(0.5), location: 0),
                    .init(color: patch.opacity(0), location: 0.66),
                ], center: UnitPoint(x: 0.24, y: 0.49), startRadiusFraction: 0, endRadiusFraction: 0.9)
                LinearGradient(stops: [
                    .init(color: band.opacity(0.38), location: 0),
                    .init(color: band.opacity(0), location: 0.28),
                    .init(color: band.opacity(0), location: 0.62),
                    .init(color: band.opacity(0.55), location: 1),
                ], startPoint: .top, endPoint: .bottom)
            }
        )
        .clipShape(RoundedRectangle(cornerRadius: r, style: .circular))
    }
}

extension GlitterDemo {
    /// The web demo's attract: Carbon's ellipse, seven seconds a lap from the upper left, eased in over 1.5 s.
    static func attract(_ t: Double) -> SIMD2<Float> {
        surfacesEllipse(t, lap: 7, from: Double.pi * 0.75, rx: 0.62, ry: 0.46)
    }
}

// MARK: Marble

/// Marble: a jeweller's appointment card in Nero Marquina on a confirmation screen. The card's corners are the
/// cornerRadius knob, as the shader draws them; the name and time sit over a soft scrim from its lower left. A pale
/// stone (luminance over 0.35) gets dark type, a dark scrim turns white and the vein colour turns graphite, as the
/// web's do.
struct MarbleDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// demo.js `luma`: each channel to the power 2.2, over 0.35 is a pale stone.
    private var pale: Bool {
        let c = f.k.c("stone")
        let r: Float = 0.2126 * pow(c.x, 2.2)
        let g: Float = 0.7152 * pow(c.y, 2.2)
        let b: Float = 0.0722 * pow(c.z, 2.2)
        return r + g + b > 0.35
    }
    private var vein: Color { pale ? Color(hex: 0x2B2B2E) : f.k.color("vein") }
    private var ink: Color { pale ? Color(hex: 0x1A1A1C) : Color(hex: 0xF6F1E7) }
    private var scrim: Color { pale ? Color.white.opacity(0.6) : Color.black.opacity(0.72) }

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            // .mb-card and .mb-actions: min(440px, 100vw - 48px) wide.
            let width = max(0, min(440, inner.width - 48))
            VStack(spacing: 26) {
                header
                card(width: width, height: width / 1.586)
                actions
                    .frame(width: width)
                Text("14 Burlington Arcade, London. The viewing room is on the first floor.")
                    .font(cssFont(13))
                    .foregroundStyle(Color(hex: 0x6F6C67))
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: width)
                    .padding(.top, -8)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        // .mb-page: radial-gradient(80% 60% at 50% 40%, #121112, #0A0A0B 60%, #070708).
        .background(surfacesRoom(0x121112, center: UnitPoint(x: 0.5, y: 0.4), mid: 0.6, reach: 0.7))
    }

    private var header: some View {
        VStack(spacing: 14) {
            HStack(spacing: 8) {
                MarbleCheck()
                    .stroke(vein, style: StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round))
                    .frame(width: 14, height: 14)
                Text("Confirmed")
                    .font(cssFont(13, 550))
            }
            .foregroundStyle(vein)
            .padding(.leading, 10)
            .padding(.trailing, 12)
            .padding(.vertical, 6)
            .background(Capsule().fill(vein.opacity(0.12)))
            Text("See you on Thursday")
                .font(cssFont(24, 560))
                .tracking(-0.03 * 24)
                .foregroundStyle(Color(hex: 0xF3F1EC))
                .multilineTextAlignment(.center)
        }
    }

    /// The card, leaning rotateY(x * 6) rotateX(y * 6) with the light.
    private func card(width w: CGFloat, height h: CGFloat) -> some View {
        // The cornerRadius knob, clamped to half the short side as the shader clamps it.
        let r = max(0, min(CGFloat(f.k.f("cornerRadius")), min(w, h) / 2))
        // Reduced motion: the poster frame, level.
        let still: [String: Float] = ["tiltX": 0, "tiltY": 0]
        let lean = (reduceMotion || !f.lean) ? SIMD2<Float>(0, 0) : SIMD2<Float>(f.k.f("tiltX"), f.k.f("tiltY"))
        return ZStack {
            surfacesShadows([SurfacesShadow(y: 50, blur: 90, spread: -40, opacity: 0.95),
                             SurfacesShadow(y: 18, blur: 36, spread: -24, opacity: 0.8)],
                            width: w, height: h, radius: r, lip: 0)
            EffectLayer(f: f, extra: reduceMotion ? still : [:])
                .frame(width: w, height: h)
            face(width: w, height: h, radius: r)
        }
        .frame(width: w, height: h)
        .surfacesLean(y: Double(lean.x) * 6, x: Double(lean.y) * 6)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Appointment card: Vell and Orme, private viewing for Elena Marsh, Thursday 19 March at 4:30 pm")
    }

    /// .mb-face at the web's under-420 sizes (padding 18, the "Jewellers since 1894" line hidden).
    private func face(width w: CGFloat, height h: CGFloat, radius r: CGFloat) -> some View {
        ZStack {
            scrimLayer(width: w, height: h)
            VStack(alignment: .leading, spacing: 0) {
                HStack {
                    Text("Vell & Orme")
                        .font(cssFont(16, 600))
                        .tracking(-0.02 * 16)
                    Spacer(minLength: 0)
                }
                Spacer(minLength: 0)
                VStack(alignment: .leading, spacing: 0) {
                    Text("Private viewing")
                        .font(cssFont(12.5))
                        .opacity(0.7)
                        .padding(.bottom, 4)
                    Text("Elena Marsh")
                        .font(cssFont(22, 560))
                        .tracking(-0.025 * 22)
                    Text("Thursday 19 March \u{00B7} 4:30 pm")
                        .font(cssFont(14))
                        .opacity(0.86)
                        .padding(.top, 6)
                }
            }
            .lineLimit(1)
            .padding(18)
        }
        .frame(width: w, height: h)
        .foregroundStyle(ink)
        .clipShape(RoundedRectangle(cornerRadius: r, style: .circular))
        .allowsHitTesting(false)
    }

    /// radial-gradient(120% 90% at 0% 100%, scrim, transparent 70%): drawn round in a frame stretched until the
    /// circle is 1.2 of the width across, then squashed back so it is 0.9 of the height tall.
    private func scrimLayer(width w: CGFloat, height h: CGFloat) -> some View {
        let stretch = max(0.01, (1.2 * w) / max(1, 0.9 * h))
        return RadialGradient(stops: [
            .init(color: scrim, location: 0),
            .init(color: scrim.opacity(0), location: 0.7),
        ], center: .bottomLeading, startRadius: 0, endRadius: max(1, 1.2 * w))
        .frame(width: w, height: h * stretch)
        .scaleEffect(x: 1, y: 1 / stretch)
        .frame(width: w, height: h)
    }

    private var actions: some View {
        HStack(spacing: 10) {
            DemoButton(title: "Add to Wallet", font: cssFont(15, 600),
                       foreground: pale ? Color(hex: 0xF3F1EC) : Color(hex: 0x17120A), background: vein,
                       height: 44, radius: 12)
            DemoButton(title: "Directions", font: cssFont(15, 600), foreground: Color(hex: 0xF3F1EC),
                       background: Color(hex: 0x19191C), height: 44, radius: 12, stroke: Color.white.opacity(0.075))
        }
    }
}

extension MarbleDemo {
    /// The web demo's attract: the card turns in a slow figure of eight, about nine seconds a lap, eased in from
    /// rest over two seconds.
    static func attract(_ t: Double) -> SIMD2<Float> {
        let s = max(0, t)
        let ease = min(1, s / 2)
        let grow = ease * ease * (3 - 2 * ease)
        let x = 0.7 * sin(s * Double.pi * 2 / 9) * grow
        let y = 0.35 * sin(s * Double.pi * 4 / 9) * grow
        return SIMD2<Float>(Float(x), Float(y))
    }
}

/// The confirmation tick, the SVG in demo.js on a 16 unit box.
private struct MarbleCheck: Shape {
    func path(in rect: CGRect) -> Path {
        let s = min(rect.width, rect.height) / 16
        var path = Path()
        path.move(to: CGPoint(x: rect.minX + 3.5 * s, y: rect.minY + 8.5 * s))
        path.addLine(to: CGPoint(x: rect.minX + 6.5 * s, y: rect.minY + 11.5 * s))
        path.addLine(to: CGPoint(x: rect.minX + 12.5 * s, y: rect.minY + 4.5 * s))
        return path
    }
}

// MARK: Foil

/// Foil: a Nocturne VIP pass in a ticket wallet, in silver security foil. One spring drives the light and the
/// pass's lean, rotateY(x * 3) rotateX(-y * 3), round the spec's resting light. Replay sweeps the light across the
/// pass and back over three seconds, as the web's footer button does.
struct FoilDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// When the demo's Replay was tapped.
    @State private var replayAt: Date?

    /// The spec's resting light (inputs tiltX 0.22, tiltY -0.14).
    static let rest = SIMD2<Float>(0.22, -0.14)

    /// The light this frame: the rig's, or demo.js's replay sweep, rest.x + 0.65 sin(2 pi s / 3) for three seconds.
    /// The sweep is blended in from the rig and back out to it over the follow spring's own 170 ms, so nothing jumps.
    /// Reduced motion holds the resting light.
    private var light: SIMD2<Float> {
        if reduceMotion { return Self.rest }
        let rig = SIMD2<Float>(f.k.f("tiltX"), f.k.f("tiltY"))
        guard f.live, let at = replayAt else { return rig }
        let s = f.now.timeIntervalSince(at)
        guard s >= 0, s < 3 else { return rig }
        let sweep = Self.rest + SIMD2<Float>(Float(0.65 * sin(s / 3 * 2 * Double.pi)), 0)
        let w = Float(min(1, s / 0.17, (3 - s) / 0.17))
        let e = w * w * (3 - 2 * w)
        return rig + (sweep - rig) * e
    }

    var body: some View {
        let light = self.light
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            // .fo-card and its rows: min(500px, 100%) inside the stage's 24 point padding.
            let width = max(0, min(500, inner.width - 48))
            VStack(spacing: 32) {
                heading
                    .frame(width: width)
                card(width: width, height: width / 1.586, stage: geo.size.width, light: light)
                details
                    .frame(width: width)
                footer
                    .frame(width: width)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        // .fo-stage: radial-gradient(ellipse at 50% 45%, #181A1E, #090A0C 70%), the ellipse reaching the corners.
        .background(
            Rectangle().fill(EllipticalGradient(stops: [
                .init(color: Color(hex: 0x181A1E), location: 0),
                .init(color: Color(hex: 0x090A0C), location: 0.7),
            ], center: UnitPoint(x: 0.5, y: 0.45), startRadiusFraction: 0, endRadiusFraction: 0.71))
        )
    }

    private var heading: some View {
        HStack(alignment: .center, spacing: 8) {
            Text("Your tickets")
                .font(cssFont(22, 540))
                .tracking(-0.025 * 22)
                .foregroundStyle(Color(hex: 0xEFEFEC))
            Spacer(minLength: 0)
            Text("1 upcoming event")
                .font(cssFont(13))
                .foregroundStyle(Color(hex: 0x7D818A))
        }
        .lineLimit(1)
    }

    private func card(width w: CGFloat, height h: CGFloat, stage: CGFloat, light: SIMD2<Float>) -> some View {
        // On a phone whose tilt drives the light the pass does not lean on top of the tilt.
        let lean = f.lean ? light : SIMD2<Float>(0, 0)
        return ZStack {
            // box-shadow: 0 32px 80px -25px #000b.
            surfacesShadows([SurfacesShadow(y: 32, blur: 80, spread: -25, opacity: 0xBB / 255)],
                            width: w, height: h, radius: 22, lip: 0)
            EffectLayer(f: f, extra: ["tiltX": light.x, "tiltY": light.y])
                .frame(width: w, height: h)
            face(stage: stage)
                .frame(width: max(0, w - 2), height: max(0, h - 2))
        }
        .frame(width: w, height: h)
        .surfacesLean(y: Double(lean.x) * 3, x: Double(-lean.y) * 3)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Nocturne VIP pass: After hours, live at the Roundhouse, Saturday 24 October, admits one")
    }

    /// .fo-face, inset 1 point: a pale wash from the left, the act, the night and the door, in near-black ink.
    /// Padding is clamp(22px, 5vw, 32px) of the stage.
    private func face(stage: CGFloat) -> some View {
        let pad = min(32, max(22, 0.05 * stage))
        return VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .center, spacing: 8) {
                Text("Nocturne")
                    .font(cssFont(16, 700))
                    .tracking(-0.025 * 16)
                Spacer(minLength: 0)
                Text("VIP access")
                    .font(cssFont(12, 650))
                    .padding(.horizontal, 11)
                    .padding(.vertical, 5)
                    .overlay(Capsule().strokeBorder(Color(hex: 0x111827, opacity: 0x70 / 255), lineWidth: 1))
            }
            Spacer(minLength: 0)
            VStack(alignment: .leading, spacing: 10) {
                // line-height 0.94: the two lines pulled together.
                VStack(alignment: .leading, spacing: -9) {
                    Text("After")
                    Text("hours.")
                }
                .font(cssFont(36, 680))
                .tracking(-0.05 * 36)
                Text("Live at the Roundhouse")
                    .font(cssFont(12, 550))
            }
            Spacer(minLength: 0)
            HStack(alignment: .bottom, spacing: 20) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Saturday 24 October")
                        .font(cssFont(11, 550))
                    Text("Doors 7 pm \u{00B7} North entrance")
                        .font(cssFont(13, 650))
                }
                Spacer(minLength: 0)
                VStack(alignment: .trailing, spacing: 1) {
                    Text("Admits one")
                        .font(cssFont(12))
                    Text("0048")
                        .font(cssFont(16, 650))
                }
            }
        }
        .lineLimit(1)
        .foregroundStyle(Color(hex: 0x10131A))
        .padding(pad)
        .background(LinearGradient(stops: [
            .init(color: Color(hex: 0xD6D9DD, opacity: 0x48 / 255), location: 0),
            .init(color: Color(hex: 0xD6D9DD, opacity: 0), location: 0.72),
        ], startPoint: .leading, endPoint: .trailing))
        .clipShape(RoundedRectangle(cornerRadius: 22, style: .circular))
        .allowsHitTesting(false)
    }

    private var details: some View {
        HStack(alignment: .top, spacing: 20) {
            VStack(alignment: .leading, spacing: 7) {
                Text("Maya Sterling")
                    .font(cssFont(14))
                    .foregroundStyle(Color(hex: 0xA7A9B0))
                Text("Ticket holder")
                    .font(cssFont(12))
                    .foregroundStyle(Color(hex: 0x666B76))
            }
            Spacer(minLength: 0)
            VStack(alignment: .leading, spacing: 7) {
                Text("Balcony \u{00B7} Row A")
                    .font(cssFont(14))
                    .foregroundStyle(Color(hex: 0xA7A9B0))
                Text("Reserved seating")
                    .font(cssFont(12))
                    .foregroundStyle(Color(hex: 0x666B76))
            }
        }
        .lineLimit(1)
    }

    private var footer: some View {
        HStack(alignment: .center, spacing: 12) {
            Text("Turn your pass toward the light")
                .font(cssFont(12))
                .foregroundStyle(Color(hex: 0x6C717C))
                .lineLimit(1)
            Spacer(minLength: 0)
            DemoButton(title: "Replay", font: cssFont(12), foreground: Color(hex: 0xD0D2D8),
                       background: Color.white.opacity(0x05 / 255), height: 35, radius: 10,
                       stroke: Color.white.opacity(0x16 / 255), fullWidth: false, action: replay)
        }
    }

    /// demo.js's Replay: the sweep starts now and the attract ends (the tap on the stage already ended it).
    /// Reduced motion and a frozen clock keep the light still, as the web's still() does.
    private func replay() {
        guard f.live, !reduceMotion, Showcase.frozen == nil else { return }
        replayAt = Date()
    }
}

extension FoilDemo {
    /// The web demo's attract: until the first touch the light drifts round its rest on two slow sines.
    static func attract(_ t: Double) -> SIMD2<Float> {
        rest + SIMD2<Float>(Float(0.42 * sin(t * 0.3)), Float(0.24 * sin(t * 0.23)))
    }
}
