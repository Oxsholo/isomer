import SwiftUI

// Objects lit or worn by the effect, each recreating effects/<name>/web/demo.js: Orb (a voice assistant listening),
// Silk (a fragrance page), Velvet (a concert ticket in a wallet), Lantern (a dinner reservation), Inkdrop (a notes
// app syncing).

/// Rec. 709 luminance of a knob colour, as the demo.js light and dark switches compute it.
private func objectsLuminance(_ c: SIMD3<Float>) -> Float {
    0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z
}

// MARK: Orb

/// Orb: "Halo", a voice assistant listening. The orb sits in a slot between the status bar and the words; the rim
/// light follows the finger (or drifts round its rest when no finger is down). The rig maps the finger to the slot.
struct OrbDemo: View {
    let f: DemoFrame
    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    /// Stop listening holds the orb where it is (its clock and its light stop); Listen again carries on from there.
    /// On the detail page the stage holds its clock and its drift (`actions.hold`), so nothing jumps on resume. A
    /// card keeps its own hold.
    @State private var stopped: (t: Float, px: Float, py: Float)?
    @State private var held: Float = 0
    @State private var listening = true

    /// This frame's orb: held while stopped, otherwise the live frame less the time spent stopped.
    private var orb: some View {
        if let stopped {
            return EffectLayer(f: DemoFrame(effect: f.effect, t: stopped.t, k: f.k), extra: ["px": stopped.px, "py": stopped.py])
        }
        return EffectLayer(f: DemoFrame(effect: f.effect, t: f.t - held, k: f.k))
    }

    private func toggleListening() {
        if let hold = f.actions.hold {
            listening.toggle()
            hold(!listening)
            return
        }
        if let s = stopped {
            held = f.t - s.t
            stopped = nil
        } else {
            stopped = (f.t - held, f.k.f("px"), f.k.f("py"))
        }
    }

    var body: some View {
        GeometryReader { geo in
            let inner = max(0, geo.size.height - f.insets.top - f.insets.bottom)
            let compact = inner < 600
            VStack(spacing: 0) {
                top
                orb
                    .frame(maxWidth: 440)
                    .frame(minHeight: 280, maxHeight: 400)
                    .padding(.top, 8)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("A glass orb, breathing while the assistant listens")
                words(compact: compact)
            }
            .padding(.horizontal, 24)
            .padding(.vertical, 16)
            .padding(f.insets)
            .frame(width: geo.size.width, height: geo.size.height, alignment: .top)
        }
        .background(OrbRoom())
    }

    private var top: some View {
        HStack {
            Text("Halo").font(cssFont(13, 560)).tracking(-0.13).foregroundStyle(ink)
            Spacer(minLength: 8)
            HStack(spacing: 8) {
                Circle().fill(f.accent).frame(width: 7, height: 7).shadow(color: f.accent, radius: 5)
                Text("Listening").font(cssFont(13))
            }
            .foregroundStyle(dim)
        }
        .frame(maxWidth: 440)
    }

    private func words(compact: Bool) -> some View {
        let size: CGFloat = compact ? 22 : 26
        let quote = Text("\u{201C}Remind me to call Dana at five")
            + Text("\u{2026}").foregroundColor(Color(hex: 0x6F6C67))
            + Text("\u{201D}")
        return VStack(spacing: 0) {
            Text("Go ahead, I\u{2019}m listening")
                .font(cssFont(15, 560))
                .foregroundStyle(dim)
            quote
                .font(cssFont(size, 500))
                .tracking(-0.03 * size)
                .foregroundStyle(ink)
                .multilineTextAlignment(.center)
                .padding(.top, 10)
            Button(action: toggleListening) {
                Text(stopped == nil && listening ? "Stop listening" : "Listen again")
                    .font(cssFont(14.5, 550))
                    .foregroundStyle(ink)
                    .padding(.horizontal, 26)
                    .frame(height: 48)
                    .background(Capsule().fill(Color(hex: 0x222226)))
            }
            .buttonStyle(PressStyle(scale: 0.985))
            .padding(.top, compact ? 16 : 26)
        }
        .frame(maxWidth: 440)
    }
}

/// The voice app's dark glass: radial-gradient(120% 70% at 50% 38%, #17171A, #0D0D0F 55%, #070708).
private struct OrbRoom: View {
    var body: some View {
        Rectangle().fill(EllipticalGradient(stops: [
            .init(color: Color(hex: 0x17171A), location: 0),
            .init(color: Color(hex: 0x0D0D0F), location: 0.55),
            .init(color: Color(hex: 0x070708), location: 1),
        ], center: UnitPoint(x: 0.5, y: 0.38), startRadiusFraction: 0, endRadiusFraction: 0.85))
    }
}

// MARK: Silk

/// Silk: a fragrance product page. The name and the price at the foot of the sheet, over a scrim; the lamp follows
/// the finger slowly. A cool light (the Window preset) turns the silk ivory and the type to ink.
struct SilkDemo: View {
    let f: DemoFrame

    /// silk/web/demo.js `ivory`: blue above red by more than 0.09.
    private var ivory: Bool {
        let c = f.k.c("light")
        return c.z - c.x > 0.09
    }

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .bottomLeading) {
                EffectLayer(f: f)
                scrim(height: min(geo.size.height * 0.52, 460))
                product
                    .padding(.horizontal, 24)
                    .padding(.bottom, 28)
                    .padding(f.insets)
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
    }

    private func scrim(height: CGFloat) -> some View {
        let tone: UInt32 = ivory ? 0xE8E4DA : 0x040303
        let bottom = ivory ? 0.82 : 0.86
        let middle = ivory ? 0.55 : 0.6
        return Rectangle()
            .fill(LinearGradient(stops: [
                .init(color: Color(hex: tone, opacity: bottom), location: 0),
                .init(color: Color(hex: tone, opacity: middle), location: 0.52),
                .init(color: Color(hex: tone, opacity: 0), location: 1),
            ], startPoint: .bottom, endPoint: .top))
            .frame(height: height)
            .allowsHitTesting(false)
    }

    private var product: some View {
        VStack(alignment: .leading, spacing: 0) {
            line("Vesper")
            line("No. 9")
            Text("$185")
                .font(cssFont(17, 520))
                .tracking(-0.17)
                .opacity(0.82)
                .padding(.top, 14)
        }
        .foregroundStyle(ivory ? Color(hex: 0x1B1812) : Color(hex: 0xF3F1EC))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Vesper No. 9, 185 dollars")
    }

    /// One line of the name at line-height 0.95.
    private func line(_ s: String) -> some View {
        Text(s)
            .font(cssFont(52, 440))
            .tracking(-0.045 * 52)
            .frame(height: 52 * 0.95, alignment: .leading)
    }
}

// MARK: Velvet

/// Velvet: a concert ticket in a wallet. The page measures the ticket and feeds its rectangle (points, y down from
/// the top of the effect view) to the shader, which draws the velvet inside it; px, py, moveT come from the rig.
/// A pale accent (Pale rose) is a light fabric: the ticket's type turns dark.
struct VelvetDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var isLight: Bool { objectsLuminance(f.k.c("accent")) > 0.5 }

    var body: some View {
        GeometryReader { stage in
            let inner = max(0, stage.size.height - f.insets.top - f.insets.bottom)
            let compact = inner < 600
            let width = max(0, min(390, stage.size.width - 48))
            wallet(width: width, compact: compact)
                .padding(f.insets)
                .frame(width: stage.size.width, height: stage.size.height)
                .backgroundPreferenceValue(VelvetTicketKey.self) { anchor in
                    GeometryReader { geo in
                        let r = anchor.map { geo[$0] } ?? .zero
                        ZStack(alignment: .topLeading) {
                            Color(hex: 0x070708)
                            if r.width > 0 {
                                RoundedRectangle(cornerRadius: 24, style: .continuous)
                                    .fill(Color(hex: 0x070708))
                                    .shadow(color: .black.opacity(0.47), radius: 32, y: 24)
                                    .frame(width: r.width, height: r.height)
                                    .offset(x: r.minX, y: r.minY)
                            }
                            EffectLayer(f: f, extra: inputs(r))
                        }
                    }
                }
        }
    }

    /// The ticket's rectangle, and the web's still frame under reduced motion (contact at rest, pile relaxed).
    private func inputs(_ r: CGRect) -> [String: Float] {
        var v: [String: Float] = ["cardX": Float(r.minX), "cardY": Float(r.minY), "cardW": Float(r.width),
                                  "cardH": Float(r.height), "cornerRadius": 24]
        if reduceMotion && Showcase.frozen == nil {
            v["px"] = 0.55
            v["py"] = 0.53
            v["moveT"] = 12 * f.k.f("relax")
        }
        return v
    }

    private func wallet(width: CGFloat, compact: Bool) -> some View {
        VStack(spacing: 0) {
            HStack(alignment: .firstTextBaseline) {
                Text("Wallet")
                    .font(cssFont(28, 560))
                    .tracking(-0.04 * 28)
                    .foregroundStyle(Color(hex: 0xF3F1EC))
                Spacer(minLength: 8)
                Text("1 upcoming event")
                    .font(cssFont(13))
                    .foregroundStyle(Color(hex: 0x8B8585))
            }
            ticket(width: width, compact: compact)
                .padding(.top, compact ? 14 : 24)
            Text("Brush the velvet. Leave a little light.")
                .font(cssFont(13))
                .foregroundStyle(Color(hex: 0x8D8588))
                .multilineTextAlignment(.center)
                .padding(.top, compact ? 14 : 26)
        }
        .frame(width: width)
    }

    private func ticket(width: CGFloat, compact: Bool) -> some View {
        let light = isLight
        let ink = light ? Color(hex: 0x35232A) : Color(hex: 0xF3F1EC)
        let soft = light ? Color(hex: 0x513B45) : Color(hex: 0xF3E4E9, opacity: 0.79)
        let top = light ? Color(hex: 0x513B45) : Color(hex: 0xEEDDE2, opacity: 0.7)
        let term = light ? Color(hex: 0x513B45) : Color(hex: 0xEFDAE3, opacity: 0.65)
        let rule = light ? Color(hex: 0x35232A, opacity: 0.19) : Color.white.opacity(0.14)
        let column = max(0, (width - 56 - 32) / 3.6)
        return VStack(alignment: .leading, spacing: 0) {
            HStack {
                VelvetTicketIcon().frame(width: 26, height: 26)
                Spacer(minLength: 8)
                Text("Admit one \u{00B7} Live music").font(cssFont(12))
            }
            .foregroundStyle(top)
            VStack(alignment: .leading, spacing: 0) {
                artistLine("Agnes")
                artistLine("Obel")
            }
            .padding(.top, compact ? 36 : 46)
            .padding(.bottom, 8)
            Text("An evening in the quiet").font(cssFont(14)).foregroundStyle(soft)
            Text("Royal Albert Hall \u{00B7} London").font(cssFont(13)).foregroundStyle(soft).padding(.top, 22)
            Spacer(minLength: 0)
            HStack(alignment: .top, spacing: 16) {
                fact("Date", "18 Nov 2026", tint: term).frame(width: column * 1.6, alignment: .leading)
                fact("Section", "Stalls H", tint: term).frame(width: column, alignment: .leading)
                fact("Seat", "12", tint: term).frame(width: column, alignment: .leading)
            }
            .padding(.top, 20)
            .overlay(alignment: .top) { Hairline(color: rule) }
        }
        .foregroundStyle(ink)
        .padding(EdgeInsets(top: 30, leading: 28, bottom: 26, trailing: 28))
        .frame(width: width, height: compact ? 370 : 400, alignment: .topLeading)
        .anchorPreference(key: VelvetTicketKey.self, value: .bounds) { $0 }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Concert ticket. Agnes Obel, 18 November 2026, Royal Albert Hall, stalls H, seat 12.")
    }

    /// One line of the artist at line-height 0.98.
    private func artistLine(_ s: String) -> some View {
        Text(s)
            .font(Theme.Fonts.display(48))
            .tracking(-0.045 * 48)
            .frame(height: 48 * 0.98, alignment: .leading)
    }

    private func fact(_ label: String, _ value: String, tint: Color) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(label).font(cssFont(11)).foregroundStyle(tint)
            Text(value).font(cssFont(15, 520)).lineLimit(1).minimumScaleFactor(0.8)
        }
    }
}

/// The ticket's rectangle, read by the effect layer behind the page.
private struct VelvetTicketKey: PreferenceKey {
    static let defaultValue: Anchor<CGRect>? = nil
    static func reduce(value: inout Anchor<CGRect>?, nextValue: () -> Anchor<CGRect>?) { value = value ?? nextValue() }
}

/// The ticket mark from velvet/web/demo.js (a 28 unit box): a stub with notched sides and a dashed tear line.
private struct VelvetTicketIcon: View {
    var body: some View {
        ZStack {
            VelvetTicketOutline().stroke(style: StrokeStyle(lineWidth: 1))
            VelvetTicketTear().stroke(style: StrokeStyle(lineWidth: 1, dash: [2, 2]))
        }
    }
}

private struct VelvetTicketOutline: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: 4, y: 7))
        p.addLine(to: CGPoint(x: 24, y: 7))
        p.addLine(to: CGPoint(x: 24, y: 12))
        p.addCurve(to: CGPoint(x: 22, y: 14), control1: CGPoint(x: 22.9, y: 12), control2: CGPoint(x: 22, y: 12.9))
        p.addCurve(to: CGPoint(x: 24, y: 16), control1: CGPoint(x: 22, y: 15.1), control2: CGPoint(x: 22.9, y: 16))
        p.addLine(to: CGPoint(x: 24, y: 21))
        p.addLine(to: CGPoint(x: 4, y: 21))
        p.addLine(to: CGPoint(x: 4, y: 16))
        p.addCurve(to: CGPoint(x: 6, y: 14), control1: CGPoint(x: 5.1, y: 16), control2: CGPoint(x: 6, y: 15.1))
        p.addCurve(to: CGPoint(x: 4, y: 12), control1: CGPoint(x: 6, y: 12.9), control2: CGPoint(x: 5.1, y: 12))
        p.closeSubpath()
        return p.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY)
            .scaledBy(x: rect.width / 28, y: rect.height / 28))
    }
}

private struct VelvetTicketTear: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: 18, y: 8))
        p.addLine(to: CGPoint(x: 18, y: 20))
        return p.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY)
            .scaledBy(x: rect.width / 28, y: rect.height / 28))
    }
}

// MARK: Lantern

/// Lantern: a dinner reservation printed on a paper lantern. The paper is the effect, the reservation is host
/// content over it. A dark paper (Charcoal paper) turns the table and the confirmation light; with the flicker at 0
/// the web draws the poster frame and stops the clock, and so does this.
struct LanternDemo: View {
    let f: DemoFrame
    @State private var saved = false
    private let cream = Color(hex: 0xF3EBDD)

    /// lantern/web/demo.js `--ink`: light ink on a paper darker than 0.43.
    private var ink: Color {
        objectsLuminance(f.k.c("paper")) < 0.43 ? Color(hex: 0xF3EBDD) : Color(hex: 0x21170F)
    }

    private var shown: DemoFrame {
        guard f.k.f("flicker") == 0, Showcase.frozen == nil else { return f }
        var still = f
        still.t = 3.4
        return still
    }

    var body: some View {
        GeometryReader { geo in
            let inner = max(0, geo.size.height - f.insets.top - f.insets.bottom)
            let compact = inner < 626
            content(compact: compact)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, 16)
                .padding(.vertical, 24)
                .padding(f.insets)
                .frame(width: geo.size.width, height: geo.size.height, alignment: compact ? .top : .center)
        }
        .background(Color(hex: 0x070708))
    }

    private func content(compact: Bool) -> some View {
        VStack(spacing: 0) {
            Text("An evening to look forward to.")
                .font(cssFont(13, 450))
                .foregroundStyle(Color(hex: 0xA6A29B))
                .padding(.bottom, compact ? 8 : 22)
            ZStack {
                EffectLayer(f: shown)
                paper
            }
            .frame(height: 456)
            .accessibilityElement(children: .combine)
            .accessibilityLabel("K\u{014D}ji dinner reservation")
            Text("18 Orchard Street \u{00B7} New York")
                .font(cssFont(12))
                .foregroundStyle(Color(hex: 0x6F6C67))
                .padding(.top, 20)
            Button {
                saved.toggle()
            } label: {
                Text(saved ? "Reminder saved" : "Save a reminder")
                    .font(cssFont(12))
                    .foregroundStyle(Color(hex: 0xA6A29B))
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
            }
            .buttonStyle(PressStyle(scale: 0.97))
            .padding(.top, 18)
        }
        .frame(maxWidth: 400)
    }

    private var paper: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 9) {
                LanternMark()
                    .stroke(style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
                    .frame(width: 22, height: 22)
                Text("K\u{014D}ji").font(cssFont(14, 580)).tracking(-0.28)
            }
            .foregroundStyle(cream)
            VStack(alignment: .leading, spacing: 0) {
                titleLine("Your table")
                titleLine("is waiting.")
            }
            .foregroundStyle(cream)
            .padding(.top, 24)
            Text("Good company. A quiet corner.\nDinner by candlelight.")
                .font(cssFont(12, 500))
                .lineSpacing(5)
                .foregroundStyle(Color(hex: 0xE1CDB7))
                .frame(maxWidth: 200, alignment: .leading)
                .padding(.top, 12)
            Spacer(minLength: 0)
            table
            HStack(spacing: 6) {
                LanternCheck()
                    .stroke(style: StrokeStyle(lineWidth: 1.4, lineCap: .round, lineJoin: .round))
                    .frame(width: 14, height: 14)
                Text("Reservation confirmed").font(cssFont(11, 530))
            }
            .padding(.top, 22)
        }
        .foregroundStyle(ink)
        .padding(EdgeInsets(top: 34, leading: 28, bottom: 28, trailing: 28))
        .frame(maxWidth: 320, maxHeight: 400, alignment: .topLeading)
    }

    private var table: some View {
        VStack(spacing: 7) {
            HStack(alignment: .top, spacing: 14) {
                Text("Friday, October 16")
                Spacer(minLength: 0)
                Text("For two")
            }
            HStack(alignment: .top, spacing: 14) {
                Text("7:30 pm").font(cssFont(28, 520)).tracking(-0.045 * 28)
                Spacer(minLength: 0)
                Text("Chef\u{2019}s counter")
            }
        }
        .font(cssFont(12, 500))
    }

    /// One line of the title at line-height 1.02.
    private func titleLine(_ s: String) -> some View {
        Text(s)
            .font(Theme.Fonts.display(38))
            .tracking(-0.045 * 38)
            .frame(height: 38 * 1.02, alignment: .leading)
    }
}

/// Kōji's mark from lantern/web/demo.js (a 24 unit box): a stem and two strokes, like a K.
private struct LanternMark: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: 6, y: 4))
        p.addLine(to: CGPoint(x: 6, y: 20))
        p.move(to: CGPoint(x: 7, y: 12))
        p.addLine(to: CGPoint(x: 17, y: 4))
        p.move(to: CGPoint(x: 7, y: 12))
        p.addLine(to: CGPoint(x: 18, y: 20))
        return p.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY)
            .scaledBy(x: rect.width / 24, y: rect.height / 24))
    }
}

/// The confirmation tick (a 16 unit box).
private struct LanternCheck: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: 3, y: 8))
        p.addLine(to: CGPoint(x: 6, y: 11))
        p.addLine(to: CGPoint(x: 13, y: 4))
        return p.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY)
            .scaledBy(x: rect.width / 16, y: rect.height / 16))
    }
}

// MARK: Inkdrop

/// Inkdrop: Fieldnotes syncing. The ink falls into a ruled slot on the note sheet and loops on the clock. A pale ink
/// (Pale ink) turns the sheet to night so the ink still reads.
struct InkdropDemo: View {
    let f: DemoFrame

    var body: some View {
        GeometryReader { geo in
            let inner = max(0, geo.size.height - f.insets.top - f.insets.bottom)
            let compact = inner < 660
            sheet(compact: compact)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, 20)
                .padding(.vertical, compact ? 20 : 28)
                .padding(f.insets)
                .frame(width: geo.size.width, height: geo.size.height)
        }
        .background(Color(hex: 0x070708))
    }

    private func sheet(compact: Bool) -> some View {
        let palette = InkdropPalette(night: objectsLuminance(f.k.c("accent")) > 0.5)
        let title: CGFloat = compact ? 25 : 28
        let inset = compact ? EdgeInsets(top: 24, leading: 24, bottom: 24, trailing: 24)
                            : EdgeInsets(top: 28, leading: 28, bottom: 24, trailing: 28)
        return VStack(spacing: 0) {
            header(palette)
            ZStack {
                InkdropRules(color: palette.lines)
                    .padding(EdgeInsets(top: 26, leading: 16, bottom: 14, trailing: 16))
                EffectLayer(f: f)
            }
            .frame(height: compact ? 200 : 260)
            .padding(.horizontal, -8)
            .padding(.top, compact ? 0 : 12)
            .accessibilityHidden(true)
            Text("Syncing your notes")
                .font(cssFont(title, 560))
                .tracking(-0.04 * title)
                .multilineTextAlignment(.center)
                .padding(.top, 8)
                .padding(.bottom, 12)
            Text("A few thoughts, finding their way\nto all your devices.")
                .font(cssFont(13))
                .lineSpacing(5)
                .foregroundStyle(palette.detail)
                .multilineTextAlignment(.center)
                .padding(.bottom, compact ? 20 : 28)
            VStack(spacing: 0) {
                note("Research journal", "Just edited", palette, compact: compact)
                note("Small things to remember", "Today", palette, compact: compact)
            }
            .overlay(alignment: .top) { Hairline(color: palette.rule) }
            Text("Your words are saved on this device.")
                .font(cssFont(11))
                .foregroundStyle(palette.muted)
                .padding(.top, compact ? 16 : 20)
        }
        .foregroundStyle(palette.ink)
        .padding(inset)
        .frame(maxWidth: 400)
        .background(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .fill(palette.sheet)
                .shadow(color: .black.opacity(0.4), radius: 30, y: 24)
        )
    }

    private func header(_ palette: InkdropPalette) -> some View {
        HStack {
            HStack(spacing: 9) {
                InkdropNotebook()
                    .stroke(style: StrokeStyle(lineWidth: 1.5))
                    .frame(width: 20, height: 20)
                Text("Fieldnotes").font(cssFont(14, 550))
            }
            Spacer(minLength: 8)
            Text("24 notes").font(cssFont(12, 420)).foregroundStyle(palette.muted)
        }
    }

    private func note(_ title: String, _ when: String, _ palette: InkdropPalette, compact: Bool) -> some View {
        HStack(spacing: 16) {
            Text(title).font(cssFont(13))
            Spacer(minLength: 0)
            Text(when).font(cssFont(12)).foregroundStyle(palette.muted)
        }
        .padding(.vertical, compact ? 12 : 16)
        .overlay(alignment: .bottom) { Hairline(color: palette.rule) }
    }
}

/// The sheet's colours: paper by default, night when the ink is pale (inkdrop/web/demo.js `id-night`).
private struct InkdropPalette {
    let night: Bool

    var ink: Color { night ? Color(hex: 0xD9E2E4) : Color(hex: 0x272A2D) }
    var sheet: Color { night ? Color(hex: 0x121619) : Color(hex: 0xEAE8E0) }
    var muted: Color { night ? Color(hex: 0x89989B) : Color(hex: 0x7B7D79) }
    var detail: Color { night ? Color(hex: 0x89989B) : Color(hex: 0x6F7474) }
    var rule: Color { night ? Color(hex: 0xD9E2E4, opacity: 0.09) : Color(hex: 0x272A2D, opacity: 0.09) }
    var lines: Color { night ? Color(hex: 0xD9E2E4, opacity: 0.047) : Color(hex: 0x252B31, opacity: 0.05) }
}

/// The ruled lines behind the ink: one point every 36, the first at 35 (the CSS repeating gradient).
private struct InkdropRules: View {
    let color: Color

    var body: some View {
        Canvas { context, size in
            var y: CGFloat = 35
            while y + 1 <= size.height {
                context.fill(Path(CGRect(x: 0, y: y, width: size.width, height: 1)), with: .color(color))
                y += 36
            }
        }
    }
}

/// Fieldnotes' mark from inkdrop/web/demo.js (a 24 unit box): a notebook with a spine and two lines.
private struct InkdropNotebook: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: 6, y: 3))
        p.addLine(to: CGPoint(x: 19, y: 3))
        p.addLine(to: CGPoint(x: 19, y: 21))
        p.addLine(to: CGPoint(x: 6, y: 21))
        p.addQuadCurve(to: CGPoint(x: 4, y: 19), control: CGPoint(x: 4, y: 21))
        p.addLine(to: CGPoint(x: 4, y: 5))
        p.addQuadCurve(to: CGPoint(x: 6, y: 3), control: CGPoint(x: 4, y: 3))
        p.closeSubpath()
        p.move(to: CGPoint(x: 8, y: 3))
        p.addLine(to: CGPoint(x: 8, y: 21))
        p.move(to: CGPoint(x: 12, y: 8))
        p.addLine(to: CGPoint(x: 16, y: 8))
        p.move(to: CGPoint(x: 12, y: 12))
        p.addLine(to: CGPoint(x: 16, y: 12))
        return p.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY)
            .scaledBy(x: rect.width / 24, y: rect.height / 24))
    }
}
