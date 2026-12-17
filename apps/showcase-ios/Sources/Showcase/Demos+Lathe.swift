import SwiftUI

/// Lathe: the output level of a studio monitor, set with a machined aluminium knob (effects/lathe/web/demo.js).
/// One detent is one decibel, -60 to 0 dB. Drag turns it about its centre; on release the shader's detent spring
/// settles it from where it was (fromAngle) into the nearest detent (angle), t seconds after the hand-off. The web
/// demo also coasts a flick down under friction; this one settles straight away. Cards turn it on a loop.
/// Knobs can change while it runs: a new detent count keeps the level it is on, as the web demo's knob event does.
struct LatheDemo: View {
    let f: DemoFrame
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var dragging = false
    @State private var raw = 0.0
    @State private var previous = 0.0
    @State private var from = 0.0
    @State private var target = 0.0
    @State private var released: Date?

    private static let steps = 60
    private static let start = 42
    private static let settled = 3.0
    /// Detent targets a card cycles through, in detents from -18 dB.
    private static let tour = [0, -9, 6, -3]

    private var detents: Int { min(max(Int((Double(f.k.f("detents")) + 0.5).rounded(.down)), 4), 48) }
    private var step: Double { 2 * .pi / Double(detents) }
    private var lo: Double { -Double(Self.start) * step }
    private var hi: Double { Double(Self.steps - Self.start) * step }
    private var diameter: CGFloat { CGFloat(min(max(f.k.f("diameter"), 48), 240)) }
    private var stiffness: Double { 420 / min(max(Double(f.k.f("weight")), 0.5), 3) }
    private var zeta: Double { min(max(Double(f.k.f("dampingRatio")), 0.3), 1.2) }

    /// This frame's shader time, settled angle and starting angle, and the angle the readout shows.
    private var pose: (t: Float, angle: Double, from: Double, shown: Double) {
        if let frozen = Showcase.frozen {
            let a = Double(f.k.f("angle"))
            return (Float(frozen), a, Double(f.k.f("fromAngle")), a)
        }
        if !f.live {
            let cycle = 3.2
            let n = Int((Double(f.t) / cycle).rounded(.down))
            let a = Double(Self.tour[n % Self.tour.count]) * step
            let b = Double(Self.tour[(n + Self.tour.count - 1) % Self.tour.count]) * step
            let e = reduceMotion ? Self.settled : Double(f.t) - Double(n) * cycle
            return (Float(e), a, reduceMotion ? a : b, a)
        }
        if dragging { return (Float(Self.settled), raw, raw, raw) }
        guard let released, !reduceMotion else { return (Float(Self.settled), target, target, target) }
        let e = min(f.now.timeIntervalSince(released), Self.settled)
        return (Float(e), target, from, target)
    }

    var body: some View {
        let current = pose
        let level = min(max(Self.start + Int((current.shown / step).rounded()), 0), Self.steps)
        let box = (diameter * 1.6).rounded()
        VStack(spacing: 22) {
            Spacer(minLength: 0)
            VStack(spacing: 0) {
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 1) {
                        Text("Output").font(cssFont(13)).foregroundStyle(Color(hex: 0x6F6C67))
                        Text("Studio monitors").font(cssFont(17, 560)).tracking(-0.25)
                    }
                    Spacer()
                    HStack(spacing: 7) {
                        LiveDot(color: Color(hex: 0xFF7A3D))
                        Text("Playing").font(cssFont(12.5, 520)).foregroundStyle(Color(hex: 0xFF7A3D))
                    }
                    .padding(.vertical, 3)
                    .padding(.leading, 9)
                    .padding(.trailing, 10)
                    .background(Capsule().fill(Color(hex: 0xFF7A3D, opacity: 0.13)))
                    .padding(.top, 3)
                }
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text(level == Self.steps ? "0" : "\u{2212}\(Self.steps - level)")
                        .font(cssFont(60, 300))
                        .tracking(-0.045 * 60)
                        .fixedSize()
                        .frame(width: 1.7 * 60, alignment: .trailing)
                    Text("dB").font(cssFont(17, 450)).foregroundStyle(Color(hex: 0xA6A29B))
                }
                .padding(.top, 18)
                .padding(.bottom, 4)
                ZStack {
                    ring(level: level, box: box)
                    EffectLayer(f: DemoFrame(effect: f.effect, t: current.t, k: f.k),
                                extra: ["angle": Float(current.angle), "fromAngle": Float(current.from)])
                        .frame(width: box, height: box)
                        .contentShape(Circle().inset(by: (box - diameter) / 2 - 10))
                        .gesture(turn(box: box), including: f.live ? .all : .none)
                }
                .frame(width: box, height: box)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Output level")
                .accessibilityValue("\(level - Self.steps) dB")
            }
            .padding(EdgeInsets(top: 22, leading: 24, bottom: 26, trailing: 24))
            .frame(maxWidth: 380)
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color(hex: 0x121214)))
            .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Color.white.opacity(0.045)))
            Text("Drag to turn it").font(cssFont(13)).foregroundStyle(Color(hex: 0x6F6C67))
            Spacer(minLength: 0)
        }
        .foregroundStyle(Color(hex: 0xF3F1EC))
        .padding(.horizontal, 20)
        .padding(f.insets)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(DemoRoom(center: UnitPoint(x: 0.5, y: 0.42)))
        .sensoryFeedback(.selection, trigger: f.live ? level : 0)
        .onChange(of: detents) { old, new in keepLevel(from: old, to: new) }
    }

    /// New detent spacing: stay on the same level and come to rest there (demo.js's isomer:knobs handler).
    private func keepLevel(from old: Int, to new: Int) {
        let was = 2 * .pi / Double(old), now = 2 * .pi / Double(new)
        let on = ((dragging ? raw : target) / was).rounded()
        target = on * now
        from = target
        raw = target
        if !dragging { released = nil }
    }

    /// The level ring: a 270 degree track from -60 at lower left to 0 at lower right, lit up to the level.
    private func ring(level: Int, box: CGFloat) -> some View {
        let r = diameter / 2 + max(12, diameter * 0.13)
        let accent = Color(hex: 0xFF7A3D)
        return ZStack {
            Circle()
                .trim(from: 0, to: 0.75)
                .stroke(Color.white.opacity(0.08), style: StrokeStyle(lineWidth: 3, lineCap: .round))
            Circle()
                .trim(from: 0, to: max(0.001, 0.75 * Double(level) / Double(Self.steps)))
                .stroke(accent, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                .shadow(color: accent.opacity(0.55), radius: 5)
        }
        .frame(width: 2 * r, height: 2 * r)
        .rotationEffect(.degrees(135))
        .overlay {
            ZStack {
                label("\u{2212}60", degrees: -135, r: r)
                label("0", degrees: 135, r: r)
            }
        }
        .frame(width: box, height: box)
    }

    private func label(_ text: String, degrees: Double, r: CGFloat) -> some View {
        let a = degrees * .pi / 180
        return Text(text)
            .font(cssFont(12))
            .foregroundStyle(Color(hex: 0x6F6C67))
            .offset(x: CGFloat(sin(a)) * (r + 4), y: -CGFloat(cos(a)) * (r + 4) + 16)
    }

    /// Circular drag about the knob's centre. Near the centre the angle means nothing, so it is ignored there.
    private func turn(box: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 0, coordinateSpace: .local)
            .onChanged { value in
                let dx = Double(value.location.x - box / 2), dy = Double(value.location.y - box / 2)
                let theta = atan2(dx, -dy)
                if !dragging {
                    // Catch the knob wherever it is, mid-settle included.
                    raw = shownNow()
                    dragging = true
                } else if (dx * dx + dy * dy).squareRoot() > Double(diameter) * 0.08 {
                    var delta = theta - previous
                    delta -= 2 * .pi * (delta / (2 * .pi)).rounded()
                    raw = min(max(raw + delta, lo), hi)
                }
                previous = theta
            }
            .onEnded { _ in
                dragging = false
                from = raw
                target = min(max((raw / step).rounded() * step, lo), hi)
                released = Date()
            }
    }

    private func shownNow() -> Double {
        guard let released else { return target }
        let e = Date().timeIntervalSince(released)
        return from + (target - from) * NewtonPress.unit(e, stiffness, zeta)
    }
}
