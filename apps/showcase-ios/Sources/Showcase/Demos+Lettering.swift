import SwiftUI

// Lettering: Typewriter, Embroidery, Watercolour and Sand Script. Each is a card on a dark table (their
// effects/<name>/web/demo.js all share one layout): the effect is the card itself and writes its one line from its
// own glyph atlas (<name>-atlas.png), and the set lines round it are plain SwiftUI placed by the shader's own fit.
// All four are one-shots that keep their own state, as Chalk does: until the first tap on the detail page (or a
// Replay) the card wipes and writes itself again on demo.js's timer, and cards run that loop always. The first tap
// lets the line in progress finish and hold; Replay restarts the detail clock, after which it is a plain one-shot:
// a short pause on the blank card, the line, then still. Reduced motion shows the finished card and hides Replay.
// Sizes are the web demos' phone layout (their max-width 600 query), since the stage is always a phone.

// MARK: Shared

/// One demo.js's one-shot timings: the clock stops at `settle`, the line starts `lead` after the clock, and an
/// attract line holds until `hold` before the wipe.
private struct LetteringTiming {
    /// demo.js SETTLE: the clock stops on the finished line.
    let settle: Double
    /// demo.js LEAD: the pause on the blank card before the first stroke.
    let lead: Double
    /// demo.js `hold`: how far an attract line runs before the next wipe.
    let hold: Double
    /// demo.js WIPE: the finished card fades into the blank one over 0.4 s.
    static let wipe = 0.4

    /// The plain one-shot at clock `c`: pause, write, hold.
    func once(_ c: Double) -> Double {
        min(max(c - lead, 0), settle)
    }

    /// Where the attract cycle running at clock `c` began, and how long its line waits: the first waits the lead,
    /// every later one the wipe (demo.js sets t0 = wipe start + wipe - lead, so the line starts as the wipe ends).
    func cycle(_ c: Double) -> (start: Double, wait: Double) {
        let first = lead + hold
        if c < first { return (0, lead) }
        let period = hold + Self.wipe
        let n = ((c - first) / period).rounded(.down)
        return (first + n * period, Self.wipe)
    }

    /// The card at clock `c` in the attract cycle that was running at `s` (`s == c` while attracting): the effect
    /// time, and the opacity of the finished card fading out over the blank one.
    func attract(_ c: Double, cycleAt s: Double) -> (t: Double, wipe: Double) {
        let cyc = cycle(s)
        let local = c - cyc.start
        let t = min(max(local - cyc.wait, 0), settle)
        var wipe = 0.0
        if cyc.start > 0 && local < Self.wipe {
            // cubic-bezier(0.4, 0, 0.6, 1) on the snapshot's opacity, as a smoothstep.
            let u = min(max(local / Self.wipe, 0), 1)
            wipe = 1 - u * u * (3 - 2 * u)
        }
        return (t, wipe)
    }
}

/// The card, its Replay and the dark table they stand on, with the clock and the attract loop. `face` draws the set
/// lines for a card of the given size.
private struct LetteringCard<Face: View>: View {
    let f: DemoFrame
    let timing: LetteringTiming
    /// The card's own colour under the canvas (the CSS background, or the paper knob).
    let paper: Color
    let radius: CGFloat
    let label: String
    @ViewBuilder let face: (CGSize) -> Face
    /// The demo clock at the first tap on the detail page: the attract cycle running then is the last one.
    @State private var stoppedAt: Double?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let b = board
        GeometryReader { geo in
            let inner = CGSize(width: geo.size.width, height: max(0, geo.size.height - f.insets.top - f.insets.bottom))
            // The phone rule: min(100vw - 32px, (100vh - 150px) * 0.8) wide, 0.8 to 1.
            let width = max(0, min(inner.width - 32, (inner.height - 150) * 0.8))
            let height = width / 0.8
            VStack(spacing: 28) {
                ZStack {
                    EffectLayer(f: DemoFrame(effect: f.effect, t: Float(b.t), k: f.k))
                    if b.wipe > 0 {
                        // The snapshot of the finished card (demo.js renders `hold` into it), fading out.
                        EffectLayer(f: DemoFrame(effect: f.effect, t: Float(min(timing.hold, timing.settle)), k: f.k))
                            .opacity(b.wipe)
                    }
                    face(CGSize(width: width, height: height))
                }
                .frame(width: width, height: height)
                .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
                .background(
                    RoundedRectangle(cornerRadius: radius, style: .continuous)
                        .fill(paper)
                        .shadow(color: .black.opacity(0.85), radius: 30, y: 26)
                )
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(label)
                // Reduced motion shows the finished card and nothing writes, so Replay goes too.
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
        .background(
            RadialGradient(stops: [
                .init(color: Color(hex: 0x17161A), location: 0),
                .init(color: Color(hex: 0x0C0C0E), location: 0.52),
                .init(color: Color(hex: 0x070708), location: 1),
            ], center: UnitPoint(x: 0.46, y: 0.4), startRadius: 0, endRadius: 520)
        )
        .contentShape(Rectangle())
        // demo.js: the first pointerdown anywhere on the stage ends the attract loop.
        .simultaneousGesture(TapGesture().onEnded { stopAttract() }, including: f.live ? .all : .none)
    }

    /// The effect time to draw and the wipe's opacity.
    private var board: (t: Double, wipe: Double) {
        if Showcase.frozen != nil { return (Double(f.t), 0) }
        if reduceMotion { return (timing.settle, 0) }
        let c = max(0, Double(f.t))
        // Replay restarts the detail clock, so after one it is a plain one-shot.
        if f.live && f.replays > 0 { return (timing.once(c), 0) }
        if f.live, let stoppedAt { return timing.attract(c, cycleAt: stoppedAt) }
        return timing.attract(c, cycleAt: c)
    }

    private func stopAttract() {
        guard f.live, Showcase.frozen == nil, f.replays == 0, stoppedAt == nil else { return }
        stoppedAt = max(0, Double(f.t))
    }
}

/// The ink of a card's set lines: the brand, the line beside it, the note, the signature and its bold part.
private struct LetteringInk {
    let strong: Color
    let brandWeight: Int
    let faint: Color
    let metaWeight: Int
    let note: Color
    let noteWeight: Int
    /// CSS line-height over SF's own, at 14 points.
    let noteSpacing: CGFloat
    /// The note's max-width in points (25em or 24em at 14 points).
    let noteWidth: CGFloat
    let signWeight: Int
    let boldWeight: Int
    /// The paper cards print their lines with mix-blend-mode: multiply; the sand card does not.
    let multiply: Bool

    /// Typewriter, Embroidery and Watercolour: warm greys on paper.
    static let paper = LetteringInk(strong: Color(hex: 0x3B352F), brandWeight: 600, faint: Color(hex: 0x7A7168),
                                    metaWeight: 440, note: Color(hex: 0x4A433B), noteWeight: 420, noteSpacing: 8.5,
                                    noteWidth: 350, signWeight: 420, boldWeight: 560, multiply: true)
    /// Sand Script: dark browns on sand.
    static let sand = LetteringInk(strong: Color(hex: 0x3A2D1E), brandWeight: 640, faint: Color(hex: 0x5B4630),
                                   metaWeight: 520, note: Color(hex: 0x4A3724), noteWeight: 500, noteSpacing: 7,
                                   noteWidth: 336, signWeight: 520, boldWeight: 680, multiply: false)
}

/// The set lines on a card at the phone sizes: the brand and its line top left, the note centred under the written
/// line (`noteTop` below the card's middle), and the signature bottom left.
private struct LetteringFace: View {
    let size: CGSize
    let ink: LetteringInk
    var mark = false
    let brand: String
    let meta: String
    let note: String
    let noteTop: CGFloat
    /// The signature's first line: plain, bold, plain.
    let signBefore: String
    let signBold: String
    var signAfter = ""
    let signLine: String

    var body: some View {
        let w = size.width
        let h = size.height
        ZStack(alignment: .top) {
            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 9) {
                    if mark {
                        LetteringPostcardMark()
                            .stroke(Color(hex: 0x5B4630), style: StrokeStyle(lineWidth: 1.4, lineCap: .round, lineJoin: .round))
                            .frame(width: 22, height: 22)
                    }
                    Text(brand).font(cssFont(14, ink.brandWeight)).tracking(-0.14).foregroundStyle(ink.strong)
                }
                Text(meta).font(cssFont(13, ink.metaWeight)).foregroundStyle(ink.faint)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, w * 0.07)
            .padding(.top, h * 0.07)
            Text(note)
                .font(cssFont(14, ink.noteWeight))
                .lineSpacing(ink.noteSpacing)
                .foregroundStyle(ink.note)
                .multilineTextAlignment(.center)
                .frame(maxWidth: ink.noteWidth)
                .padding(.horizontal, w * 0.08)
                .padding(.top, h / 2 + noteTop)
        }
        .frame(width: w, height: h, alignment: .top)
        .overlay(alignment: .bottomLeading) {
            VStack(alignment: .leading, spacing: 2) {
                HStack(alignment: .firstTextBaseline, spacing: 0) {
                    if !signBefore.isEmpty { Text(signBefore) }
                    Text(signBold).font(cssFont(12.5, ink.boldWeight)).foregroundStyle(ink.strong)
                    if !signAfter.isEmpty { Text(signAfter) }
                }
                Text(signLine)
            }
            .font(cssFont(12.5, ink.signWeight))
            .foregroundStyle(ink.faint)
            .padding(.leading, w * 0.07)
            .padding(.bottom, h * 0.065)
        }
        .blendMode(ink.multiply ? .multiply : .normal)
        .allowsHitTesting(false)
    }
}

// MARK: Typewriter

/// Typewriter: Dear June, a greeting struck into a draft in a letter-writing app (effects/typewriter/web/demo.js).
struct LetterDemo: View {
    let f: DemoFrame

    /// demo.js: SETTLE 7 (the slowest typing setting), LEAD 0.45, hold max(7, 7 - 0.45 - 0.4) = 7.
    fileprivate static let timing = LetteringTiming(settle: 7, lead: 0.45, hold: 7)

    /// demo.js `fitOf`, the shader's fit without sizeScale: view points per design point, 72% of the width at
    /// most. 326.4613 x 59.228 is the ink's box.
    static func fit(_ w: CGFloat, _ h: CGFloat) -> CGFloat {
        max(0.05, min(w * 0.72 / 326.4613, (h - 44) / 59.228, 1))
    }

    var body: some View {
        LetteringCard(f: f, timing: Self.timing, paper: f.k.color("paper"), radius: 3,
                      label: "A letter to June from Alex. Dear June, I kept the little things. The rain on the windows. Your book on the sill. All the things I meant to tell you.") { size in
            LetteringFace(size: size, ink: .paper, brand: "Letters", meta: "A new draft \u{00B7} 14 October",
                          note: "I kept the little things.\nThe rain on the windows. Your book on the sill.\nAll the things I meant to tell you.",
                          noteTop: 36 * Self.fit(size.width, size.height) + 20,
                          signBefore: "Yours, ", signBold: "Alex", signLine: "One letter at a time")
        }
    }
}

// MARK: Embroidery

/// Embroidery: Hand finished, a craft shop's product title sewn into natural linen (effects/embroidery/web/demo.js).
struct LinenDemo: View {
    let f: DemoFrame

    /// demo.js: SETTLE 7, LEAD 0.45, hold max(7, 7 - 0.45 - 0.4) = 7.
    fileprivate static let timing = LetteringTiming(settle: 7, lead: 0.45, hold: 7)

    /// demo.js `fitOf`: 75% of the width at most. 530.86176 x 58.812 is the ink's box.
    static func fit(_ w: CGFloat, _ h: CGFloat) -> CGFloat {
        max(0.05, min(w * 0.75 / 530.86176, (h - 48) / 58.812, 1))
    }

    var body: some View {
        LetteringCard(f: f, timing: Self.timing, paper: f.k.color("linen"), radius: 2,
                      label: "Fern and Flax. Hand finished. Natural linen and satin thread, stitched in our studio. Made to be kept.") { size in
            LetteringFace(size: size, ink: .paper, brand: "Fern & Flax", meta: "The linen collection",
                          note: "Small things, made slowly.\nNatural linen, satin thread, a little care.",
                          noteTop: 38 * Self.fit(size.width, size.height) + 20,
                          signBefore: "", signBold: "Stitched in our studio", signLine: "Made to be kept")
        }
    }
}

// MARK: Watercolour

/// Watercolour: Spring notes, a journal cover painted on cold-press paper (effects/watercolour/web/demo.js).
struct DaybookDemo: View {
    let f: DemoFrame

    /// demo.js: SETTLE 11 (the slowest drying setting), LEAD 0.45, hold max(11, 7 - 0.45 - 0.4) = 11.
    fileprivate static let timing = LetteringTiming(settle: 11, lead: 0.45, hold: 11)

    /// demo.js `fitOf`: 75% of the width at most. 519.04635 x 76.944 is the ink's box.
    static func fit(_ w: CGFloat, _ h: CGFloat) -> CGFloat {
        max(0.05, min(w * 0.75 / 519.04635, (h - 48) / 76.944, 1))
    }

    var body: some View {
        LetteringCard(f: f, timing: Self.timing, paper: f.k.color("paper"), radius: 3,
                      label: "Daybook. Spring notes. A little room to begin again. Observations, small joys, things to remember. Volume 03, March to May.") { size in
            LetteringFace(size: size, ink: .paper, brand: "Daybook", meta: "A journal for the season",
                          note: "A little room to begin again.\nObservations, small joys, things to remember.",
                          noteTop: 36 * Self.fit(size.width, size.height) + 20,
                          signBefore: "", signBold: "Volume 03", signLine: "March to May")
        }
    }
}

// MARK: Sand Script

/// Sand Script: Wish you were here, a travel app postcard written in wet sand (effects/sandscript/web/demo.js).
struct PostcardDemo: View {
    let f: DemoFrame

    /// demo.js: SETTLE 6, LEAD 0.4, hold SETTLE - LEAD = 5.6 (so an attract line never quite reaches 6).
    fileprivate static let timing = LetteringTiming(settle: 6, lead: 0.4, hold: 5.6)

    /// demo.js `fitOf`, the shader's fit: 86% of the width, with no cap. 614.5796 x 58.624 is the ink's box.
    static func fit(_ w: CGFloat, _ h: CGFloat) -> CGFloat {
        max(0.05, min(w * 0.86 / 614.5796, (h - 40) / 58.624))
    }

    var body: some View {
        LetteringCard(f: f, timing: Self.timing, paper: Color(hex: 0xC9AC7C), radius: 3,
                      label: "A postcard from Maya at Playa Blanca. Wish you were here, written in the sand. Warm water, no plans, and the tide keeps rubbing out our names.") { size in
            // --hh: half the written word's height, so the note stays clear of it.
            LetteringFace(size: size, ink: .sand, mark: true, brand: "Postcards", meta: "Playa Blanca \u{00B7} 14 October",
                          note: "Warm water, no plans, and the tide keeps rubbing out our names.",
                          noteTop: Self.fit(size.width, size.height) * 58.624 / 2 + 22,
                          signBefore: "From ", signBold: "Maya", signLine: "Sent from the beach")
        }
    }
}

/// Sand Script's brand mark, the SVG in its demo.js on a 22 unit box: two waves under a map pin. The pin's two
/// radius-4 arcs are quarter circles, drawn as cubics.
private struct LetteringPostcardMark: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        for y in [15.0, 19.0] {
            p.move(to: CGPoint(x: 3, y: y))
            p.addCurve(to: CGPoint(x: 8, y: y - 2), control1: CGPoint(x: 5.5, y: y), control2: CGPoint(x: 5.5, y: y - 2))
            p.addCurve(to: CGPoint(x: 13, y: y), control1: CGPoint(x: 10.5, y: y - 2), control2: CGPoint(x: 10.5, y: y))
            p.addCurve(to: CGPoint(x: 18, y: y - 2), control1: CGPoint(x: 15.5, y: y), control2: CGPoint(x: 15.5, y: y - 2))
        }
        let k = 4 * 0.5523
        p.move(to: CGPoint(x: 11, y: 3.5))
        p.addCurve(to: CGPoint(x: 15, y: 7.5), control1: CGPoint(x: 11 + k, y: 3.5), control2: CGPoint(x: 15, y: 7.5 - k))
        p.addCurve(to: CGPoint(x: 11, y: 13), control1: CGPoint(x: 15, y: 10.5), control2: CGPoint(x: 11, y: 13))
        p.addCurve(to: CGPoint(x: 7, y: 7.5), control1: CGPoint(x: 11, y: 13), control2: CGPoint(x: 7, y: 10.5))
        p.addCurve(to: CGPoint(x: 11, y: 3.5), control1: CGPoint(x: 7, y: 7.5 - k), control2: CGPoint(x: 11 - k, y: 3.5))
        p.closeSubpath()
        return p.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY)
            .scaledBy(x: rect.width / 22, y: rect.height / 22))
    }
}
