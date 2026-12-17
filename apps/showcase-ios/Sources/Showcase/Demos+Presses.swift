import SwiftUI

// Press effects that keep their own one-shot state: Filament, Mercury, Embers. Like LatheDemo, each demo computes
// the effect clock itself: from its own @State and f.now on the detail page, and as a pure function of f.t on cards,
// where it replays the demo.js attract sequence on a loop. The detail page's Replay (f.replays) is the demo.js
// press: Filament flips and fires, Mercury begins the upload again, Embers fires the heart.

// MARK: - Filament

/// Filament: smart-home settings with two transparent switches (effects/filament/web/demo.js). Lights flips on a
/// tap, restarting the shader clock; until the first real tap it flips itself every 3.4 s. Porch lights is
/// disabled and sits off and settled, a second effect layer.
struct FilamentDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    /// Set by the first real tap (or Replay): the attract flips stop for good.
    @State private var used = false
    @State private var on = true
    @State private var flipped = Date.distantPast
    @State private var presses = 0

    private static let settled = 3.0
    private static let cycle = 3.4
    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    private let faint = Color(hex: 0x6F6C67)

    var body: some View {
        let lights = state(at: f.now)
        VStack(spacing: 24) {
            panel(lights)
            Text("Tap Lights for a warmer evening")
                .font(cssFont(13))
                .foregroundStyle(faint)
                .multilineTextAlignment(.center)
            Spacer(minLength: 0)
        }
        .foregroundStyle(ink)
        .padding(.horizontal, 20)
        .padding(.top, 32)
        .padding(f.insets)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(
            RadialGradient(colors: [Color(hex: 0x111113), Color(hex: 0x070708)],
                           center: UnitPoint(x: 0.5, y: 0.42), startRadius: 0, endRadius: 320)
        )
        .onChange(of: f.replays) { press() }
        .sensoryFeedback(.selection, trigger: presses)
    }

    private func panel(_ lights: (on: Bool, t: Double)) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Home")
                .font(Theme.Fonts.display(32))
                .tracking(-0.035 * 32)
                .padding(.bottom, 28)
            Text("Evening lights")
                .font(cssFont(13))
                .foregroundStyle(faint)
                .padding(.bottom, 10)
            VStack(spacing: 0) {
                Button(action: press) {
                    row(label: "Lights", note: "Living room", on: lights.on, t: lights.t)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Lights")
                .accessibilityValue(lights.on ? "On" : "Off")
                .accessibilityAddTraits(.isToggle)
                row(label: "Porch lights", note: "Off until sunset", on: false, t: Self.settled)
                    .overlay(alignment: .top) {
                        Hairline(color: Color(hex: 0xF3F1EC, opacity: 0.06))
                            .padding(.leading, 52)
                            .padding(.trailing, 16)
                    }
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("Porch lights, off until sunset")
                    .accessibilityValue("Off, unavailable")
            }
            .padding(.vertical, 4)
            .background(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .fill(Color(hex: 0x121214))
                    .shadow(color: .black.opacity(0.7), radius: 30, y: 28)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .strokeBorder(Color(hex: 0xF3F1EC, opacity: 0.04))
            )
        }
        .frame(maxWidth: 440)
    }

    /// One settings row: the bulb, the label and note, and the switch (80 by 44, nudged 4 points into the margin).
    private func row(label: String, note: String, on: Bool, t: Double) -> some View {
        HStack(spacing: 12) {
            Image(systemName: "lightbulb")
                .font(.system(size: 17, weight: .light))
                .foregroundStyle(dim)
                .frame(width: 22, height: 22)
            VStack(alignment: .leading, spacing: 3) {
                Text(label).font(cssFont(15, 540))
                Text(note).font(cssFont(13)).foregroundStyle(dim)
            }
            Spacer(minLength: 0)
            EffectLayer(f: DemoFrame(effect: f.effect, t: Float(t), k: f.k), extra: ["on": on ? 1 : 0])
                .frame(width: 80, height: 44)
                .padding(.trailing, -4)
        }
        .padding(14)
        .frame(minHeight: 80)
        .contentShape(Rectangle())
    }

    /// The Lights switch at `now`: whether it is on and the shader time since it last flipped.
    private func state(at now: Date) -> (on: Bool, t: Double) {
        if Showcase.frozen != nil { return (f.k.f("on") > 0.5, Double(f.t)) }
        if reduceMotion { return (used ? on : true, Self.settled) }
        if !f.live { return Self.attract(Double(f.t)) }
        if used { return (on, min(max(now.timeIntervalSince(flipped), 0), Self.settled)) }
        return Self.attract(now.timeIntervalSince(opened))
    }

    /// demo.js on load: Lights animates on at once, then the sweep flips it every 3.4 s.
    private static func attract(_ clock: Double) -> (on: Bool, t: Double) {
        let c = max(clock, 0)
        let n = Int((c / cycle).rounded(.down))
        return (n % 2 == 0, min(c - Double(n) * cycle, settled))
    }

    /// A real tap (or Replay): flip from what is showing now and restart the clock. Ends the attract flips.
    private func press() {
        let now = Date()
        let current = state(at: now)
        used = true
        on = !current.on
        flipped = now
        presses += 1
    }
}

// MARK: - Mercury

/// One stretch of the upload: from `at` seconds the spring runs from `from` to `to`.
private struct MercuryStep {
    let at: Double
    let from: Double
    let to: Double
    var stall = false
}

/// What the card shows at one moment: the shader time, the spring's ends and the status line.
private struct MercuryShot {
    var t: Double
    var from: Double
    var to: Double
    var label: String
    var finished = false
    var paused = false
}

/// The upload's state on the detail page, as demo.js keeps it.
private enum MercuryRun {
    /// The demo.js loop from when the page opened: upload for 9 s, complete, begin again 3.2 s later.
    case attract
    /// Uploading: `offset` seconds in at `start`.
    case running(start: Date, offset: Double)
    /// Paused by the user `heldAt` seconds in, with the fill at `value`.
    case paused(heldAt: Double, value: Double)
    /// Resumed at `at`: 0.8 s from the held fill to the segment's target, then the timeline from heldAt on.
    case resuming(at: Date, heldAt: Double, from: Double, to: Double)
}

/// Mercury: a real upload card (effects/mercury/web/demo.js). The UPLOAD timeline drives the liquid track; Pause
/// holds it, Resume carries on from the held fill, Replay begins again. Until the first interaction the upload
/// restarts 3.2 s after it completes.
struct MercuryDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    @State private var run: MercuryRun = .attract

    private static let upload: [MercuryStep] = [
        MercuryStep(at: 0, from: 0, to: 0.18),
        MercuryStep(at: 1, from: 0.18, to: 0.46),
        MercuryStep(at: 2, from: 0.46, to: 0.61),
        MercuryStep(at: 3.3, from: 0.61, to: 0.61, stall: true),
        MercuryStep(at: 5.5, from: 0.61, to: 0.86),
        MercuryStep(at: 6.5, from: 0.86, to: 1),
    ]
    /// The upload ends at 9 s; the attract loop begins again 3.2 s after that.
    private static let length = 9.0
    private static let loop = 12.2
    private static let complete = MercuryShot(t: 2.5, from: 1, to: 1, label: "Upload complete", finished: true)

    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    private let faint = Color(hex: 0x6F6C67)

    var body: some View {
        let s = shot(run, at: f.now)
        let percent = Int((position(s) * 100).rounded())
        VStack(spacing: 0) {
            Spacer(minLength: 0)
            card(s, percent: percent)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 24)
        .padding(f.insets)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(hex: 0x070708))
        .contentShape(Rectangle())
        .simultaneousGesture(TapGesture().onEnded { stopAttract() }, including: f.live ? .all : .none)
        .onChange(of: f.replays) { begin() }
    }

    private func card(_ s: MercuryShot, percent: Int) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 8) {
                MercuryMark()
                    .stroke(ink, style: StrokeStyle(lineWidth: 1.2, lineJoin: .round))
                    .frame(width: 20, height: 20)
                Text("Fieldwork").font(cssFont(14, 560)).tracking(-0.02 * 14)
            }
            Text("Send something good.")
                .font(Theme.Fonts.display(29))
                .tracking(-0.04 * 29)
                .padding(.top, 30)
            Text("Your next idea, safely on its way.")
                .font(cssFont(13))
                .foregroundStyle(dim)
                .padding(.top, 10)
            file
            track(s, percent: percent)
            HStack(spacing: 10) {
                Text(s.label)
                Spacer(minLength: 0)
                Text(verbatim: "\(percent)%").foregroundStyle(ink).frame(minWidth: 36, alignment: .trailing)
            }
            .font(cssFont(12))
            .foregroundStyle(dim)
            .padding(.top, -7)
            controls(s)
        }
        .foregroundStyle(ink)
        .padding(EdgeInsets(top: 26, leading: 24, bottom: 20, trailing: 24))
        .frame(maxWidth: 448)
        .background(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(Color(hex: 0x121214))
                .shadow(color: .black.opacity(0.33), radius: 36, y: 28)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .strokeBorder(Color.white.opacity(0.04))
        )
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Fieldwork file upload")
    }

    private var file: some View {
        HStack(spacing: 12) {
            MercuryFile()
                .stroke(dim, lineWidth: 1.2)
                .frame(width: 38, height: 44)
            VStack(alignment: .leading, spacing: 4) {
                Text("Orchard House.fig").font(cssFont(13, 540)).tracking(-0.13)
                Text("Design file \u{00B7} 24.8 MB").font(cssFont(11)).foregroundStyle(faint)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.top, 22)
        .overlay(alignment: .top) { Hairline(color: Color.white.opacity(0.043)) }
        .padding(.top, 30)
    }

    /// The liquid track: 84 points tall, 14 points wider than the card's padding on each side.
    private func track(_ s: MercuryShot, percent: Int) -> some View {
        EffectLayer(f: DemoFrame(effect: f.effect, t: Float(s.t), k: f.k),
                    extra: ["progress": Float(s.to), "fromProgress": Float(s.from)])
            .frame(height: 84)
            .padding(.horizontal, -14)
            .padding(.top, 2)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("File upload")
            .accessibilityValue("\(percent) percent")
    }

    private func controls(_ s: MercuryShot) -> some View {
        let title = s.finished ? "Uploaded" : s.paused ? "Resume upload" : "Pause upload"
        return HStack(spacing: 16) {
            Button(action: togglePause) {
                Text(title)
                    .font(cssFont(12, 530))
                    .foregroundStyle(ink)
                    .padding(.vertical, 10)
                    .padding(.horizontal, 13)
                    .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(Color(hex: 0x222226)))
            }
            .buttonStyle(PressStyle(scale: 0.97))
            .disabled(s.finished || Showcase.frozen != nil)
            Spacer(minLength: 0)
            Button(action: begin) {
                Text("Replay upload")
                    .font(cssFont(12, 450))
                    .foregroundStyle(dim)
                    .padding(.vertical, 10)
                    .padding(.leading, 13)
            }
            .buttonStyle(PressStyle(scale: 0.97))
        }
        .padding(.top, 28)
    }

    // MARK: Timeline

    private static func segment(_ e: Double) -> MercuryStep {
        var s = upload[0]
        for step in upload where e >= step.at { s = step }
        return s
    }

    /// The upload `e` seconds after it began.
    private static func shot(elapsed e: Double) -> MercuryShot {
        if e >= length { return complete }
        let s = segment(e)
        return MercuryShot(t: e - s.at, from: s.from, to: s.to,
                           label: s.stall ? "Connection paused. Retrying\u{2026}" : "Uploading")
    }

    /// The attract loop at `clock` seconds: upload, complete, begin again.
    private static func attract(_ clock: Double) -> MercuryShot {
        shot(elapsed: wrap(max(clock, 0), loop))
    }

    private func shot(_ r: MercuryRun, at now: Date) -> MercuryShot {
        if Showcase.frozen != nil {
            let t = Double(f.t)
            let from = Double(f.k.f("fromProgress")), to = Double(f.k.f("progress"))
            return MercuryShot(t: t, from: from, to: to, label: to >= 1 && t >= 2.5 ? "Upload complete" : "Uploading")
        }
        if reduceMotion { return Self.complete }
        if !f.live { return Self.attract(Double(f.t)) }
        switch r {
        case .attract:
            return Self.attract(now.timeIntervalSince(opened))
        case .running(let start, let offset):
            return Self.shot(elapsed: offset + now.timeIntervalSince(start))
        case .paused(_, let value):
            return MercuryShot(t: 0, from: value, to: value, label: "Paused by you", paused: true)
        case .resuming(let at, let heldAt, let from, let to):
            let tau = max(0, now.timeIntervalSince(at))
            if tau < 0.8 { return MercuryShot(t: tau, from: from, to: to, label: "Uploading") }
            return Self.shot(elapsed: heldAt + tau)
        }
    }

    /// Seconds into the upload, for a pause.
    private func elapsed(_ r: MercuryRun, at now: Date) -> Double {
        switch r {
        case .attract: return wrap(max(now.timeIntervalSince(opened), 0), Self.loop)
        case .running(let start, let offset): return offset + now.timeIntervalSince(start)
        case .paused(let heldAt, _): return heldAt
        case .resuming(let at, let heldAt, _, _): return heldAt + max(0, now.timeIntervalSince(at))
        }
    }

    /// demo.js position(): the fill the progress spring shows (critically damped, stiffness 110 / weight).
    private func position(_ s: MercuryShot) -> Double {
        let weight = min(max(Double(f.k.f("weight")), 0.5), 3)
        let w = (110 / weight).squareRoot()
        let tau = min(max(s.t, 0), 2.5)
        let e = 1 - (1 + w * tau) * exp(-w * tau)
        return min(max(s.from + (s.to - s.from) * e, 0), 1)
    }

    /// The attract loop as a plain run at `now`, so the upload in progress carries on without restarting.
    private func settledRun(at now: Date) -> MercuryRun {
        if case .attract = run { return .running(start: now.addingTimeInterval(-elapsed(run, at: now)), offset: 0) }
        return run
    }

    private func stopAttract() {
        guard f.live, Showcase.frozen == nil else { return }
        run = settledRun(at: Date())
    }

    private func begin() {
        run = .running(start: Date(), offset: 0)
    }

    private func togglePause() {
        let now = Date()
        let r = settledRun(at: now)
        let current = shot(r, at: now)
        if reduceMotion || Showcase.frozen != nil || current.finished {
            run = r
            return
        }
        if case .paused(let heldAt, let value) = r {
            run = .resuming(at: now, heldAt: heldAt, from: value, to: Self.segment(heldAt).to)
        } else {
            run = .paused(heldAt: elapsed(r, at: now), value: position(current))
        }
    }
}

/// Fieldwork's mark: a peak over a base (viewBox 24).
private struct MercuryMark: Shape {
    func path(in rect: CGRect) -> Path {
        let s = rect.width / 24
        var path = Path()
        path.move(to: CGPoint(x: rect.minX + 5 * s, y: rect.minY + 17 * s))
        path.addLine(to: CGPoint(x: rect.minX + 12 * s, y: rect.minY + 4 * s))
        path.addLine(to: CGPoint(x: rect.minX + 19 * s, y: rect.minY + 17 * s))
        path.closeSubpath()
        path.move(to: CGPoint(x: rect.minX + 8 * s, y: rect.minY + 17 * s))
        path.addLine(to: CGPoint(x: rect.minX + 8 * s, y: rect.minY + 20 * s))
        path.addLine(to: CGPoint(x: rect.minX + 16 * s, y: rect.minY + 20 * s))
        path.addLine(to: CGPoint(x: rect.minX + 16 * s, y: rect.minY + 17 * s))
        return path
    }
}

/// A document with a folded corner and three lines of text (viewBox 40 by 46).
private struct MercuryFile: Shape {
    func path(in rect: CGRect) -> Path {
        let sx = rect.width / 40
        let sy = rect.height / 46
        let points: [[(CGFloat, CGFloat)]] = [
            [(9, 3), (24, 3), (32, 11), (32, 42), (9, 42), (9, 3)],
            [(24, 3), (24, 12), (32, 12)],
            [(15, 23), (26, 23)],
            [(15, 28), (26, 28)],
            [(15, 33), (22, 33)],
        ]
        var path = Path()
        for line in points {
            for (i, p) in line.enumerated() {
                let point = CGPoint(x: rect.minX + p.0 * sx, y: rect.minY + p.1 * sy)
                if i == 0 { path.move(to: point) } else { path.addLine(to: point) }
            }
        }
        return path
    }
}

// MARK: - Embers

/// The heart and the burst at one moment: saved or not, how far the heart's fill has faded in, and the shader time.
private struct EmbersPose {
    var selected: Bool
    var mix: Double
    var t: Double
}

/// Embers: a favourite button over a product card (effects/embers/web/demo.js). The embers rise from the heart's
/// centre, measured in the card. Tapping the heart toggles it and fires; Replay fires it saved. Until the first
/// interaction the demo saves it, waits for the cloud to clear, un-saves it and repeats.
struct EmbersDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var opened = Date()
    @State private var interacted = false
    @State private var selected = false
    /// When the heart last changed, for its 180 ms fill.
    @State private var shownAt = Date.distantPast
    /// When the last burst began; nil before the first one (the shader then draws t = 0).
    @State private var firedAt: Date?
    @State private var presses = 0

    /// The card's image well and the heart in its lower right corner (right 18, bottom 18, 46 across).
    private static let imageHeight: CGFloat = 300
    private static let heartSize: CGFloat = 46
    private static let heartInset: CGFloat = 18
    /// The first attract fire, 0.4 s after the page opens.
    private static let lead = 0.4

    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    private let faint = Color(hex: 0x6F6C67)

    /// demo.js finishTime: the longest ember life plus half a second.
    private var finish: Double { min(max(Double(f.k.f("life")), 0.6), 4) + 0.5 }
    /// One attract round: fire, hold saved until finish + 1 s, then un-saved for 1.4 s.
    private var cycle: Double { finish + 2.4 }

    var body: some View {
        let p = pose(at: f.now)
        VStack(spacing: 0) {
            Spacer(minLength: 0)
            VStack(spacing: 0) {
                caption
                card(p)
                footer(p)
            }
            .frame(maxWidth: 404)
            Spacer(minLength: 0)
        }
        .foregroundStyle(ink)
        .padding(.horizontal, 20)
        .padding(.vertical, 28)
        .padding(f.insets)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(hex: 0x070708))
        .contentShape(Rectangle())
        .simultaneousGesture(TapGesture().onEnded { _ = stopAttract(at: Date()) }, including: f.live ? .all : .none)
        .onChange(of: f.replays) { replay() }
        .sensoryFeedback(.selection, trigger: presses)
    }

    private var caption: some View {
        HStack {
            Text("Ordinary objects").font(cssFont(13, 500)).tracking(-0.13)
            Spacer(minLength: 0)
            Text("Made to stay.").font(cssFont(11, 450)).foregroundStyle(faint)
        }
        .padding(.bottom, 20)
    }

    private func card(_ p: EmbersPose) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ZStack(alignment: .top) {
                Color(hex: 0x19191C)
                EmbersLamp()
                    .frame(width: CGFloat(260 * 320) / 280, height: 260)
                    .padding(.top, 22)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("A brushed aluminium table lamp")
            }
            .frame(height: Self.imageHeight)
            .frame(maxWidth: .infinity)
            .clipped()
            info
        }
        .background(Color(hex: 0x121214))
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .strokeBorder(Color.white.opacity(0.043))
        )
        // The embers cover the whole card, above the content and under the heart, as the web canvas does.
        .overlay {
            GeometryReader { geo in
                EffectLayer(f: DemoFrame(effect: f.effect, t: Float(p.t), k: f.k), extra: Self.source(in: geo.size))
            }
            .allowsHitTesting(false)
        }
        .overlay(alignment: .topTrailing) {
            heart(p)
                .padding(.top, Self.imageHeight - Self.heartInset - Self.heartSize)
                .padding(.trailing, Self.heartInset)
        }
    }

    /// The heart's centre in the card's 0...1 coordinates, y up: where the embers rise from.
    private static func source(in size: CGSize) -> [String: Float] {
        guard size.width > 0, size.height > 0 else { return [:] }
        let cx = size.width - heartInset - heartSize / 2
        let cy = imageHeight - heartInset - heartSize / 2
        return ["px": Float(cx / size.width), "py": Float(1 - cy / size.height)]
    }

    private var info: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text("Arc table light").font(Theme.Fonts.display(27)).tracking(-0.04 * 27)
                Spacer(minLength: 0)
                Text("$168").font(cssFont(14, 450))
            }
            Text("Brushed aluminium \u{00B7} Warm white")
                .font(cssFont(12))
                .foregroundStyle(dim)
                .padding(.top, 8)
            Text("A softer light for the end of the day.\nDesigned for the little corners you call home.")
                .font(cssFont(12))
                .lineSpacing(5)
                .foregroundStyle(faint)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, 18)
                .overlay(alignment: .top) { Hairline(color: Color.white.opacity(0.04)) }
                .padding(.top, 22)
        }
        .padding(EdgeInsets(top: 24, leading: 24, bottom: 26, trailing: 24))
    }

    private func heart(_ p: EmbersPose) -> some View {
        Button(action: tapHeart) {
            ZStack {
                Circle().fill(Color(hex: 0x070708, opacity: 0.72))
                Image(systemName: "heart")
                    .font(.system(size: 19, weight: .regular))
                    .foregroundStyle(ink)
                    .opacity(1 - p.mix)
                Image(systemName: "heart.fill")
                    .font(.system(size: 19, weight: .regular))
                    .foregroundStyle(f.accent)
                    .opacity(p.mix)
            }
            .frame(width: Self.heartSize, height: Self.heartSize)
        }
        .buttonStyle(PressStyle(scale: 0.94))
        .accessibilityLabel("Save to favourites")
        .accessibilityValue(p.selected ? "Saved" : "Not saved")
    }

    private func footer(_ p: EmbersPose) -> some View {
        HStack(spacing: 16) {
            Text(p.selected ? "Saved to your favourites." : "Keep the things you love.")
                .font(cssFont(12))
                .foregroundStyle(dim)
            Spacer(minLength: 0)
            Button(action: replay) {
                Text("Replay")
                    .font(cssFont(12))
                    .foregroundStyle(dim)
                    .padding(.vertical, 8)
                    .padding(.leading, 12)
            }
            .buttonStyle(PressStyle(scale: 0.97))
        }
        .padding(.top, 18)
        .padding(.horizontal, 4)
    }

    // MARK: State

    private func pose(at now: Date) -> EmbersPose {
        if Showcase.frozen != nil {
            let t = Double(f.t)
            return EmbersPose(selected: t > 0, mix: t > 0 ? 1 : 0, t: t)
        }
        if reduceMotion {
            let s = interacted ? selected : true
            return EmbersPose(selected: s, mix: s ? 1 : 0, t: finish)
        }
        if !f.live { return attract(Double(f.t)) }
        if !interacted { return attract(now.timeIntervalSince(opened)) }
        let t = firedAt.map { min(max(now.timeIntervalSince($0), 0), finish) } ?? 0
        let m = Self.fade(now.timeIntervalSince(shownAt))
        return EmbersPose(selected: selected, mix: selected ? m : 1 - m, t: t)
    }

    /// demo.js attract: un-saved at t = 0, then from 0.4 s fire saved, un-save at finish + 1 s, fire again 1.4 s on.
    private func attract(_ clock: Double) -> EmbersPose {
        if clock < Self.lead { return EmbersPose(selected: false, mix: 0, t: 0) }
        let u = wrap(clock - Self.lead, cycle)
        let held = finish + 1
        if u < held { return EmbersPose(selected: true, mix: Self.fade(u), t: min(u, finish)) }
        return EmbersPose(selected: false, mix: 1 - Self.fade(u - held), t: finish)
    }

    /// The heart's 180 ms fill, eased.
    private static func fade(_ seconds: Double) -> Double {
        let u = min(max(seconds / 0.18, 0), 1)
        return u * u * (3 - 2 * u)
    }

    /// Ends the attract loop, keeping what it shows (the burst in flight carries on). Returns whether the heart is
    /// saved now.
    private func stopAttract(at now: Date) -> Bool {
        guard f.live, Showcase.frozen == nil else { return selected }
        if interacted { return selected }
        interacted = true
        if reduceMotion {
            selected = true
            return true
        }
        let c = now.timeIntervalSince(opened)
        guard c >= Self.lead else {
            selected = false
            firedAt = nil
            shownAt = .distantPast
            return false
        }
        let u = wrap(c - Self.lead, cycle)
        let fired = now.addingTimeInterval(-u)
        let saved = u < finish + 1
        firedAt = fired
        selected = saved
        shownAt = saved ? fired : fired.addingTimeInterval(finish + 1)
        return saved
    }

    private func fire(_ value: Bool, at now: Date) {
        selected = value
        shownAt = now
        firedAt = now
        presses += 1
    }

    private func tapHeart() {
        let now = Date()
        let saved = stopAttract(at: now)
        fire(!saved, at: now)
    }

    private func replay() {
        let now = Date()
        _ = stopAttract(at: now)
        fire(true, at: now)
    }
}

/// The product photo: a brushed aluminium table lamp, drawn from the demo's SVG (viewBox 320 by 280).
private struct EmbersLamp: View {
    var body: some View {
        Canvas { context, size in
            context.scaleBy(x: size.width / 320, y: size.height / 280)
            let metal = Gradient(stops: [
                .init(color: Color(hex: 0x373738), location: 0),
                .init(color: Color(hex: 0x999995), location: 0.25),
                .init(color: Color(hex: 0xC9C7BF), location: 0.38),
                .init(color: Color(hex: 0x73736F), location: 0.59),
                .init(color: Color(hex: 0x323334), location: 1),
            ])
            let stem = Gradient(stops: [
                .init(color: Color(hex: 0x414142), location: 0),
                .init(color: Color(hex: 0xB9B8B2), location: 0.3),
                .init(color: Color(hex: 0x797A76), location: 0.6),
                .init(color: Color(hex: 0x333435), location: 1),
            ])
            let metalShading = GraphicsContext.Shading.linearGradient(
                metal, startPoint: CGPoint(x: 90, y: 0), endPoint: CGPoint(x: 230, y: 0))

            // The shadow on the table.
            Self.radial(&context, cx: 164, cy: 253, rx: 103, ry: 17,
                        Gradient(colors: [Color.black.opacity(0.7), Color.black.opacity(0)]))
            // The stem.
            context.fill(Path(CGRect(x: 153, y: 107, width: 14, height: 130)),
                         with: .linearGradient(stem, startPoint: CGPoint(x: 151, y: 0), endPoint: CGPoint(x: 169, y: 0)))
            // The base: its rim, then its top.
            var base = Path()
            base.move(to: CGPoint(x: 106, y: 236))
            base.addQuadCurve(to: CGPoint(x: 214, y: 236), control: CGPoint(x: 160, y: 214))
            base.addLine(to: CGPoint(x: 214, y: 244))
            base.addQuadCurve(to: CGPoint(x: 106, y: 244), control: CGPoint(x: 160, y: 265))
            base.closeSubpath()
            context.fill(base, with: metalShading)
            Self.radial(&context, cx: 160, cy: 236, rx: 54, ry: 12,
                        Gradient(colors: [Color(hex: 0xA6A59E), Color(hex: 0x393A3B)]))
            // The shade, its dark underside and the lit rim.
            var shade = Path()
            shade.move(to: CGPoint(x: 77, y: 112))
            shade.addQuadCurve(to: CGPoint(x: 160, y: 37), control: CGPoint(x: 84, y: 37))
            shade.addQuadCurve(to: CGPoint(x: 243, y: 112), control: CGPoint(x: 236, y: 37))
            shade.closeSubpath()
            context.fill(shade, with: metalShading)
            context.fill(Path(ellipseIn: CGRect(x: 77, y: 103, width: 166, height: 18)), with: .color(Color(hex: 0x313234)))
            context.fill(Path(ellipseIn: CGRect(x: 86, y: 107, width: 148, height: 10)), with: .color(Color(hex: 0xBCB9AF)))
            // A soft highlight along the shade.
            var glint = Path()
            glint.move(to: CGPoint(x: 88, y: 91))
            glint.addQuadCurve(to: CGPoint(x: 146, y: 41), control: CGPoint(x: 101, y: 43))
            context.stroke(glint, with: .color(Color(hex: 0xD9D6CC, opacity: 0.26)), lineWidth: 1.2)
        }
    }

    /// An SVG radialGradient on an ellipse: centred, reaching the ellipse's edge.
    private static func radial(_ context: inout GraphicsContext, cx: CGFloat, cy: CGFloat, rx: CGFloat, ry: CGFloat,
                               _ gradient: Gradient) {
        var g = context
        g.translateBy(x: cx, y: cy)
        g.scaleBy(x: rx, y: ry)
        g.fill(Path(ellipseIn: CGRect(x: -1, y: -1, width: 2, height: 2)),
               with: .radialGradient(gradient, center: .zero, startRadius: 0, endRadius: 1))
    }
}
