import SwiftUI

// Controls: micro interactions on real controls (Compass, Orbit, Tick, Ruler, Lens, Beacon), each recreating its
// effects/<name>/web/demo.js. Compass, Orbit, Tick, Ruler and Lens keep their own one-shot state, as FilamentDemo
// does: a touch sets the new state, what was showing becomes the from input, and the demo's own clock restarts.
// On the detail page that clock runs from @State and f.now; on cards it is a pure function of f.t that loops the
// demo.js attract sequence. Until the first real touch the detail page runs the same attract; the first touch or
// Replay ends it for good. Reduced motion shows what demo.js shows then: every control settled, nothing moving.
// Beacon is clock-only: its button pauses the recording, which holds the rings and dims the dot.

/// The unit-step spring every control here runs (mass one, from rest): 0 at t = 0, settling on 1.
private func controlsStep(_ t: Double, _ stiffness: Double, _ dampingRatio: Double) -> Double {
    IsomerSpring.value(stiffness: stiffness, dampingRatio: dampingRatio, from: 0, to: 1, velocity: 0, time: t).value
}

/// One switch at one moment: its state, where its last flip began, and the seconds since that flip.
private struct ControlsSwitch {
    var on: Double
    var from: Double
    var t: Double
}

/// A switch the demo owns: its state, where its last flip began, and when.
private struct ControlsFlip {
    var on: Double
    var from: Double
    var start: Date
}

/// A switch the attract flips every `period` seconds, starting off, `elapsed` seconds after its first flip. Each
/// flip begins where the last one had reached; the one before that is taken as settled (it had a whole period).
private func controlsFlips(_ elapsed: Double, period: Double, stiffness: Double, dampingRatio: Double) -> ControlsSwitch {
    let e = max(elapsed, 0)
    let n = Int((e / period).rounded(.down))
    let on: Double = n % 2 == 0 ? 1 : 0
    var from = 0.0
    if n > 0 {
        let previous = n == 1 ? 0 : on
        from = previous + (1 - on - previous) * controlsStep(period, stiffness, dampingRatio)
    }
    return ControlsSwitch(on: on, from: min(max(from, 0), 1), t: e - Double(n) * period)
}

/// Flips switch `i` from what it shows at this moment, and turns every pose into a switch the demo owns.
private func controlsToggle(_ poses: [ControlsSwitch], _ i: Int, at now: Date, settle: Double,
                            stiffness: Double, dampingRatio: Double) -> [ControlsFlip] {
    var next = poses.map { ControlsFlip(on: $0.on, from: $0.from, start: now.addingTimeInterval(-$0.t)) }
    let p = poses[i]
    let reached = p.t >= settle ? p.on : p.from + (p.on - p.from) * controlsStep(p.t, stiffness, dampingRatio)
    next[i] = ControlsFlip(on: p.on > 0.5 ? 0 : 1, from: min(max(reached, 0), 1), start: now)
    return next
}

// MARK: - Compass

/// One heading move: the needle springs from `from` toward `to`, from `start`.
private struct CompassAim {
    var from: Double
    var to: Double
    var start: Date
}

/// n into -pi..<pi, as demo.js `wrap`.
private func compassWrap(_ n: Double) -> Double {
    n - 2 * .pi * ((n + .pi) / (2 * .pi)).rounded(.down)
}

/// A heading in radians as whole degrees 0..<360.
private func compassDegrees(_ angle: Double) -> Int {
    let d = Int((angle * 180 / .pi).rounded()) % 360
    return (d + 360) % 360
}

/// Compass: Wayfinder, a compass over a hiking trail (effects/compass/web/demo.js). The dial is the effect, laid over
/// the trail's contour lines. Dragging across it points the needle at the finger; a tap (or Point north) spins it a
/// full turn and more onto north. Each move starts where the needle is, so a retarget mid-swing carries on. Until
/// the first touch the needle swings to a new heading 3.5 s after load and every 3.8 s after, as the web does. The
/// layout is demo.js's short-screen one (max-height 720), which is what a phone has under the bars.
struct CompassDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    /// Set by the first real touch (or Replay): the attract swings stop for good.
    @State private var aim: CompassAim?
    @State private var dragging = false

    private static let settle = 3.0
    private static let zeta = 0.52
    /// demo.js attractOnce: the headings it swings to in turn.
    private static let tour = [-0.9, 1.35, 0.3]
    private static let cardinals = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]

    private var stiffness: Double { 170 / min(max(Double(f.k.f("weight")), 0.5), 3) }
    /// demo.js `cp-light`: a dark accent puts the compass on a pale page.
    private var light: Bool {
        let c = f.k.c("accent")
        return 0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z < 0.32
    }
    /// The map's height: --dial-height, less the 32 points the short-screen layout takes off.
    private var mapHeight: CGFloat { CGFloat(max(296, min(max(f.k.f("diameter"), 96), 320) * 1.2) - 32) }

    var body: some View {
        let p = pose(at: f.now)
        let degrees = compassDegrees(Self.angle(p, stiffness))
        let cardinal = Self.cardinals[((degrees * 10 + 225) / 450) % 8]
        let ink = light ? Color(hex: 0x302F2A) : Color(hex: 0xF3F1EC)
        let quiet = light ? Color(hex: 0x6A6C61) : Color(hex: 0x93958C)
        let soft = light ? Color(hex: 0x6A6C61) : Color(hex: 0xA6A29B)
        let buttonInk = light ? Color(hex: 0x302F2A) : Color(hex: 0xD8D7CF)
        let buttonFill = light ? Color(hex: 0x302F2A, opacity: 0.035) : Color(hex: 0xF3F1EC, opacity: 0.04)
        let buttonRing = light ? Color(hex: 0x302F2A, opacity: 0.1) : Color(hex: 0xF3F1EC, opacity: 0.07)
        let rule = light ? Color(hex: 0x302F2A, opacity: 0.133) : Color(hex: 0xF3F1EC, opacity: 0.094)
        let help = light ? Color(hex: 0x6A6C61) : Color(hex: 0x777A72)
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("Wayfinder").font(cssFont(18, 550)).tracking(-0.03 * 18).foregroundStyle(ink)
                Spacer(minLength: 8)
                HStack(spacing: 7) {
                    Circle().fill(f.k.color("accent")).frame(width: 5, height: 5)
                    Text("On trail")
                }
                .font(cssFont(13))
                .foregroundStyle(quiet)
            }
            .padding(.bottom, 20)
            Text("Cypress Provincial Park").font(cssFont(13)).foregroundStyle(quiet)
            Text("Eagle Bluffs")
                .font(Theme.Fonts.display(32))
                .tracking(-0.04 * 32)
                .padding(.top, 8)
            map(p)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Compass. Tap to point north.")
                .accessibilityValue("\(degrees) degrees \(cardinal)")
                .accessibilityAddTraits(.isButton)
                .accessibilityAction { north() }
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(verbatim: "\(degrees)")
                    .font(cssFont(40, 350))
                    .tracking(-0.04 * 40)
                    .monospacedDigit()
                    .frame(minWidth: 52, alignment: .trailing)
                Text(verbatim: "\u{00B0}").font(cssFont(40, 350))
                Text(cardinal)
                    .font(cssFont(15))
                    .foregroundStyle(soft)
                    .frame(minWidth: 26, alignment: .leading)
            }
            .frame(maxWidth: .infinity)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Heading")
            .accessibilityValue("\(degrees) degrees \(cardinal)")
            Text("Keep left at the ridge.")
                .font(cssFont(13))
                .foregroundStyle(soft)
                .frame(maxWidth: .infinity)
                .padding(.top, 8)
                .padding(.bottom, 20)
            HStack(alignment: .top, spacing: 16) {
                fact("Remaining", "4.8 km", quiet)
                fact("Elevation", "1,094 m", quiet)
                fact("Walking time", "1 h 40 m", quiet)
            }
            .padding(.top, 16)
            .overlay(alignment: .top) { Hairline(color: rule) }
            DemoButton(title: "Point north", font: cssFont(13, 500), foreground: buttonInk, background: buttonFill,
                       height: 44, radius: 10, stroke: buttonRing, action: north)
                .padding(.top, 20)
            Text("Move over the dial to find your bearing.")
                .font(cssFont(12))
                .foregroundStyle(help)
                .frame(maxWidth: .infinity)
                .padding(.top, 12)
        }
        .foregroundStyle(ink)
        .frame(maxWidth: 420)
        .padding(24)
        .padding(f.insets)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(light ? Color(hex: 0xEEECE5) : Color(hex: 0x0C0E0E))
        .onChange(of: f.replays) { north() }
    }

    /// The trail map with the dial over it, 16 points wider than the column on each side.
    private func map(_ p: (t: Double, from: Double, to: Double)) -> some View {
        GeometryReader { geo in
            ZStack {
                CompassContours()
                    .stroke(light ? Color(hex: 0x565D4D, opacity: 0.23) : Color(hex: 0xB8BA9E, opacity: 0.16), lineWidth: 1)
                EffectLayer(f: DemoFrame(effect: f.effect, t: Float(p.t), k: f.k),
                            extra: ["heading": Float(p.to), "fromHeading": Float(p.from)])
            }
            .frame(width: geo.size.width, height: geo.size.height)
            .contentShape(Rectangle())
            .gesture(dialTouch(in: geo.size), including: f.live ? .all : .none)
        }
        .frame(height: mapHeight)
        .clipped()
        .padding(.horizontal, -16)
        .padding(.top, 8)
    }

    private func fact(_ term: String, _ value: String, _ quiet: Color) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(term).font(cssFont(12)).foregroundStyle(quiet)
            Text(value).font(cssFont(18, 450))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    /// A drag points the needle at the finger; a touch that lifts without moving is a tap, which points north.
    private func dialTouch(in size: CGSize) -> some Gesture {
        DragGesture(minimumDistance: 0)
            .onChanged { g in
                let moved = (g.translation.width * g.translation.width + g.translation.height * g.translation.height).squareRoot()
                if !dragging && moved < 8 { return }
                dragging = true
                point(at: g.location, in: size)
            }
            .onEnded { _ in
                if !dragging { north() }
                dragging = false
            }
    }

    /// The needle's shader time and the move it is on, at `now`.
    private func pose(at now: Date) -> (t: Double, from: Double, to: Double) {
        let to = Double(f.k.f("heading")), from = Double(f.k.f("fromHeading"))
        if Showcase.frozen != nil { return (min(max(Double(f.t), 0), Self.settle), from, to) }
        if reduceMotion { return (Self.settle, from, to) }
        if !f.live { return attract(Double(f.t)) }
        if let aim { return (min(max(now.timeIntervalSince(aim.start), 0), Self.settle), aim.from, aim.to) }
        return attract(now.timeIntervalSince(opened))
    }

    /// demo.js on load: the knobs' move, then a swing to the next heading of the tour every 3.8 s from 3.5 s.
    private func attract(_ clock: Double) -> (t: Double, from: Double, to: Double) {
        let c = max(clock, 0)
        let heading = Double(f.k.f("heading"))
        if c < 3.5 { return (min(c, Self.settle), Double(f.k.f("fromHeading")), heading) }
        let n = Int(((c - 3.5) / 3.8).rounded(.down))
        let from = n == 0 ? heading : Self.tour[(n - 1) % Self.tour.count]
        let to = from + compassWrap(Self.tour[n % Self.tour.count] - from)
        return (min(c - 3.5 - Double(n) * 3.8, Self.settle), from, to)
    }

    /// Where the needle points for a pose.
    private static func angle(_ p: (t: Double, from: Double, to: Double), _ stiffness: Double) -> Double {
        p.from + (p.to - p.from) * controlsStep(p.t, stiffness, zeta)
    }

    /// The first touch keeps the attract's move as it is and ends the swings.
    private func stopAttract() {
        guard aim == nil, f.live else { return }
        let now = Date()
        let p = pose(at: now)
        aim = CompassAim(from: p.from, to: p.to, start: now.addingTimeInterval(-p.t))
    }

    /// demo.js pointermove: the bearing from the dial's centre to the finger, clockwise from north.
    private func point(at location: CGPoint, in size: CGSize) {
        stopAttract()
        guard !reduceMotion, let aim else { return }
        let x = Double(location.x - size.width / 2), y = Double(location.y - size.height / 2)
        guard (x * x + y * y).squareRoot() >= 14 else { return }
        let target = atan2(x, -y)
        if abs(compassWrap(target - aim.to)) > 0.025 { retarget(target) }
    }

    /// demo.js north: on past the next north, at least three quarters of a turn away, the long way round.
    private func north() {
        stopAttract()
        guard !reduceMotion else { return }
        let from = Self.angle(pose(at: Date()), stiffness)
        let turn = 2 * Double.pi
        var target = (from / turn).rounded(.up) * turn
        if target - from < 0.75 * turn { target += turn }
        retarget(target, spin: true)
    }

    /// A new move from where the needle is now; the short way round unless it spins.
    private func retarget(_ target: Double, spin: Bool = false) {
        guard !reduceMotion else { return }
        let now = Date()
        let from = Self.angle(pose(at: now), stiffness)
        aim = CompassAim(from: from, to: spin ? target : from + compassWrap(target - from), start: now)
    }
}

/// The trail's contour lines (demo.js `cp-contours`): eight parallel curves on a 420 by 300 box, cropped to fill.
private struct CompassContours: Shape {
    func path(in rect: CGRect) -> Path {
        let s = max(rect.width / 420, rect.height / 300)
        let ox = rect.minX + (rect.width - 420 * s) / 2
        let oy = rect.minY + (rect.height - 300 * s) / 2
        func pt(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: ox + x * s, y: oy + y * s) }
        var path = Path()
        for i in 0..<8 {
            let y = 80 + 25 * CGFloat(i)
            path.move(to: pt(-50, y))
            path.addCurve(to: pt(140, y - 30), control1: pt(20, y + 80), control2: pt(70, y - 50))
            path.addCurve(to: pt(300, y - 10), control1: pt(210, y - 10), control2: pt(230, y + 50))
            path.addCurve(to: pt(460, y - 20), control1: pt(370, y - 70), control2: pt(390, y - 70))
        }
        return path
    }
}

// MARK: - Orbit

/// The backup ring at one moment, or (with `start`) as the demo holds it.
private struct OrbitRun {
    var from: Double
    var to: Double
    var start: Date
    var paused = false
}

private struct OrbitPose {
    var t: Double
    var from: Double
    var to: Double
    var paused = false
}

/// Orbit: Keepsake backing up 1,204 photos (effects/orbit/web/demo.js). The ring is the effect; the percentage and
/// status underneath follow the same spring. Pause backup holds the ring where it is, Resume runs it on to 100%
/// (or back to 68% from 100%, as the web does). Until the first tap the backup fills from 8% to 68%, then on to
/// 100% at 2.8 s, and starts again every 6.4 s. Replay runs the knobs' move (fromProgress to progress) again.
struct OrbitDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    /// Set by the first real tap (or Replay): the attract loop stops for good.
    @State private var run: OrbitRun?
    @State private var presses = 0

    private static let settle = 5.0
    private static let loop = 6.4
    private static let finish = 2.8
    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    private let faint = Color(hex: 0x6F6C67)

    private var stiffness: Double { 95 / Double(f.k.f("weight")) }
    private var zeta: Double { Double(f.k.f("dampingRatio")) }

    var body: some View {
        let p = pose(at: f.now)
        let v = value(p)
        let percent = Int((v * 100).rounded())
        let note = v > 0.999 ? "All 1,204 photos are safe" : p.paused ? "Backup paused" : "Keeping every moment safe"
        VStack(alignment: .leading, spacing: 0) {
            Text("Keepsake / Photo library")
                .font(cssFont(13))
                .tracking(0.12 * 13)
                .textCase(.uppercase)
                .foregroundStyle(dim)
                .padding(.bottom, 24)
            VStack(spacing: 0) {
                ZStack {
                    EffectLayer(f: DemoFrame(effect: f.effect, t: Float(p.t), k: f.k),
                                extra: ["progress": Float(p.to), "fromProgress": Float(p.from)])
                    VStack(spacing: 0) {
                        Text(verbatim: "\(percent)%")
                            .font(cssFont(36, 420))
                            .tracking(-0.05 * 36)
                            .monospacedDigit()
                        Text("of your library").font(cssFont(12)).foregroundStyle(dim)
                    }
                }
                .frame(width: 184, height: 184)
                .padding(.bottom, 24)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Backup progress")
                .accessibilityValue("\(percent) percent")
                Text("Backing up 1,204 photos")
                    .font(cssFont(23, 540))
                    .tracking(-0.035 * 23)
                    .padding(.bottom, 8)
                Text(note).font(cssFont(13)).foregroundStyle(dim)
                photos.padding(.vertical, 24)
                DemoButton(title: p.paused ? "Resume backup" : "Pause backup", font: cssFont(13),
                           foreground: Color(hex: 0xD5CFC6), background: Color.white.opacity(0.024), height: 42,
                           radius: 10, stroke: Color.white.opacity(0.08), fullWidth: false, action: toggle)
            }
            .multilineTextAlignment(.center)
            .padding(.vertical, 32)
            .padding(.horizontal, 24)
            .frame(maxWidth: .infinity)
            .background(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .fill(LinearGradient(colors: [Color(hex: 0x1B1918), Color(hex: 0x121214)],
                                         startPoint: .topLeading, endPoint: .bottomTrailing))
                    .shadow(color: .black.opacity(0.33), radius: 32, y: 24)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.05))
            )
            HStack {
                HStack(spacing: 4) {
                    Text(verbatim: "\u{25CF}").foregroundStyle(Color(hex: 0xE9A16A))
                    Text("End-to-end encrypted")
                }
                Spacer(minLength: 8)
                Text("Original quality")
            }
            .font(cssFont(12))
            .foregroundStyle(faint)
            .padding(.top, 20)
        }
        .foregroundStyle(ink)
        .frame(maxWidth: 360)
        .padding(.horizontal, 24)
        .padding(.vertical, 32)
        .padding(f.insets)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(
            RadialGradient(stops: [
                .init(color: Color(hex: 0x181513), location: 0),
                .init(color: Color(hex: 0x0A0A0B), location: 0.65),
            ], center: UnitPoint(x: 0.5, y: 0.4), startRadius: 0, endRadius: 540)
        )
        .contentShape(Rectangle())
        .simultaneousGesture(TapGesture().onEnded { stopAttract() }, including: f.live ? .all : .none)
        .onChange(of: f.replays) { replay() }
        .sensoryFeedback(.selection, trigger: presses)
    }

    /// Three printed photos, tipped as the web's are.
    private var photos: some View {
        HStack(spacing: 8) {
            OrbitPhoto(degrees: 160, stops: [
                .init(color: Color(hex: 0xB6B8A3), location: 0.40),
                .init(color: Color(hex: 0x5C6A53), location: 0.41),
                .init(color: Color(hex: 0x31382D), location: 0.70),
            ])
            .rotationEffect(.degrees(-7))
            OrbitPhoto(degrees: 155, stops: [
                .init(color: Color(hex: 0xD3BD97), location: 0.45),
                .init(color: Color(hex: 0x8B6E50), location: 0.46),
                .init(color: Color(hex: 0x3D4540), location: 0.75),
            ])
            .rotationEffect(.degrees(3))
            .offset(y: -4)
            OrbitPhoto(degrees: 170, stops: [
                .init(color: Color(hex: 0x8A9EAA), location: 0.40),
                .init(color: Color(hex: 0xD4CEC0), location: 0.41),
                .init(color: Color(hex: 0x6D7169), location: 0.63),
            ])
            .rotationEffect(.degrees(8))
        }
        .accessibilityHidden(true)
    }

    private func pose(at now: Date) -> OrbitPose {
        if Showcase.frozen != nil {
            return OrbitPose(t: min(max(Double(f.t), 0), Self.settle), from: Double(f.k.f("fromProgress")),
                             to: Double(f.k.f("progress")))
        }
        if reduceMotion {
            // demo.js under reduced motion: the backup complete, and every change lands at once.
            guard let run else { return OrbitPose(t: Self.settle, from: 1, to: 1) }
            return OrbitPose(t: Self.settle, from: run.to, to: run.to, paused: run.paused)
        }
        if !f.live { return attract(Double(f.t)) }
        if let run {
            return OrbitPose(t: min(max(now.timeIntervalSince(run.start), 0), Self.settle), from: run.from, to: run.to,
                             paused: run.paused)
        }
        return attract(now.timeIntervalSince(opened))
    }

    /// demo.js loop: 8% to 68%, then on to 100% from wherever it had reached at 2.8 s; again every 6.4 s.
    private func attract(_ clock: Double) -> OrbitPose {
        let c = wrap(max(clock, 0), Self.loop)
        if c < Self.finish { return OrbitPose(t: c, from: 0.08, to: 0.68) }
        let reached = 0.08 + 0.6 * controlsStep(Self.finish, stiffness, zeta)
        return OrbitPose(t: c - Self.finish, from: reached, to: 1)
    }

    private func value(_ p: OrbitPose) -> Double {
        min(max(p.from + (p.to - p.from) * controlsStep(p.t, stiffness, zeta), 0), 1)
    }

    /// The first tap keeps the attract's move as it is and ends the loop.
    private func stopAttract() {
        guard run == nil, f.live else { return }
        let now = Date()
        let p = pose(at: now)
        run = OrbitRun(from: p.from, to: p.to, start: now.addingTimeInterval(-p.t), paused: p.paused)
    }

    /// Pause holds the ring where it is; Resume runs on to 100%, or back to 68% from a finished backup.
    private func toggle() {
        let now = Date()
        let p = pose(at: now)
        let v = value(p)
        if p.paused {
            run = OrbitRun(from: v, to: v > 0.999 ? 0.68 : 1, start: now)
        } else {
            run = OrbitRun(from: v, to: v, start: now.addingTimeInterval(-Self.settle), paused: true)
        }
        presses += 1
    }

    /// Replay: the knobs' move again, running.
    private func replay() {
        run = OrbitRun(from: Double(f.k.f("fromProgress")), to: Double(f.k.f("progress")), start: Date())
    }
}

/// One printed photo: a 3 point white border round a hard-edged CSS gradient at `degrees`.
private struct OrbitPhoto: View {
    let degrees: Double
    let stops: [Gradient.Stop]

    var body: some View {
        let ends = Self.ends(degrees, width: 60, height: 68)
        RoundedRectangle(cornerRadius: 4, style: .continuous)
            .fill(LinearGradient(gradient: Gradient(stops: stops), startPoint: ends.start, endPoint: ends.end))
            .overlay(
                RoundedRectangle(cornerRadius: 4, style: .continuous)
                    .strokeBorder(Color(hex: 0xE4DED0), lineWidth: 3)
            )
            .frame(width: 60, height: 68)
            .shadow(color: .black.opacity(0.33), radius: 5, y: 4)
    }

    /// The CSS gradient line for an angle on a box: through the centre, long enough to reach both far corners.
    private static func ends(_ degrees: Double, width: Double, height: Double) -> (start: UnitPoint, end: UnitPoint) {
        let a = degrees * .pi / 180
        let dx = sin(a), dy = -cos(a)
        let half = (abs(width * dx) + abs(height * dy)) / 2
        return (UnitPoint(x: 0.5 - half * dx / width, y: 0.5 - half * dy / height),
                UnitPoint(x: 0.5 + half * dx / width, y: 0.5 + half * dy / height))
    }
}

// MARK: - Tick

/// Tick: a three-item to-do list (effects/tick/web/demo.js). Each checkbox is the effect; a tap ticks or unticks
/// its task, drawing the stroke from where it was. Water the plants starts done. Until the first tap the first
/// task ticks and unticks itself every 3.2 s from 0.4 s; Replay flips it again.
struct TickDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    /// Set by the first real tap (or Replay): the attract flips stop for good.
    @State private var boxes: [ControlsFlip]?
    @State private var presses = 0

    private static let settle = 5.0
    private static let rows = [
        ("Send the final mix", "Studio / Before lunch"),
        ("Book the train home", "Personal / This evening"),
        ("Water the plants", "Home / Every Wednesday"),
    ]
    /// demo.js at load: the first two open, the third done, all still.
    private static let rest = [ControlsSwitch(on: 0, from: 0, t: 5), ControlsSwitch(on: 0, from: 0, t: 5),
                               ControlsSwitch(on: 1, from: 1, t: 5)]
    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    private let faint = Color(hex: 0x6F6C67)

    private var stiffness: Double { 170 / Double(f.k.f("weight")) }
    private var zeta: Double { Double(f.k.f("dampingRatio")) }

    var body: some View {
        let shown = poses(at: f.now)
        let remaining = shown.filter { $0.on < 0.5 }.count
        VStack(alignment: .leading, spacing: 0) {
            Text("Wednesday, 14 October").font(cssFont(12)).foregroundStyle(dim).padding(.bottom, 8)
            Text("A little less to do.")
                .font(Theme.Fonts.display(34))
                .tracking(-0.045 * 34)
                .padding(.bottom, 24)
            VStack(spacing: 0) {
                ForEach(0..<3, id: \.self) { i in
                    row(i, shown[i])
                        .overlay(alignment: .top) {
                            if i > 0 {
                                Hairline(color: Color.white.opacity(0.04))
                                    .padding(.leading, 72)
                                    .padding(.trailing, 20)
                            }
                        }
                }
            }
            .padding(.vertical, 8)
            .background(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .fill(Color(hex: 0x141416))
                    .shadow(color: .black.opacity(0.25), radius: 32, y: 24)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.05))
            )
            .accessibilityElement(children: .contain)
            .accessibilityLabel("Today\u{2019}s tasks")
            HStack {
                Text("\(remaining) remaining").foregroundStyle(dim)
                Spacer(minLength: 8)
                Text("One thing at a time")
            }
            .font(cssFont(12))
            .foregroundStyle(faint)
            .padding(.top, 20)
        }
        .foregroundStyle(ink)
        .frame(maxWidth: 370)
        .padding(.horizontal, 24)
        .padding(.vertical, 32)
        .padding(f.insets)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(
            RadialGradient(stops: [
                .init(color: Color(hex: 0x171615), location: 0),
                .init(color: Color(hex: 0x0A0A0B), location: 0.65),
            ], center: UnitPoint(x: 0.5, y: 0.42), startRadius: 0, endRadius: 540)
        )
        .contentShape(Rectangle())
        .simultaneousGesture(TapGesture().onEnded { stopAttract() }, including: f.live ? .all : .none)
        .onChange(of: f.replays) { toggle(0) }
        .sensoryFeedback(.selection, trigger: presses)
    }

    /// One task: the checkbox (the effect, 48 points), the task and its note. Done tasks are struck through.
    private func row(_ i: Int, _ p: ControlsSwitch) -> some View {
        let done = p.on > 0.5
        return Button { toggle(i) } label: {
            HStack(spacing: 10) {
                EffectLayer(f: DemoFrame(effect: f.effect, t: Float(p.t), k: f.k),
                            extra: ["on": Float(p.on), "onFrom": Float(p.from)])
                    .frame(width: 48, height: 48)
                VStack(alignment: .leading, spacing: 4) {
                    Text(Self.rows[i].0)
                        .font(cssFont(15, 480))
                        .tracking(-0.015 * 15)
                        .strikethrough(done, color: dim.opacity(0.376))
                        .foregroundStyle(done ? dim : ink)
                    Text(Self.rows[i].1).font(cssFont(12)).foregroundStyle(faint)
                }
                Spacer(minLength: 0)
            }
            .padding(.vertical, 12)
            .padding(.horizontal, 14)
            .frame(minHeight: 88)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Self.rows[i].0)
        .accessibilityValue(done ? "Done" : "Not done")
        .accessibilityAddTraits(.isToggle)
    }

    private func poses(at now: Date) -> [ControlsSwitch] {
        var p = Self.rest
        if Showcase.frozen != nil {
            p[0] = ControlsSwitch(on: Double(f.k.f("on")), from: Double(f.k.f("onFrom")),
                                  t: min(max(Double(f.t), 0), Self.settle))
            return p
        }
        if reduceMotion {
            // demo.js under reduced motion: the first task done, and every tap lands at once.
            guard let boxes else {
                p[0] = ControlsSwitch(on: 1, from: 1, t: Self.settle)
                return p
            }
            return boxes.map { ControlsSwitch(on: $0.on, from: $0.on, t: Self.settle) }
        }
        if !f.live { return attract(Double(f.t)) }
        if let boxes {
            return boxes.map {
                ControlsSwitch(on: $0.on, from: $0.from, t: min(max(now.timeIntervalSince($0.start), 0), Self.settle))
            }
        }
        return attract(now.timeIntervalSince(opened))
    }

    /// demo.js attract: the first task flips 0.4 s after load and every 3.2 s after.
    private func attract(_ clock: Double) -> [ControlsSwitch] {
        var p = Self.rest
        let e = clock - 0.4
        if e >= 0 { p[0] = controlsFlips(e, period: 3.2, stiffness: stiffness, dampingRatio: zeta) }
        return p
    }

    /// The first tap keeps every box as it is and ends the flips.
    private func stopAttract() {
        guard boxes == nil, f.live else { return }
        let now = Date()
        boxes = poses(at: now).map { ControlsFlip(on: $0.on, from: $0.from, start: now.addingTimeInterval(-$0.t)) }
    }

    private func toggle(_ i: Int) {
        let now = Date()
        boxes = controlsToggle(poses(at: now), i, at: now, settle: Self.settle, stiffness: stiffness, dampingRatio: zeta)
        presses += 1
    }
}

// MARK: - Ruler

/// A length the demo set: the glass springs from `from` to `to` (0...1 of 5 to 60 minutes) from `start`.
private struct RulerMove {
    var from: Double
    var to: Double
    var minutes: Int
    var start: Date
}

private struct RulerPose {
    var t: Double
    var from: Double
    var to: Double
    var minutes: Int
}

/// The focus session: not started (or finished), counting down from `left` seconds at `since`, or paused.
private enum RulerSession {
    case idle(complete: Bool)
    case running(since: Date, left: Int)
    case paused(left: Int)
}

/// Ruler: Still, a focus timer set with a glass ruler (effects/ruler/web/demo.js). The ruler is the effect; a drag
/// along it (or a tap) sets the minutes, and the presets do the same, each move springing the glass on from where
/// it is. The web drives a range input across the whole track; here the finger maps through the shader's own
/// travel, so the glass sits under it. Start focus counts the session down; Pause and Resume hold and carry on.
/// Until the first touch the glass swings from 10 to 25 minutes, then between 25 and 40 every 3.6 s; Replay makes
/// that swing once more.
struct RulerDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    /// Set by the first real touch: the attract swings stop for good.
    @State private var move: RulerMove?
    @State private var session = RulerSession.idle(complete: false)
    @State private var clicks = 0

    private static let settle = 5.0
    private static let presets = [15, 25, 45]
    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    private let faint = Color(hex: 0x6F6C67)

    private var stiffness: Double { 110 / min(max(Double(f.k.f("weight")), 0.5), 3) }
    private var zeta: Double { min(max(Double(f.k.f("dampingRatio")), 0.35), 1.2) }

    var body: some View {
        let p = pose(at: f.now)
        let shown = readout(p.minutes, at: f.now)
        VStack(spacing: 0) {
            HStack {
                Text("Still").font(cssFont(18, 600)).tracking(-0.035 * 18).foregroundStyle(ink)
                Spacer(minLength: 8)
                Text("Your time, well spent.").font(cssFont(13)).foregroundStyle(faint)
            }
            Spacer(minLength: 28).frame(maxHeight: 72)
            Text("Focus for").font(cssFont(17, 450)).foregroundStyle(dim).padding(.bottom, 20)
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(verbatim: shown.number)
                    .font(cssFont(112, 300))
                    .tracking(-0.065 * 112)
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .frame(minWidth: 150)
                if !shown.unit.isEmpty {
                    Text(shown.unit).font(cssFont(17)).foregroundStyle(Color(hex: 0x8D8274))
                }
            }
            .accessibilityElement(children: .combine)
            track(p)
                .padding(.top, 8)
                .padding(.bottom, 16)
            HStack(spacing: 12) {
                ForEach(Self.presets, id: \.self) { m in
                    let on = m == p.minutes
                    Button { choose(m) } label: {
                        Text("\(m) min")
                            .font(cssFont(13))
                            .foregroundStyle(on ? Color(hex: 0xE4C49D) : dim)
                            .padding(.vertical, 10)
                            .padding(.horizontal, 18)
                            .background(RoundedRectangle(cornerRadius: 10, style: .continuous)
                                .fill(on ? Color(hex: 0x30271F) : Color(hex: 0x191818)))
                    }
                    .buttonStyle(PressStyle())
                    .accessibilityAddTraits(on ? .isSelected : [])
                }
            }
            Text("A little room for your best work.\nOne thing at a time.")
                .font(cssFont(13))
                .foregroundStyle(faint)
                .padding(.vertical, 32)
            DemoButton(title: shown.button, font: cssFont(14, 600), foreground: Color(hex: 0x221A12),
                       background: Color(hex: 0xD3AB78), height: 52, radius: 10, action: startPressed)
                .padding(.top, 16)
            Text(shown.status)
                .font(cssFont(12))
                .foregroundStyle(faint)
                .frame(minHeight: 22)
                .padding(.top, 14)
        }
        .multilineTextAlignment(.center)
        .foregroundStyle(ink)
        .frame(maxWidth: 390)
        .padding(.horizontal, 24)
        .padding(.vertical, 32)
        .padding(f.insets)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(hex: 0x0A0A0B))
        .contentShape(Rectangle())
        .simultaneousGesture(TapGesture().onEnded { stopAttract() }, including: f.live ? .all : .none)
        .onChange(of: f.replays) { replay() }
        .sensoryFeedback(.selection, trigger: clicks)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Focus timer setup")
    }

    /// The ruler, 12 points wider than the column on each side and 130 tall, as the web's track is.
    private func track(_ p: RulerPose) -> some View {
        GeometryReader { geo in
            EffectLayer(f: DemoFrame(effect: f.effect, t: Float(p.t), k: f.k),
                        extra: ["sliderValue": Float(p.to), "fromValue": Float(p.from)])
                .frame(width: geo.size.width, height: geo.size.height)
                .contentShape(Rectangle())
                .gesture(DragGesture(minimumDistance: 0).onChanged { g in slide(g.location.x, width: geo.size.width) },
                         including: f.live ? .all : .none)
        }
        .frame(height: 130)
        .padding(.horizontal, -12)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Focus duration")
        .accessibilityValue("\(p.minutes) minutes")
        .accessibilityAdjustableAction { direction in
            switch direction {
            case .increment: choose(p.minutes + 1)
            case .decrement: choose(p.minutes - 1)
            default: break
            }
        }
    }

    /// What the number, unit, button and status line say.
    private func readout(_ minutes: Int, at now: Date) -> (number: String, unit: String, button: String, status: String) {
        let idle = (String(minutes), "min", "Start focus", "Notifications will wait.")
        switch phase(at: now) {
        case .idle(let complete):
            return complete ? (String(minutes), "min", "Start focus", "Session complete.") : idle
        case .running(_, let left), .paused(let left):
            let button: String
            if case .paused = phase(at: now) { button = "Resume focus" } else { button = "Pause focus" }
            // The countdown shows once its first second has gone; before that the minutes stay.
            if left >= minutes * 60 { return (String(minutes), "min", button, "Just this one thing.") }
            return ("\(left / 60):" + String(format: "%02d", left % 60), "", button, "Just this one thing.")
        }
    }

    /// The session now: a running one with its seconds left now, or complete once they run out.
    private func phase(at now: Date) -> RulerSession {
        guard case .running(let since, let left) = session else { return session }
        let remaining = left - Int(max(now.timeIntervalSince(since), 0).rounded(.down))
        return remaining <= 0 ? .idle(complete: true) : .running(since: since, left: remaining)
    }

    private func pose(at now: Date) -> RulerPose {
        if Showcase.frozen != nil {
            return RulerPose(t: min(max(Double(f.t), 0), Self.settle), from: Double(f.k.f("fromValue")),
                             to: Double(f.k.f("sliderValue")), minutes: 25)
        }
        if reduceMotion {
            // demo.js under reduced motion: 25 minutes, still; every change lands at once.
            guard let move else { return RulerPose(t: Self.settle, from: 20.0 / 55, to: 20.0 / 55, minutes: 25) }
            return RulerPose(t: Self.settle, from: move.to, to: move.to, minutes: move.minutes)
        }
        if !f.live { return attract(Double(f.t)) }
        if let move {
            return RulerPose(t: min(max(now.timeIntervalSince(move.start), 0), Self.settle), from: move.from,
                             to: move.to, minutes: move.minutes)
        }
        return attract(now.timeIntervalSince(opened))
    }

    /// demo.js on load: 10 to 25 minutes, then 25 and 40 in turn every 3.6 s.
    private func attract(_ clock: Double) -> RulerPose {
        let c = max(clock, 0)
        if c < 3.6 { return RulerPose(t: c, from: 5.0 / 55, to: 20.0 / 55, minutes: 25) }
        let n = Int((c / 3.6).rounded(.down))
        let minutes = n % 2 == 1 ? 40 : 25
        let before = n % 2 == 1 ? 25 : 40
        return RulerPose(t: c - Double(n) * 3.6, from: Double(before - 5) / 55, to: Double(minutes - 5) / 55,
                         minutes: minutes)
    }

    /// The first touch keeps the attract's move as it is and ends the swings.
    private func stopAttract() {
        guard move == nil, f.live else { return }
        let now = Date()
        let p = pose(at: now)
        move = RulerMove(from: p.from, to: p.to, minutes: p.minutes, start: now.addingTimeInterval(-p.t))
    }

    /// The finger's minute on the ruler, through the shader's travel (ruler.yaml: fit, width, lens and end room).
    private func slide(_ x: CGFloat, width: CGFloat) {
        stopAttract()
        let w = Double(width)
        let fit = min(1, w / 380)
        let ruler = max(min(340 * fit, w * 0.9), 12)
        let lens = Double(min(max(f.k.f("lensWidth"), 28), 112)) * fit
        let travel = max(ruler - lens - 8 * fit, 2)
        let value = min(max((Double(x) - w / 2) / travel + 0.5, 0), 1)
        let next = Int((5 + value * 55).rounded())
        if next != pose(at: Date()).minutes { choose(next) }
    }

    /// demo.js set: a new length from where the glass is now; any session is cleared.
    private func choose(_ next: Int) {
        let now = Date()
        let p = pose(at: now)
        let reached = min(max(p.from + (p.to - p.from) * controlsStep(p.t, stiffness, zeta), 0), 1)
        let minutes = min(max(next, 5), 60)
        move = RulerMove(from: reached, to: Double(minutes - 5) / 55, minutes: minutes, start: now)
        session = .idle(complete: false)
        clicks += 1
    }

    /// Replay: the attract's own move, to 40 minutes from 25 and to 25 from anything else.
    private func replay() {
        choose(pose(at: Date()).minutes == 25 ? 40 : 25)
    }

    /// Start focus, Pause focus and Resume focus.
    private func startPressed() {
        stopAttract()
        let now = Date()
        switch phase(at: now) {
        case .running(_, let left): session = .paused(left: left)
        case .paused(let left): session = .running(since: now, left: left)
        case .idle: session = .running(since: now, left: pose(at: now).minutes * 60)
        }
    }
}

// MARK: - Lens

/// Lens: Still's notification settings with two liquid-glass switches (effects/lens/web/demo.js). Each switch is the
/// effect; a tap on its row flips it from where the glass is. Focus reminders springs on as the page opens. Until
/// the first tap Evening summary flips itself 1.2 s after load and every 3.6 s after; Replay flips it again.
struct LensDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    /// Set by the first real tap (or Replay): the attract flips stop for good.
    @State private var switches: [ControlsFlip]?
    @State private var presses = 0

    private static let settle = 5.0
    private static let rows = [
        ("Focus reminders", "A moment to begin again."),
        ("Evening summary", "A little perspective at dusk."),
    ]
    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    private let faint = Color(hex: 0x6F6C67)

    private var stiffness: Double { 90 / min(max(Double(f.k.f("weight")), 0.5), 3) }
    private var zeta: Double { min(max(Double(f.k.f("dampingRatio")), 0.35), 1.2) }

    var body: some View {
        let shown = poses(at: f.now)
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("Still").font(cssFont(18, 600)).tracking(-0.035 * 18).foregroundStyle(ink)
                Spacer(minLength: 8)
                Text("Your daily rhythm").font(cssFont(13)).foregroundStyle(faint)
            }
            Spacer(minLength: 32).frame(maxHeight: 64)
            Text("Make room\nfor quiet.")
                .font(Theme.Fonts.display(34))
                .tracking(-0.045 * 34)
                .padding(.bottom, 16)
            Text("A few gentle reminders.\nEverything else can wait.")
                .font(cssFont(14))
                .foregroundStyle(dim)
                .padding(.bottom, 40)
            Text("Notifications")
                .font(cssFont(13))
                .foregroundStyle(faint)
                .padding(.leading, 4)
                .padding(.bottom, 12)
            VStack(spacing: 0) {
                ForEach(0..<2, id: \.self) { i in
                    row(i, shown[i])
                        .overlay(alignment: .top) {
                            if i > 0 {
                                Hairline(color: Color.white.opacity(0.055)).padding(.horizontal, 20)
                            }
                        }
                }
            }
            .padding(.vertical, 4)
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color(hex: 0x141416)))
            .overlay(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.035))
            )
            Text("Only the things you choose.\nYou can change these any time.")
                .font(cssFont(12))
                .foregroundStyle(faint)
                .lineSpacing(5)
                .padding(.top, 24)
                .padding(.horizontal, 4)
        }
        .foregroundStyle(ink)
        .frame(maxWidth: 440)
        .padding(.horizontal, 24)
        .padding(.vertical, 32)
        .padding(f.insets)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(hex: 0x0A0A0B))
        .contentShape(Rectangle())
        .simultaneousGesture(TapGesture().onEnded { stopAttract() }, including: f.live ? .all : .none)
        .onChange(of: f.replays) { toggle(1) }
        .sensoryFeedback(.selection, trigger: presses)
    }

    /// One setting: its name and note, and the switch (the effect, 128 by 86).
    private func row(_ i: Int, _ p: ControlsSwitch) -> some View {
        Button { toggle(i) } label: {
            HStack(spacing: 8) {
                VStack(alignment: .leading, spacing: 6) {
                    Text(Self.rows[i].0).font(cssFont(14, 500))
                    Text(Self.rows[i].1).font(cssFont(12)).foregroundStyle(Color(hex: 0x7E7971))
                }
                Spacer(minLength: 0)
                EffectLayer(f: DemoFrame(effect: f.effect, t: Float(p.t), k: f.k),
                            extra: ["on": Float(p.on), "onFrom": Float(p.from)])
                    .frame(width: 128, height: 86)
            }
            .padding(EdgeInsets(top: 10, leading: 20, bottom: 10, trailing: 8))
            .frame(minHeight: 108)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Self.rows[i].0)
        .accessibilityValue(p.on > 0.5 ? "On" : "Off")
        .accessibilityAddTraits(.isToggle)
    }

    private func poses(at now: Date) -> [ControlsSwitch] {
        let first = ControlsSwitch(on: Double(f.k.f("on")), from: Double(f.k.f("onFrom")), t: Self.settle)
        let second = ControlsSwitch(on: 0, from: 0, t: Self.settle)
        if Showcase.frozen != nil {
            return [ControlsSwitch(on: first.on, from: first.from, t: min(max(Double(f.t), 0), Self.settle)), second]
        }
        if reduceMotion {
            // demo.js under reduced motion: both switches settled; every tap lands at once.
            guard let switches else { return [first, second] }
            return switches.map { ControlsSwitch(on: $0.on, from: $0.on, t: Self.settle) }
        }
        if !f.live { return attract(Double(f.t)) }
        if let switches {
            return switches.map {
                ControlsSwitch(on: $0.on, from: $0.from, t: min(max(now.timeIntervalSince($0.start), 0), Self.settle))
            }
        }
        return attract(now.timeIntervalSince(opened))
    }

    /// demo.js on load: the first switch springs to the knobs' state; the second flips from 1.2 s, every 3.6 s.
    private func attract(_ clock: Double) -> [ControlsSwitch] {
        let c = max(clock, 0)
        let first = ControlsSwitch(on: Double(f.k.f("on")), from: Double(f.k.f("onFrom")), t: min(c, Self.settle))
        var second = ControlsSwitch(on: 0, from: 0, t: Self.settle)
        if c >= 1.2 { second = controlsFlips(c - 1.2, period: 3.6, stiffness: stiffness, dampingRatio: zeta) }
        return [first, second]
    }

    /// The first tap keeps both switches as they are and ends the flips.
    private func stopAttract() {
        guard switches == nil, f.live else { return }
        let now = Date()
        switches = poses(at: now).map { ControlsFlip(on: $0.on, from: $0.from, start: now.addingTimeInterval(-$0.t)) }
    }

    private func toggle(_ i: Int) {
        let now = Date()
        switches = controlsToggle(poses(at: now), i, at: now, settle: Self.settle, stiffness: stiffness,
                                  dampingRatio: zeta)
        presses += 1
    }
}

// MARK: - Beacon

/// Beacon: Open room, a live audio room (effects/beacon/web/demo.js). The live indicator is the effect, beside the
/// listener count. It runs on the clock; Pause recording holds the rings where they are and dims the dot, and the
/// recording timer stops with it. Resume picks the clock up where it now is, as the web does. The `state` knob
/// sets where it starts; the button overrides it until the knob changes again.
struct BeaconDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The button's choice; nil follows the `state` knob.
    @State private var paused: Bool?
    /// Seconds recorded before `since`, and when the current stretch began.
    @State private var banked = 0.0
    @State private var since = Date()
    /// The effect time the rings stopped at.
    @State private var held = 0.0
    @State private var presses = 0

    /// 12:08 already on the recording when the page opens.
    private static let recorded = 12 * 60 + 8
    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    private let faint = Color(hex: 0x6F6C67)

    private var recording: Bool { paused.map { !$0 } ?? (f.k.f("state") > 0.5) }

    var body: some View {
        let on = recording
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("Open room").font(cssFont(18, 600)).tracking(-0.025 * 18)
                Spacer(minLength: 8)
                Text("Audio, together").font(cssFont(13)).foregroundStyle(dim)
            }
            Spacer(minLength: 24).frame(maxHeight: 40)
            cover
            HStack(spacing: 0) {
                EffectLayer(f: DemoFrame(effect: f.effect, t: Float(effectTime(on)), k: f.k),
                            extra: ["state": on ? 1 : 0])
                    .frame(width: 72, height: 72)
                    .padding(.leading, -22)
                    .padding(.trailing, -6)
                    .accessibilityHidden(true)
                Text(on ? "Live \u{00B7} 1,284 listening" : "Paused \u{00B7} 1,284 listening")
                    .font(cssFont(13))
                    .foregroundStyle(Color(hex: 0xD6ACA3))
            }
            .frame(minHeight: 76)
            .padding(.top, 12)
            Text("A little less noise.")
                .font(Theme.Fonts.display(32))
                .tracking(-0.04 * 32)
                .padding(.bottom, 12)
            Text("An open conversation on making space for better work.")
                .font(cssFont(14))
                .foregroundStyle(dim)
            HStack(spacing: 12) {
                Text("AL")
                    .font(cssFont(13))
                    .foregroundStyle(Color(hex: 0xCCB6A6))
                    .frame(width: 40, height: 40)
                    .background(Circle().fill(Color(hex: 0x302620)))
                VStack(alignment: .leading, spacing: 0) {
                    Text("Alex Lee").font(cssFont(13))
                    Text("Hosting with Studio North").font(cssFont(12)).foregroundStyle(faint)
                }
            }
            .padding(.top, 28)
            .accessibilityElement(children: .combine)
            HStack {
                HStack(spacing: 4) {
                    Text(on ? "Recording" : "Paused").foregroundStyle(Color(hex: 0xE3B3A6))
                    Text(verbatim: clock(on)).foregroundStyle(dim).monospacedDigit()
                }
                .font(cssFont(13))
                .frame(minWidth: 100, alignment: .leading)
                Spacer(minLength: 8)
                DemoButton(title: on ? "Pause recording" : "Resume recording", font: cssFont(13),
                           foreground: Color(hex: 0xE9E0D7), background: Color(hex: 0x232022), height: 41, radius: 10,
                           fullWidth: false, action: toggle)
                    .accessibilityAddTraits(on ? .isSelected : [])
            }
            .padding(.top, 28)
            .overlay(alignment: .top) { Hairline(color: Color.white.opacity(0.07)) }
            .padding(.top, 28)
        }
        .foregroundStyle(ink)
        .frame(maxWidth: 410)
        .padding(24)
        .padding(f.insets)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(hex: 0x0A0A0B))
        .onChange(of: f.k.f("state")) { old, _ in
            // A new knob value takes over from the button; the timer keeps what it has counted.
            let was = paused.map { !$0 } ?? (old > 0.5)
            if was && !reduceMotion { banked += Date().timeIntervalSince(since) }
            since = Date()
            paused = nil
        }
        .sensoryFeedback(.selection, trigger: presses)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Open room, a live audio room")
    }

    /// Room 014's cover: two faint rings and the talk's title.
    private var cover: some View {
        ZStack(alignment: .topLeading) {
            RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color(hex: 0x171313))
            Circle()
                .strokeBorder(Color(hex: 0x73544A, opacity: 0.44), lineWidth: 1)
                .frame(width: 240, height: 240)
                .offset(x: 80, y: 35)
            Circle()
                .strokeBorder(Color(hex: 0x73544A, opacity: 0.19), lineWidth: 1)
                .frame(width: 310, height: 310)
                .offset(x: 45, y: 0)
        }
        .frame(height: 190)
        .frame(maxWidth: .infinity)
        .overlay(alignment: .topLeading) {
            Text("Room 014").font(cssFont(13)).foregroundStyle(Color(hex: 0xA38A7E)).padding(24)
        }
        .overlay(alignment: .bottomLeading) {
            Text("The art of\npaying attention.")
                .font(cssFont(40, 450))
                .tracking(-0.045 * 40)
                .padding(.leading, 24)
                .padding(.bottom, 20)
        }
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .strokeBorder(Color.white.opacity(0.043))
        )
        .accessibilityElement(children: .combine)
    }

    /// The rings' clock: running with the stage, held while paused, the poster under reduced motion.
    private func effectTime(_ on: Bool) -> Double {
        if Showcase.frozen != nil { return Double(f.t) }
        if reduceMotion { return 0.82 }
        if !f.live || on { return Double(f.t) }
        return held
    }

    /// The recording timer, m:ss from 12:08, counting only while recording.
    private func clock(_ on: Bool) -> String {
        var seconds = Self.recorded
        if Showcase.frozen == nil {
            if !f.live {
                seconds += on && !reduceMotion ? Int(max(Double(f.t), 0)) : 0
            } else {
                let running = on && !reduceMotion ? max(f.now.timeIntervalSince(since), 0) : 0
                seconds += Int(banked + running)
            }
        }
        return "\(seconds / 60):" + String(format: "%02d", seconds % 60)
    }

    private func toggle() {
        let now = Date()
        let was = recording
        if was && !reduceMotion { banked += now.timeIntervalSince(since) }
        if was { held = Double(f.t) }
        since = now
        paused = was
        presses += 1
    }
}
