import SwiftUI

// Bursts: four small moments, each a transparent effect on the control or the corner of the screen it belongs to.
// Rubber (effects/rubber/web/demo.js): the Play and Shuffle buttons of an evening music player are matte rubber, and
// each keeps its own press, dent and contact point. Paperfall: an order confirmation with a paper celebration.
// Matchstrike: the "light the fire" step of an onboarding flow. Shimmer: a feed loading three rows under a satin
// sheen, then revealing the real updates.
// Rubber, Paperfall and Matchstrike keep their own one-shot state, Filament's pattern: @State and f.now on the detail
// page, a pure function of f.t on cards that loops the demo.js attract sequence, and f.replays for the detail page's
// Replay. Rubber's finger is a gesture inside the demo, one per press, as demo.js listens on each button. Shimmer's
// light is a pointer input through its InputRig; its reveal runs on the stage clock, which its own Replay restarts.

// MARK: - Rubber

/// One rubber button's press, as demo.js keeps it per button: the spring runs from `from` to `target`, starting at
/// `start`, with the contact at px, py (0...1 of the button, y up; a touch off the button reads past the edges).
private struct RubberPress {
    var from = 0.0
    var target = 0.0
    var start = Date.distantPast
    var px: Float = 0.5
    var py: Float = 0.5
    /// A scripted press (Replay, or VoiceOver's activate) lets go here.
    var releaseAt: Date?
}

/// What one button draws: the spring's two ends, the shader time since the press began (at most 5) and the contact.
private struct RubberPose {
    var from: Double
    var target: Double
    var t: Double
    var px: Float = 0.5
    var py: Float = 0.5

    static let rest = RubberPose(from: 0, target: 0, t: 5)
}

/// The finger that is down: which button it presses, and whether it began on that button. A touch off both buttons
/// presses Play from wherever it is, as demo.js's surface does, but never clicks it.
private struct RubberTouch {
    var start: CGPoint
    var index: Int
    var onButton: Bool
}

/// Rubber: "Soft landing" in an evening music player (effects/rubber/web/demo.js). Play and Shuffle are the effect,
/// each its own rubber with its own press: the finger makes the dent where it is and drags it about; letting go
/// springs back with a wobble and clicks the button (Play becomes Pause, the status line answers). Until the first
/// touch Play presses itself at its centre every 3.2 s. The detail page's Replay is that press again.
struct RubberDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    /// Set by the first real press (or Replay): the attract presses stop for good.
    @State private var used = false
    @State private var keys = [RubberPress(), RubberPress()]
    @State private var touch: RubberTouch?
    @State private var playing = false
    @State private var shuffled = false
    @State private var status = RubberDemo.idle
    @State private var presses = 0

    private static let idle = "12 tracks \u{00B7} 48 minutes"
    /// demo.js attract: the first press 0.5 s after the page opens, held 1 s, then 2.2 s at rest before the next.
    private static let lead = 0.5
    private static let hold = 1.0
    private static let period = 3.2
    /// The panel's height at the CSS sizes, and where Play starts in it: eyebrow 18 + 20, cover 132 + 20, title
    /// 29 + 7, artist 20, controls margin 20; then Play 128, Shuffle 80, status 14 + 18.
    private static let panelHeight: CGFloat = 506
    private static let playTop: CGFloat = 266
    private static let playSize = CGSize(width: 284, height: 128)
    private static let shuffleSize = CGSize(width: 180, height: 80)

    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)

    var body: some View {
        let p = poses(at: f.now)
        GeometryReader { geo in
            let w = geo.size.width
            let inner = max(0, geo.size.height - f.insets.top - f.insets.bottom)
            let top = f.insets.top + max(0, (inner - Self.panelHeight) / 2)
            let play = CGRect(x: (w - Self.playSize.width) / 2, y: top + Self.playTop,
                              width: Self.playSize.width, height: Self.playSize.height)
            let shuffle = CGRect(x: (w - Self.shuffleSize.width) / 2, y: play.maxY,
                                 width: Self.shuffleSize.width, height: Self.shuffleSize.height)
            ZStack(alignment: .topLeading) {
                Color.clear
                panel(p)
                    .frame(width: w, height: Self.panelHeight)
                    .offset(y: top)
            }
            .frame(width: w, height: geo.size.height)
            .contentShape(Rectangle())
            // demo.js: each button is its own press surface, and the rest of the screen presses Play.
            .gesture(drag(play: play, shuffle: shuffle))
        }
        .background(
            RadialGradient(stops: [
                .init(color: Color(hex: 0x1B1215), location: 0),
                .init(color: Color(hex: 0x0A0A0B), location: 0.65),
            ], center: UnitPoint(x: 0.5, y: 0.43), startRadius: 0, endRadius: 520)
        )
        .onChange(of: f.replays) { scripted(0, hold: Self.hold) }
        .sensoryFeedback(.selection, trigger: presses)
    }

    private func panel(_ p: [RubberPose]) -> some View {
        VStack(spacing: 0) {
            Text("In your library".uppercased())
                .font(cssFont(12))
                .tracking(0.12 * 12)
                .foregroundStyle(dim)
                .frame(height: 18)
                .padding(.bottom, 20)
            RubberCover()
                .frame(width: 132, height: 132)
                .padding(.bottom, 20)
            Text("Soft landing")
                .font(cssFont(26, 550))
                .tracking(-0.04 * 26)
                .foregroundStyle(ink)
                .frame(height: 29)
                .padding(.bottom, 7)
            Text("Still Room \u{00B7} Evening sessions")
                .font(cssFont(13))
                .foregroundStyle(dim)
                .frame(height: 20)
                .padding(.bottom, 20)
            rubber(p[0], size: Self.playSize) {
                HStack(spacing: 10) {
                    RubberPlayGlyph()
                        .fill(Color(hex: 0xF0DCD7))
                        .frame(width: 16, height: 16)
                    Text(playing ? "Pause" : "Play")
                }
                .font(cssFont(15, 550))
                .foregroundStyle(Color(hex: 0xF0DCD7))
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(playing ? "Pause" : "Play")
            .accessibilityAddTraits(.isButton)
            .accessibilityAction { activate(0) }
            rubber(p[1], size: Self.shuffleSize) {
                HStack(spacing: 10) {
                    Text("\u{21C4}")
                    Text("Shuffle")
                }
                .font(cssFont(13, 550))
                .foregroundStyle(Color(hex: 0xC6BABB))
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Shuffle")
            .accessibilityValue(shuffled ? "On" : "Off")
            .accessibilityAddTraits(.isButton)
            .accessibilityAction { activate(1) }
            Text(status)
                .font(cssFont(12))
                .foregroundStyle(Color(hex: 0x6F6C67))
                .frame(height: 18)
                .padding(.top, 14)
        }
    }

    /// One button: its own rubber at this pose, the label on top. The shader fits the 284 by 128 button into
    /// Shuffle's 180 by 80 itself.
    private func rubber<Label: View>(_ pose: RubberPose, size: CGSize, @ViewBuilder label: () -> Label) -> some View {
        ZStack {
            EffectLayer(f: DemoFrame(effect: f.effect, t: Float(pose.t), k: f.k),
                        extra: ["px": pose.px, "py": pose.py,
                                "pressure": Float(pose.target), "fromPressure": Float(pose.from)])
            label()
        }
        .frame(width: size.width, height: size.height)
    }

    // MARK: Presses

    /// demo.js's k and z: 110 over the weight, and the damping ratio.
    private var stiffness: Double { 110 / Double(max(f.k.f("weight"), 0.01)) }
    private var damping: Double { Double(f.k.f("dampingRatio")) }

    /// demo.js `spring`: the unit step from 0 to 1, `t` seconds in.
    private func spring(_ t: Double) -> Double {
        guard t > 0 else { return 0 }
        return IsomerSpring.value(stiffness: stiffness, dampingRatio: damping, from: 0, to: 1, velocity: 0, time: t).value
    }

    /// demo.js `clamp`: the release may overshoot a little past rest, the shader's raised cap.
    private static func clampPush(_ x: Double) -> Double { min(1.2, max(-0.22, x)) }

    /// demo.js `value`: where the rubber is `time` seconds into this press.
    private func value(_ p: RubberPress, at time: Double) -> Double {
        Self.clampPush(p.from + (p.target - p.from) * spring(min(max(time, 0), 5)))
    }

    /// The press with any scripted release that has come due.
    private func settled(_ p: RubberPress, at now: Date) -> RubberPress {
        guard let r = p.releaseAt, now >= r else { return p }
        var q = p
        q.from = value(p, at: r.timeIntervalSince(p.start))
        q.target = 0
        q.start = r
        q.releaseAt = nil
        return q
    }

    private func pose(_ p: RubberPress, at now: Date) -> RubberPose {
        let q = settled(p, at: now)
        return RubberPose(from: q.from, target: q.target, t: min(max(now.timeIntervalSince(q.start), 0), 5),
                          px: q.px, py: q.py)
    }

    /// demo.js attract on Play, `c` seconds after the page opened: pressed at its centre for 1 s, let go, 2.2 s at
    /// rest, again. Each press starts from wherever the last release left the rubber.
    private func attract(_ c: Double) -> RubberPose {
        guard c >= Self.lead else { return .rest }
        let n = Int(((c - Self.lead) / Self.period).rounded(.down))
        let u = c - Self.lead - Double(n) * Self.period
        let pressed = spring(Self.hold)
        let released = spring(Self.period - Self.hold)
        var from = 0.0
        for _ in 0..<min(n, 4) {
            from = Self.clampPush(Self.clampPush(from + (1 - from) * pressed) * (1 - released))
        }
        if u < Self.hold { return RubberPose(from: from, target: 1, t: u) }
        let held = Self.clampPush(from + (1 - from) * pressed)
        return RubberPose(from: held, target: 0, t: min(u - Self.hold, 5))
    }

    /// Play and Shuffle at `now`.
    private func poses(at now: Date) -> [RubberPose] {
        if Showcase.frozen != nil || (reduceMotion && !used) {
            // demo.js's ?t frame (and the reduced-motion poster): Play pressed from the inputs at f.t, Shuffle at rest.
            let play = RubberPose(from: Double(f.k.f("fromPressure")), target: Double(f.k.f("pressure")),
                                  t: Double(f.t), px: f.k.f("px"), py: f.k.f("py"))
            return [play, .rest]
        }
        if !f.live { return [attract(Double(f.t)), .rest] }
        if !used { return [attract(now.timeIntervalSince(opened)), .rest] }
        return keys.map { pose($0, at: now) }
    }

    /// Ends the attract presses, carrying on from what Play shows now, so nothing jumps.
    private func stopAttract(at now: Date) {
        guard f.live, !used else { return }
        used = true
        guard !reduceMotion else { return }
        let p = attract(now.timeIntervalSince(opened))
        keys[0] = RubberPress(from: p.from, target: p.target, start: now.addingTimeInterval(-p.t), px: p.px, py: p.py)
    }

    /// demo.js `go`: a new press (or release) from wherever the rubber is now. Reduced motion jumps to the end.
    private func go(_ i: Int, _ target: Double, at now: Date) {
        var p = settled(keys[i], at: now)
        if reduceMotion {
            p.from = target
            p.start = .distantPast
        } else {
            p.from = value(p, at: now.timeIntervalSince(p.start))
            p.start = now
        }
        p.target = target
        p.releaseAt = nil
        keys[i] = p
    }

    /// demo.js `coordinates`: the finger in the button's own 0...1, y up.
    private func aim(_ i: Int, _ point: CGPoint, in r: CGRect) {
        guard r.width > 0, r.height > 0 else { return }
        keys[i].px = Float((point.x - r.minX) / r.width)
        keys[i].py = Float(1 - (point.y - r.minY) / r.height)
    }

    private func drag(play: CGRect, shuffle: CGRect) -> some Gesture {
        DragGesture(minimumDistance: 0, coordinateSpace: .local)
            .onChanged { v in
                guard f.live else { return }
                if touch?.start != v.startLocation {
                    // A new finger. One left over from a cancelled gesture lets go first.
                    let now = Date()
                    if let old = touch { go(old.index, 0, at: now) }
                    let onShuffle = shuffle.contains(v.startLocation)
                    let i = onShuffle ? 1 : 0
                    touch = RubberTouch(start: v.startLocation, index: i,
                                        onButton: onShuffle || play.contains(v.startLocation))
                    stopAttract(at: now)
                    aim(i, v.location, in: onShuffle ? shuffle : play)
                    go(i, 1, at: now)
                    presses += 1
                } else if let current = touch {
                    aim(current.index, v.location, in: current.index == 1 ? shuffle : play)
                }
            }
            .onEnded { v in
                guard let current = touch else { return }
                touch = nil
                go(current.index, 0, at: Date())
                let rect = current.index == 1 ? shuffle : play
                if current.onButton && rect.contains(v.location) { click(current.index) }
            }
    }

    /// The buttons' click: Play and Pause swap, Shuffle switches, and the status line says so.
    private func click(_ i: Int) {
        if i == 0 {
            playing.toggle()
            status = playing ? "Playing Soft landing" : Self.idle
        } else {
            shuffled.toggle()
            status = shuffled ? "Shuffle is on" : "Playing in album order"
        }
    }

    /// A press at the button's centre that lets go `hold` seconds later: the detail page's Replay (the attract's
    /// own press) and VoiceOver's activate (demo.js's Space key).
    private func scripted(_ i: Int, hold: Double) {
        guard f.live else { return }
        let now = Date()
        stopAttract(at: now)
        keys[i].px = 0.5
        keys[i].py = 0.5
        go(i, 1, at: now)
        if reduceMotion {
            go(i, 0, at: now)
        } else {
            keys[i].releaseAt = now.addingTimeInterval(hold)
        }
        presses += 1
    }

    private func activate(_ i: Int) {
        scripted(i, hold: 0.15)
        click(i)
    }
}

/// The play triangle, demo.js's 16 by 16 SVG path.
private struct RubberPlayGlyph: Shape {
    func path(in rect: CGRect) -> Path {
        let s = rect.width / 16
        var p = Path()
        p.move(to: CGPoint(x: rect.minX + 4 * s, y: rect.minY + 2.5 * s))
        p.addLine(to: CGPoint(x: rect.minX + 13 * s, y: rect.minY + 8 * s))
        p.addLine(to: CGPoint(x: rect.minX + 4 * s, y: rect.minY + 13.5 * s))
        p.closeSubpath()
        return p
    }
}

/// The album cover: a dusk gradient with a tilted ring and its faint halo, and the title set small in the corner.
private struct RubberCover: View {
    var body: some View {
        ZStack(alignment: .topLeading) {
            LinearGradient(stops: [
                .init(color: Color(hex: 0x897363), location: 0),
                .init(color: Color(hex: 0x483B36), location: 0.5),
                .init(color: Color(hex: 0x211E21), location: 1),
            ], startPoint: .topLeading, endPoint: .bottomTrailing)
            // .rb-cover:before: a 172 point circle 20 down and 20 out each side, its three spread shadows as rings,
            // squeezed to 0.6 wide and turned 35 degrees back.
            ZStack {
                halo(inner: 86, outer: 124, alpha: 0x08)
                halo(inner: 86, outer: 111, alpha: 0x09)
                halo(inner: 86, outer: 98, alpha: 0x0A)
                Circle().strokeBorder(Color(hex: 0xD7BDA0, opacity: Double(0x55) / 255), lineWidth: 1)
            }
            .frame(width: 172, height: 172)
            .scaleEffect(x: 0.6, y: 1)
            .rotationEffect(.degrees(-35))
            .position(x: 66, y: 106)
            Text("STILL / ROOM")
                .font(cssFont(10))
                .tracking(0.18 * 10)
                .foregroundStyle(Color(hex: 0xE1D5C0))
                .padding(.top, 14)
                .padding(.leading, 16)
        }
        .frame(width: 132, height: 132)
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(alignment: .top) {
            Rectangle().fill(Color.white.opacity(Double(0x20) / 255)).frame(height: 1).padding(.horizontal, 12)
        }
        .shadow(color: .black.opacity(0.4), radius: 20, y: 15)
        .accessibilityHidden(true)
    }

    /// One spread shadow: a ring from `inner` to `outer` radius in the cover's warm tint.
    private func halo(inner: CGFloat, outer: CGFloat, alpha: Int) -> some View {
        Circle()
            .stroke(Color(hex: 0xC9AA8A, opacity: Double(alpha) / 255), lineWidth: outer - inner)
            .frame(width: inner + outer, height: inner + outer)
    }
}

// MARK: - Paperfall

/// Paperfall: a quiet order confirmation (effects/paperfall/web/demo.js). The paper bursts from the knobs' px, py
/// over the check mark; Replay (the demo's own, or the detail page's) throws it again. Until the first touch the
/// burst repeats 1.6 s after each one ends; the first touch lets the one in flight finish and stops the loop.
struct PaperfallDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    /// Set by the first touch (or Replay): the attract bursts stop for good.
    @State private var used = false
    /// When the last burst began; nil before any after the attract.
    @State private var firedAt: Date?
    @State private var presses = 0

    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    private let faint = Color(hex: 0x6F6C67)

    /// demo.js: the burst's length, 2 to 6 s; the attract throws again 1.6 s after each one ends.
    private var duration: Double { min(6, max(2, Double(f.k.f("duration")))) }
    private var cycle: Double { duration + 1.6 }

    var body: some View {
        let t = time(at: f.now)
        GeometryReader { geo in
            let inner = max(0, geo.size.height - f.insets.top - f.insets.bottom)
            // demo.js keeps the celebration 230 tall. The rest of the order is about 390; on a short stage the
            // celebration gives up up to 50 points before anything else does.
            let celebration = min(230, max(180, inner - 390))
            VStack(alignment: .leading, spacing: 0) {
                HStack {
                    Text("Studio North")
                        .font(cssFont(18, 600))
                        .tracking(-0.03 * 18)
                        .foregroundStyle(ink)
                    Spacer(minLength: 0)
                    Text("Order 1048")
                        .font(cssFont(13))
                        .foregroundStyle(faint)
                }
                ZStack {
                    check.padding(.top, 36)
                    EffectLayer(f: DemoFrame(effect: f.effect, t: Float(t), k: f.k))
                        .allowsHitTesting(false)
                        .accessibilityHidden(true)
                }
                .frame(maxWidth: .infinity)
                .frame(height: celebration)
                Text("You're all set")
                    .font(cssFont(36, 550))
                    .tracking(-0.045 * 36)
                    .foregroundStyle(ink)
                    .padding(.bottom, 12)
                Text("Good things take a little care.\nWe'll let you know when yours is on its way.")
                    .font(cssFont(14))
                    .lineSpacing(5.5)
                    .foregroundStyle(dim)
                    .frame(maxWidth: 300, alignment: .leading)
                receipt
                    .padding(.top, 28)
                    .padding(.bottom, 24)
                HStack(spacing: 16) {
                    Text("A receipt is in your inbox.")
                        .font(cssFont(12))
                        .foregroundStyle(faint)
                    Spacer(minLength: 0)
                    Button(action: replay) {
                        Text("Replay")
                            .font(cssFont(13))
                            .foregroundStyle(Color(hex: 0xE8D7C2))
                            .padding(.vertical, 11)
                            .padding(.horizontal, 20)
                            .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(Color(hex: 0x24201D)))
                    }
                    .buttonStyle(PressStyle(scale: 0.97))
                }
            }
            .frame(maxWidth: 360)
            .padding(.horizontal, 24)
            .frame(width: geo.size.width, height: inner)
            .offset(y: f.insets.top)
        }
        .background(Color(hex: 0x0A0A0B))
        .contentShape(Rectangle())
        // demo.js: the first real pointerdown anywhere ends the attract loop.
        .simultaneousGesture(TapGesture().onEnded { stopAttract(at: Date()) }, including: f.live ? .all : .none)
        .onChange(of: f.replays) { replay() }
        .sensoryFeedback(.selection, trigger: presses)
    }

    private var check: some View {
        PaperfallTick()
            .stroke(Color(hex: 0xD9AD7C), style: StrokeStyle(lineWidth: 1.6 * 27 / 24, lineCap: .round, lineJoin: .round))
            .frame(width: 27, height: 27)
            .frame(width: 64, height: 64)
            .background(Circle().fill(Color(hex: 0x29221C)))
            .overlay(
                Circle().strokeBorder(LinearGradient(colors: [Color(hex: 0xD9AD7C, opacity: Double(0x22) / 255), .clear],
                                                     startPoint: .top, endPoint: UnitPoint(x: 0.5, y: 0.12)),
                                      lineWidth: 1)
            )
            .accessibilityHidden(true)
    }

    private var receipt: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 16) {
                PaperfallCup()
                    .frame(width: 50, height: 50)
                    .frame(width: 62, height: 72)
                    .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(Color(hex: 0x211D19)))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 0) {
                    Text("The everyday cup")
                        .font(cssFont(14))
                        .foregroundStyle(ink)
                    Text("Sand \u{00B7} Hand thrown \u{00B7} Qty 1")
                        .font(cssFont(12))
                        .foregroundStyle(Color(hex: 0x83786E))
                }
            }
            HStack {
                Text("Paid, with thanks")
                Spacer(minLength: 0)
                Text("$38.00")
                    .font(cssFont(13, 450))
                    .foregroundStyle(Color(hex: 0xE3D6C5))
            }
            .font(cssFont(13))
            .foregroundStyle(dim)
            .padding(.top, 16)
            .overlay(alignment: .top) { Hairline(color: Color.white.opacity(Double(0x0E) / 255)) }
            .padding(.top, 20)
        }
        .padding(20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color(hex: 0x141314)))
        .overlay(alignment: .top) {
            Rectangle().fill(Color.white.opacity(Double(0x08) / 255)).frame(height: 1).padding(.horizontal, 18)
        }
    }

    // MARK: State

    /// The shader time at `now`: from the burst's start, holding at its end.
    private func time(at now: Date) -> Double {
        if Showcase.frozen != nil || reduceMotion { return Double(f.t) }
        if !f.live { return min(wrap(Double(f.t), cycle), duration) }
        if !used { return min(wrap(now.timeIntervalSince(opened), cycle), duration) }
        guard let firedAt else { return duration }
        return min(max(now.timeIntervalSince(firedAt), 0), duration)
    }

    /// Ends the attract loop; the burst in flight carries on to its end.
    private func stopAttract(at now: Date) {
        guard f.live, Showcase.frozen == nil, !used else { return }
        used = true
        firedAt = now.addingTimeInterval(-wrap(now.timeIntervalSince(opened), cycle))
    }

    private func replay() {
        guard f.live else { return }
        let now = Date()
        stopAttract(at: now)
        firedAt = now
        presses += 1
    }
}

/// The check mark, demo.js's 24 by 24 SVG path.
private struct PaperfallTick: Shape {
    func path(in rect: CGRect) -> Path {
        let s = rect.width / 24
        var p = Path()
        p.move(to: CGPoint(x: rect.minX + 5 * s, y: rect.minY + 12 * s))
        p.addLine(to: CGPoint(x: rect.minX + 9 * s, y: rect.minY + 16 * s))
        p.addLine(to: CGPoint(x: rect.minX + 19 * s, y: rect.minY + 6 * s))
        return p
    }
}

/// The ordered cup, drawn from the demo's SVG (viewBox 60 by 60).
private struct PaperfallCup: View {
    var body: some View {
        Canvas { context, size in
            context.scaleBy(x: size.width / 60, y: size.height / 60)
            var cup = Path()
            cup.move(to: CGPoint(x: 15, y: 19))
            cup.addLine(to: CGPoint(x: 42, y: 19))
            cup.addLine(to: CGPoint(x: 39, y: 46))
            cup.addQuadCurve(to: CGPoint(x: 18, y: 46), control: CGPoint(x: 29, y: 51))
            cup.closeSubpath()
            context.fill(cup, with: .color(Color(hex: 0xB69B7A)))
            context.fill(Path(ellipseIn: CGRect(x: 15, y: 15, width: 27, height: 8)), with: .color(Color(hex: 0xD7C3A6)))
            context.fill(Path(ellipseIn: CGRect(x: 17.5, y: 16.5, width: 22, height: 5)), with: .color(Color(hex: 0x5A4939)))
            var handle = Path()
            handle.move(to: CGPoint(x: 42, y: 23))
            handle.addCurve(to: CGPoint(x: 40, y: 40), control1: CGPoint(x: 57, y: 21), control2: CGPoint(x: 55, y: 42))
            context.stroke(handle, with: .color(Color(hex: 0xB69B7A)), lineWidth: 4)
        }
    }
}

// MARK: - Matchstrike

/// The match at one moment: the shader time, the canvas's opacity (the attract fades it between matches) and
/// whether the step reads as lit.
private struct MatchstrikePose {
    var t: Double
    var opacity: Double
    var lit: Bool
}

/// Matchstrike: step 2 of an evening app's onboarding, "Light the fire" (effects/matchstrike/web/demo.js). A tap
/// on the match strikes it, lights the step and wakes Continue; a tap while it burns strikes a fresh one. Until the
/// first tap the match strikes itself, burns a while, fades and a fresh one strikes again. Replay is a tap.
struct MatchstrikeDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    /// Set by the first tap on the match (or Replay): the attract strikes stop for good.
    @State private var used = false
    @State private var struck: Date?
    /// The canvas's opacity when the attract stopped, so a match fading out comes back in over 300 ms.
    @State private var resumeFrom = 1.0
    @State private var presses = 0

    /// The spec's settleAt: the clock stops here and the flame holds.
    private static let settle = 2.5
    /// demo.js attract: the first strike 0.9 s in; it burns settle + 2.2 s, fades out over 0.32 s, and a fresh
    /// match strikes 0.9 s after it is back.
    private static let lead = 0.9
    private static let burn = settle + 2.2
    private static let out = 0.32
    private static let fade = 0.3
    private static var cycle: Double { burn + out + lead }

    private let ink = Color(hex: 0xF3F1EC)

    var body: some View {
        let p = pose(at: f.now)
        GeometryReader { geo in
            let inner = max(0, geo.size.height - f.insets.top - f.insets.bottom)
            // demo.js's short-screen rule (max-height 760px): a smaller match and title when the step would not fit.
            let compact = inner < 660
            let title: CGFloat = compact ? 28 : 32
            VStack(spacing: 0) {
                HStack(spacing: 6) {
                    ForEach(0..<3, id: \.self) { i in
                        RoundedRectangle(cornerRadius: 2, style: .continuous)
                            .fill(Color(hex: 0xF3F1EC, opacity: i < 2 ? 0.72 : 0.14))
                            .frame(width: 22, height: 3)
                    }
                }
                .padding(.bottom, 6)
                .accessibilityHidden(true)
                Text("Step 2 of 3")
                    .font(cssFont(13, 480))
                    .foregroundStyle(Color(hex: 0x6F6C67))
                Button(action: strike) {
                    EffectLayer(f: DemoFrame(effect: f.effect, t: Float(p.t), k: f.k))
                        .opacity(p.opacity)
                        .frame(width: compact ? 210 : 260, height: compact ? 320 : 400)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Strike the match")
                .padding(.top, 8)
                .padding(.bottom, 4)
                Text("Light the fire")
                    .font(Theme.Fonts.display(title))
                    .tracking(-0.04 * title)
                    .foregroundStyle(ink)
                Text("Every evening in Hearth starts with one small flame and ten quiet minutes.")
                    .font(cssFont(15, 420))
                    .lineSpacing(6)
                    .foregroundStyle(Color(hex: 0xA6A29B))
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: 320)
                    .padding(.top, 14)
                Text(p.lit ? "Lit. Take a breath." : "Tap the match to strike it")
                    .font(cssFont(13.5, 460))
                    .foregroundStyle(Color(hex: p.lit ? 0xD9D4CB : 0x6F6C67))
                    .frame(minHeight: 20)
                    .padding(.top, 18)
                    .animation(Theme.Motion.hover, value: p.lit)
                next(lit: p.lit)
                    .padding(.top, 22)
            }
            .frame(maxWidth: 380)
            .padding(.horizontal, 24)
            .frame(width: geo.size.width, height: inner)
            .offset(y: f.insets.top)
        }
        .background(
            RadialGradient(stops: [
                .init(color: Color(hex: 0x100E0D), location: 0),
                .init(color: Color(hex: 0x0A0A0B), location: 0.55),
                .init(color: Color(hex: 0x070708), location: 1),
            ], center: UnitPoint(x: 0.5, y: 0.4), startRadius: 0, endRadius: 440)
        )
        .onChange(of: f.replays) { strike() }
        .sensoryFeedback(.selection, trigger: presses)
    }

    /// Continue: dim and inert until the match is lit, then warm white. Nothing past this step in the demo.
    private func next(lit: Bool) -> some View {
        Button(action: {}) {
            Text("Continue")
                .font(cssFont(15, 560))
                .foregroundStyle(lit ? Color(hex: 0x0A0A0B) : Color(hex: 0xF3F1EC, opacity: 0.32))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 14)
                .padding(.horizontal, 18)
                .background(RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .fill(lit ? Color(hex: 0xF3F1EC) : Color(hex: 0x121214)))
                .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .strokeBorder(Color.white.opacity(lit ? 0 : 0.075), lineWidth: 1))
                .animation(Theme.Motion.hover, value: lit)
        }
        .buttonStyle(PressStyle(scale: lit ? 0.985 : 1))
        .allowsHitTesting(lit)
        .accessibilityValue(lit ? "" : "Dimmed")
    }

    // MARK: State

    private func pose(at now: Date) -> MatchstrikePose {
        // demo.js's ?t frame: lit from 0.15 s. Reduced motion shows the poster until a tap, then the settled flame.
        if Showcase.frozen != nil { return MatchstrikePose(t: Double(f.t), opacity: 1, lit: f.t >= 0.15) }
        if reduceMotion {
            return used ? MatchstrikePose(t: Self.settle, opacity: 1, lit: true)
                : MatchstrikePose(t: Double(f.t), opacity: 1, lit: f.t >= 0.15)
        }
        if !f.live { return Self.attract(Double(f.t)) }
        if !used { return Self.attract(now.timeIntervalSince(opened)) }
        guard let struck else { return MatchstrikePose(t: 0, opacity: 1, lit: false) }
        let a = max(0, now.timeIntervalSince(struck))
        return MatchstrikePose(t: min(a, Self.settle), opacity: resumeFrom + (1 - resumeFrom) * Self.ease(a / Self.fade),
                               lit: true)
    }

    /// demo.js attract at `c` seconds after the page opened. The hint stays unlit: only a real tap lights the step.
    private static func attract(_ c: Double) -> MatchstrikePose {
        guard c >= lead else { return MatchstrikePose(t: 0, opacity: 1, lit: false) }
        let u = wrap(c - lead, cycle)
        if u < burn { return MatchstrikePose(t: min(u, settle), opacity: 1, lit: false) }
        if u < burn + out { return MatchstrikePose(t: settle, opacity: 1 - ease((u - burn) / fade), lit: false) }
        return MatchstrikePose(t: 0, opacity: ease((u - burn - out) / fade), lit: false)
    }

    /// CSS cubic-bezier(0.2, 0.8, 0.2, 1), the canvas's 300 ms opacity transition, at `x` of the way through.
    private static func ease(_ x: Double) -> Double {
        let target = min(max(x, 0), 1)
        var lo = 0.0, hi = 1.0
        for _ in 0..<24 {
            let s = (lo + hi) / 2
            let bx = 3 * (1 - s) * (1 - s) * s * 0.2 + 3 * (1 - s) * s * s * 0.2 + s * s * s
            if bx < target { lo = s } else { hi = s }
        }
        let s = (lo + hi) / 2
        return 3 * (1 - s) * (1 - s) * s * 0.8 + 3 * (1 - s) * s * s + s * s * s
    }

    /// A tap on the match (or Replay): a fresh strike, the step lit. The first one ends the attract.
    private func strike() {
        guard f.live, Showcase.frozen == nil else { return }
        let now = Date()
        resumeFrom = used ? 1 : pose(at: now).opacity
        used = true
        struck = now
        presses += 1
    }
}

// MARK: - Shimmer

/// A post in the feed: initials, name, age and the three set lines.
private struct ShimmerPost {
    let initials: String
    let name: String
    let time: String
    let copy: String
}

/// Shimmer: "Your circle", a feed loading under a satin sheen (effects/shimmer/web/demo.js). The skeleton is the
/// effect; 2.9 s in the real rows fade in over it in 0.6 s and the sheen fades out. A finger moves the light (the
/// InputRig, measured in the feed; until the first touch it drifts). Replay loads the feed again. Cards load,
/// hold the rows a while, and fade back to the skeleton on a 9 s loop.
struct ShimmerDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Reduced motion: Replay shows the loaded feed at once, as demo.js does.
    @State private var stillLoaded = false

    /// demo.js starts the shader at 11.9 s, so the visible load begins before the middle of a sweep.
    private static let lead = 11.9
    private static let revealAt = 2.9
    private static let revealLength = 0.6
    private static let cardLoop = 9.0

    private static let posts = [
        ShimmerPost(initials: "MC", name: "Maya Chen", time: "2m",
                    copy: "Just finished the coastal path.\nSalt air, a quiet morning, and\nnowhere else to be."),
        ShimmerPost(initials: "TM", name: "Theo Morgan", time: "12m",
                    copy: "A few pages before the city wakes.\nKeeping a little space for the\nthings that take their time."),
        ShimmerPost(initials: "LO", name: "Lena Ortiz", time: "28m",
                    copy: "The studio is open again.\nNew work on the wall and coffee\non the table. Come by."),
        ShimmerPost(initials: "JP", name: "Jules Park", time: "43m",
                    copy: "The first light on the river.\nA small reason to take the\nlong way home."),
    ]

    /// demo.js's light test: the block colour's mean channel over 0.65.
    private var light: Bool {
        let c = f.k.c("block")
        return (c.x + c.y + c.z) / 3 > 0.65
    }
    private var count: Int { Int(min(max(f.k.f("rows").rounded(), 1), 4)) }
    private var ink: Color { light ? Color(hex: 0x252A32) : Color(hex: 0xEDEEF2) }

    var body: some View {
        let s = state
        GeometryReader { geo in
            let inner = max(0, geo.size.height - f.insets.top - f.insets.bottom)
            // demo.js's short-screen rule (max-height 650px): a shorter feed and closer spacing.
            let compact = inner < 600
            let width = min(392, max(0, geo.size.width - 48))
            VStack(spacing: compact ? 16 : 24) {
                HStack {
                    Text("Your circle")
                        .font(cssFont(compact ? 24 : 26, 550))
                        .tracking(-0.035 * (compact ? 24 : 26))
                    Spacer(minLength: 0)
                    Text("Good morning")
                        .font(cssFont(13))
                        .foregroundStyle(Color(hex: 0x7C818C))
                }
                .padding(.horizontal, 16)
                .frame(width: width)
                HStack(spacing: 24) {
                    Text("Following")
                        .font(cssFont(14, 550))
                        .foregroundStyle(light ? Color(hex: 0x303A49) : Color(hex: 0xD7DCE5))
                    Text("For you")
                        .font(cssFont(14))
                        .foregroundStyle(Color(hex: 0x666D79))
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, 16)
                .frame(width: width)
                feed(width: width, height: compact ? 350 : 420, s)
                footer(loaded: s.amount >= 1)
                    .frame(width: width)
            }
            .foregroundStyle(ink)
            .frame(width: geo.size.width, height: inner)
            .offset(y: f.insets.top)
        }
        .background(light ? Color(hex: 0xF4F5F7) : Color(hex: 0x0B0C10))
    }

    private func feed(width w: CGFloat, height h: CGFloat, _ s: (t: Double, amount: Double)) -> some View {
        let rows = CGFloat(count * 126)
        let scale = max(0.05, min((w - 32) / 360, (h - 32) / rows, 1.15))
        return ZStack {
            if s.amount < 1 {
                EffectLayer(f: DemoFrame(effect: f.effect, t: Float(s.t), k: f.k))
                    .opacity(1 - s.amount)
            }
            VStack(spacing: 0) {
                ForEach(0..<count, id: \.self) { i in row(i) }
            }
            .frame(width: 360, height: rows)
            .scaleEffect(scale)
            .opacity(s.amount)
        }
        .frame(width: w, height: h)
        .clipped()
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Recent updates")
        .accessibilityValue(s.amount >= 1
            ? Self.posts.prefix(count).map { "\($0.name), \($0.time) ago" }.joined(separator: "; ")
            : "Loading")
    }

    private func row(_ i: Int) -> some View {
        let post = Self.posts[i]
        let avatar = avatarColours(i)
        return ZStack(alignment: .topLeading) {
            Text(post.initials)
                .font(cssFont(17, 550))
                .foregroundStyle(avatar.ink)
                .frame(width: 52, height: 52)
                .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(avatar.fill))
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline) {
                    Text(post.name)
                        .font(cssFont(15, 550))
                        .tracking(-0.015 * 15)
                    Spacer(minLength: 0)
                    Text(post.time)
                        .font(cssFont(11, 420))
                        .foregroundStyle(Color(hex: 0x646C7B))
                }
                .frame(height: 16)
                Text(post.copy)
                    .font(cssFont(13))
                    .lineSpacing(3.5)
                    .foregroundStyle(light ? Color(hex: 0x586372) : Color(hex: 0x939CAA))
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 18)
            }
            .padding(.leading, 76)
        }
        .padding(.top, 8)
        .frame(width: 360, height: 126, alignment: .topLeading)
    }

    /// The avatar tiles: rows two and three have their own tints, the rest the first's.
    private func avatarColours(_ i: Int) -> (fill: Color, ink: Color) {
        switch (i, light) {
        case (1, false): return (Color(hex: 0x303333), Color(hex: 0xC3CECC))
        case (2, false): return (Color(hex: 0x302E35), Color(hex: 0xCCC3D1))
        case (_, false): return (Color(hex: 0x232D3B), Color(hex: 0xB4C2D4))
        case (1, true): return (Color(hex: 0xDCE5E1), Color(hex: 0x4A6359))
        case (2, true): return (Color(hex: 0xE6E0E9), Color(hex: 0x675570))
        default: return (Color(hex: 0xDCE3EC), Color(hex: 0x4C5D72))
        }
    }

    private func footer(loaded: Bool) -> some View {
        HStack {
            Text(loaded ? "You're all caught up" : "Loading your updates")
                .font(cssFont(12))
                .foregroundStyle(Color(hex: 0x727B8C))
            Spacer(minLength: 0)
            Button(action: replay) {
                Text("Replay")
                    .font(cssFont(12))
                    .foregroundStyle(light ? Color(hex: 0x414B59) : Color(hex: 0xC0C6D1))
                    .padding(.vertical, 10)
                    .padding(.horizontal, 16)
                    .background(RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(light ? Color.black.opacity(Double(0x04) / 255) : Color.white.opacity(Double(0x06) / 255)))
                    .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(light ? Color.black.opacity(Double(0x15) / 255) : Color.white.opacity(Double(0x13) / 255),
                                      lineWidth: 1))
            }
            .buttonStyle(PressStyle(scale: 0.97))
        }
        .padding(.horizontal, 16)
    }

    // MARK: State

    /// The shader time and how far the real rows have come in (0 skeleton, 1 loaded).
    private var state: (t: Double, amount: Double) {
        // demo.js's ?t frame: that time, still loading.
        if Showcase.frozen != nil { return (Double(f.t), 0) }
        // Reduced motion: the poster, loaded once Replay has been pressed.
        if reduceMotion { return (Double(f.t), stillLoaded ? 1 : 0) }
        if !f.live {
            // Cards: the sheen runs on, the load loops: reveal at 2.9 s, hold, fade back over the last 0.6 s.
            let e = wrap(Double(f.t), Self.cardLoop)
            let back = Self.smooth((e - (Self.cardLoop - Self.revealLength)) / Self.revealLength)
            return (Self.lead + Double(f.t), Self.reveal(e) * (1 - back))
        }
        let e = max(0, Double(f.t))
        return (Self.lead + e, Self.reveal(e))
    }

    /// demo.js `reveal`: a smoothstep over 0.6 s from 2.9 s after the load began.
    private static func reveal(_ elapsed: Double) -> Double { smooth((elapsed - revealAt) / revealLength) }

    private static func smooth(_ x: Double) -> Double {
        let u = min(max(x, 0), 1)
        return u * u * (3 - 2 * u)
    }

    /// Restarts the load: the detail clock goes back to zero (the stage's replay), as demo.js restarts its own.
    private func replay() {
        if reduceMotion { stillLoaded = true }
        f.actions.replay()
    }
}

extension ShimmerDemo {
    /// demo.js attract: the light drifts on two slow sines, measured in the feed, until the first touch.
    static func attract(_ t: Double) -> SIMD2<Float> {
        SIMD2<Float>(Float(0.6 + 0.16 * sin(t * 0.28)), Float(0.48 + 0.12 * sin(t * 0.2)))
    }
}
