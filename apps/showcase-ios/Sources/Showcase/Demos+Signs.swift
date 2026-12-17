import SwiftUI

// Signs: four headlines the shader draws from its own glyph atlas, each on the thing it is for; everything round
// the word is plain SwiftUI, placed with the shader's own fit where the web places it round the word.
// Stencil is a gig poster on a concrete wall (effects/stencil/web/demo.js): a one-shot that sprays the headline
// and holds it. Like ChalkDemo it keeps its own effect clock from the raw `f.t`, so it can run the demo.js attract
// loop (spray, hold, a 320 ms wipe, spray again) until the first tap or Replay. Vapour (a tea brand's hero) and
// Bulbs (a cinema header) run without end on the clock; their Replay restarts it. Engrave is a brass door sign in
// a hotel's digital key: the phone's tilt (or a finger) swings the lamp through its InputRig, and until the first
// real input the rig runs the demo.js sweep. Sizes are the web demos' phone layout (their narrow-width queries).

// MARK: Stencil

/// Stencil: The Foundry's listing for a sold-out gig, the headline sprayed through a stencil onto the wall.
struct GigListingDemo: View {
    let f: DemoFrame
    /// The demo clock at the first tap on the detail page: the attract cycle running then is the last one.
    @State private var stoppedAt: Double?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// The pause on the bare wall before the paint starts.
    static let lead = 0.4
    /// The wipe between two attract sprays.
    static let wipeLength = 0.32
    /// The frame reduced motion shows (spec poster).
    static let posterT = 2.6

    /// demo.js `settle`: the spray's passes plus the runs' 1.2 s.
    private var settle: Double { Double(f.k.f("spray")) + 1.2 }
    /// demo.js `hold`: how long a finished attract poster stays before the wipe.
    private var hold: Double { max(5.8, settle + 1) }

    /// demo.js light test: a pale wall (8-bit luminance over 0.5) gets dark print.
    private var pale: Bool {
        let c = f.k.c("wall")
        return 0.21 * c.x + 0.72 * c.y + 0.07 * c.z > 0.5
    }

    private var ink: Color { pale ? Color(hex: 0x282A25) : Color(hex: 0xD8D5C9) }
    private var line: Color { pale ? Color(hex: 0x282A25, opacity: 0x44 / 255) : Color(hex: 0xD8D5C9, opacity: 0x3B / 255) }

    var body: some View {
        let b = board
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            // The phone rule: min(100vw - 32px, (100vh - 110px) * 0.76) wide, 0.76 to 1.
            let width = max(0, min(inner.width - 32, (inner.height - 110) * 0.76))
            VStack(spacing: 16) {
                poster(width: width, height: width / 0.76, b)
                replay
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(
            // .st-stage: radial-gradient(ellipse at 46% 35%, #252722, #101110 75%), farthest corner.
            Rectangle().fill(EllipticalGradient(stops: [
                .init(color: Color(hex: 0x252722), location: 0),
                .init(color: Color(hex: 0x101110), location: 0.75),
            ], center: UnitPoint(x: 0.46, y: 0.35), startRadiusFraction: 0, endRadiusFraction: 0.84))
        )
        .contentShape(Rectangle())
        // demo.js: the first pointerdown anywhere on the stage ends the attract loop.
        .simultaneousGesture(TapGesture().onEnded { stopAttract() }, including: f.live ? .all : .none)
    }

    /// The effect time to draw and the wipe's opacity (the finished poster fading out over the bare wall).
    private var board: (t: Double, wipe: Double) {
        if Showcase.frozen != nil { return (Double(f.t), 0) }
        if reduceMotion { return (Self.posterT, 0) }
        let c = max(0, Double(f.t))
        // Replay restarts the detail clock, so after one it is a plain one-shot: pause, spray, hold.
        if f.live && f.replays > 0 { return (min(max(c - Self.lead, 0), settle), 0) }
        if f.live, let stoppedAt { return Self.attractBoard(c, cycleAt: stoppedAt, settle: settle, hold: hold) }
        return Self.attractBoard(c, cycleAt: c, settle: settle, hold: hold)
    }

    /// Where the attract cycle running at clock `c` began, and how long its paint waits: the first waits the lead,
    /// every later one the wipe (demo.js sets epoch = wipe start + wipe - lead, so the spray starts as the wipe ends).
    static func cycle(_ c: Double, hold: Double) -> (start: Double, wait: Double) {
        let first = lead + hold
        if c < first { return (0, lead) }
        let period = hold + wipeLength
        let n = ((c - first) / period).rounded(.down)
        return (first + n * period, wipeLength)
    }

    /// The poster at clock `c` in the attract cycle that was running at `s` (`s == c` while attracting).
    static func attractBoard(_ c: Double, cycleAt s: Double, settle: Double, hold: Double) -> (t: Double, wipe: Double) {
        let cyc = cycle(s, hold: hold)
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

    /// The poster: the wall and its paint (the effect), the print over it, and its two shadows.
    private func poster(width w: CGFloat, height h: CGFloat, _ b: (t: Double, wipe: Double)) -> some View {
        ZStack {
            EffectLayer(f: DemoFrame(effect: f.effect, t: Float(b.t), k: f.k))
            if b.wipe > 0 {
                // The snapshot of the finished poster, fading out over the bare wall.
                EffectLayer(f: DemoFrame(effect: f.effect, t: Float(settle), k: f.k))
                    .opacity(b.wipe)
            }
            printed(width: w, height: h)
        }
        .frame(width: w, height: h)
        .clipped()
        .background(
            Rectangle()
                .fill(Color(hex: 0x272725))
                .shadow(color: .black.opacity(0x55 / 255), radius: 2, y: 2)
                .shadow(color: .black.opacity(0x99 / 255 * 0.7), radius: 32, y: 32)
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Low Season with Pale Horses at The Foundry. Friday 30 October. Sold out. Doors at 7.30pm.")
    }

    /// The set lines at the phone sizes, each scaled by demo.js's --f (the poster's width over 570, 0.86 to 1.12).
    private func printed(width w: CGFloat, height h: CGFloat) -> some View {
        let s = min(1.12, max(0.86, w / 570))
        let side = 0.07 * w
        return ZStack(alignment: .topLeading) {
            // .st-top: the venue and the date, a rule under them.
            HStack(alignment: .top, spacing: 14) {
                Text("The Foundry")
                    .font(cssFont(17 * s, 650))
                    .tracking(-0.035 * 17 * s)
                Spacer(minLength: 0)
                Text("Live \u{00B7} Friday 30 October")
                    .font(cssFont(13 * s))
                    .opacity(0.72)
                    .multilineTextAlignment(.trailing)
                    .frame(maxWidth: 9 * 13 * s, alignment: .trailing)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.bottom, 12)
            .overlay(alignment: .bottom) { Rectangle().fill(line).frame(height: 1) }
            .frame(width: w - 2 * side)
            .padding(.leading, side)
            .padding(.top, 0.07 * h)
            // .st-artist: the act, the support under it.
            VStack(alignment: .leading, spacing: 12) {
                Text("Low Season")
                    .font(cssFont(43 * s, 720))
                    .tracking(-0.045 * 43 * s)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                Text("With special guests Pale Horses")
                    .font(cssFont(14 * s, 420))
                    .opacity(0.64)
            }
            .frame(width: w - 2 * side, alignment: .leading)
            .padding(.leading, side)
            .padding(.top, 0.21 * h)
            // .st-list: the night's details under the sprayed word.
            VStack(spacing: 12) {
                row("Doors at 7.30pm", "Music from 8pm", strong: true)
                    .padding(.top, 16)
                    .overlay(alignment: .top) { Rectangle().fill(line).frame(height: 1) }
                row("All tickets gone.", "Join the waiting list", strong: true)
                row("18+ \u{00B7} Standing", "Independent music, up close.", strong: false)
            }
            .font(cssFont(14 * s))
            .frame(width: w - 2 * side)
            .padding(.leading, side)
            .padding(.top, 0.68 * h)
        }
        .frame(width: w, height: h, alignment: .topLeading)
        .overlay(alignment: .bottom) {
            HStack(spacing: 12) {
                Text("14 Furnace Lane, Bristol")
                Spacer(minLength: 0)
                Text("thefoundry.live")
            }
            .font(cssFont(11 * s))
            .opacity(0.52)
            .frame(width: w - 2 * side)
            .padding(.bottom, 0.05 * h)
        }
        .foregroundStyle(ink)
        .lineLimit(2)
        .allowsHitTesting(false)
    }

    private func row(_ left: String, _ right: String, strong: Bool) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 16) {
            if strong {
                Text(left).fontWeight(.medium)
            } else {
                Text(left)
            }
            Spacer(minLength: 0)
            Text(right)
                .opacity(0.67)
                .multilineTextAlignment(.trailing)
        }
    }

    /// The demo's Replay: gone under reduced motion, where nothing sprays.
    private var replay: some View {
        DemoButton(title: "Replay", systemImage: "arrow.counterclockwise", font: cssFont(14, 520),
                   foreground: Color(hex: 0xDEDBCF), background: Color(hex: 0x252722), height: 40, radius: 10,
                   stroke: Color.white.opacity(0x10 / 255), fullWidth: false, action: f.actions.replay)
            .frame(minHeight: 40)
            .opacity(reduceMotion ? 0 : 1)
            .allowsHitTesting(!reduceMotion)
            .accessibilityHidden(reduceMotion)
    }
}

// MARK: Vapour

/// Vapour: Kettle & Leaf's smoked oolong, the headline letting go of its top edge as smoke. Runs without end;
/// Replay restarts the smoke from the bare word.
struct TeaHeroDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// demo.js LEAD and POSTER.
    static let lead: Float = 0.2
    static let poster: Float = 5

    /// The shader's fit of the word (specs/vapour.yaml): view points per design point. 715.4953 x 87.84 is the
    /// baked word's ink box; the word sits 62% down the card.
    static func fit(_ w: CGFloat, _ h: CGFloat) -> CGFloat {
        max(0.05, min(w * 0.84 / 715.4953, h * 0.3 / 87.84))
    }

    private var clock: Float {
        if Showcase.frozen != nil { return f.t }
        if reduceMotion { return Self.poster }
        return max(0, f.t - Self.lead)
    }

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            // The phone rule: min(100vw - 32px, (100vh - 150px) * 0.8) wide, 0.8 to 1.
            let width = max(0, min(inner.width - 32, (inner.height - 150) * 0.8))
            VStack(spacing: 28) {
                card(width: width, height: width / 0.8)
                signsReplay(f, hidden: reduceMotion)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(SignsRoom())
    }

    private func card(width w: CGFloat, height h: CGFloat) -> some View {
        ZStack {
            EffectLayer(f: DemoFrame(effect: f.effect, t: clock, k: f.k))
            face(width: w, height: h)
        }
        .frame(width: w, height: h)
        .clipShape(RoundedRectangle(cornerRadius: 3, style: .continuous))
        .background(signsCardShadow(Color(hex: 0x0E0D0C)))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Kettle and Leaf, small batch autumn roast. Smoked oolong, roasted over cherry wood. Fifty gram tin, twenty four dollars. Add to basket.")
    }

    private func face(width w: CGFloat, height h: CGFloat) -> some View {
        let side = 0.07 * w
        let half = Self.fit(w, h) * 87.84 / 2
        return ZStack(alignment: .topLeading) {
            // .vp-top: the brand (the nav is hidden at phone width).
            HStack(spacing: 9) {
                VapourCupMark()
                    .stroke(Color(hex: 0xA9A093), style: StrokeStyle(lineWidth: 1.4, lineCap: .round, lineJoin: .round))
                    .frame(width: 22, height: 22)
                Text("Kettle & Leaf")
                    .font(cssFont(14, 640))
                    .tracking(-0.14)
                    .foregroundStyle(Color(hex: 0xE8E1D3))
            }
            .padding(.leading, side)
            .padding(.top, 0.07 * h)
            Text("SMALL BATCH \u{00B7} AUTUMN ROAST")
                .font(cssFont(12.5, 560))
                .tracking(0.14 * 12.5)
                .foregroundStyle(Color(hex: 0x8F8678))
                .padding(.leading, side)
                .padding(.top, 0.17 * h)
            // .vp-note: centred under the word, clear of its half height.
            Text("Roasted over cherry wood. Wet stone, dried plum and a long, quiet finish.")
                .font(cssFont(14, 420))
                .lineSpacing(7)
                .foregroundStyle(Color(hex: 0xB9B0A1))
                .multilineTextAlignment(.center)
                .frame(maxWidth: 22 * 14)
                .padding(.horizontal, 0.08 * w)
                .frame(width: w)
                .padding(.top, 0.62 * h + half + 26)
        }
        .frame(width: w, height: h, alignment: .topLeading)
        .overlay(alignment: .bottom) {
            HStack {
                (Text("$24").font(cssFont(13, 620)).foregroundStyle(Color(hex: 0xE8E1D3))
                    + Text(" \u{00B7} 50 g tin"))
                Spacer(minLength: 8)
                Text("Add to basket")
                    .font(cssFont(13.5, 600))
                    .foregroundStyle(Color(hex: 0x0E0D0C))
                    .padding(.vertical, 9)
                    .padding(.horizontal, 18)
                    .background(Capsule().fill(Color(hex: 0xE8E1D3)))
            }
            .font(cssFont(13, 480))
            .foregroundStyle(Color(hex: 0x8F8678))
            .frame(width: w - 2 * side)
            .padding(.bottom, 0.06 * h)
        }
        .lineLimit(3)
        .allowsHitTesting(false)
    }
}

// MARK: Bulbs

/// Bulbs: Reelhouse's tonight screen, "Now showing" spelled in marquee bulbs with a light chasing along it. Runs
/// without end; Replay restarts the chase.
struct MarqueeDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// demo.js LEAD and POSTER.
    static let lead: Float = 0.2
    static let poster: Float = 3

    /// The shader's fit of the word (specs/bulbs.yaml), centred on the card. 622.395 x 88.512 is the baked ink box.
    static func fit(_ w: CGFloat, _ h: CGFloat) -> CGFloat {
        max(0.05, min(w * 0.86 / 622.395, h * 0.4 / 88.512))
    }

    private var clock: Float {
        if Showcase.frozen != nil { return f.t }
        if reduceMotion { return Self.poster }
        return max(0, f.t - Self.lead)
    }

    var body: some View {
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            // The phone rule: min(100vw - 32px, (100vh - 150px) * 0.8) wide, 0.8 to 1.
            let width = max(0, min(inner.width - 32, (inner.height - 150) * 0.8))
            VStack(spacing: 28) {
                card(width: width, height: width / 0.8)
                signsReplay(f, hidden: reduceMotion)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(SignsRoom())
    }

    private func card(width w: CGFloat, height h: CGFloat) -> some View {
        ZStack {
            EffectLayer(f: DemoFrame(effect: f.effect, t: clock, k: f.k))
            face(width: w, height: h)
        }
        .frame(width: w, height: h)
        .clipShape(RoundedRectangle(cornerRadius: 3, style: .continuous))
        .background(signsCardShadow(Color(hex: 0x1A1411)))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Reelhouse cinema on Orchard Street. Now showing tonight: The Last Projectionist at 7:15, Night Ferry at 9:40 and Midnight Matinee at 11:55. Doors open 6:30, seats from nine dollars. Get tickets.")
    }

    private func face(width w: CGFloat, height h: CGFloat) -> some View {
        let side = 0.07 * w
        let half = Self.fit(w, h) * 88.512 / 2
        return ZStack(alignment: .topLeading) {
            // .bl-top: the brand (the street is hidden at phone width).
            HStack(spacing: 9) {
                BulbsTicketMark()
                    .stroke(Color(hex: 0xC9A878), style: StrokeStyle(lineWidth: 1.4, lineJoin: .round))
                    .frame(width: 22, height: 22)
                Text("Reelhouse")
                    .font(cssFont(14, 640))
                    .tracking(-0.14)
                    .foregroundStyle(Color(hex: 0xEBDCC0))
            }
            .padding(.leading, side)
            .padding(.top, 0.07 * h)
            // .bl-times: one column at phone width, clear of the word's half height.
            VStack(spacing: 8) {
                show("7:15", "The Last Projectionist")
                show("9:40", "Night Ferry")
                show("11:55", "Midnight Matinee")
            }
            .frame(width: w - 2 * side)
            .padding(.leading, side)
            .padding(.top, 0.5 * h + half + 24)
        }
        .frame(width: w, height: h, alignment: .topLeading)
        .overlay(alignment: .bottom) {
            HStack {
                Text("Doors open 6:30 \u{00B7} Seats from $9")
                    .font(cssFont(13, 480))
                    .foregroundStyle(Color(hex: 0xA58E6C))
                Spacer(minLength: 8)
                Text("Get tickets")
                    .font(cssFont(13.5, 600))
                    .foregroundStyle(Color(hex: 0x1A1411))
                    .padding(.vertical, 9)
                    .padding(.horizontal, 18)
                    .background(Capsule().fill(Color(hex: 0xF0C98A)))
            }
            .frame(width: w - 2 * side)
            .padding(.bottom, 0.06 * h)
        }
        .lineLimit(1)
        .allowsHitTesting(false)
    }

    /// .bl-show at phone width: the time and the film on one baseline, in a faint warm box.
    private func show(_ time: String, _ film: String) -> some View {
        let warm = Color(red: 233 / 255, green: 217 / 255, blue: 188 / 255)
        return HStack(alignment: .firstTextBaseline, spacing: 12) {
            Text(time)
                .font(cssFont(15, 620))
                .foregroundStyle(Color(hex: 0xEBDCC0))
            Text(film)
                .font(cssFont(12.5, 440))
                .foregroundStyle(Color(hex: 0xA58E6C))
            Spacer(minLength: 0)
        }
        .padding(.vertical, 8)
        .padding(.horizontal, 12)
        .background(RoundedRectangle(cornerRadius: 8, style: .continuous).fill(warm.opacity(0.06)))
        .overlay(RoundedRectangle(cornerRadius: 8, style: .continuous).strokeBorder(warm.opacity(0.1), lineWidth: 1))
    }
}

// MARK: Engrave

/// Engrave: Hotel Aldine's digital key, with the suite's brass door sign on a dark lacquered door. The phone's
/// tilt (or a finger) swings the lamp across the cut letters; a faint pool of its light sits on the door.
struct DigitalKeyDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        // Reduced motion: the poster frame with the lamp level, as demo.js's still().
        let lamp = reduceMotion ? SIMD2<Float>(0, 0) : SIMD2<Float>(f.k.f("tiltX"), f.k.f("tiltY"))
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            // .eg-door, .eg-info, .eg-btn: min(440px, 100vw - 48px) wide.
            let width = max(0, min(440, inner.width - 48))
            // The web drops the details and flattens the door under 700 px of height; here only when the full
            // page would not fit.
            ViewThatFits(in: .vertical) {
                page(width: width, full: true, lamp: lamp)
                page(width: width, full: false, lamp: lamp)
            }
            .frame(width: geo.size.width, height: inner.height)
            .offset(y: f.insets.top)
        }
        .background(
            // .eg-page: radial-gradient(80% 60% at 50% 38%, #131210, #0A0A0B 62%, #070708).
            Rectangle().fill(EllipticalGradient(stops: [
                .init(color: Color(hex: 0x131210), location: 0),
                .init(color: Color(hex: 0x0A0A0B), location: 0.62),
                .init(color: Color(hex: 0x070708), location: 1),
            ], center: UnitPoint(x: 0.5, y: 0.38), startRadiusFraction: 0, endRadiusFraction: 0.7))
        )
    }

    private func page(width w: CGFloat, full: Bool, lamp: SIMD2<Float>) -> some View {
        VStack(spacing: 22) {
            VStack(spacing: 8) {
                Text("Hotel Aldine \u{00B7} Digital key")
                    .font(cssFont(13, 520))
                    .foregroundStyle(Color(hex: 0xA6A29B))
                Text("Your suite is ready")
                    .font(cssFont(24, 560))
                    .tracking(-0.03 * 24)
                    .foregroundStyle(Color(hex: 0xF3F1EC))
            }
            .multilineTextAlignment(.center)
            door(width: w, height: w / (full ? 1.25 : 1.6), lamp: lamp)
            if full {
                HStack(spacing: 12) {
                    info("Where", "First floor, east wing")
                    info("Stay", "Fri 6 \u{2192} Sun 8 Mar")
                }
                .fixedSize(horizontal: false, vertical: true)
                .frame(width: w)
            }
            DemoButton(title: "Hold near the door to unlock", font: cssFont(15.5, 620),
                       foreground: Color(hex: 0x1A1206), background: f.accent, height: 47, radius: 12)
                .overlay(alignment: .top) {
                    // inset 0 1px 0 white 0.45: the lit top edge of the metal key.
                    Rectangle().fill(Color.white.opacity(0.45)).frame(height: 1).padding(.horizontal, 10)
                        .allowsHitTesting(false)
                }
                .frame(width: w)
                .shadow(color: f.accent.opacity(0.3), radius: 10, y: 10)
        }
    }

    /// .eg-door with the plate centred on it: the lacquer, its fine vertical grain, the lamp's pool, the inset
    /// bands round the edge, and the plate (the effect, transparent outside its corners) on its two shadows.
    private func door(width w: CGFloat, height h: CGFloat, lamp: SIMD2<Float>) -> some View {
        let plateW = w * 0.74
        let plateH = plateW / 2.15
        let radius = CGFloat(min(max(f.k.f("cornerRadius"), 0), 32))
        return ZStack {
            engravePlateShadows(width: plateW, height: plateH, radius: radius)
            EffectLayer(f: f, extra: reduceMotion ? ["tiltX": 0, "tiltY": 0] : [:])
                .frame(width: plateW, height: plateH)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Door sign: Suite 12")
        }
        .frame(width: w, height: h)
        .background(doorFace(width: w, height: h, lamp: lamp))
        .overlay {
            // The box-shadow insets: a 14 point dark band, a faint lit line inside it, a 1 point lit edge.
            ZStack {
                RoundedRectangle(cornerRadius: 6, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.03), lineWidth: 1)
                    .padding(14)
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .strokeBorder(Color.black.opacity(0.18), lineWidth: 14)
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.05), lineWidth: 1)
            }
            .allowsHitTesting(false)
        }
        .background(
            // 0 40px 80px -40px black 0.9.
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .fill(Color.black.opacity(0.9))
                .frame(width: max(0, w - 80), height: max(0, h - 80))
                .blur(radius: 40)
                .offset(y: 40)
        )
    }

    /// The door's face. The pool is an ellipse 70% by 55% of the door, fading out by 70% of its radius, centred
    /// where demo.js's spill() puts it: 35% + 30% of the lamp across, 30% - 22% of it down.
    private func doorFace(width w: CGFloat, height h: CGFloat, lamp: SIMD2<Float>) -> some View {
        let warm = Color(red: 1, green: 210 / 255, blue: 150 / 255)
        let rx = max(1, w * 0.7 * 0.7)
        let ry = max(1, h * 0.55 * 0.7)
        return ZStack {
            LinearGradient(colors: [Color(hex: 0x1B1714), Color(hex: 0x120F0D)], startPoint: .top, endPoint: .bottom)
            Canvas { context, size in
                // repeating-linear-gradient(90deg, white 0.012 0 1px, clear 1px 7px).
                var x: CGFloat = 0
                while x < size.width {
                    context.fill(Path(CGRect(x: x, y: 0, width: 1, height: size.height)), with: .color(.white.opacity(0.012)))
                    x += 7
                }
            }
            RadialGradient(colors: [warm.opacity(0.07), warm.opacity(0)], center: .center, startRadius: 0, endRadius: rx)
                .frame(width: 2 * rx, height: 2 * rx)
                .scaleEffect(x: 1, y: ry / rx)
                .position(x: w * (0.35 + CGFloat(lamp.x) * 0.3), y: h * (0.3 - CGFloat(lamp.y) * 0.22))
        }
        .frame(width: w, height: h)
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    /// .eg-info div: a quiet tile with the term over the value.
    private func info(_ term: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(term)
                .font(cssFont(12.5))
                .foregroundStyle(Color(hex: 0x6F6C67))
            Text(value)
                .font(cssFont(15, 550))
                .foregroundStyle(Color(hex: 0xF3F1EC))
        }
        .padding(.vertical, 12)
        .padding(.horizontal, 14)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color(hex: 0x121214)))
        .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(Color.white.opacity(0.06), lineWidth: 1))
    }
}

extension DigitalKeyDemo {
    /// The web demo's attract: the lamp sweeps from left to right and back across the plate, ten seconds a lap,
    /// dipping a little below level twice a lap, eased in from rest over the first two seconds.
    static func attract(_ t: Double) -> SIMD2<Float> {
        let s = max(0, t)
        let ease = min(1, s / 2)
        let grow = ease * ease * (3 - 2 * ease)
        let x = 0.85 * sin(s * Double.pi * 2 / 10) * grow
        let y = -0.2 * (1 - cos(s * Double.pi * 4 / 10)) * grow
        return SIMD2<Float>(Float(x), Float(y))
    }
}

/// .eg-plate box-shadow: 0 2px 2px black 0.5 and 0 14px 26px -12px black 0.85 (blur as a Gaussian of half the CSS
/// blur, the negative spread as an inset of the shape).
private func engravePlateShadows(width w: CGFloat, height h: CGFloat, radius r: CGFloat) -> some View {
    ZStack {
        RoundedRectangle(cornerRadius: r, style: .circular)
            .fill(Color.black.opacity(0.85))
            .frame(width: max(0, w - 24), height: max(0, h - 24))
            .blur(radius: 13)
            .offset(y: 14)
        RoundedRectangle(cornerRadius: r, style: .circular)
            .fill(Color.black.opacity(0.5))
            .frame(width: w, height: h)
            .blur(radius: 1)
            .offset(y: 2)
    }
    .allowsHitTesting(false)
}

// MARK: Shared by Vapour and Bulbs

/// .vp-stage and .bl-stage: radial-gradient(70% 60% at 46% 40%, #17161A, #0C0C0E 52%, #070708).
private struct SignsRoom: View {
    var body: some View {
        Rectangle().fill(EllipticalGradient(stops: [
            .init(color: Color(hex: 0x17161A), location: 0),
            .init(color: Color(hex: 0x0C0C0E), location: 0.52),
            .init(color: Color(hex: 0x070708), location: 1),
        ], center: UnitPoint(x: 0.46, y: 0.4), startRadiusFraction: 0, endRadiusFraction: 0.65))
    }
}

/// The card's fill and its shadows: a lit lip under it, a close dark edge, and the long soft drop.
private func signsCardShadow(_ fill: Color) -> some View {
    RoundedRectangle(cornerRadius: 3, style: .continuous)
        .fill(fill)
        .shadow(color: .white.opacity(0.05), radius: 0, y: 1)
        .shadow(color: .black.opacity(0.35), radius: 1.5, y: 2)
        .shadow(color: .black.opacity(0.85), radius: 30, y: 26)
}

/// The demo's Replay, as Wet Ink's: it restarts the clock; hidden (its space kept) under reduced motion.
private func signsReplay(_ f: DemoFrame, hidden: Bool) -> some View {
    DemoButton(title: "Replay", systemImage: "arrow.counterclockwise", font: cssFont(14, 550),
               foreground: Color(hex: 0xF3F1EC), background: Color(hex: 0x19191C), height: 40,
               stroke: Color.white.opacity(0.06), fullWidth: false, action: f.actions.replay)
        .frame(minHeight: 40)
        .opacity(hidden ? 0 : 1)
        .allowsHitTesting(!hidden)
        .accessibilityHidden(hidden)
}

/// Kettle & Leaf's mark, the SVG in vapour's demo.js on a 22 unit box: a cup with a handle and two curls of steam.
private struct VapourCupMark: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: 4, y: 10))
        p.addLine(to: CGPoint(x: 15, y: 10))
        p.addLine(to: CGPoint(x: 15, y: 13.5))
        p.addRelativeArc(center: CGPoint(x: 10.5, y: 13.5), radius: 4.5, startAngle: .degrees(0), delta: .degrees(90))
        p.addLine(to: CGPoint(x: 8.5, y: 18))
        p.addRelativeArc(center: CGPoint(x: 8.5, y: 13.5), radius: 4.5, startAngle: .degrees(90), delta: .degrees(90))
        p.closeSubpath()
        p.move(to: CGPoint(x: 15, y: 11))
        p.addLine(to: CGPoint(x: 16.5, y: 11))
        p.addRelativeArc(center: CGPoint(x: 16.5, y: 13), radius: 2, startAngle: .degrees(-90), delta: .degrees(180))
        p.addLine(to: CGPoint(x: 15, y: 15))
        p.move(to: CGPoint(x: 8, y: 3))
        p.addCurve(to: CGPoint(x: 8, y: 7), control1: CGPoint(x: 7, y: 4.5), control2: CGPoint(x: 9, y: 5.5))
        p.move(to: CGPoint(x: 12, y: 3))
        p.addCurve(to: CGPoint(x: 12, y: 7), control1: CGPoint(x: 11, y: 4.5), control2: CGPoint(x: 13, y: 5.5))
        return p.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY)
            .scaledBy(x: rect.width / 22, y: rect.height / 22))
    }
}

/// Reelhouse's mark, the SVG in bulbs' demo.js on a 22 unit box: a ticket with a notch each side and a tear line.
private struct BulbsTicketMark: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: 3, y: 7))
        p.addLine(to: CGPoint(x: 19, y: 7))
        p.addLine(to: CGPoint(x: 19, y: 10))
        p.addRelativeArc(center: CGPoint(x: 19, y: 12), radius: 2, startAngle: .degrees(-90), delta: .degrees(-180))
        p.addLine(to: CGPoint(x: 19, y: 17))
        p.addLine(to: CGPoint(x: 3, y: 17))
        p.addLine(to: CGPoint(x: 3, y: 14))
        p.addRelativeArc(center: CGPoint(x: 3, y: 12), radius: 2, startAngle: .degrees(90), delta: .degrees(-180))
        p.closeSubpath()
        p.move(to: CGPoint(x: 12, y: 7))
        p.addLine(to: CGPoint(x: 12, y: 17))
        return p.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY)
            .scaledBy(x: rect.width / 22, y: rect.height / 22))
    }
}
