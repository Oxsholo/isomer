import SwiftUI

// Full-bleed backgrounds a finger drives: Ripples, Halftone, Prism, Nightwater, Smoke. The finger reaches the
// effect's px/py through its InputRig (follow spring and the demo.js attract motion); these views only draw the
// content over it. Each one switches to its demo.js light (or dark) variant from the colour knob's luminance, the
// same test the web demo makes. Nightwater's play button stops the sea's clock on the detail page; Prism's only
// changes the player, as on the web (the afternoon light keeps drifting).

/// The web demos' luminance test: Rec. 709 weights on the sRGB values, no linearisation.
private func pointerLuma(_ c: SIMD3<Float>) -> Float {
    0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z
}

/// A top-to-bottom fade of one colour, stops given as (opacity, location).
private func pointerFade(_ hex: UInt32, _ stops: [(Double, CGFloat)]) -> LinearGradient {
    LinearGradient(stops: stops.map { Gradient.Stop(color: Color(hex: hex, opacity: $0.0), location: $0.1) },
                   startPoint: .top, endPoint: .bottom)
}

// MARK: - Ripples

/// Ripples: Still, a rain meditation (effects/ripples/web/demo.js). A finger drops into the water; until then a
/// drop lands every five seconds. A dark accent is pale water with dark text.
struct RipplesDemo: View {
    let f: DemoFrame

    private var light: Bool { pointerLuma(f.k.c("accent")) < 0.4 }
    private var ink: Color { light ? Color(hex: 0x243238) : Color(hex: 0xF3F1EC) }
    private var soft: Color { light ? Color(hex: 0x576268) : Color(hex: 0xA6A29B) }

    var body: some View {
        ZStack {
            EffectLayer(f: f)
            pointerFade(light ? 0xE0E4E3 : 0x070708, [(0.376, 0), (0, 0.24), (0, 0.57), (0.702, 0.8), (0.925, 1)])
                .allowsHitTesting(false)
            VStack(spacing: 0) {
                header
                Spacer(minLength: 24)
                copy
                hint.padding(.top, 48)
            }
            .foregroundStyle(ink)
            .padding(32)
            .padding(f.insets)
        }
    }

    private var header: some View {
        HStack {
            Text("Still").font(cssFont(20, 550)).tracking(-0.04 * 20)
            Spacer(minLength: 12)
            Text("Rain meditation")
                .font(cssFont(12))
                .foregroundStyle(light ? Color(hex: 0x576268) : Color(hex: 0xB6B1A8))
        }
    }

    private var copy: some View {
        VStack(spacing: 0) {
            Text("A moment to yourself")
                .font(cssFont(12))
                .foregroundStyle(soft)
                .padding(.bottom, 15)
            Text("Let it pass.")
                .font(Theme.Fonts.display(34))
                .tracking(-0.04 * 34)
            Text("Nothing to hold on to.\nWatch the water find its quiet.")
                .font(cssFont(14))
                .lineSpacing(14 * 0.7)
                .foregroundStyle(soft)
                .frame(maxWidth: 270)
                .padding(.top, 18)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: 420)
    }

    private var hint: some View {
        VStack(spacing: 8) {
            Text("Tap anywhere")
                .font(cssFont(13))
                .foregroundStyle(light ? Color(hex: 0x243238) : Color(hex: 0xCEC6BB))
            Text("Make a ripple. Let it go.")
                .font(cssFont(11))
                .foregroundStyle(light ? Color(hex: 0x576268) : Color(hex: 0x77756E))
        }
        .multilineTextAlignment(.center)
    }
}

// MARK: - Halftone

/// Halftone: Fieldnotes, an editorial header on uncoated stock (effects/halftone/web/demo.js). The finger moves the
/// soft light that swells and shrinks the dots. A pale ink prints on black card.
struct HalftoneDemo: View {
    let f: DemoFrame

    private var dark: Bool { pointerLuma(f.k.c("ink")) > 0.65 }
    private var paper: UInt32 { dark ? 0x070707 : 0xF3ECDD }
    private var ink: Color { dark ? Color(hex: 0xEAE2D2) : Color(hex: 0x292723) }

    var body: some View {
        ZStack {
            EffectLayer(f: f)
            pointerFade(paper, [(0.98, 0), (0.97, 0.12), (0.96, 0.4), (0.9, 0.53), (0.18, 0.7), (0, 0.8)])
                .allowsHitTesting(false)
            VStack(alignment: .leading, spacing: 0) {
                masthead
                article.padding(.top, 67)
                Spacer(minLength: 32)
                footer
            }
            .foregroundStyle(ink)
            .padding(.horizontal, 32)
            .padding(.vertical, 30)
            .padding(f.insets)
        }
    }

    private var masthead: some View {
        VStack(spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 18) {
                Text("Fieldnotes").font(cssFont(22, 580)).tracking(-0.04 * 22)
                Spacer(minLength: 0)
                Text("Issue 08 \u{00B7} Autumn 2026").font(cssFont(11)).opacity(0.7)
            }
            .padding(.bottom, 19)
            Rectangle().fill(ink).frame(height: 1)
        }
    }

    private var article: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("On living a little slower")
                .font(cssFont(12))
                .padding(.bottom, 20)
            Text("The art of\npaying attention.")
                .font(Theme.Fonts.display(43))
                .tracking(-0.045 * 43)
                .lineLimit(2)
                .minimumScaleFactor(0.8)
            Text("There is a whole world in the things we pass by. An invitation to look again.")
                .font(cssFont(15))
                .lineSpacing(15 * 0.65)
                .opacity(0.8)
                .frame(maxWidth: 340, alignment: .leading)
                .padding(.top, 23)
            Text("Words by Elena Hart \u{00B7} 8 minute read")
                .font(cssFont(11))
                .opacity(0.72)
                .padding(.top, 30)
        }
        .multilineTextAlignment(.leading)
        .frame(maxWidth: 720, alignment: .leading)
    }

    private var footer: some View {
        HStack(spacing: 18) {
            footnote("Essays for the everyday")
            Spacer(minLength: 0)
            footnote("01")
        }
    }

    private func footnote(_ text: String) -> some View {
        Text(text)
            .font(cssFont(11))
            .padding(.horizontal, 10)
            .padding(.vertical, 7)
            .background(Color(hex: paper))
    }
}

// MARK: - Prism

/// Prism: a record playing in afternoon light (effects/prism/web/demo.js). The finger moves the light source on the
/// wall. Play and pause swap the button and the status line; the light keeps drifting either way, as on the web.
/// Below 700 points of room the player takes the web's short-screen layout (260 wide). A dark accent is pale plaster.
struct PrismDemo: View {
    let f: DemoFrame
    @State private var playing = true

    private var light: Bool { pointerLuma(f.k.c("accent")) < 0.25 }
    /// Cards always play; the detail page's button is real.
    private var shownPlaying: Bool { !f.live || playing }
    private var ink: Color { light ? Color(hex: 0x302E29) : Color(hex: 0xF3F1EC) }
    private var muted: Color { light ? Color(hex: 0x625E56) : Color(hex: 0xA6A29B) }
    private var textShadow: Color { light ? .clear : .black }

    var body: some View {
        GeometryReader { geo in
            let inner = max(0, geo.size.height - f.insets.top - f.insets.bottom)
            let compact = inner <= 700
            let width: CGFloat = min(compact ? 260 : 320, max(0, geo.size.width - 48))
            ZStack {
                EffectLayer(f: f)
                player(width: width, compact: compact)
                    .padding(f.insets)
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
    }

    private func player(width: CGFloat, compact: Bool) -> some View {
        VStack(spacing: 0) {
            top.padding(.bottom, compact ? 20 : 32)
            cover(side: (width * 0.82).rounded())
            song(compact: compact)
            Text(shownPlaying ? "Playing from Quiet afternoons" : "Half Light is paused")
                .font(cssFont(12))
                .foregroundStyle(light ? Color(hex: 0x625E56) : Color(hex: 0x8D877F))
                .frame(maxWidth: .infinity)
                .padding(.top, compact ? 16 : 24)
        }
        .frame(width: width)
        .foregroundStyle(ink)
    }

    private var top: some View {
        HStack {
            Image(systemName: "chevron.down")
                .font(.system(size: 13, weight: .regular))
                .frame(width: 18, height: 18)
            Spacer(minLength: 8)
            Text("Afternoon listening")
            Spacer(minLength: 8)
            Text("\u{00B7}\u{00B7}\u{00B7}")
        }
        .font(cssFont(13))
        .foregroundStyle(muted)
    }

    private func cover(side: CGFloat) -> some View {
        ZStack(alignment: .topLeading) {
            PrismCoverArt()
            Text("A field recording by Low Season")
                .font(cssFont(11))
                .foregroundStyle(Color(hex: 0xD4D2C0))
                .padding(.top, 22)
                .padding(.leading, 24)
        }
        .frame(width: side, height: side)
        .overlay(alignment: .bottomLeading) {
            Text("Half Light")
                .font(cssFont(20, 420))
                .tracking(-0.035 * 20)
                .foregroundStyle(Color(hex: 0xE4E1D7))
                .padding(.leading, 24)
                .padding(.bottom, 22)
        }
        .background(Color(hex: 0x171817))
        .clipShape(RoundedRectangle(cornerRadius: 4, style: .continuous))
        .shadow(color: .black.opacity(0.6), radius: 25, y: 20)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Half Light record artwork: a silver crescent over a dark hillside")
    }

    private func song(compact: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Half Light")
                .font(cssFont(27, 560))
                .tracking(-0.035 * 27)
                .shadow(color: textShadow, radius: 6, y: 1)
            Text("Low Season")
                .font(cssFont(14))
                .foregroundStyle(muted)
                .shadow(color: textShadow, radius: 6, y: 1)
                .padding(.top, 7)
                .padding(.bottom, compact ? 18 : 24)
            progress
            HStack {
                Text("1:42")
                Spacer()
                Text("4:38")
            }
            .font(cssFont(11))
            .foregroundStyle(light ? Color(hex: 0x625E56) : Color(hex: 0x928C82))
            .shadow(color: textShadow, radius: 6, y: 1)
            .padding(.top, 9)
            actions.padding(.top, compact ? 18 : 24)
        }
        .padding(.top, compact ? 20 : 28)
        .background(pointerFade(light ? 0xDDD7CC : 0x060505, [(0, 0), (0.788, 0.45)]))
    }

    private var progress: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                RoundedRectangle(cornerRadius: 2)
                    .fill(light ? Color(hex: 0x302E29, opacity: 0.16) : Color(hex: 0xF3F1EC, opacity: 0.14))
                Rectangle()
                    .fill(light ? Color(hex: 0x625E56) : Color(hex: 0xD3C7B2))
                    .frame(width: geo.size.width * 0.36)
            }
            .clipShape(RoundedRectangle(cornerRadius: 2))
        }
        .frame(height: 2)
    }

    private var actions: some View {
        let icon = light ? Color(hex: 0x625E56) : Color(hex: 0xB9B2A8)
        return HStack(spacing: 36) {
            Image(systemName: "backward.end.fill")
                .font(.system(size: 15))
                .foregroundStyle(icon)
                .frame(width: 18, height: 18)
            Button {
                if f.live { playing.toggle() }
            } label: {
                Image(systemName: shownPlaying ? "pause.fill" : "play.fill")
                    .font(.system(size: 19))
                    .foregroundStyle(light ? Color(hex: 0xE9E4D8) : Color(hex: 0x191815))
                    .frame(width: 58, height: 58)
                    .background(Circle().fill(light ? Color(hex: 0x302E29) : Color(hex: 0xE9E4D8)))
            }
            .buttonStyle(PressStyle(scale: 0.96))
            .accessibilityLabel(shownPlaying ? "Pause Half Light" : "Play Half Light")
            Image(systemName: "forward.end.fill")
                .font(.system(size: 15))
                .foregroundStyle(icon)
                .frame(width: 18, height: 18)
        }
        .frame(maxWidth: .infinity)
    }
}

/// The Half Light cover from the demo.js SVG (320 by 320): a sky, a crescent moon cut by a second circle, two hills.
private struct PrismCoverArt: View {
    var body: some View {
        Canvas { canvas, size in
            var context = canvas
            let s = size.width / 320
            context.scaleBy(x: s, y: s)
            let sky = Gradient(colors: [Color(hex: 0x3C403B), Color(hex: 0x151816)])
            context.fill(Path(CGRect(x: 0, y: 0, width: 320, height: 320)),
                         with: .linearGradient(sky, startPoint: CGPoint(x: 0, y: 0), endPoint: CGPoint(x: 0, y: 320)))
            var moon = context
            moon.clip(to: Path(ellipseIn: CGRect(x: 116, y: 38, width: 138, height: 138)), options: .inverse)
            let glow = Gradient(colors: [Color(hex: 0xE0E0D2), Color(hex: 0x8B9485)])
            moon.fill(Path(ellipseIn: CGRect(x: 90, y: 60, width: 140, height: 140)),
                      with: .radialGradient(glow, center: CGPoint(x: 160, y: 130), startRadius: 0, endRadius: 70))
            context.fill(Self.shape([
                CGPoint(x: 0, y: 217), CGPoint(x: 54, y: 192), CGPoint(x: 113, y: 222), CGPoint(x: 185, y: 184),
                CGPoint(x: 248, y: 208), CGPoint(x: 320, y: 191), CGPoint(x: 320, y: 320), CGPoint(x: 0, y: 320),
            ]), with: .color(Color(hex: 0x141A16)))
            context.fill(Self.shape([
                CGPoint(x: 0, y: 257), CGPoint(x: 60, y: 238), CGPoint(x: 136, y: 250), CGPoint(x: 219, y: 225),
                CGPoint(x: 320, y: 248), CGPoint(x: 320, y: 320), CGPoint(x: 0, y: 320),
            ]), with: .color(Color(hex: 0x101411)))
        }
    }

    private static func shape(_ points: [CGPoint]) -> Path {
        var path = Path()
        path.addLines(points)
        path.closeSubpath()
        return path
    }
}

// MARK: - Nightwater

/// Nightwater: Ocean, a sleep-sounds player (effects/nightwater/web/demo.js). A finger stirs the water; until then a
/// stir sweeps across every twelve seconds. On the detail page pause holds the sea still (its clock stops) and play
/// carries on from there; cards always play. A dark accent is a pale sea.
struct NightwaterDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var playing = true
    /// When the current pause began, and the seconds spent in earlier pauses.
    @State private var pausedAt: Date?
    @State private var heldFor = 0.0

    private var light: Bool { pointerLuma(f.k.c("accent")) < 0.25 }
    private var shownPlaying: Bool { !f.live || playing }
    private var ink: Color { light ? Color(hex: 0x17343D) : Color(hex: 0xF3F1EC) }
    private var muted: Color { light ? Color(hex: 0x34515A) : Color(hex: 0xA7BAB7) }

    /// The sea's clock: the effect clock less every paused second. Cards, screenshots and reduced motion use f.t.
    private var seaT: Float {
        guard f.live, Showcase.frozen == nil, !reduceMotion else { return f.t }
        let current = pausedAt.map { max(0, f.now.timeIntervalSince($0)) } ?? 0
        return Float(max(0, Double(f.t) - heldFor - current))
    }

    var body: some View {
        GeometryReader { geo in
            let titleTop = min(max(56, geo.size.height * 0.12), 120)
            ZStack {
                EffectLayer(f: DemoFrame(effect: f.effect, t: seaT, k: f.k))
                VStack(spacing: 0) {
                    top
                    title.padding(.top, titleTop)
                    Spacer(minLength: 16)
                    controls
                }
                .foregroundStyle(ink)
                .padding(.horizontal, 28)
                .padding(.vertical, 36)
                .padding(f.insets)
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
    }

    private var top: some View {
        HStack {
            HStack(spacing: 10) {
                Image(systemName: "moon")
                    .font(.system(size: 17, weight: .regular))
                    .frame(width: 22, height: 22)
                Text("Still").font(cssFont(14, 550))
            }
            .foregroundStyle(light ? Color(hex: 0x34515A) : Color(hex: 0xF3F1EC))
            Spacer(minLength: 12)
            Text("Sleep sounds").font(cssFont(14)).foregroundStyle(muted)
        }
        .frame(maxWidth: 480)
    }

    private var title: some View {
        VStack(spacing: 0) {
            Text("A little further from everything.")
                .font(cssFont(13))
                .foregroundStyle(muted)
                .padding(.bottom, 16)
            Text("Ocean")
                .font(Theme.Fonts.display(56))
                .tracking(-0.04 * 56)
            Text("Night tide \u{00B7} Open water")
                .font(cssFont(15))
                .foregroundStyle(muted)
                .padding(.top, 18)
        }
        .multilineTextAlignment(.center)
        .shadow(color: light ? .clear : .black, radius: 14, y: 2)
    }

    private var controls: some View {
        let veil: UInt32 = light ? 0xD8E6E3 : 0x020609
        let alpha = light ? 0.788 : 0.85
        return VStack(spacing: 24) {
            Button(action: toggle) {
                Image(systemName: shownPlaying ? "pause.fill" : "play.fill")
                    .font(.system(size: 21))
                    .foregroundStyle(Color(hex: 0xDEF2EB))
                    .frame(width: 68, height: 68)
                    .background(Circle().fill(Color(hex: 0x0B191B, opacity: 0.85)))
                    .overlay(Circle().strokeBorder(Color(hex: 0xC1E2D6, opacity: 0.25), lineWidth: 1))
            }
            .buttonStyle(PressStyle(scale: 0.96))
            .accessibilityLabel(shownPlaying ? "Pause ocean" : "Play ocean")
            Text("Sleep timer \u{00B7} 30 min")
                .font(cssFont(13))
                .foregroundStyle(light ? Color(hex: 0x34515A) : Color(hex: 0xB5C5C0))
            Text(shownPlaying ? "Ocean is playing" : "Ocean is paused")
                .font(cssFont(12))
                .foregroundStyle(light ? Color(hex: 0x34515A) : Color(hex: 0x839F98))
        }
        .padding(.top, 32)
        .padding(.horizontal, 36)
        .padding(.bottom, 20)
        .background(
            // radial-gradient(ellipse, ...) reaches the corners at 100%; the fade ends at 72% of that.
            EllipticalGradient(stops: [
                .init(color: Color(hex: veil, opacity: alpha), location: 0),
                .init(color: Color(hex: veil, opacity: 0), location: 1),
            ], center: .center, startRadiusFraction: 0, endRadiusFraction: 0.72 * 0.7071)
        )
    }

    private func toggle() {
        guard f.live else { return }
        let now = Date()
        if playing {
            pausedAt = now
        } else if let since = pausedAt {
            heldFor += max(0, now.timeIntervalSince(since))
            pausedAt = nil
        }
        playing.toggle()
    }
}

// MARK: - Smoke

/// Smoke: a focus timer burning down beside a thread of incense smoke (effects/smoke/web/demo.js). The finger's side
/// of the screen breathes on the thread; letting go lets it settle back. The web starts its clock at the poster
/// second, so the thread opens as the poster shows it. A dark accent is grey smoke on pale paper.
struct SmokeDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Pause holds the smoke where it is (its clock stops; the breath still moves it); Resume carries on from there.
    @State private var pausedAt: Float?
    @State private var held: Float = 0
    /// End session says it is done; a second press undoes it, as on the web.
    @State private var saved = false

    private var paper: Bool { pointerLuma(f.k.c("accent")) < 0.45 }
    private var ink: Color { paper ? Color(hex: 0x1A1815) : Color(hex: 0xF3F1EC) }
    private var dim: Color { paper ? Color(hex: 0x1A1815, opacity: 0.55) : Color(hex: 0xF3F1EC, opacity: 0.5) }

    /// The web renders poster + elapsed. Screenshots and reduced motion already sit at the frame they mean.
    private var smokeT: Float {
        if Showcase.frozen != nil || reduceMotion { return f.t }
        return (pausedAt ?? f.t) - held + 1
    }

    private func togglePause() {
        if let pausedAt {
            held += f.t - pausedAt
            self.pausedAt = nil
        } else {
            pausedAt = f.t
        }
    }

    var body: some View {
        ZStack {
            EffectLayer(f: DemoFrame(effect: f.effect, t: smokeT, k: f.k))
            GeometryReader { geo in
                let w = geo.size.width
                let h = geo.size.height
                let full = h + f.insets.top + f.insets.bottom
                // The thread rises at 64% of the width; the panel stands to its left (the 720 px query).
                let panelWidth = max(0, w - 24 - (0.36 * w + 28))
                let number = min(max(104, full * 0.21), 200)
                ZStack(alignment: .bottom) {
                    panel(number: number)
                        .frame(width: panelWidth, alignment: .leading)
                        .padding(.leading, 24)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.bottom, max(full * 0.11, 72))
                    Text("Touch the screen to breathe on the smoke")
                        .font(cssFont(13))
                        .tracking(0.065)
                        .foregroundStyle(paper ? Color(hex: 0x1A1815, opacity: 0.4) : Color(hex: 0xF3F1EC, opacity: 0.32))
                        .multilineTextAlignment(.center)
                        .frame(maxWidth: .infinity)
                        .padding(.bottom, max(full * 0.03, 20))
                        .allowsHitTesting(false)
                }
                .frame(width: w, height: h, alignment: .bottom)
            }
            .padding(f.insets)
        }
    }

    private func panel(number: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Focus \u{00B7} cedar stick")
                .font(cssFont(13.5, 440))
                .tracking(0.0675)
                .foregroundStyle(dim)
                .padding(.bottom, 14)
            VStack(alignment: .leading, spacing: 6) {
                Text("12")
                    .font(Theme.Fonts.number(number))
                    .tracking(-0.05 * number)
                    .fixedSize()
                    .frame(height: number * 0.82)
                    .offset(x: -0.04 * number)
                Text("minutes left")
                    .font(cssFont(19, 500))
                    .tracking(-0.19)
                    .foregroundStyle(paper ? Color(hex: 0x1A1815, opacity: 0.86) : Color(hex: 0xF3F1EC, opacity: 0.86))
            }
            Text("Phone down until the thread burns out.")
                .font(cssFont(14, 420))
                .lineSpacing(14 * 0.55)
                .foregroundStyle(dim)
                .frame(maxWidth: 238, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 18)
            HStack(spacing: 8) {
                smokeButton(pausedAt == nil ? "Pause" : "Resume", primary: true, action: togglePause)
                smokeButton(saved ? "Session saved" : "End session", primary: false, action: { saved.toggle() })
            }
            .padding(.top, 28)
        }
        .foregroundStyle(ink)
    }

    /// The web's two buttons: Pause holds the clock, End session says it is saved.
    private func smokeButton(_ title: String, primary: Bool, action: @escaping () -> Void) -> some View {
        let fg: Color = primary
            ? (paper ? Color(hex: 0xF3F1EC) : Color(hex: 0x17140F))
            : (paper ? Color(hex: 0x1A1815, opacity: 0.6) : Color(hex: 0xF3F1EC, opacity: 0.62))
        return Button(action: action) {
            Text(title)
                .font(cssFont(15, 580))
                .tracking(0.15)
                .lineLimit(1)
                .foregroundStyle(fg)
                .padding(.horizontal, primary ? 16 : 12)
                .padding(.vertical, 11)
                .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(primary ? f.accent : Color.clear))
                .overlay(alignment: .top) {
                    // The inset top highlight on the primary button.
                    if primary { Color.white.opacity(0.45).frame(height: 1).padding(.horizontal, 10) }
                }
        }
        .buttonStyle(PressStyle(scale: 0.98))
    }
}
