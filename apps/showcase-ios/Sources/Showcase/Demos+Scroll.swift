import SwiftUI

// Scroll effects: Taffy and Swing, the two demos a scroll view drives. Like LatheDemo, each demo owns its input: the
// detail page's ScrollView is read through a zero-height probe at the top of its content (iOS 17 has no scroll
// geometry callback), and the demo turns that offset into the effect's input. Cards and the frozen clock are a pure
// function of f.t that loops the demo.js attract. Reduced motion shows the poster frame and nothing moves.
//
// Taffy's pull is the list's own overscroll: iOS rubber-bands the list and springs it back, so the content moves
// natively and the drop hangs in the gap. The attract and the Refresh run move the list with an offset instead.
//
// Swing is a generated scene with its own clock. On the live detail page the demo hands it `sceneClock` and feeds
// `kick` (points per second); the scene carries its angles and velocities across every change of `kick` and adds the
// impulse, so the demo returns `kick` to zero after each one. A replay (the attract timer, Replay) builds a fresh
// scene with `.id`, which swings from rest with the kick knob, as demo.js's player.replay() does.

// MARK: - Taffy

/// Taffy: an inbox that pulls to refresh (effects/taffy/web/demo.js). A bead of liquid hangs from the top of the
/// list and stretches as the list is pulled; at the trigger distance the neck snaps, the drop falls and a new
/// message arrives. Refresh (and the detail page's Replay) runs the same pull. Until the first input the list pulls
/// itself every 8.5 s.
struct TaffyDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    /// Set by the first real input (a scroll, a pull, Refresh or Replay): the list stops pulling itself.
    @State private var used = false
    /// How far the list is pulled past its top right now, in points: the scroll view's own overscroll.
    @State private var overscroll: CGFloat = 0
    /// When the neck last snapped under the finger (or where the attract had snapped it when the finger took over).
    @State private var snapped: Date?
    /// The list springing back from where the attract or an interrupted Refresh run left it.
    @State private var release: TaffyRelease?
    /// When the Refresh button's scripted pull began.
    @State private var scripted: Date?
    @State private var arrived: [TaffyMail] = []
    @State private var mailCount = 0

    private static let posterT = 2.0
    /// Seconds between the demo's own pulls.
    private static let cycle = 8.5
    /// The scripted pull starts, and reaches the trigger (the snap), at these seconds into a run.
    private static let rampStart = 0.4
    private static let rampSnap = 2.8
    /// The list eases back after the snap in this long.
    private static let back = 0.7
    /// A Refresh run is over this long after it began.
    private static let runLength = 2.8 + 0.7 + 1.0

    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    private let faint = Color(hex: 0x6F6C67)
    private let rule = Color(hex: 0xF3F1EC, opacity: 0.075)

    private var trigger: Double { Double(f.k.f("trigger")) }

    var body: some View {
        let p = pose
        VStack(spacing: 0) {
            header(refreshing: p.snapAt >= 0 && p.t - p.snapAt < 0.9)
            Hairline(color: rule)
            ZStack(alignment: .top) {
                list(offset: p.offset)
                // .tf-fx: the top of the list, full width, at most 360 points tall, over the rows.
                GeometryReader { geo in
                    EffectLayer(f: DemoFrame(effect: f.effect, t: Float(p.t), k: f.k),
                                extra: ["pull": Float(p.pull), "snapAt": Float(p.snapAt)])
                        .frame(width: geo.size.width, height: min(geo.size.height, 360))
                }
                .allowsHitTesting(false)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .clipped()
        }
        .padding(.top, f.insets.top)
        .foregroundStyle(ink)
        .background(Color(hex: 0x070708))
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Inbox")
        .onChange(of: f.replays) { refresh() }
    }

    /// .tf-head: the title and status on the left, Refresh on the right, aligned to the bottom.
    private func header(refreshing: Bool) -> some View {
        HStack(alignment: .bottom, spacing: 12) {
            VStack(alignment: .leading, spacing: 6) {
                Text("Inbox")
                    .font(Theme.Fonts.display(28))
                    .tracking(-0.04 * 28)
                Text(refreshing ? "Refreshing\u{2026}" : "Updated just now")
                    .font(cssFont(13))
                    .foregroundStyle(dim)
                    .frame(minHeight: 13 * 1.3, alignment: .leading)
            }
            Spacer(minLength: 0)
            Button(action: refresh) {
                Text("Refresh")
                    .font(cssFont(13, 580))
                    .foregroundStyle(ink)
                    .padding(.horizontal, 13)
                    .padding(.vertical, 9)
                    .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(Color(hex: 0x19191C)))
            }
            .buttonStyle(PressStyle(scale: 0.98))
        }
        .padding(EdgeInsets(top: 22, leading: 20, bottom: 12, trailing: 20))
    }

    /// The rows, newest first, at most 14. On the detail page they scroll; the probe reads the overscroll.
    @ViewBuilder
    private func list(offset: Double) -> some View {
        let rows = VStack(spacing: 0) {
            TaffyScrollProbe(space: "taffyList") { pulled($0) }
            ForEach(mail) { row($0) }
        }
        .padding(.bottom, f.insets.bottom)
        if f.live {
            ScrollView { rows }
                .scrollIndicators(.hidden)
                .coordinateSpace(.named("taffyList"))
                .ignoresSafeArea(edges: .bottom)
                .offset(y: CGFloat(offset))
        } else {
            rows
                .offset(y: CGFloat(offset))
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        }
    }

    private var mail: [TaffyMail] {
        arrived + Array(Self.inbox.prefix(max(0, 14 - arrived.count)))
    }

    /// .tf-row: the avatar, the sender (with the unread dot), subject and one line of preview, and the time.
    private func row(_ m: TaffyMail) -> some View {
        HStack(alignment: .top, spacing: 14) {
            Text(m.initials)
                .font(cssFont(15, 580))
                .frame(width: 44, height: 44)
                .background(Circle().fill(Color(hex: 0x222226)))
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 8) {
                    if m.unread {
                        Circle().fill(f.k.color("liquid")).frame(width: 8, height: 8)
                    }
                    Text(m.from).font(cssFont(15, 580)).tracking(-0.01 * 15)
                }
                Text(m.subject)
                    .font(cssFont(14))
                    .padding(.top, 3)
                Text(m.preview)
                    .font(cssFont(13))
                    .foregroundStyle(dim)
                    .frame(minHeight: 13 * 1.5)
                    .padding(.top, 2)
            }
            .lineLimit(1)
            .frame(maxWidth: .infinity, alignment: .leading)
            Text(m.time)
                .font(cssFont(12))
                .foregroundStyle(faint)
                .padding(.top, 2)
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 14)
        .background(Color(hex: 0x070708))
        .overlay(alignment: .bottom) { Hairline(color: rule) }
        .transition(.opacity)
        .accessibilityElement(children: .combine)
    }

    // MARK: State

    /// This frame's effect clock, pull and snap second, and how far the demo itself moves the list.
    private var pose: TaffyPose {
        if let frozen = Showcase.frozen { return Self.script(frozen, start: 0, trigger: trigger) }
        if reduceMotion { return Self.script(Self.posterT, start: 0, trigger: trigger) }
        if !f.live {
            let t = max(0, Double(f.t))
            return Self.script(t, start: (t / Self.cycle).rounded(.down) * Self.cycle, trigger: trigger)
        }
        let c = max(0, f.now.timeIntervalSince(opened))
        if let start = scripted, f.now.timeIntervalSince(start) <= Self.runLength {
            return Self.script(c, start: start.timeIntervalSince(opened), trigger: trigger)
        }
        if !used {
            return Self.script(c, start: (c / Self.cycle).rounded(.down) * Self.cycle, trigger: trigger)
        }
        let back = springBack(at: f.now)
        let pull = max(Double(overscroll), back)
        var snapAt = snapped.map { $0.timeIntervalSince(opened) } ?? -1
        // demo.js puts the neck back once the list is at rest and the snap is 1.6 s old.
        if snapAt >= 0, pull < 0.3, c - snapAt > 1.6 { snapAt = -1 }
        return TaffyPose(t: c, pull: pull, snapAt: snapAt, offset: back)
    }

    /// demo.js `script`: the scripted pull at `t` for a run that began at `start`. At rest before the ramp, eased up
    /// to the trigger, snapped there, then eased back.
    private static func script(_ t: Double, start: Double, trigger: Double) -> TaffyPose {
        let x = t - start
        func clamp01(_ v: Double) -> Double { min(1, max(0, v)) }
        if x < rampStart { return TaffyPose(t: t, pull: 0, snapAt: -1, offset: 0) }
        if x < rampSnap {
            let u = clamp01((x - rampStart) / (rampSnap - rampStart))
            let pull = trigger * (1 - (1 - u) * (1 - u))
            return TaffyPose(t: t, pull: pull, snapAt: -1, offset: pull)
        }
        let u = clamp01((x - rampSnap) / back)
        let pull = trigger * (1 - u * u * (3 - 2 * u))
        return TaffyPose(t: t, pull: pull, snapAt: start + rampSnap, offset: pull)
    }

    /// demo.js's spring back to rest (stiffness 160 / weight, damping ratio 0.75), in closed form. The web stops the
    /// list at zero rather than letting it swing past, so the first crossing ends it.
    private func springBack(at now: Date) -> Double {
        guard let release, release.from > 0 else { return 0 }
        let k = 160 / max(Double(f.k.f("weight")), 0.1)
        let zeta = 0.75
        let w = k.squareRoot()
        let wd = w * (1 - zeta * zeta).squareRoot()
        let s = now.timeIntervalSince(release.at)
        if s <= 0 { return release.from }
        if s >= (Double.pi / 2 + atan(zeta * w / wd)) / wd { return 0 }
        return max(0, release.from * exp(-zeta * w * s) * (cos(wd * s) + zeta * w / wd * sin(wd * s)))
    }

    /// The probe moved: `y` is the top of the rows in the scroll view, above 0 while pulled past the top.
    private func pulled(_ y: CGFloat) {
        guard f.live, Showcase.frozen == nil, !reduceMotion else { return }
        let now = Date()
        let was = overscroll
        let pull = max(0, y)
        overscroll = pull
        endAttract(now)
        if let start = scripted, now.timeIntervalSince(start) <= Self.runLength {
            // A finger on the list takes over from the Refresh run; the list springs back from where it was.
            let c = now.timeIntervalSince(opened)
            release = TaffyRelease(from: Self.script(c, start: start.timeIntervalSince(opened), trigger: trigger).pull,
                                   at: now)
            scripted = nil
            snapped = nil
        }
        // A new pull from the top re-arms the snap.
        if was <= 0.3 && pull > 0.3 { snapped = nil }
        if Double(pull) >= trigger && snapped == nil {
            snapped = now
            Task { @MainActor in
                try? await Task.sleep(nanoseconds: 550_000_000)
                arrive()
            }
        }
    }

    /// The first input: the list carries on from wherever the attract had pulled it, springing back to rest.
    private func endAttract(_ now: Date) {
        guard !used else { return }
        used = true
        let c = max(0, now.timeIntervalSince(opened))
        let s = Self.script(c, start: (c / Self.cycle).rounded(.down) * Self.cycle, trigger: trigger)
        release = TaffyRelease(from: s.pull, at: now)
        snapped = s.snapAt >= 0 ? opened.addingTimeInterval(s.snapAt) : nil
    }

    /// Refresh, or the detail page's Replay: the scripted pull, and a message 0.55 s after its snap. Under reduced
    /// motion the message arrives at once.
    private func refresh() {
        guard f.live, Showcase.frozen == nil else { return }
        let now = Date()
        endAttract(now)
        if reduceMotion {
            arrive()
            return
        }
        if let start = scripted, now.timeIntervalSince(start) <= Self.runLength { return }
        if overscroll > 0.3 { return }
        scripted = now
        release = nil
        snapped = nil
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 2_800_000_000)
            guard scripted == now else { return }
            try? await Task.sleep(nanoseconds: 550_000_000)
            arrive()
        }
    }

    /// A new message at the top of the list, folding open as .tf-row[data-new] does (520 ms).
    private func arrive() {
        let m = Self.incoming[mailCount % Self.incoming.count]
        mailCount += 1
        let mail = TaffyMail(id: 100 + mailCount, from: m.from, initials: m.initials, subject: m.subject,
                             preview: m.preview, time: "Now", unread: true)
        let insert = {
            arrived.insert(mail, at: 0)
            if arrived.count > 14 { arrived.removeLast(arrived.count - 14) }
        }
        if reduceMotion {
            insert()
        } else {
            withAnimation(.timingCurve(0.2, 0.8, 0.2, 1, duration: 0.52)) { insert() }
        }
        let note: String = "New message from \(m.from): \(m.subject)."
        AccessibilityNotification.Announcement(note).post()
    }
}

extension TaffyDemo {
    /// demo.js ROWS.
    fileprivate static let inbox: [TaffyMail] = [
        TaffyMail(id: 0, from: "Mara Okafor", initials: "MO", subject: "Venue is confirmed",
                  preview: "Saturday works, doors at seven. I booked the back room and asked them to hold the piano until the\u{2026}",
                  time: "9:41", unread: true),
        TaffyMail(id: 1, from: "Studio Weekly", initials: "SW", subject: "Issue 214: the last good typeface",
                  preview: "This week: why every product page now ships the same hero, and the people quietly drawing a better one.",
                  time: "8:02", unread: true),
        TaffyMail(id: 2, from: "Dev Patel", initials: "DP", subject: "Re: invoice 0192",
                  preview: "Paid on Friday, but the PDF still shows as outstanding. Could you resend the receipt when you get a\u{2026}",
                  time: "Yesterday", unread: false),
        TaffyMail(id: 3, from: "Lucia Fernandes", initials: "LF", subject: "Photos from the weekend",
                  preview: "Sending the full set tonight. The ones from the ferry came out better than I thought they would.",
                  time: "Yesterday", unread: false),
        TaffyMail(id: 4, from: "Northline Air", initials: "NA", subject: "Your boarding pass",
                  preview: "Gate B14, boarding begins at 18:25. Seat 14A. Remember that carry-on bags are weighed at the gate.",
                  time: "Tue", unread: false),
        TaffyMail(id: 5, from: "Jonas Lindqvist", initials: "JL", subject: "Quick question about the roof",
                  preview: "No rush, but the surveyor wants to come Thursday morning if that suits. He needs the loft key.",
                  time: "Tue", unread: false),
        TaffyMail(id: 6, from: "Calm Studio", initials: "CS", subject: "Receipt for October",
                  preview: "Thanks for your payment of $24.00. Your plan renews on the 2nd of next month and you can change it any\u{2026}",
                  time: "Mon", unread: false),
        TaffyMail(id: 7, from: "Priya Nair", initials: "PN", subject: "Notes from the call",
                  preview: "Three decisions: ship the beta on the 12th, drop the export screen for now, and keep the old pricing until\u{2026}",
                  time: "Mon", unread: false),
        TaffyMail(id: 8, from: "The Corner Bakery", initials: "CB", subject: "Your order is ready",
                  preview: "Two sourdough loaves and a box of cardamom buns, under the name Maren. We close at six today.",
                  time: "Sun", unread: false),
        TaffyMail(id: 9, from: "Tom\u{00E1}s Ibarra", initials: "TI", subject: "Birthday, Saturday?",
                  preview: "We are doing dinner at Alma at eight. Bring the speakers if you can, the good ones, not the little ones.",
                  time: "Sun", unread: false),
    ]

    /// demo.js NEW_MAIL, in turn.
    fileprivate static let incoming: [TaffyMail] = [
        TaffyMail(id: -1, from: "Ines Duarte", initials: "ID", subject: "Dinner on Thursday?",
                  preview: "Are you free after seven? I found a place near the harbour that has a table outside and no music at all.",
                  time: "Now", unread: true),
        TaffyMail(id: -2, from: "Harbour Credit", initials: "HC", subject: "Your statement is ready",
                  preview: "Your October statement is ready to view. No action is needed, and nothing has changed on your account.",
                  time: "Now", unread: true),
        TaffyMail(id: -3, from: "Sam Whitfield", initials: "SW", subject: "Re: the demo",
                  preview: "Watched it twice. The pull to refresh is the best thing in it, please do not cut it for time.",
                  time: "Now", unread: true),
    ]
}

private struct TaffyMail: Identifiable {
    let id: Int
    let from: String
    let initials: String
    let subject: String
    let preview: String
    let time: String
    let unread: Bool
}

/// One frame of Taffy: the effect clock, the pull and snap second it draws, and the list's offset that the demo
/// applies itself (the attract, a Refresh run, the spring back). A finger's overscroll moves the list natively.
private struct TaffyPose {
    var t: Double
    var pull: Double
    var snapAt: Double
    var offset: Double
}

private struct TaffyRelease {
    let from: Double
    let at: Date
}

/// Reports the top of a scroll view's content in the scroll view's own coordinate space: 0 at rest, above 0 while
/// pulled past the top, below 0 once scrolled down. Shared with Swing.
private struct TaffyScrollProbe: View {
    let space: String
    let changed: (CGFloat) -> Void

    var body: some View {
        GeometryReader { geo in
            Color.clear.onChange(of: geo.frame(in: .named(space)).minY) { _, y in changed(y) }
        }
        .frame(height: 0)
    }
}

// MARK: - Swing

/// Swing: After Hours, a cafe page whose sign is a row of letters hanging from a rail (effects/swing/web/demo.js).
/// Scrolling the page kicks the sign, one impulse per scroll burst, and so does a sideways flick across it. Replay
/// hangs it from rest and kicks it with the kick knob. Until the first touch it is kicked again every 5.8 s.
struct SwingDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    /// The attract cycle that was showing when the first touch ended the attract; nil until then.
    @State private var endedAt: Int?
    @State private var replayed = 0
    /// The scene's `kick` once the attract is over: an impulse for a few frames, then back to zero.
    @State private var kick = 0.0
    @State private var kicks = 0
    /// The page's last scroll offset (points, down) and when it was read, for the burst's velocity.
    @State private var lastY: CGFloat = 0
    @State private var lastAt = Date.distantPast
    @State private var kickedBurst = false
    @State private var downAt: Date?

    /// demo.js's attract timer.
    private static let cycle = 5.8
    private static let posterT = 0.24

    private let ink = Color(hex: 0xE8DBB8)
    private let muted = Color(hex: 0xA2A38D)
    private let rule = Color.white.opacity(21.0 / 255)

    /// The scene runs on its own clock and takes kicks only here: the detail page, not frozen, motion allowed.
    private var live: Bool { f.live && Showcase.frozen == nil && !reduceMotion }

    var body: some View {
        GeometryReader { geo in
            // .sw-stage under 500px: 24 16 72 padding, at least 125% of the screen tall so it scrolls.
            let content = page(width: max(0, min(750, geo.size.width - 32)))
                .padding(.top, f.insets.top + 24)
                .padding(.bottom, f.insets.bottom + 72)
                .frame(width: geo.size.width)
                .frame(minHeight: geo.size.height * 1.25, alignment: .top)
                .background(backdrop)
            if f.live {
                ScrollView {
                    VStack(spacing: 0) {
                        TaffyScrollProbe(space: "swingPage") { scrolled($0) }
                        content
                    }
                }
                .scrollIndicators(.hidden)
                .coordinateSpace(.named("swingPage"))
                .ignoresSafeArea()
            } else {
                content
            }
        }
        .background(Color(hex: 0x0A0D0B))
        .onChange(of: f.replays) { replay() }
    }

    /// .sw-stage: radial-gradient(ellipse at 50% 18%, #202b22, #0d120f 65%).
    private var backdrop: some View {
        Rectangle().fill(EllipticalGradient(stops: [
            .init(color: Color(hex: 0x202B22), location: 0),
            .init(color: Color(hex: 0x0D120F), location: 0.65),
        ], center: UnitPoint(x: 0.5, y: 0.18), startRadiusFraction: 0, endRadiusFraction: 1))
    }

    @ViewBuilder
    private func page(width w: CGFloat) -> some View {
        VStack(spacing: 0) {
            nav
            sign(width: w)
                .padding(.top, 24)
            copy
            menu
            HStack {
                Text("Walk in. Stay a while.")
                Spacer(minLength: 12)
                Text("Est. 2018")
            }
            .font(cssFont(12))
            .foregroundStyle(Color(hex: 0x777E6B))
            .padding(.top, 24)
            if !reduceMotion && Showcase.frozen == nil {
                DemoButton(title: "Replay", font: cssFont(14, 500), foreground: ink, background: Color(hex: 0x253027),
                           height: 39, radius: 10, stroke: Color.white.opacity(18.0 / 255), fullWidth: false,
                           action: replay)
                    .padding(.top, 24)
            }
        }
        .frame(width: w)
    }

    private var nav: some View {
        HStack(alignment: .firstTextBaseline) {
            Text("After Hours")
                .font(cssFont(16, 560))
                .tracking(-0.03 * 16)
                .foregroundStyle(ink)
            Spacer(minLength: 12)
            Text("Coffee, well into the evening.")
                .font(cssFont(12))
                .foregroundStyle(muted)
        }
        .lineLimit(1)
        .padding(.bottom, 28)
        .overlay(alignment: .bottom) { Hairline(color: rule) }
    }

    /// .sw-sign: the wall, with the rig (452 by 250, its scene centred in it) scaled to fit from its top centre,
    /// 29 points down. demo.js fit(): scale min(1.45, width / 490); the height keeps one letter of air under the
    /// widest letter's furthest swing.
    private func sign(width w: CGFloat) -> some View {
        let scale = min(1.45, w / 490)
        let letter = Double(f.k.f("letterSize"))
        let chain = Double(f.k.f("chainLength"))
        let a = 45 * letter / 116
        let b = chain + letter * 0.95
        let reach = (a * a + b * b).squareRoot() + 1.4
        let height = CGFloat(ceil(29 + (27 + reach + letter) * Double(scale)))
        return ZStack(alignment: .top) {
            Theme.color(hex: f.k.hex("wall"))
            layer
                .frame(width: 452, height: 250)
                .scaleEffect(scale, anchor: .top)
                .offset(y: 29)
                .allowsHitTesting(false)
        }
        .frame(width: w, height: height, alignment: .top)
        // inset 0 -45px 60px #00000020 along the bottom, and inset 0 1px 0 #ffffff08 along the top.
        .overlay(alignment: .bottom) {
            LinearGradient(colors: [Color.black.opacity(0), Color.black.opacity(0.125)], startPoint: .top, endPoint: .bottom)
                .frame(height: min(height, 90))
                .allowsHitTesting(false)
        }
        .overlay(alignment: .top) {
            Rectangle().fill(Color.white.opacity(8.0 / 255)).frame(height: 1)
        }
        .clipped()
        .contentShape(Rectangle())
        .simultaneousGesture(flick, including: live ? .all : .none)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Open late")
        .accessibilityAddTraits(.isHeader)
    }

    /// The scene. Live: its own clock, a fresh scene per attract cycle or replay, and `kick` fed by the demo.
    /// Otherwise one frame at a fixed time: the attract replay looped from f.t, the frozen moment, or the poster.
    @ViewBuilder
    private var layer: some View {
        if live {
            let c = max(0, f.now.timeIntervalSince(opened))
            let cycleNow = Int((c / Self.cycle).rounded(.down))
            let value = endedAt == nil ? Double(f.k.f("kick")) : kick
            EffectLayer(f: DemoFrame(effect: f.effect, t: f.t, k: sceneReader), extra: ["kick": Float(value)])
                .id((endedAt ?? cycleNow) + replayed)
        } else {
            EffectLayer(f: DemoFrame(effect: f.effect, t: Float(stillT), k: f.k))
        }
    }

    private var sceneReader: KnobReader {
        var k = f.k
        k.sceneClock = true
        return k
    }

    private var stillT: Double {
        if Showcase.frozen != nil { return Double(f.t) }
        if reduceMotion { return Self.posterT }
        return wrap(Double(f.t), Self.cycle)
    }

    private var copy: some View {
        VStack(spacing: 0) {
            Text("A little longer, a little slower.")
                .font(cssFont(20, 480))
                .tracking(-0.025 * 20)
                .foregroundStyle(ink)
                .padding(.vertical, 20 * 0.325)
                .padding(.bottom, 12)
            Text("Good coffee. Something sweet.\nA seat by the window until midnight.")
                .font(cssFont(15))
                .lineSpacing(15 * 0.65)
                .padding(.vertical, 15 * 0.325)
            Rectangle()
                .fill(Color(hex: 0x8D8A74, opacity: 85.0 / 255))
                .frame(width: 32, height: 1)
                .padding(.vertical, 26)
            Text("Monday to Saturday \u{00B7} 8am to 12am")
                .font(cssFont(15))
                .padding(.vertical, 15 * 0.325)
        }
        .foregroundStyle(muted)
        .multilineTextAlignment(.center)
        .frame(maxWidth: 480)
        .padding(.top, 28)
        .padding(.bottom, 34)
    }

    /// .sw-menu under 500px: two columns 16 apart, 13px on a 1.9 line, ruled above and below.
    private var menu: some View {
        HStack(alignment: .top, spacing: 16) {
            menuColumn(["At the bar", "Espresso & filter", "Cardamom buns, baked here"], alignment: .leading)
            menuColumn(["Find your evening", "41 Lower Church Street", "Bristol, BS1 3EB"], alignment: .trailing)
        }
        .padding(.vertical, 24)
        .overlay(alignment: .top) { Hairline(color: rule) }
        .overlay(alignment: .bottom) { Hairline(color: rule) }
    }

    private func menuColumn(_ lines: [String], alignment: HorizontalAlignment) -> some View {
        VStack(alignment: alignment, spacing: 0) {
            ForEach(lines.indices, id: \.self) { i in
                Text(lines[i])
                    .font(cssFont(13, i == 0 ? 550 : 420))
                    .foregroundStyle(i == 0 ? ink : muted)
                    .lineSpacing(13 * 0.9)
                    .padding(.vertical, 13 * 0.45)
                    .multilineTextAlignment(alignment == .leading ? .leading : .trailing)
            }
        }
        .frame(maxWidth: .infinity, alignment: Alignment(horizontal: alignment, vertical: .top))
    }

    // MARK: Kicks

    /// demo.js pointerup on the sign: the flick's distance over its time, ignored under 40 points per second and
    /// clamped to 2000. A vertical drag scrolls the page instead (touch-action: pan-y), and the scroll kicks.
    private var flick: some Gesture {
        DragGesture(minimumDistance: 0)
            .onChanged { v in
                if downAt == nil || v.translation == .zero {
                    downAt = v.time
                    endAttract()
                }
            }
            .onEnded { v in
                defer { downAt = nil }
                guard let down = downAt else { return }
                let dx = Double(v.translation.width)
                let dy = Double(v.translation.height)
                guard abs(dx) > abs(dy) else { return }
                let velocity = dx / max(0.024, v.time.timeIntervalSince(down))
                if abs(velocity) > 40 { kickSign(velocity) }
            }
    }

    /// The probe moved: one impulse per scroll burst (scene-live.js), the velocity from the burst's first two
    /// readings. 120 ms without a change starts a new burst, so momentum never keeps adding energy.
    private func scrolled(_ minY: CGFloat) {
        let now = Date()
        let y = -minY
        let delta = Double(y - lastY)
        let gap = now.timeIntervalSince(lastAt)
        lastY = y
        lastAt = now
        guard live, delta != 0 else { return }
        endAttract()
        if gap > 0.12 {
            kickedBurst = false
            return
        }
        if !kickedBurst {
            kickedBurst = true
            kickSign(delta / max(gap, 1.0 / 240))
        }
    }

    /// The first touch: the attract timer stops and the scene showing carries on under the same id and kick.
    private func endAttract() {
        guard live, endedAt == nil else { return }
        let c = max(0, f.now.timeIntervalSince(opened))
        endedAt = Int((c / Self.cycle).rounded(.down))
        kick = Double(f.k.f("kick"))
    }

    private func kickSign(_ amount: Double) {
        guard live, amount.isFinite else { return }
        endAttract()
        var next = min(2000, max(-2000, amount))
        // The scene only sees a change, so an impulse equal to the value it already has is nudged.
        if Float(next) == Float(kick) { next += 0.01 }
        kick = next
        settle()
    }

    /// Replay (the demo's button or the detail page's): a fresh scene from rest, kicked with the kick knob.
    private func replay() {
        guard live else { return }
        endAttract()
        replayed += 1
        kick = Double(f.k.f("kick"))
        settle()
    }

    /// `kick` back to zero a few frames later, so the next impulse is a change even when it is the same number.
    private func settle() {
        kicks += 1
        let serial = kicks
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 60_000_000)
            if kicks == serial { kick = 0 }
        }
    }
}
