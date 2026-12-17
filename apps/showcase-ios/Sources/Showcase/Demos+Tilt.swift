import SwiftUI

// Tilt effects: Level, Parallax, Lacquer and Terrazzo. The phone's tilt (or a finger) moves each one through its
// InputRig; until the first real input the rig runs the demo.js attract motion, and cards run it always. Level and
// Parallax draw their line from their glyph atlas (the generated views load it); everything round it is SwiftUI.
// Sizes are the web demos' phone layout (their 480, 520 and 600 point queries), since the stage is always a phone.

/// The hint under a tilt demo: the tilt line while the phone's tilt drives the inputs, otherwise the finger line.
private func tiltHint(_ f: DemoFrame, tilt: String, finger: String) -> String {
    // On the detail page `lean` is off exactly when the phone's tilt drives the inputs and no finger is down.
    f.live && !f.lean ? tilt : finger
}

/// The dark room a tilt demo stands in: the web's radial background.
private func tiltRoom(_ center: UnitPoint, _ stops: [Gradient.Stop], radius: CGFloat = 520) -> some View {
    RadialGradient(stops: stops, center: center, startRadius: 0, endRadius: radius)
}

// MARK: Level

/// Level: a hydration card (effects/level/web/demo.js). The shader draws "1.8 L" filled with water that stays
/// level against the phone's tilt (or a finger) and sloshes after each change.
struct LevelDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    private let muted = Color(hex: 0x6F6C67)
    private let soft = Color(hex: 0xA6A29B)

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            let width = max(0, min(460, inner.width - 40))
            VStack(spacing: 24) {
                card(width: width)
                Text(hint)
                    .font(cssFont(13))
                    .foregroundStyle(muted)
                    .multilineTextAlignment(.center)
                    .frame(minHeight: 36)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(tiltRoom(UnitPoint(x: 0.5, y: 0.42), [
            .init(color: Color(hex: 0x101419), location: 0),
            .init(color: Color(hex: 0x070708), location: 0.8),
        ]))
    }

    /// Reduced motion holds the water still, so the hint states the total instead (the web's reduce path).
    private var hint: String {
        if reduceMotion { return "1.8 of 2.5 L today" }
        return tiltHint(f, tilt: "Tilt your phone to keep the water level", finger: "Drag across the water to tilt it")
    }

    /// The card at the web's phone padding (24 by 20); the numerals are 3.75 wide, as `.lv-number` is.
    private func card(width: CGFloat) -> some View {
        let number = max(0, width - 40)
        return VStack(spacing: 0) {
            HStack(alignment: .center, spacing: 16) {
                Text("Hydration")
                    .font(cssFont(22, 540))
                    .tracking(-0.032 * 22)
                    .foregroundStyle(Color(hex: 0xF3F1EC))
                Spacer(minLength: 0)
                Text("Today").font(cssFont(13)).foregroundStyle(muted)
            }
            EffectLayer(f: f)
                .frame(width: number, height: number / 3.75)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("1.8 litres of water")
                .padding(.top, 36)
                .padding(.bottom, 18)
            Text("1.8 of 2.5 L today")
                .font(cssFont(14))
                .foregroundStyle(soft)
                .multilineTextAlignment(.center)
            footer.padding(.top, 30)
        }
        .padding(.vertical, 24)
        .padding(.horizontal, 20)
        .frame(width: width)
        .background(Color(hex: 0x101215))
        .overlay(alignment: .top) { Rectangle().fill(Color(hex: 0xF3F1EC, opacity: 0.045)).frame(height: 1) }
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        .background(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(Color(hex: 0x101215))
                .shadow(color: .black.opacity(0.55), radius: 26, y: 28)
        )
    }

    private var footer: some View {
        VStack(spacing: 0) {
            Hairline(color: Color(hex: 0xF3F1EC, opacity: 0.06))
            HStack(alignment: .firstTextBaseline, spacing: 20) {
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text("Daily goal")
                    Text("2.5 L").font(cssFont(13, 500)).foregroundStyle(soft)
                }
                Spacer(minLength: 0)
                Text("A little more to go")
            }
            .font(cssFont(13))
            .foregroundStyle(muted)
            .padding(.top, 20)
        }
    }
}

extension LevelDemo {
    /// The web demo's attract: the target sways on two slow sines until the first real input.
    static func attract(_ t: Double) -> SIMD2<Float> {
        SIMD2<Float>(Float(0.58 * sin(t * 0.48)), Float(0.12 * sin(t * 0.31)))
    }

    /// Seconds since the attract target last moved, as the demo samples it: a move counts once the target is more
    /// than 0.055 (summed over both axes) from where it was last sampled, checked every frame. This replays that
    /// sampling at 60 frames a second over the last 4 seconds (every gap between samples is shorter), so it stays a
    /// pure function of `t`. Before the first sample the age runs on from the 4 seconds the demo starts with.
    static func attractAge(_ t: Double) -> Double {
        let hz = 60.0
        let first = max(0, ((t - 4) * hz).rounded(.down))
        let last = max(first, (t * hz).rounded(.down))
        var sampled = first == 0 ? SIMD2<Float>(0, 0) : attract(first / hz)
        var changed = first == 0 ? -4 : first / hz
        var frame = first + 1
        while frame <= last + 1 {
            // The final step is `t` itself, so the age is exact at the frame being drawn.
            let at = frame > last ? t : frame / hz
            let p = attract(at)
            if abs(p.x - sampled.x) + abs(p.y - sampled.y) > 0.055 {
                changed = at
                sampled = p
            }
            frame += 1
        }
        return max(0, t - changed)
    }
}

// MARK: Parallax

/// Parallax: the home screen of a night-train app (effects/parallax/web/demo.js). "Go further" is cut out of the
/// page and the tilt (or a finger) slides the night lights behind the letters. At phone width the web column is
/// top-aligned and taller than the screen, so the bottom of it sits under the panel on the detail page.
struct ParallaxDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Find a sleeper says it is done; a second press undoes it, as on the web.
    @State private var searched = false
    private let ink = Color(hex: 0xF3F1EC)
    private let soft = Color(hex: 0xA6A29B)
    private let muted = Color(hex: 0x6F6C67)

    var body: some View {
        GeometryReader { geo in
            let width = max(0, min(780, geo.size.width - 40))
            column(width: width)
                .frame(width: width)
                .padding(.top, f.insets.top + 20)
                .frame(width: geo.size.width, height: geo.size.height, alignment: .top)
        }
        .background(tiltRoom(UnitPoint(x: 0.5, y: 0.38), [
            .init(color: Color(hex: 0x0E0D0D), location: 0),
            .init(color: Color(hex: 0x090909), location: 0.55),
            .init(color: Color(hex: 0x070708), location: 1),
        ]))
    }

    private func column(width: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            bar
            Text("Sleeper trains, winter timetable")
                .font(cssFont(14))
                .foregroundStyle(soft)
                .padding(.top, 36)
                .padding(.bottom, 10)
            // `.px-head`: the full column wide at 6.4 to 1, nudged left by 0.6% as the web nudges it.
            EffectLayer(f: f)
                .frame(width: width, height: width / 6.4)
                .offset(x: -0.006 * width)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Go further")
            sub.padding(.top, 18)
            search.padding(.top, 30)
            routes.padding(.top, 26)
            Text(tiltHint(f, tilt: "Tip your phone", finger: "Drag across the page to tip it"))
                .font(cssFont(13))
                .foregroundStyle(muted)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity, minHeight: 34)
                .opacity(reduceMotion ? 0 : 1)
                .padding(.top, 22)
        }
    }

    private var bar: some View {
        HStack(spacing: 8) {
            HStack(spacing: 9) {
                Circle()
                    .fill(f.accent)
                    .frame(width: 8, height: 8)
                    .shadow(color: f.accent, radius: 6)
                Text("Nightline")
                    .font(cssFont(13.5, 600))
                    .tracking(-0.135)
                    .foregroundStyle(ink)
            }
            Spacer(minLength: 8)
            Text("Trips \u{00B7} Account")
                .font(cssFont(13.5))
                .foregroundStyle(soft)
        }
    }

    /// One paragraph with the bold run inline, as the web's `<b>` sits in its `<p>`.
    private var sub: some View {
        let lead = Text("Board in Paris at 19:40 and ").font(cssFont(15)).foregroundColor(soft)
        let bold = Text("wake up in Vienna, Rome or Barcelona.").font(cssFont(15, 560)).foregroundColor(ink)
        let tail = Text(" Private cabins, breakfast at the window.").font(cssFont(15)).foregroundColor(soft)
        return (lead + bold + tail)
            .lineSpacing(5)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: 520, alignment: .leading)
    }

    /// The search form as it wraps under 600 points: the two fields share a row, the button takes the next.
    private var search: some View {
        VStack(spacing: 8) {
            HStack(spacing: 0) {
                field("From", "Paris Gare de l\u{2019}Est")
                field("To", "Anywhere overnight")
                    .overlay(alignment: .leading) {
                        Rectangle().fill(Color(hex: 0xF3F1EC, opacity: 0.06)).frame(width: 1)
                    }
            }
            DemoButton(title: searched ? "Showing tonight\u{2019}s sleepers" : "Find a sleeper", font: cssFont(15, 600),
                       foreground: Color(hex: 0x140A05), background: f.accent, height: 50, radius: 12,
                       action: { searched.toggle() })
        }
        .padding(7)
        .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Color(hex: 0x121214)))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Color(hex: 0xF3F1EC, opacity: 0.05)))
    }

    private func field(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(label).font(cssFont(12)).foregroundStyle(muted)
            Text(value)
                .font(cssFont(15, 540))
                .foregroundStyle(ink)
                .lineLimit(1)
                .truncationMode(.tail)
        }
        .padding(.vertical, 6)
        .padding(.horizontal, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var routes: some View {
        VStack(spacing: 10) {
            route("Vienna", "13 h 40 m", "from \u{20AC}69")
            route("Rome", "15 h 05 m", "from \u{20AC}84")
            route("Barcelona", "11 h 20 m", "from \u{20AC}59")
        }
    }

    private func route(_ city: String, _ time: String, _ price: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(city)
                .font(cssFont(15, 560))
                .tracking(-0.15)
                .foregroundStyle(ink)
            HStack(spacing: 8) {
                Text(time).foregroundStyle(muted)
                Spacer(minLength: 0)
                Text(price).foregroundStyle(soft)
            }
            .font(cssFont(13))
        }
        .padding(EdgeInsets(top: 14, leading: 16, bottom: 15, trailing: 16))
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color(hex: 0x0F0F11)))
        .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(Color(hex: 0xF3F1EC, opacity: 0.04)))
    }
}

extension ParallaxDemo {
    /// The web demo's attract: an ellipse round level, about nine seconds a lap, eased in over the first two.
    static func attract(_ t: Double) -> SIMD2<Float> {
        let ease = min(1, max(0, t) / 2)
        let grow = ease * ease * (3 - 2 * ease)
        let a = t * (2 * Double.pi / 9)
        let x = 0.62 * sin(a) * grow
        let y = 0.38 * sin(a * 2 + 0.6) * grow
        return SIMD2<Float>(Float(x), Float(y))
    }
}

// MARK: Lacquer

/// Lacquer: a black membership card out of a wallet (effects/lacquer/web/demo.js). The shader draws the card, its
/// gold and its corners; the details are hot-stamped on top and two plainer cards sit behind it. The light follows
/// the tilt (or a finger), and the card leans toward it while a finger or the card loop drives it.
struct LacquerDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    private let gold = Color(hex: 0xE7CF9A)

    var body: some View {
        let light = SIMD2<Float>(f.k.f("tiltX"), f.k.f("tiltY"))
        let lean = (reduceMotion || !f.lean) ? SIMD2<Float>.zero : light
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            let width = max(0, min(440, inner.width - 40))
            VStack(spacing: 56) {
                wallet(width: width, height: width / 1.586, stage: geo.size.width, lean: lean)
                    .padding(.bottom, 30)
                Text(tiltHint(f, tilt: "Turn your phone", finger: "Drag across the card to move the light"))
                    .font(cssFont(13.5))
                    .tracking(0.0675)
                    .foregroundStyle(Color(hex: 0x6F6C67))
                    .multilineTextAlignment(.center)
                    .frame(minHeight: 34)
                    .opacity(reduceMotion ? 0 : 1)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(tiltRoom(UnitPoint(x: 0.5, y: 0.38), [
            .init(color: Color(hex: 0x141315), location: 0),
            .init(color: Color(hex: 0x0A0A0B), location: 0.56),
            .init(color: Color(hex: 0x070708), location: 1),
        ]))
    }

    /// The card and the two behind it. The corner radius is the shader's own (specs/lacquer.yaml): the smaller of
    /// 7% of the short side and 4.5% of the long side.
    private func wallet(width w: CGFloat, height h: CGFloat, stage: CGFloat, lean: SIMD2<Float>) -> some View {
        let r = min(0.07 * min(w, h), 0.045 * max(w, h))
        return ZStack {
            slab("Library", fill: Color(hex: 0x121215), width: w, height: h, radius: r)
                .scaleEffect(0.91)
                .offset(y: 30)
            slab("Transit", fill: Color(hex: 0x19191D), width: w, height: h, radius: r)
                .scaleEffect(0.955)
                .offset(y: 15)
            card(width: w, height: h, radius: r, stage: stage)
                .rotation3DEffect(.degrees(Double(lean.x) * 6), axis: (x: 0, y: 1, z: 0), perspective: 0.3)
                .rotation3DEffect(.degrees(Double(lean.y) * 5), axis: (x: -1, y: 0, z: 0), perspective: 0.3)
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
        // Reduced motion parks the light a little right of centre, where the window sits clear of the stamped text.
        let still: [String: Float] = ["tiltX": 0.1, "tiltY": -0.05]
        return ZStack {
            EffectLayer(f: f, extra: reduceMotion ? still : [:])
            face(stage: stage)
        }
        .frame(width: w, height: h)
        .clipShape(RoundedRectangle(cornerRadius: r, style: .circular))
        .background(
            RoundedRectangle(cornerRadius: r, style: .circular)
                .fill(Color(hex: 0x0A0A0B))
                .shadow(color: .black.opacity(0.85), radius: 30, y: 30)
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Kuro black membership card, Mara Ellison, member since 2019, number 0412 8830")
    }

    /// The hot-stamped details, at the web's under-480 sizes. Padding is clamp(18px, 5.6vw, 28px) of the stage.
    private func face(stage: CGFloat) -> some View {
        let pad = min(28, max(18, 0.056 * stage))
        return VStack(spacing: 0) {
            HStack(spacing: 8) {
                HStack(spacing: 10) {
                    LacquerMark().frame(width: 21, height: 21)
                    Text("Kuro").font(cssFont(16, 600)).tracking(-0.24)
                }
                Spacer(minLength: 8)
                Text("Black membership")
                    .font(cssFont(12.5, 480))
                    .tracking(0.125)
                    .foregroundStyle(gold.opacity(0.72))
            }
            Spacer(minLength: 0)
            HStack(alignment: .bottom, spacing: 16) {
                VStack(alignment: .leading, spacing: 5) {
                    Text("Mara Ellison").font(cssFont(18.5, 520)).tracking(-0.37)
                    Text("Member since 2019")
                        .font(cssFont(12.5, 440))
                        .tracking(0.125)
                        .foregroundStyle(gold.opacity(0.68))
                }
                Spacer(minLength: 0)
                Text("0412 8830")
                    .font(cssFont(13, 440))
                    .tracking(1.04)
                    .foregroundStyle(gold.opacity(0.82))
            }
        }
        .padding(pad)
        .foregroundStyle(gold)
        .shadow(color: .black.opacity(0.5), radius: 0, x: 0, y: 1)
        .shadow(color: .black.opacity(0.35), radius: 6)
        .allowsHitTesting(false)
    }
}

extension LacquerDemo {
    /// The web demo's attract: an ellipse round the card's centre, about seven seconds a lap, starting on the left
    /// and eased in over the first second and a half.
    static func attract(_ t: Double) -> SIMD2<Float> {
        let ease = min(1, max(0, t) / 1.5)
        let grow = ease * ease * (3 - 2 * ease)
        let a = t * (2 * Double.pi / 7) + Double.pi
        let x = 0.7 * cos(a) * grow
        let y = 0.5 * sin(a) * grow
        return SIMD2<Float>(Float(x), Float(y))
    }
}

/// Kuro's mark, the SVG in its demo.js on a 24 unit box: a ring with a single drop of gold inside.
private struct LacquerMark: View {
    var body: some View {
        Canvas { context, size in
            let s = size.width / 24
            let ring = Path(ellipseIn: CGRect(x: 1.8 * s, y: 1.8 * s, width: 20.4 * s, height: 20.4 * s))
            context.stroke(ring, with: .foreground, lineWidth: 1.5 * s)
            let drop = Path(ellipseIn: CGRect(x: 8.4 * s, y: 8.4 * s, width: 7.2 * s, height: 7.2 * s))
            context.fill(drop, with: .foreground)
        }
    }
}

// MARK: Terrazzo

/// Terrazzo: a hotel's home screen with a polished stone header (effects/terrazzo/web/demo.js). The tilt (or a
/// finger across the header) moves the window reflection over the stone. The key button answers as the web's does.
struct TerrazzoDemo: View {
    let f: DemoFrame
    @State private var keyReady = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    private let ink = Color(hex: 0xF3F1EC)
    private let soft = Color(hex: 0xA6A29B)

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            let width = max(0, min(860, inner.width - 32))
            home(width: width)
                .frame(width: geo.size.width, height: inner.height)
                .overlay(alignment: .bottom) { hint }
                .offset(y: f.insets.top)
        }
        .background(tiltRoom(UnitPoint(x: 0.5, y: 0.35), [
            .init(color: Color(hex: 0x191716), location: 0),
            .init(color: Color(hex: 0x070708), location: 0.74),
        ], radius: 590))
    }

    private var hint: some View {
        Text(tiltHint(f, tilt: "Turn your phone to catch the light", finger: "Move across the stone to catch the light"))
            .font(cssFont(13))
            .foregroundStyle(Color(hex: 0x77746E))
            .multilineTextAlignment(.center)
            .padding(.horizontal, 24)
            .padding(.bottom, 12)
            .opacity(reduceMotion ? 0 : 1)
    }

    private func home(width w: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            header(width: w)
            content
        }
        .frame(width: w)
        .background(Color(hex: 0x101110))
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Color.white.opacity(0.047)))
        .background(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .fill(Color(hex: 0x101110))
                .shadow(color: .black.opacity(0.7), radius: 32, y: 32)
        )
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Casa Sola hotel home")
    }

    /// The stone header, 340 points tall under 520 points, with the web's darkening wash over the shader.
    private func header(width w: CGFloat) -> some View {
        ZStack(alignment: .topLeading) {
            Color(hex: 0x181A17)
            EffectLayer(f: f)
            LinearGradient(stops: [
                .init(color: Color(hex: 0x060807, opacity: 0.19), location: 0),
                .init(color: Color(hex: 0x060807, opacity: 0), location: 0.32),
                .init(color: Color(hex: 0x060807, opacity: 0.66), location: 1),
            ], startPoint: .top, endPoint: .bottom)
            nav
            welcome
                .padding(.horizontal, 24)
                .padding(.bottom, 28)
                .frame(width: w, height: 340, alignment: .bottomLeading)
        }
        .frame(width: w, height: 340)
        .foregroundStyle(ink)
        .clipped()
    }

    private var nav: some View {
        HStack(spacing: 8) {
            Text("Casa Sola").font(cssFont(20, 620)).tracking(-0.8)
            Spacer(minLength: 8)
            Text("Lisbon, Portugal")
                .font(cssFont(14, 430))
                .foregroundStyle(ink.opacity(0.816))
        }
        .padding(24)
    }

    /// "Good evening" over the two-line title; the title's lines sit at the web's 1.03 line height.
    private var welcome: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Good evening, Alex")
                .font(cssFont(14))
                .foregroundStyle(ink.opacity(0.79))
                .padding(.bottom, 10)
            VStack(alignment: .leading, spacing: -6) {
                Text("Make yourself").font(Theme.Fonts.display(36)).tracking(-0.045 * 36)
                Text("at home.").font(Theme.Fonts.display(36)).tracking(-0.045 * 36)
            }
            .accessibilityElement(children: .combine)
        }
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 0) {
                    Text("Your stay")
                        .font(cssFont(13))
                        .foregroundStyle(soft)
                        .padding(.bottom, 7)
                    Text("The courtyard suite")
                        .font(cssFont(21, 530))
                        .tracking(-0.525)
                        .foregroundStyle(ink)
                        .padding(.bottom, 6)
                    Text("14 \u{2013} 17 October \u{00B7} Room 208")
                        .font(cssFont(14))
                        .foregroundStyle(soft)
                }
                DemoButton(title: keyReady ? "Room 208 \u{00B7} Key ready" : "Your room key", systemImage: "key",
                           font: cssFont(14, 550), foreground: Color(hex: 0x171613), background: Color(hex: 0xE2D4C1),
                           height: 46, radius: 10, action: { keyReady = true })
            }
            Hairline(color: Color.white.opacity(0.063))
                .padding(.top, 26)
            HStack(spacing: 24) {
                Text("Breakfast")
                Text("Neighbourhood")
                Text("Concierge")
            }
            .font(cssFont(13))
            .foregroundStyle(Color(hex: 0xC3BFB7))
            .padding(.top, 24)
        }
        .padding(24)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

extension TerrazzoDemo {
    /// The web demo's attract: two slow, unrelated sines, eased in linearly over the first second and a half.
    static func attract(_ t: Double) -> SIMD2<Float> {
        let ease = min(1, max(0, t) / 1.5)
        let x = sin(t * 0.40) * 0.65 * ease
        let y = sin(t * 0.29 + 1.2) * 0.35 * ease
        return SIMD2<Float>(Float(x), Float(y))
    }
}
