import SwiftUI

// Atmospheres: full-bleed skies, shores, windows and rooms with no pointer or tilt input, each under the content its
// demo.js puts on it: Aurora, Tideline, Frost, Storm Glass, Beams.

/// Relative luminance of a knob colour, the weights the demo.js files and shaders here use.
private func atmosphereLuma(_ c: SIMD3<Float>) -> Float {
    0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z
}

// MARK: - Aurora

/// Aurora: a flight tracker's arrival card in the dark lower third, over a scrim (effects/aurora/web/demo.js).
/// A dark accent (the Ink preset) is the light treatment: a pale sky, and the type flips to ink.
struct AuroraDemo: View {
    let f: DemoFrame
    /// Share my arrival says it is done; a second press undoes it, as on the web.
    @State private var shared = false

    private var inked: Bool { atmosphereLuma(f.k.c("accent")) < 0.43 }
    private var ink: Color { Color(hex: inked ? 0x101A1C : 0xF3F1EC) }
    private var rule: Color { inked ? Color(hex: 0x101A1C, opacity: 0.14) : Color(hex: 0xF3F1EC, opacity: 0.12) }

    var body: some View {
        ZStack(alignment: .bottom) {
            EffectLayer(f: f)
            scrim
            // The web hides the subtitle and route under 640 px of height; here only when the card would not fit.
            ViewThatFits(in: .vertical) {
                card(full: true)
                card(full: false)
            }
            .foregroundStyle(ink)
            .padding(.horizontal, 20)
            .padding(.top, 20)
            .padding(.bottom, 24)
            .padding(f.insets)
        }
    }

    /// The scrim over the bottom 58% (at most 520 points), so the type never crosses a moving curtain.
    private var scrim: some View {
        let base: UInt32 = inked ? 0xDEE6EE : 0x020406
        let foot: Double = inked ? 0.92 : 0.9
        return GeometryReader { geo in
            LinearGradient(stops: [
                .init(color: Color(hex: base, opacity: 0), location: 0),
                .init(color: Color(hex: base, opacity: 0.72), location: 0.52),
                .init(color: Color(hex: base, opacity: foot), location: 1),
            ], startPoint: .top, endPoint: .bottom)
            .frame(height: min(geo.size.height * 0.58, 520))
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
        }
        .allowsHitTesting(false)
    }

    private func card(full: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 8) {
                Circle().fill(f.accent).frame(width: 7, height: 7).shadow(color: f.accent, radius: 5)
                Text("SK 4412 \u{00B7} Oslo to Troms\u{00F8} \u{00B7} In the air").font(cssFont(13, 520))
            }
            .opacity(0.7)
            Text("Troms\u{00F8}, landing in 20 minutes")
                .font(Theme.Fonts.display(36))
                .tracking(-0.04 * 36)
                .padding(.top, 12)
            if full {
                Text("On time. Descending through 14,000 ft.").font(cssFont(15)).opacity(0.68).padding(.top, 12)
                route.padding(.top, 26)
            }
            facts.padding(.top, 22)
            DemoButton(title: shared ? "Arrival shared" : "Share my arrival", font: cssFont(15.5, 600),
                       foreground: Color(hex: inked ? 0xF3F1EC : 0x0A0A0B),
                       background: Color(hex: inked ? 0x101A1C : 0xF3F1EC), height: 50, radius: 16,
                       action: { shared.toggle() })
                .padding(.top, 22)
        }
        .frame(maxWidth: 440, alignment: .leading)
    }

    private var route: some View {
        VStack(spacing: 4) {
            HStack(spacing: 14) {
                Text("OSL").font(cssFont(20, 580)).tracking(-0.4)
                progress
                Text("TOS").font(cssFont(20, 580)).tracking(-0.4)
            }
            HStack {
                Text("Left 21:05")
                Spacer()
                Text("Lands 23:48")
            }
            .font(cssFont(12.5))
            .opacity(0.58)
        }
    }

    /// The flight line: 91% flown in the accent, the plane at the front of it.
    private var progress: some View {
        GeometryReader { geo in
            let w = geo.size.width
            ZStack(alignment: .leading) {
                Rectangle().fill(inked ? Color(hex: 0x101A1C, opacity: 0.25) : Color(hex: 0xF3F1EC, opacity: 0.22))
                    .frame(height: 1)
                Rectangle().fill(f.accent).frame(width: w * 0.91, height: 1)
                Image(systemName: "airplane")
                    .font(.system(size: 13))
                    .foregroundStyle(f.accent)
                    .position(x: w * 0.91, y: geo.size.height / 2)
            }
        }
        .frame(height: 17)
    }

    private var facts: some View {
        HStack(alignment: .top, spacing: 12) {
            fact("Belt", "Belt 2")
            fact("On the ground", "\u{2212}6 \u{00B0}C, clear")
            fact("Aurora tonight", "Kp 4, active")
        }
        .padding(.top, 18)
        .overlay(alignment: .top) { Hairline(color: rule) }
    }

    private func fact(_ term: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(term).font(cssFont(12)).opacity(0.5)
            Text(value).font(cssFont(15, 550))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: - Tideline

/// Tideline: a five minute breathing timer whose inhale and exhale share the tide's clock
/// (effects/tideline/web/demo.js). Pause stops the tide and the timer together; after five minutes it rests and
/// offers Replay. Cards run the session on a loop. No light variant: the session card stays dark on pale sand.
struct TidelineDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Where a pause stopped the session clock; nil while it runs.
    @State private var held: Float?
    /// Effect-clock seconds spent paused (or skipped by a replay), taken off the session clock.
    @State private var lost: Float = 0

    private static let session: Float = 300
    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)

    /// The session's own clock and button are in play: the detail page, moving, not a screenshot.
    private var running: Bool { f.live && Showcase.frozen == nil && !reduceMotion }
    private var showsButton: Bool { Showcase.frozen == nil && !reduceMotion }

    /// The session time this frame draws (the tide is drawn at the same time).
    private var clock: Float {
        if !f.live { return Float(wrap(Double(f.t), Double(Self.session))) }
        guard running else { return f.t }
        if let held { return held }
        return min(max(0, f.t - lost), Self.session)
    }

    var body: some View {
        let at = clock
        ZStack {
            EffectLayer(f: DemoFrame(effect: f.effect, t: at, k: f.k))
            panel(at)
                .padding(24)
                .padding(f.insets)
        }
        .onChange(of: f.replays) { _, _ in
            held = nil
            lost = 0
        }
    }

    private func panel(_ at: Float) -> some View {
        let period = Double(min(max(f.k.f("period"), 6), 20))
        let done = running && held == nil && at >= Self.session
        let inhale = wrap(Double(at), period) < period * 0.46
        let left = max(0, Int(Self.session) - Int(at.rounded(.down)))
        return VStack(spacing: 0) {
            Text("A moment by the water").font(cssFont(14)).foregroundStyle(dim)
            Text(done ? "Rest easy" : inhale ? "Breathe in" : "Breathe out")
                .font(Theme.Fonts.display(40))
                .tracking(-0.04 * 40)
                .padding(.top, 30)
            Text(String(format: "%d:%02d", left / 60, left % 60))
                .font(cssFont(20, 420))
                .tracking(-0.4)
                .padding(.top, 24)
            Text("Five minutes, just for you").font(cssFont(13)).foregroundStyle(dim).padding(.top, 8)
            if showsButton {
                pauseButton(done).padding(.top, 26)
            }
            Text("Follow the tide").font(cssFont(12)).foregroundStyle(dim).padding(.top, showsButton ? 24 : 26)
        }
        .foregroundStyle(ink)
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.vertical, 36)
        .padding(.horizontal, 24)
        .background(
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .fill(Color(hex: 0x070708, opacity: 0.66))
                .shadow(color: .black.opacity(0.6), radius: 20, y: 24)
        )
        .frame(maxWidth: 360)
    }

    private func pauseButton(_ done: Bool) -> some View {
        let title = !f.live ? "Pause" : held != nil ? "Continue" : done ? "Replay" : "Pause"
        return Button(action: press) {
            Text(title)
                .font(cssFont(14))
                .foregroundStyle(ink)
                .padding(.horizontal, 24)
                .padding(.vertical, 12)
                .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(ink.opacity(0.08)))
        }
        .buttonStyle(PressStyle())
    }

    /// Pause holds the session where it is; Continue takes the paused time off the clock; after five minutes the
    /// button starts the session again from zero.
    private func press() {
        if let at = held {
            lost = f.t - at
            held = nil
        } else if f.t - lost >= Self.session {
            lost = f.t
        } else {
            held = max(0, f.t - lost)
        }
    }
}

// MARK: - Frost

/// Frost: a freeze warning in a weather app while frost grows over the window (effects/frost/web/demo.js). One
/// shot: the glass starts clear and is finished after `growth` seconds; Replay frost starts it again. A pale
/// neutral accent (the Pale window preset) is the grey-window treatment, with the type turned dark.
struct FrostDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var light: Bool {
        let c = f.k.c("accent")
        let spread = max(c.x, c.y, c.z) - min(c.x, c.y, c.z)
        return spread < 0.12 && (c.x + c.y + c.z) / 3 > 0.8
    }

    private var growth: Float { max(0.1, f.k.f("growth")) }

    /// The detail page stops at the finished window; cards grow it, hold it three seconds, and grow it again.
    private var shownT: Float {
        if Showcase.frozen != nil { return f.t }
        if reduceMotion { return growth }
        if f.live { return min(f.t, growth) }
        let loop = Double(growth) + 3
        return min(Float(wrap(Double(f.t), loop)), growth)
    }

    var body: some View {
        ZStack {
            EffectLayer(f: DemoFrame(effect: f.effect, t: shownT, k: f.k))
            // The web's max-height: 620px rules, applied when the regular layout does not fit between the bars.
            ViewThatFits(in: .vertical) {
                screen(compact: false)
                screen(compact: true)
            }
            .padding(f.insets)
        }
    }

    private func screen(compact: Bool) -> some View {
        VStack(spacing: 0) {
            location(compact).padding(.bottom, compact ? 20 : 30)
            card(compact)
            if Showcase.frozen == nil {
                replay.padding(.top, compact ? 18 : 28)
            }
        }
        .padding(.horizontal, 24)
        .padding(.vertical, compact ? 24 : 48)
    }

    private func location(_ compact: Bool) -> some View {
        let soft = Color(hex: light ? 0x4C606F : 0xC0D1DB)
        let temp: CGFloat = compact ? 64 : 88
        return VStack(spacing: 0) {
            Text("Weather").font(cssFont(15)).foregroundStyle(soft)
            Text("Oslo")
                .font(cssFont(30, 540))
                .tracking(-0.035 * 30)
                .padding(.top, 8)
                .padding(.bottom, compact ? 10 : 18)
            Text("\u{2212}4\u{00B0}").font(cssFont(temp, 300)).tracking(-0.06 * temp)
            Text("Clear tonight \u{00B7} Feels like \u{2212}8\u{00B0}")
                .font(cssFont(14))
                .foregroundStyle(light ? soft : Color(hex: 0xC8D5DE))
                .padding(.top, 12)
        }
        .foregroundStyle(Color(hex: light ? 0x27333C : 0xF3F1EC))
        .multilineTextAlignment(.center)
        .shadow(color: .black.opacity(light ? 0 : 1), radius: 9, y: 2)
        .background { backdrop }
    }

    /// The soft dark pool behind the location, so the type reads on the frost.
    private var backdrop: some View {
        let base: UInt32 = light ? 0xE5E9EC : 0x070D14
        let inner: Double = light ? 0.9 : 0.85
        let outer: Double = light ? 0.5 : 0.44
        return EllipticalGradient(stops: [
            .init(color: Color(hex: base, opacity: inner), location: 0.2),
            .init(color: Color(hex: base, opacity: outer), location: 0.55),
            .init(color: Color(hex: base, opacity: 0), location: 0.72),
        ], center: .center, startRadiusFraction: 0, endRadiusFraction: 0.7071)
        .padding(.horizontal, -75)
        .padding(.vertical, -26)
        .allowsHitTesting(false)
    }

    private func card(_ compact: Bool) -> some View {
        let soft = Color(hex: light ? 0x4C606F : 0xACBECB)
        return VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 10) {
                Image(systemName: "snowflake").font(.system(size: 16, weight: .light)).frame(width: 20, height: 20)
                Text("Tonight, 22:00 to 08:00").font(cssFont(12))
            }
            .foregroundStyle(light ? Color(hex: 0x425E71) : f.accent)
            Text("Freeze warning\ntonight")
                .font(cssFont(25, 560))
                .tracking(-0.025 * 25)
                .padding(.top, 19)
                .padding(.bottom, 12)
            Text("Temperatures are falling below zero. Bring plants inside and take care on untreated paths.")
                .font(cssFont(14))
                .lineSpacing(5)
                .foregroundStyle(soft)
            hours
        }
        .foregroundStyle(Color(hex: light ? 0x27333C : 0xF3F1EC))
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(compact ? 20 : 24)
        .background(
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(light ? Color(hex: 0xE8EDF0, opacity: 0.95) : Color(hex: 0x0A1119, opacity: 0.93))
                .shadow(color: .black.opacity(0.33), radius: 35, y: 24)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .strokeBorder(LinearGradient(colors: [Color(hex: 0xB9DFFF, opacity: 0.08), .clear],
                                             startPoint: .top, endPoint: UnitPoint(x: 0.5, y: 0.06)), lineWidth: 1)
        )
        .frame(maxWidth: 352)
    }

    private var hours: some View {
        HStack(alignment: .top, spacing: 16) {
            hour("22:00", "\u{2212}2\u{00B0}")
            Spacer(minLength: 0)
            hour("02:00", "\u{2212}5\u{00B0}")
            Spacer(minLength: 0)
            hour("06:00", "\u{2212}6\u{00B0}")
        }
        .padding(.top, 20)
        .overlay(alignment: .top) {
            Hairline(color: light ? Color(hex: 0x27333C, opacity: 0.125) : Color(hex: 0xCCE7FF, opacity: 0.07))
        }
        .padding(.top, 20)
    }

    private func hour(_ time: String, _ temp: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(time).font(cssFont(11)).foregroundStyle(Color(hex: light ? 0x4C606F : 0x8B9DAA))
            Text(temp).font(cssFont(18))
        }
    }

    private var replay: some View {
        Button(action: f.actions.replay) {
            Text("Replay frost")
                .font(cssFont(13))
                .foregroundStyle(Color(hex: 0xD2DFE8))
                .padding(.horizontal, 18)
                .padding(.vertical, 10)
                .background(Capsule().fill(Color(hex: 0x0A1119, opacity: 0.85)))
        }
        .buttonStyle(PressStyle())
    }
}

// MARK: - Storm Glass

/// Storm Glass: the barometer card of a weather app over a storm glass (effects/stormglass/web/demo.js). While the
/// clock runs a front passes every 75 s (fair to a storm low over 40 s, a 10 s hold, back up over 25 s); the glass
/// draws that pressure and the card reads it. A still frame reads the pressure knob. A pale neutral accent (the
/// Daylight preset) is the light treatment, which the web demo turns on with ?light.
struct StormglassDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var light: Bool {
        let c = f.k.c("accent")
        let spread = max(c.x, c.y, c.z) - min(c.x, c.y, c.z)
        let neutral = 1 - stormglassSmooth(0.025, 0.12, spread)
        return neutral * stormglassSmooth(0.7, 0.9, atmosphereLuma(c)) > 0.5
    }

    private var ink: StormglassInk { StormglassInk(light: light) }

    /// The pressure this frame draws, and whether the card reads it as rising.
    private var reading: (p: Float, rising: Bool) {
        if Showcase.frozen != nil || reduceMotion {
            let p = f.k.f("pressure")
            return (p, p >= 0.6)
        }
        let c = wrap(Double(f.t), 75)
        return (Float(Self.front(c)), c >= 50)
    }

    private static func front(_ c: Double) -> Double {
        if c < 40 { return 0.62 - 0.5 * ease(c / 40) }
        if c < 50 { return 0.12 }
        return 0.12 + 0.5 * ease((c - 50) / 25)
    }

    private static func ease(_ u: Double) -> Double { u * u * (3 - 2 * u) }

    var body: some View {
        let r = reading
        ZStack(alignment: .top) {
            EffectLayer(f: f, extra: ["pressure": r.p])
            VStack(spacing: 0) {
                place.padding(.bottom, 26)
                card(Double(r.p), rising: r.rising)
            }
            .foregroundStyle(ink.text)
            .padding(.horizontal, 20)
            .padding(.top, 48)
            .padding(.bottom, 20)
            .padding(f.insets)
        }
    }

    private var place: some View {
        VStack(spacing: 0) {
            Text("Weather").font(cssFont(14)).foregroundStyle(ink.soft)
            Text("Edinburgh").font(cssFont(30, 540)).tracking(-0.032 * 30).padding(.top, 4)
            Text("11\u{00B0} \u{00B7} Wind rising from the south-west").font(cssFont(14)).foregroundStyle(ink.soft)
        }
        .multilineTextAlignment(.center)
        .background {
            EllipticalGradient(stops: [
                .init(color: Color(hex: ink.pool, opacity: light ? 0.85 : 0.82), location: 0),
                .init(color: Color(hex: ink.pool, opacity: light ? 0.4 : 0.45), location: 0.6),
                .init(color: Color(hex: ink.pool, opacity: 0), location: 1),
            ], center: .center, startRadiusFraction: 0, endRadiusFraction: 0.5)
            .padding(.horizontal, -70)
            .padding(.vertical, -22)
            .allowsHitTesting(false)
        }
    }

    private func card(_ p: Double, rising: Bool) -> some View {
        let now = 975 + 60 * p
        let fall = 3 + 9 * (1 - p)
        let climb = 2 + 3 * p
        let values = StormglassChart.history(now, fall: fall, climb: climb, rising: rising)
        let rise = Int((climb * 0.55).rounded())
        let drop = Int((fall * 0.55).rounded())
        let delta = rising ? "+\(rise) hPa" : "\u{2212}\(drop) hPa"
        return VStack(alignment: .leading, spacing: 0) {
            head(rising)
            readout(now)
            trend(delta)
            chart(values)
            HStack {
                Text("6 h ago")
                Spacer()
                Text("Now")
            }
            .font(cssFont(11.5))
            .foregroundStyle(ink.axis)
            note(p, rising: rising)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(EdgeInsets(top: 22, leading: 22, bottom: 20, trailing: 22))
        .background(
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(light ? Color(hex: 0xFAFBFB, opacity: 0.92) : Color(hex: 0x060C0A, opacity: 0.9))
                .shadow(color: light ? Color(hex: 0x5B6670, opacity: 0.5) : Color.black.opacity(0.7), radius: 30, y: 30)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .strokeBorder(light ? Color(hex: 0x141311, opacity: 0.06) : Color(hex: 0xDCFFEC, opacity: 0.05),
                              lineWidth: 1)
        )
        .frame(maxWidth: 372)
    }

    private func head(_ rising: Bool) -> some View {
        HStack {
            Text("Barometer")
            Spacer()
            HStack(spacing: 8) {
                Circle().fill(ink.accent).frame(width: 7, height: 7)
                Text(rising ? "Rising" : "Falling").font(cssFont(13, 560))
            }
            .foregroundStyle(ink.accent)
        }
        .font(cssFont(13))
        .foregroundStyle(ink.muted)
    }

    private func readout(_ now: Double) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Text(String(Int(now.rounded())))
                .font(Theme.Fonts.number(56))
                .tracking(-0.05 * 56)
                .frame(minWidth: 128, alignment: .leading)
            Text("hPa").font(cssFont(16)).foregroundStyle(ink.soft)
        }
        .padding(.top, 14)
        .padding(.bottom, 2)
    }

    private func trend(_ delta: String) -> some View {
        (Text(delta).foregroundStyle(ink.muted) + Text(" in the last three hours"))
            .font(cssFont(15))
            .foregroundStyle(ink.trend)
            .padding(.top, 6)
    }

    /// The six hours that led to this reading, ending at the dot.
    private func chart(_ values: [Double]) -> some View {
        GeometryReader { geo in
            let dotY = StormglassChart.y(values.last ?? 0, in: values) * geo.size.height / 64
            ZStack(alignment: .topLeading) {
                StormglassChart(values: values, closed: true).fill(ink.accentSoft)
                StormglassChart(values: values)
                    .stroke(ink.accent, style: StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round))
                Circle()
                    .fill(ink.accent)
                    .frame(width: 6.4, height: 6.4)
                    .position(x: geo.size.width, y: dotY)
            }
        }
        .frame(height: 64)
        .padding(.top, 18)
        .padding(.bottom, 6)
    }

    private func note(_ p: Double, rising: Bool) -> some View {
        let call: String
        if rising {
            call = p < 0.35 ? "Clearing after the storm." : "Settled and fair."
        } else {
            call = p < 0.25 ? "Storm likely by evening." : "Unsettled, rain on the way."
        }
        let rest = rising ? "Winds easing overnight. The crystals are settling."
            : "Gusts to 70 km/h after 18:00. The glass is growing crystals."
        return (Text(call).font(cssFont(14, 560)).foregroundStyle(ink.strong) + Text(" " + rest))
            .font(cssFont(14))
            .foregroundStyle(ink.soft)
            .lineSpacing(4)
            .padding(.top, 16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlay(alignment: .top) { Hairline(color: ink.rule) }
            .padding(.top, 16)
    }
}

/// Storm Glass's type colours, night and day.
private struct StormglassInk {
    let light: Bool

    var text: Color { Color(hex: light ? 0x141311 : 0xF3F1EC) }
    var soft: Color { Color(hex: light ? 0x57534E : 0xA6B3AD) }
    var muted: Color { Color(hex: light ? 0x8B8780 : 0x8E9C96) }
    var trend: Color { Color(hex: light ? 0x141311 : 0xD7E0DB) }
    var strong: Color { Color(hex: light ? 0x141311 : 0xF3F1EC) }
    var axis: Color { Color(hex: light ? 0x8B8780 : 0x6F7A75) }
    var accent: Color { Color(hex: light ? 0x3E5566 : 0x7FD6AE) }
    var accentSoft: Color { light ? Color(hex: 0x3E5566, opacity: 0.12) : Color(hex: 0x7FD6AE, opacity: 0.14) }
    var rule: Color { light ? Color(hex: 0x141311, opacity: 0.08) : Color(hex: 0xDCFFEC, opacity: 0.07) }
    /// The pool behind the place name.
    var pool: UInt32 { light ? 0xECF0F1 : 0x030806 }
}

/// The barometer line in the web demo's 300 by 64 box, stretched to the frame. `closed` gives the area under it.
private struct StormglassChart: Shape {
    let values: [Double]
    var closed = false

    /// 25 readings over six hours: falling into a low, or climbing out of one, eased at both ends.
    static func history(_ now: Double, fall: Double, climb: Double, rising: Bool) -> [Double] {
        (0...24).map { i in
            let u = Double(i) / 24
            let ease = u * u * (3 - 2 * u)
            return rising ? now - climb * (1 - ease) : now + fall * (1 - ease)
        }
    }

    /// A reading's height in the 64 point box.
    static func y(_ v: Double, in values: [Double]) -> CGFloat {
        let lo = (values.min() ?? v) - 1.5
        let hi = (values.max() ?? v) + 1.5
        return CGFloat(58 - (v - lo) / (hi - lo) * 52)
    }

    func path(in rect: CGRect) -> Path {
        var p = Path()
        let sx = rect.width / 300
        let sy = rect.height / 64
        let last = CGFloat(max(values.count - 1, 1))
        for (i, v) in values.enumerated() {
            let x = rect.minX + CGFloat(i) / last * 300 * sx
            let y = rect.minY + Self.y(v, in: values) * sy
            if i == 0 {
                p.move(to: CGPoint(x: x, y: y))
            } else {
                p.addLine(to: CGPoint(x: x, y: y))
            }
        }
        if closed {
            p.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
            p.addLine(to: CGPoint(x: rect.minX, y: rect.maxY))
            p.closeSubpath()
        }
        return p
    }
}

/// The shader's smoothstep, so the light treatment flips where the glass does.
private func stormglassSmooth(_ a: Float, _ b: Float, _ x: Float) -> Float {
    let u = min(max((x - a) / (b - a), 0), 1)
    return u * u * (3 - 2 * u)
}

// MARK: - Beams

/// Beams: a concert ticket under stage light through haze (effects/beams/web/demo.js). The ticket sits at the
/// bottom over a wash that darkens toward the floor. A pale cool accent (the Daylight preset) is the pale room,
/// with the type turned dark.
struct BeamsDemo: View {
    let f: DemoFrame

    private var light: Bool {
        let c = f.k.c("accent")
        return c.z - c.x > 0.06 && atmosphereLuma(c) > 0.7
    }

    private var ink: Color { Color(hex: light ? 0x20272D : 0xF3F1EC) }
    private var soft: Color { Color(hex: light ? 0x49555E : 0xA6A29B) }

    var body: some View {
        ZStack {
            EffectLayer(f: f)
            wash
            // The web's max-height: 620px rules, applied when the regular layout does not fit between the bars.
            ViewThatFits(in: .vertical) {
                screen(compact: false)
                screen(compact: true)
            }
            .foregroundStyle(ink)
            .padding(f.insets)
        }
    }

    private var wash: some View {
        let top: UInt32 = light ? 0xE1E5E8 : 0x070708
        let base: UInt32 = light ? 0xDFE4E8 : 0x070708
        return LinearGradient(stops: [
            .init(color: Color(hex: top, opacity: light ? 0.14 : 0.094), location: 0),
            .init(color: Color(hex: base, opacity: 0), location: 0.28),
            .init(color: Color(hex: base, opacity: light ? 0.53 : 0.333), location: 0.5),
            .init(color: Color(hex: base, opacity: light ? 0.97 : 0.93), location: 0.78),
            .init(color: Color(hex: base, opacity: light ? 0.97 : 0.93), location: 1),
        ], startPoint: .top, endPoint: .bottom)
        .allowsHitTesting(false)
    }

    private func screen(compact: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("Nightfall").font(cssFont(18, 560)).tracking(-0.035 * 18)
                Spacer()
                Text("Your ticket \u{00B7} 0148").font(cssFont(13))
            }
            Spacer(minLength: compact ? 65 : 150)
            ticket(compact)
        }
        .padding(.horizontal, compact ? 26 : 32)
        .padding(.vertical, compact ? 22 : 32)
    }

    private func ticket(_ compact: Bool) -> some View {
        let title: CGFloat = compact ? 44 : 45
        return VStack(alignment: .leading, spacing: 0) {
            Text("Friday, 20 November")
                .font(cssFont(13))
                .foregroundStyle(Color(hex: light ? 0x49555E : 0xC4B4A8))
                .padding(.bottom, 12)
            Text("Doors 7pm")
                .font(Theme.Fonts.display(title))
                .tracking(-0.045 * title)
                .padding(.bottom, 16)
            Text("Nils Frahm \u{00B7} Live at the Roundhouse")
                .font(cssFont(17))
                .foregroundStyle(Color(hex: light ? 0x49555E : 0xBCB5AC))
            info(compact).padding(.top, compact ? 20 : 26)
            admit(compact)
        }
        .frame(maxWidth: 480, alignment: .leading)
    }

    private func info(_ compact: Bool) -> some View {
        HStack(alignment: .top, spacing: 20) {
            fact("General admission", "Standing \u{00B7} Main floor")
            Spacer(minLength: 0)
            fact("Chalk Farm Road", "London, NW1")
        }
        .padding(.vertical, compact ? 18 : 28)
        .frame(maxWidth: .infinity, alignment: .leading)
        .overlay(alignment: .top) {
            Hairline(color: light ? Color(hex: 0x20272D, opacity: 0.25) : Color(hex: 0xF3F1EC, opacity: 0.15))
        }
    }

    private func fact(_ term: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(term).font(cssFont(13)).foregroundStyle(soft)
            Text(value).font(cssFont(15, 520)).foregroundStyle(ink)
        }
    }

    private func admit(_ compact: Bool) -> some View {
        HStack(spacing: 24) {
            VStack(alignment: .leading, spacing: 4) {
                Text("Admit one").font(cssFont(15, 520)).foregroundStyle(ink)
                Text("Keep this ticket for entry").font(cssFont(12)).foregroundStyle(soft)
            }
            Spacer(minLength: 0)
            BeamsBarcode()
                .fill(Color(hex: light ? 0x20272D : 0xC7B8AA))
                .frame(width: 104, height: 28)
                .accessibilityLabel("Ticket marker")
        }
        .padding(.top, compact ? 16 : 22)
        .overlay(alignment: .top) {
            BeamsDash()
                .stroke(light ? Color(hex: 0x20272D, opacity: 0.25) : Color(hex: 0xF3F1EC, opacity: 0.2),
                        style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
                .frame(height: 1)
        }
    }
}

/// The ticket's bar marker, the web demo's 104 by 28 SVG: (x, width) of each bar.
private struct BeamsBarcode: Shape {
    private static let bars: [(CGFloat, CGFloat)] = [
        (0, 3), (6, 1), (10, 4), (17, 2), (22, 1), (27, 3), (33, 5), (41, 1), (45, 2), (51, 4),
        (58, 1), (63, 3), (69, 1), (73, 5), (81, 2), (86, 4), (93, 1), (97, 3), (103, 1),
    ]

    func path(in rect: CGRect) -> Path {
        var p = Path()
        let sx = rect.width / 104
        for bar in Self.bars {
            p.addRect(CGRect(x: rect.minX + bar.0 * sx, y: rect.minY, width: bar.1 * sx, height: rect.height))
        }
        return p
    }
}

/// A horizontal line through the middle of its frame, for the dashed tear line.
private struct BeamsDash: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: rect.minX, y: rect.midY))
        p.addLine(to: CGPoint(x: rect.maxX, y: rect.midY))
        return p
    }
}

// MARK: - Grainient

/// Grainient: After hours, a podcast's now-playing screen over the film (effects/grainient/web/demo.js). The
/// position runs on with the clock from 12:48 while playing; on the detail page Pause holds it and the 15 second
/// buttons move it. Cards always play. A pale accent (luminance above 0.8) is the light page.
struct GrainientDemo: View {
    let f: DemoFrame
    @State private var skipped = 0.0
    @State private var heldFor = 0.0
    @State private var pausedAt: Date?

    private static let length = 2466.0
    private static let from = 768.0

    private var light: Bool { atmosphereLuma(f.k.c("accent")) > 0.8 }
    private var ink: Color { Color(hex: light ? 0x322B24 : 0xF3F1EC) }
    private var soft: Color { light ? Color(hex: 0x50483C) : Color(hex: 0xF3F1EC, opacity: 0.6) }

    /// Seconds into the episode this frame shows.
    private var position: Double {
        guard f.live, Showcase.frozen == nil else { return min(max(Self.from + Double(f.t), 0), Self.length) }
        var played = Double(f.t) - heldFor
        if let pausedAt { played -= max(0, f.now.timeIntervalSince(pausedAt)) }
        return min(max(Self.from + played + skipped, 0), Self.length)
    }

    var body: some View {
        GeometryReader { geo in
            let inner = max(0, geo.size.height - f.insets.top - f.insets.bottom)
            let compact = inner < 700
            ZStack {
                EffectLayer(f: f)
                LinearGradient(stops: [
                    .init(color: Color(hex: light ? 0xEEE6DB : 0x070708, opacity: 0), location: light ? 0 : 0.15),
                    .init(color: Color(hex: light ? 0xEEE6DB : 0x070708, opacity: light ? 0.2 : 0.33), location: 0.65),
                    .init(color: Color(hex: light ? 0xEEE6DB : 0x070708, opacity: light ? 0.4 : 0.6), location: 1),
                ], startPoint: .top, endPoint: .bottom)
                player(compact: compact)
                    .frame(maxWidth: 360)
                    .padding(.horizontal, 24)
                    .padding(.vertical, compact ? 24 : 40)
                    .padding(f.insets)
                    .frame(width: geo.size.width, height: geo.size.height)
            }
        }
        .foregroundStyle(ink)
    }

    private func player(compact: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("After hours").font(cssFont(16, 580))
                Spacer()
                Text("Now playing").font(cssFont(13)).foregroundStyle(soft)
            }
            cover(compact: compact)
            VStack(alignment: .leading, spacing: 0) {
                Text("The art of paying attention").font(cssFont(23, 540)).tracking(-0.025 * 23)
                Text("Episode 28 \u{00B7} With Clara Ellis").font(cssFont(13)).foregroundStyle(soft)
                    .padding(.top, 8)
                    .padding(.bottom, 28)
            }
            .padding(.top, 24)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlay(alignment: .top) { Hairline(color: light ? Color(hex: 0x322B24, opacity: 0.2) : Color(hex: 0xF3F1EC, opacity: 0.14)) }
            progress
            controls.padding(.vertical, compact ? 16 : 24)
            Text("Take your time. We\u{2019}re in no hurry.")
                .font(cssFont(13))
                .foregroundStyle(light ? Color(hex: 0x50483C) : Color(hex: 0xF3F1EC, opacity: 0.5))
                .frame(maxWidth: .infinity)
                .padding(.top, compact ? 0 : 4)
        }
    }

    private func cover(compact: Bool) -> some View {
        let size: CGFloat = compact ? 52 : 64
        return VStack(alignment: .leading, spacing: 0) {
            Text("A little room to think.").font(cssFont(13)).foregroundStyle(soft).padding(.bottom, 20)
            Text("The quiet\npractice.")
                .font(Theme.Fonts.display(size))
                .tracking(-0.055 * size)
            Text("Conversations with people who notice.").font(cssFont(13)).foregroundStyle(soft).padding(.top, 24)
        }
        .frame(minHeight: compact ? 200 : 280)
        .padding(.top, compact ? 24 : 52)
        .padding(.bottom, compact ? 24 : 40)
    }

    private var progress: some View {
        let p = position
        let shown = Int(p.rounded(.down))
        return VStack(spacing: 10) {
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(ink.opacity(0.2))
                    Capsule().fill(ink).frame(width: geo.size.width * CGFloat(p / Self.length))
                }
            }
            .frame(height: 3)
            HStack {
                Text(verbatim: "\(shown / 60):\(String(format: "%02d", shown % 60))")
                Spacer()
                Text(verbatim: "41:06")
            }
            .font(cssFont(12))
            .monospacedDigit()
            .foregroundStyle(soft)
        }
    }

    private var controls: some View {
        let playing = !(f.live && pausedAt != nil)
        return HStack(spacing: 32) {
            Button { skip(-15) } label: {
                Text(verbatim: "\u{21B6} 15").font(cssFont(15)).frame(width: 44, height: 44)
            }
            .accessibilityLabel("Back 15 seconds")
            Button(action: toggle) {
                Image(systemName: playing ? "pause.fill" : "play.fill")
                    .font(.system(size: 21))
                    .foregroundStyle(light ? Color(hex: 0xEEE6DB) : Color(hex: 0x211B18))
                    .frame(width: 64, height: 64)
                    .background(Circle().fill(light ? Color(hex: 0x322B24) : Color(hex: 0xEEE6DB)))
            }
            .accessibilityLabel(playing ? "Pause" : "Play")
            Button { skip(15) } label: {
                Text(verbatim: "15 \u{21B7}").font(cssFont(15)).frame(width: 44, height: 44)
            }
            .accessibilityLabel("Forward 15 seconds")
        }
        .buttonStyle(PressStyle())
        .frame(maxWidth: .infinity)
    }

    private func toggle() {
        guard f.live else { return }
        let now = Date()
        if let pausedAt {
            heldFor += max(0, now.timeIntervalSince(pausedAt))
            self.pausedAt = nil
        } else {
            pausedAt = now
        }
    }

    private func skip(_ seconds: Double) {
        guard f.live else { return }
        let target = min(max(position + seconds, 0), Self.length)
        skipped += target - position
    }
}
