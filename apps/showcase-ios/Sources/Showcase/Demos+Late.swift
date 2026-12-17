import SwiftUI

// Late effects: Breath, Crackle and Chalk.
// Breath is a weather app behind a fogged window; the finger trail (and the scripted attract stroke) reaches the
// shader through `f.k`, so the demo only draws the effect full-bleed under its content. Crackle is a tile on a
// ceramics product page, lit through its InputRig (tilt, finger, then the demo.js attract ellipse). Chalk is a cafe
// board that writes its headline: like FilamentDemo it computes its own effect clock from the raw `f.t`, so it can
// run the demo.js attract loop (write, hold, wipe, write again) and its 400 ms wipe on cards and on the detail page.

// MARK: Breath

/// Breath: a cold morning in a weather app, seen through a fogged window (effects/breath/web/demo.js). The window
/// is the effect, full-bleed; the forecast sits over it. A pale accent (luminance over 0.86, the Daylight preset)
/// is the web's `data-pale` page: dark ink on a light wash.
struct BreathDemo: View {
    let f: DemoFrame

    /// demo.js: the accent's luminance from its 8-bit channels, over 0.86.
    private var pale: Bool {
        let c = f.k.c("accent")
        return 0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z > 0.86
    }

    private var ink: Color { pale ? Color(hex: 0x14212A) : Color(hex: 0xF3F1EC) }
    /// The web's secondary lines: #f3f1ec at a per-line alpha on the dark page, #263a47b0 on the pale one.
    private func soft(_ alpha: Double) -> Color {
        pale ? Color(hex: 0x263A47, opacity: 0.69) : Color(hex: 0xF3F1EC, opacity: alpha)
    }

    var body: some View {
        ZStack {
            Color(hex: 0x182126)
            EffectLayer(f: f)
            wash.allowsHitTesting(false)
            content
                .foregroundStyle(ink)
                .padding(.horizontal, 24)
                .padding(.vertical, 28)
                .padding(f.insets)
                .frame(maxWidth: 800)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                // The web's stage takes no pointer events: every touch reaches the glass.
                .allowsHitTesting(false)
        }
    }

    /// `.br-stage`'s gradient over the canvas.
    private var wash: some View {
        let stops: [Gradient.Stop]
        if pale {
            stops = [
                .init(color: Color(hex: 0xEDF0EC, opacity: 0.25), location: 0),
                .init(color: Color(hex: 0xEDF0EC, opacity: 0), location: 0.6),
                .init(color: Color(hex: 0xEDF0EC, opacity: 0.4), location: 1),
            ]
        } else {
            stops = [
                .init(color: Color(hex: 0x05090E, opacity: 0.333), location: 0),
                .init(color: Color(hex: 0x05090E, opacity: 0), location: 0.44),
                .init(color: Color(hex: 0x05090E, opacity: 0), location: 0.6),
                .init(color: Color(hex: 0x05090E, opacity: 0.6), location: 1),
            ]
        }
        return LinearGradient(stops: stops, startPoint: .top, endPoint: .bottom)
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 0) {
            nav
            current.padding(.top, 66)
            Spacer(minLength: 24)
            bottom
        }
    }

    private var nav: some View {
        HStack(spacing: 8) {
            HStack(spacing: 6) {
                BreathArrow()
                    .stroke(ink, style: StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round))
                    .frame(width: 20, height: 20)
                Text("Weather").font(cssFont(14, 600)).foregroundStyle(ink)
            }
            Spacer(minLength: 8)
            Text("Wednesday, 14 October")
                .font(cssFont(14, 500))
                .foregroundStyle(pale ? ink : Color(hex: 0xF3F1EC, opacity: 0.74))
        }
        .accessibilityElement(children: .combine)
    }

    private var current: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Copenhagen")
                .font(cssFont(21, 500))
                .tracking(-0.025 * 21)
                .padding(.bottom, 8)
            // 88 points (clamp(88px, 13vw, 116px) at phone width) on a line height of 1.
            Text("4\u{00B0}")
                .font(cssFont(88, 330))
                .tracking(-0.075 * 88)
                .frame(height: 88)
                .padding(.bottom, 12)
            Text("Cold and overcast")
                .font(cssFont(17, 450))
                .padding(.bottom, 8)
            Text("Feels like 2 degrees")
                .font(cssFont(14))
                .foregroundStyle(soft(0.68))
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Copenhagen, 4 degrees, cold and overcast, feels like 2 degrees")
    }

    private var bottom: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Wipe the window to see outside")
                .font(cssFont(13))
                .foregroundStyle(soft(0.6))
                .padding(.bottom, 24)
            VStack(spacing: 0) {
                Rectangle()
                    .fill(pale ? Color(hex: 0x14212A, opacity: 0.19) : Color.white.opacity(0.14))
                    .frame(height: 1)
                HStack(alignment: .top, spacing: 14) {
                    hour("Now", "4\u{00B0}", "Overcast")
                    hour("09:00", "5\u{00B0}", "Cloudy")
                    hour("10:00", "6\u{00B0}", "Cloudy")
                    hour("11:00", "7\u{00B0}", "Clearing")
                }
                .padding(.top, 20)
            }
            Text("Wind W 14 km/h \u{00B7} Humidity 89% \u{00B7} Sunset 18:12")
                .font(cssFont(12))
                .foregroundStyle(soft(0.52))
                .padding(.top, 24)
        }
    }

    private func hour(_ time: String, _ degree: String, _ sky: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(time)
                .font(cssFont(12))
                .foregroundStyle(soft(0.6))
                .padding(.bottom, 12)
            Text(degree)
                .font(cssFont(22, 470))
                .tracking(-0.035 * 22)
            Text(sky)
                .font(cssFont(12))
                .foregroundStyle(soft(0.69))
                .lineLimit(1)
                .minimumScaleFactor(0.85)
                .padding(.top, 7)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

/// The nav's arrow, the SVG in breath's demo.js on a 24 unit box.
private struct BreathArrow: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: 4, y: 10))
        p.addLine(to: CGPoint(x: 20, y: 4))
        p.addLine(to: CGPoint(x: 14, y: 20))
        p.addLine(to: CGPoint(x: 11, y: 13))
        p.closeSubpath()
        return p.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY)
            .scaledBy(x: rect.width / 24, y: rect.height / 24))
    }
}

// MARK: Crackle

/// Crackle: a product page in a ceramics shop (effects/crackle/web/demo.js). The effect is the tile itself, square,
/// clearing round its own corners; its shadow falls away from the light. Name, price and button sit under it.
struct CrackleDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Add to basket says it is done; a second press undoes it, as on the web.
    @State private var added = false
    private let ink = Color(hex: 0xF3F1EC)
    private let soft = Color(hex: 0xA6A29B)
    private let muted = Color(hex: 0x6F6C67)

    /// The light the tile is drawn with: the rig's, or demo.js's reduced-motion poster light.
    private var light: SIMD2<Float> {
        reduceMotion ? SIMD2<Float>(0.2, 0.05) : SIMD2<Float>(f.k.f("tiltX"), f.k.f("tiltY"))
    }

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            // demo.js size(): min(380, window - 48, (height - 270) * 0.98), at least 200.
            let fitted = min(380, inner.width - 48, (inner.height - 270) * 0.98)
            let width = max(200, fitted.rounded())
            VStack(spacing: 22) {
                VStack(alignment: .leading, spacing: 18) {
                    tile(width: width)
                    info
                }
                .frame(width: width)
                Text(f.live && !f.lean ? "Turn your phone" : "Drag across the tile to move the light")
                    .font(cssFont(13.5))
                    .tracking(0.0675)
                    .foregroundStyle(muted)
                    .multilineTextAlignment(.center)
                    .frame(minHeight: 34)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(
            RadialGradient(stops: [
                .init(color: Color(hex: 0x121214), location: 0),
                .init(color: Color(hex: 0x0A0A0B), location: 0.56),
                .init(color: Color(hex: 0x070708), location: 1),
            ], center: UnitPoint(x: 0.5, y: 0.4), startRadius: 0, endRadius: 520)
        )
    }

    /// The tile and its `::before` shadow: inset 6% 5% -3%, 28 point corners, blurred 22, moved away from the light.
    private func tile(width w: CGFloat) -> some View {
        let p = light
        let sx = CGFloat(-p.x * 10)
        let sy = CGFloat(10 + p.y * 8)
        let still: [String: Float] = ["tiltX": 0.2, "tiltY": 0.05]
        return ZStack {
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .fill(Color.black.opacity(0.75))
                .frame(width: w * 0.9, height: w * 0.97)
                .blur(radius: 22)
                .offset(x: sx, y: 0.015 * w + sy)
            EffectLayer(f: f, extra: reduceMotion ? still : [:])
                .frame(width: w, height: w)
        }
        .frame(width: w, height: w)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("A glazed celadon tile with a fine crackle")
    }

    private var info: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Hollin Ceramics")
                .font(cssFont(13, 500))
                .tracking(0.065)
                .foregroundStyle(muted)
            Text("Celadon Crackle")
                .font(cssFont(21, 560))
                .tracking(-0.025 * 21)
                .foregroundStyle(ink)
            Text("Hand-glazed stoneware tile, 10 by 10 cm. Every tile crazes its own way as it cools in the kiln.")
                .font(cssFont(14.5, 420))
                .lineSpacing(7)
                .foregroundStyle(soft)
                .fixedSize(horizontal: false, vertical: true)
            buy.padding(.top, 12)
        }
    }

    private var buy: some View {
        HStack(alignment: .center, spacing: 16) {
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text("\u{00A3}8.40")
                    .font(cssFont(20, 500))
                    .tracking(-0.4)
                    .foregroundStyle(ink)
                Text("per tile")
                    .font(cssFont(13, 450))
                    .foregroundStyle(muted)
            }
            Spacer(minLength: 0)
            DemoButton(title: added ? "Added to basket" : "Add to basket", font: cssFont(14, 560), foreground: Color(hex: 0x0A0A0B),
                       background: ink, height: 40, radius: 10, fullWidth: false, action: { added.toggle() })
        }
    }
}

extension CrackleDemo {
    /// The web demo's attract: an ellipse round the tile's centre, about seven seconds a lap, starting at the
    /// upper left (three eighths of a turn) and eased in over the first second and a half.
    static func attract(_ t: Double) -> SIMD2<Float> {
        let s = max(0, t)
        let ease = min(1, s / 1.5)
        let grow = ease * ease * (3 - 2 * ease)
        let a = s * (2 * Double.pi / 7) + Double.pi * 0.75
        let x = 0.55 * cos(a) * grow
        let y = 0.4 * sin(a) * grow
        return SIMD2<Float>(Float(x), Float(y))
    }
}

// MARK: Chalk

/// Chalk: the board outside a cafe (effects/chalk/web/demo.js). The effect is the slate: it draws the board and
/// writes "Today: cardamom buns" across it from chalk-atlas.png, fitted to the board by the shader. The rest of the
/// menu is set on the slate in the chalk's colour. A dark accent (luminance under 0.45, the Whiteboard preset) is
/// the light treatment: the shader turns the slate white and the set lines go dark, as the web's `data-white` does.
///
/// The clock is the demo's own, from the raw `f.t` (cards and the detail page alike, as FilamentDemo does). Until
/// the first tap or Replay it runs demo.js's attract: a 0.5 s pause on the blank slate, the line written and held,
/// then 7.6 s after opening (every 7.5 s after that) the finished board fades out over 400 ms onto a clean one and
/// the stick comes back. A tap lets the line in progress finish and stops there; Replay writes it once from blank.
struct ChalkDemo: View {
    let f: DemoFrame
    /// The demo clock at the first tap on the detail page: the attract cycle running then is the last one.
    @State private var stoppedAt: Double?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// The spec's settleAt: the clock stops on the finished board.
    static let settle = 5.5
    /// The pause on the blank slate before the stick touches it.
    static let lead = 0.5
    /// The wipe between two attract writes.
    static let wipeLength = 0.4
    /// demo.js `hold`: max(doneAt, 8 - lead - wipe). doneAt = min(5.5, write + 1.8) never passes 5.5, so 7.1 always.
    static let hold = 7.1

    var body: some View {
        let b = board
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            // The phone rule: min(100vw - 32px, (100vh - 150px) * 0.86) wide, 0.86 to 1.
            let width = max(0, min(inner.width - 32, (inner.height - 150) * 0.86))
            VStack(spacing: 28) {
                boardFrame(width: width, height: width / 0.86, b)
                replay
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(
            RadialGradient(stops: [
                .init(color: Color(hex: 0x151413), location: 0),
                .init(color: Color(hex: 0x0B0B0C), location: 0.54),
                .init(color: Color(hex: 0x070708), location: 1),
            ], center: UnitPoint(x: 0.5, y: 0.42), startRadius: 0, endRadius: 520)
        )
        .contentShape(Rectangle())
        // demo.js: the first pointerdown anywhere on the stage ends the attract loop.
        .simultaneousGesture(TapGesture().onEnded { stopAttract() }, including: f.live ? .all : .none)
    }

    /// The effect time to draw and the wipe's opacity (the finished board fading out over the clean one).
    private var board: (t: Double, wipe: Double) {
        if Showcase.frozen != nil { return (Double(f.t), 0) }
        if reduceMotion { return (Self.settle, 0) }
        let c = max(0, Double(f.t))
        // Replay restarts the detail clock, so after one it is a plain one-shot: pause, write, hold.
        if f.live && f.replays > 0 { return (min(max(c - Self.lead, 0), Self.settle), 0) }
        if f.live, let stoppedAt { return Self.attractBoard(c, cycleAt: stoppedAt) }
        return Self.attractBoard(c, cycleAt: c)
    }

    /// Where the attract cycle running at clock `c` began, and how long its stick waits: the first waits the lead,
    /// every later one the wipe (demo.js sets t0 = wipe start + wipe - lead, so the line starts as the wipe ends).
    static func cycle(_ c: Double) -> (start: Double, wait: Double) {
        let first = lead + hold
        if c < first { return (0, lead) }
        let period = hold + wipeLength
        let n = ((c - first) / period).rounded(.down)
        return (first + n * period, wipeLength)
    }

    /// The board at clock `c` in the attract cycle that was running at `s` (`s == c` while attracting).
    static func attractBoard(_ c: Double, cycleAt s: Double) -> (t: Double, wipe: Double) {
        let cyc = cycle(s)
        let local = c - cyc.start
        let t = min(max(local - cyc.wait, 0), settle)
        var wipe = 0.0
        if cyc.start > 0 && local < wipeLength {
            // cubic-bezier(0.4, 0, 0.6, 1) on the snapshot's opacity, as a smoothstep.
            let u = min(max(local / wipeLength, 0), 1)
            wipe = 1 - u * u * (3 - 2 * u)
        }
        return (t, wipe)
    }

    private func stopAttract() {
        guard f.live, Showcase.frozen == nil, f.replays == 0, stoppedAt == nil else { return }
        stoppedAt = max(0, Double(f.t))
    }

    // MARK: The board

    /// The demo's light treatment, from the accent's luminance.
    private var white: Bool {
        let c = f.k.c("accent")
        return 0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z < 0.45
    }

    /// The set lines' colour at an alpha: off-white chalk, or the whiteboard's dark ink.
    private func chalk(_ alpha: Double) -> Color {
        white ? Color(red: 30 / 255, green: 30 / 255, blue: 28 / 255).opacity(alpha)
            : Color(red: 241 / 255, green: 238 / 255, blue: 228 / 255).opacity(alpha)
    }

    /// The ash frame (8 points of padding at phone width) round the board.
    private func boardFrame(width w: CGFloat, height h: CGFloat, _ b: (t: Double, wipe: Double)) -> some View {
        let bw = max(0, w - 16)
        let bh = max(0, h - 16)
        return slate(width: bw, height: bh, b)
            .padding(8)
            .frame(width: w, height: h)
            .background(
                RoundedRectangle(cornerRadius: 8, style: .continuous)
                    .fill(LinearGradient(stops: [
                        .init(color: Color(hex: 0x2D2A26), location: 0),
                        .init(color: Color(hex: 0x1F1D1A), location: 0.6),
                        .init(color: Color(hex: 0x262320), location: 1),
                    ], startPoint: UnitPoint(x: 0.33, y: 0), endPoint: UnitPoint(x: 0.67, y: 1)))
                    .shadow(color: .black.opacity(0.4), radius: 1.5, y: 2)
                    .shadow(color: .black.opacity(0.75), radius: 30, y: 30)
            )
            .overlay(alignment: .top) {
                Rectangle().fill(Color.white.opacity(0.06)).frame(height: 1).padding(.horizontal, 6)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Chalkboard menu from Fernhill Caf\u{00E9}: Today, cardamom buns. Cardamom bun 3.80, cinnamon knot 3.60, flat white 3.40.")
    }

    private func slate(width w: CGFloat, height h: CGFloat, _ b: (t: Double, wipe: Double)) -> some View {
        ZStack(alignment: .topLeading) {
            EffectLayer(f: DemoFrame(effect: f.effect, t: Float(b.t), k: f.k))
            if b.wipe > 0 {
                // The snapshot of the finished board, fading out over the clean slate.
                EffectLayer(f: DemoFrame(effect: f.effect, t: Float(Self.settle), k: f.k))
                    .opacity(b.wipe)
            }
            face(width: w, height: h)
        }
        .frame(width: w, height: h)
        .clipShape(RoundedRectangle(cornerRadius: 3, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 3, style: .continuous).strokeBorder(Color.black.opacity(0.5), lineWidth: 1))
    }

    /// The shader's fit of the line (specs/chalk.yaml): view points per design point, keeping a margin of 7% of
    /// the width (at least 18 points) each side, grown by at most 60%. 733.842 x 57.344 is the ink's box.
    static func fit(_ w: CGFloat, _ h: CGFloat) -> CGFloat {
        let margin = max(18, 0.07 * w)
        let across = (w - 2 * margin) / 733.842
        let down = (h - 2 * margin) / 57.344
        return min(max(min(across, down), 0.05), 1.6)
    }

    /// The set lines at the phone sizes: the cafe top left, the menu under the headline.
    private func face(width w: CGFloat, height h: CGFloat) -> some View {
        let menuTop = h * 0.5 + 28.7 * Self.fit(w, h) + h * 0.09
        return ZStack(alignment: .topLeading) {
            VStack(alignment: .leading, spacing: 2) {
                Text("Fernhill Caf\u{00E9}").font(cssFont(12.5, 600)).foregroundStyle(chalk(white ? 0.85 : 0.8))
                Text("Tuesday, from 8am").font(cssFont(12.5, 460)).foregroundStyle(chalk(0.55))
            }
            .tracking(0.0625)
            .padding(.leading, 0.07 * w)
            .padding(.top, 0.08 * h)
            VStack(spacing: 10) {
                item("Cardamom bun", "3.80")
                item("Cinnamon knot", "3.60")
                item("Flat white", "3.40")
            }
            .padding(.horizontal, 0.09 * w)
            .padding(.top, menuTop)
        }
        .frame(width: w, height: h, alignment: .topLeading)
        .allowsHitTesting(false)
    }

    private func item(_ name: String, _ price: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            Text(name).foregroundStyle(chalk(white ? 0.82 : 0.9))
            ChalkLeader()
                .stroke(chalk(white ? 0.3 : 0.28), style: StrokeStyle(lineWidth: 1.5, lineCap: .round, dash: [0.01, 3]))
                .frame(height: 1.5)
                .offset(y: -3)
            Text(price).foregroundStyle(chalk(0.62))
        }
        .font(cssFont(14, 440))
        .frame(maxWidth: .infinity)
    }

    /// The demo's Replay, as Wet Ink's: gone under reduced motion, where nothing writes.
    private var replay: some View {
        DemoButton(title: "Replay", systemImage: "arrow.counterclockwise", font: cssFont(14, 550),
                   foreground: Color(hex: 0xF3F1EC), background: Color(hex: 0x19191C), height: 40,
                   stroke: Color.white.opacity(0.06), fullWidth: false, action: f.actions.replay)
            .frame(minHeight: 40)
            .opacity(reduceMotion ? 0 : 1)
            .allowsHitTesting(!reduceMotion)
            .accessibilityHidden(reduceMotion)
    }
}

/// The dotted leader between a menu item and its price: a line along the middle of its box.
private struct ChalkLeader: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: rect.minX, y: rect.midY))
        p.addLine(to: CGPoint(x: rect.maxX, y: rect.midY))
        return p
    }
}
