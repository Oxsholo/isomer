import SwiftUI

/// The detail view's live state: the effect clock, the finger, the tilt, Bearing's rows, Newton's press and Local
/// Sky's hour. Gesture handlers change the observed state; the per-frame springs are integrator scratch and are
/// ignored by observation, so drawing a frame never invalidates a view.
@MainActor
@Observable
final class LiveModel {
    let effect: CatalogEffect
    let rig: InputRig?
    /// The effect clock starts here. A handoff starts it `t0` seconds ago; replay restarts it.
    var start: Date
    /// The finger on the stage, 0...1 with y up like the shader's uv. nil when nothing touches.
    var finger: SIMD2<Float>?
    var rowsOn = [true, false, true]
    var rowStarts: [Date?] = [nil, nil, nil]
    var press: Press = .idle
    var pressPoint: SIMD2<Float> = [0.5, 0.2]
    var openUntil: Date?
    /// Bumped on every touch, so a paused timeline (reduced motion, a frozen clock) still redraws.
    var revision = 0
    /// Bumped on every replay; demos with their own one-shot state (Filament, Mercury, Embers, Chalk) watch it.
    var replays = 0
    /// Set by the first finger on the stage; it ends a rig's attract motion.
    var touched = false
    /// A demo's pause (Orb's Stop listening): the clock and the drift hold while set, and carry on from there.
    var holdSince: Date?

    enum Press {
        case idle
        case holding(since: Date, tStart: Double)
        case releasing(since: Date, tFrozen: Double)
    }

    @ObservationIgnored private var follow: SIMD2<Double>?
    @ObservationIgnored private var velocity = SIMD2<Double>(0, 0)
    @ObservationIgnored private var lastFrame: Date?
    @ObservationIgnored private var hourShown: Double?
    @ObservationIgnored private var hourVelocity = 0.0
    /// Local Sky: the hour the scrubber is at, moved on by `drift` (hours a minute) as the web page moves its slider;
    /// and the knob value it was last read from, so a new pick (or a preset) takes over.
    @ObservationIgnored private var hourTarget: Double?
    @ObservationIgnored private var hourKnob: Double?
    /// Seconds spent paused before `holdSince`.
    @ObservationIgnored private var heldSeconds = 0.0
    /// When the model was made: a drift that resumes after a touch (Orb, Silk) runs on this, so a replay or a reset
    /// never jumps the light.
    @ObservationIgnored private let born = Date()
    @ObservationIgnored private var motionOn = false
    @ObservationIgnored private var autoRelease: Task<Void, Never>?
    /// When the rig's target last moved, and where it was then (for `moveT`).
    @ObservationIgnored private var moved: Date?
    @ObservationIgnored private var sampled: SIMD2<Float>?
    /// Where the finger lifted, for rigs that hold it; and whether a new touch has just landed (a tap is a move).
    @ObservationIgnored private var held: SIMD2<Float>?
    @ObservationIgnored private var landed = false
    /// A trail effect's recorded finger, oldest first, stamped in effect-clock seconds (TrailRig).
    @ObservationIgnored private var strokes: [SIMD3<Float>] = []
    @ObservationIgnored private var lastStroke: (p: SIMD2<Float>, at: Date)?

    init(effect: CatalogEffect, t0: Double) {
        self.effect = effect
        rig = InputRig.of(effect.name)
        start = Date().addingTimeInterval(-max(0, t0))
    }

    var wantsTouch: Bool { rig != nil || effect.name == "newton" || TrailRig.has(effect.name) }

    func appear() {
        if rig?.tilt != nil, !motionOn {
            motionOn = true
            IsomerMotion.shared.retain()
        }
    }

    /// Orb's Stop listening / Listen again: the clock (and the drift) stops, then carries on from where it was.
    func hold(_ on: Bool) {
        let now = Date()
        if on {
            if holdSince == nil { holdSince = now }
        } else if let since = holdSince {
            heldSeconds += now.timeIntervalSince(since)
            holdSince = nil
        }
        revision += 1
    }

    /// The panel's Reset: the clock from zero, nothing held, Local Sky's drift from the knob again.
    func reset() {
        start = Date()
        heldSeconds = 0
        holdSince = nil
        hourTarget = nil
        hourKnob = nil
        revision += 1
    }

    private func paused(at date: Date) -> Double {
        heldSeconds + (holdSince.map { date.timeIntervalSince($0) } ?? 0)
    }

    func disappear() {
        if motionOn {
            motionOn = false
            IsomerMotion.shared.release()
        }
        autoRelease?.cancel()
        finger = nil
    }

    // MARK: Touch

    func touch(_ point: SIMD2<Float>, _ k: KnobReader, size: CGSize = .zero) {
        if TrailRig.has(effect.name) { record(point, size: size) }
        if effect.name == "newton" {
            pressDown(point, k)
        } else {
            if finger == nil { landed = true }
            finger = point
        }
        touched = true
        revision += 1
    }

    func lift() {
        if effect.name == "newton" {
            pressUp()
        } else {
            if rig?.holds == true, let finger { held = finger }
            finger = nil
        }
        revision += 1
    }

    /// The trail recorder's rules (Native/IsomerTrail.swift): a sample only after 16 ms and 2 points, newest 32 kept.
    /// The first touch drops the scripted stroke, as demo.js's stop() empties its buffer.
    private func record(_ point: SIMD2<Float>, size: CGSize) {
        let now = Date()
        if let last = lastStroke {
            let dx = Double(point.x - last.p.x) * Double(size.width)
            let dy = Double(point.y - last.p.y) * Double(size.height)
            let soon = now.timeIntervalSince(last.at) < IsomerTrailRecorder.minSeconds
            let near = dx * dx + dy * dy < IsomerTrailRecorder.minPoints * IsomerTrailRecorder.minPoints
            if soon || near { return }
        }
        let stamp = Float(max(0, now.timeIntervalSince(start)))
        strokes.append(SIMD3<Float>(point.x, point.y, stamp))
        if strokes.count > 32 { strokes.removeFirst(strokes.count - 32) }
        lastStroke = (point, now)
    }

    func toggleRow(_ i: Int) {
        guard rowsOn.indices.contains(i) else { return }
        rowsOn[i].toggle()
        rowStarts[i] = Date()
        revision += 1
    }

    /// Restarts a one-shot: the seal and the coin from zero, the first switch flipped, a press held at the lock.
    func replay(_ k: KnobReader) {
        start = Date()
        replays += 1
        // A demo's own Replay is a real input: it ends a rig's attract motion, as Thunderhead's demo.js does.
        if rig != nil { touched = true }
        switch effect.name {
        case "bearing":
            toggleRow(0)
        case "newton":
            pressDown(pressPoint, k)
            autoRelease?.cancel()
            autoRelease = Task { [weak self] in
                try? await Task.sleep(nanoseconds: 1_700_000_000)
                guard !Task.isCancelled else { return }
                self?.pressUp()
                self?.revision += 1
            }
        default:
            break
        }
        revision += 1
    }

    /// A press during a release picks up where the rings are, so nothing jumps (newton/web/demo.js).
    private func pressDown(_ point: SIMD2<Float>, _ k: KnobReader) {
        if case .holding = press {
            pressPoint = point
            return
        }
        let now = Date()
        let spring = NewtonPress(k)
        var tStart = 0.0
        if case .releasing(let since, let tFrozen) = press {
            let tau = now.timeIntervalSince(since)
            tStart = spring.rise(spring.releasePressure(tau) * NewtonPress.unit(tFrozen, spring.k, spring.z))
        }
        openUntil = nil
        pressPoint = point
        press = .holding(since: now, tStart: tStart)
    }

    private func pressUp() {
        guard case .holding(let since, let tStart) = press else { return }
        let now = Date()
        let held = now.timeIntervalSince(since)
        if held >= NewtonPress.hold { openUntil = now.addingTimeInterval(2.4) }
        press = .releasing(since: now, tFrozen: tStart + held)
    }

    // MARK: Frame

    func frame(at date: Date, values: KnobValues, frozen: Double?, still: Bool, insets: EdgeInsets) -> DemoFrame {
        let pausedFor = paused(at: date)
        let clock = frozen ?? (still ? effect.posterT : max(0, date.timeIntervalSince(start) - pausedFor))
        let driftClock = frozen ?? (still ? effect.posterT : max(0, date.timeIntervalSince(born) - pausedFor))
        var f = DemoFrame(effect: effect, t: Float(clock), k: KnobReader(effect: effect, values: values))
        f.insets = insets
        f.live = true
        f.now = date
        f.replays = replays
        let tilt = IsomerMotion.shared.tilt

        if let rig {
            let target: SIMD2<Float>
            var attracting: Attract?
            if let finger {
                target = rig.finger(finger)
            } else if let held {
                target = rig.finger(held)
            } else if let map = rig.tilt, let tilt {
                target = map(tilt)
            } else if let attract = rig.attract, !still, !touched || attract.resumes {
                // The demo's attract motion until the first touch, on the same follow spring as a finger.
                target = attract.at(attract.resumes ? driftClock : clock)
                attracting = attract
            } else {
                target = rig.rest
            }
            let p = followed(target, at: date, rig: rig, snap: still || frozen != nil || holdSince != nil)
            var inputs = rig.values(p)
            if let name = rig.moveT {
                inputs[name] = Float(movedAgo(target, at: date, clock: clock, attract: attracting,
                                              finger: finger != nil, rest: Double(f.k.f(name)), still: still))
            }
            f.k = f.k.with(inputs)
            f.lean = tilt == nil || finger != nil
        }

        if TrailRig.has(effect.name) {
            if touched && !still && frozen == nil {
                // A clock reset (the panel's Reset) leaves stamps in the future; they are dropped, not drawn later.
                strokes.removeAll { Double($0.z) > clock }
                f.k.trail = strokes
            } else {
                f.k.trail = TrailRig.attract(effect.name, clock: clock, still: still, f.k)
            }
        }
        switch effect.name {
        case "waxseal", "eulercoin":
            let settled = OneShot.settled(effect.name, f.k)
            f.t = Float(frozen ?? (still ? settled : min(clock, settled)))
        case "wetink":
            // A short pause on the blank card, then the pen; the clock stops on the dried frame.
            let settled = OneShot.settled(effect.name, f.k)
            f.t = Float(frozen ?? (still ? settled : min(max(clock - OneShot.inkLead, 0), settled)))
        case "bearing":
            for i in f.rows.indices {
                var rowT = rowStarts[i].map { min(date.timeIntervalSince($0), 3) } ?? 3
                if still { rowT = 3 }
                if let frozen { rowT = i == 0 ? frozen : 3 }
                f.rows[i] = BearingRow(on: rowsOn[i], t: Float(rowT))
            }
        case "newton":
            newton(&f, at: date, frozen: frozen, still: still)
        case "localsky":
            if frozen != nil {
                // Test mode: the shader adds the drift itself, as the parity frames expect.
                f.hour = Double(f.k.f("hour"))
                f.hourTarget = f.hour
            } else {
                // Live: the scrubber moves on at `drift` hours a minute and the sky follows it on the spring, with the
                // shader's own drift off so it is not added twice (localsky/web/demo.js).
                f.hourTarget = drifted(Double(f.k.f("hour")), rate: Double(f.k.f("drift")), at: date, still: still)
                f.hour = hour(f.hourTarget, at: date, snap: still)
                f.k = f.k.with(["hour": Float(f.hour), "drift": 0])
            }
        default:
            break
        }
        lastFrame = date
        return f
    }

    private func newton(_ f: inout DemoFrame, at date: Date, frozen: Double?, still: Bool) {
        let spring = NewtonPress(f.k)
        let at: [String: Float] = ["px": pressPoint.x, "py": pressPoint.y]
        if let frozen {
            // The test-mode frame: a press began `frozen` seconds ago at the knobs' contact point.
            f.t = Float(frozen)
            f.k = f.k.with(["pressure": 1])
            let held = frozen / NewtonPress.hold
            f.lock = frozen <= 0 ? .idle : held >= 1 ? .armed : .pressing(held)
            return
        }
        switch press {
        case .idle:
            f.t = still ? 2 : 0
            f.k = f.k.with(at.merging(["pressure": still ? 1 : 0]) { a, _ in a })
        case .holding(let since, let tStart):
            let held = date.timeIntervalSince(since)
            f.t = still ? 2 : Float(tStart + held)
            f.k = f.k.with(at.merging(["pressure": 1]) { a, _ in a })
            f.lock = held >= NewtonPress.hold ? .armed : .pressing(held / NewtonPress.hold)
        case .releasing(let since, let tFrozen):
            let tau = date.timeIntervalSince(since)
            if still || tau >= spring.releaseLength {
                f.t = still ? 2 : 0
                f.k = f.k.with(at.merging(["pressure": still ? 1 : 0]) { a, _ in a })
            } else {
                f.t = Float(tFrozen)
                f.k = f.k.with(at.merging(["pressure": Float(spring.releasePressure(tau))]) { a, _ in a })
            }
        }
        if let openUntil, date < openUntil { f.lock = .open }
    }

    /// The pointer follow from each demo.js: the exact spring step toward the target, velocity carried over.
    private func followed(_ target: SIMD2<Float>, at date: Date, rig: InputRig, snap: Bool) -> SIMD2<Float> {
        let goal = SIMD2<Double>(Double(target.x), Double(target.y))
        guard !snap, var p = follow, let previous = lastFrame else {
            follow = goal
            velocity = SIMD2<Double>(0, 0)
            return target
        }
        let dt = min(0.05, max(0, date.timeIntervalSince(previous)))
        for i in 0..<2 {
            let s = IsomerSpring.value(stiffness: rig.stiffness, dampingRatio: rig.dampingRatio,
                                       from: p[i], to: goal[i], velocity: velocity[i], time: dt)
            p[i] = s.value
            velocity[i] = s.velocity
        }
        follow = p
        return SIMD2<Float>(Float(p.x), Float(p.y))
    }

    /// Seconds since the rig's target last moved, as each demo.js feeds `moveT`: a finger counts any move, the tilt
    /// only a move of more than 0.055 (Level's sampling, so sensor noise does not keep the water stirred), and an
    /// attract motion says itself. Before anything moves the age runs on from the input's resting value.
    private func movedAgo(_ target: SIMD2<Float>, at date: Date, clock: Double, attract: Attract?, finger: Bool,
                          rest: Double, still: Bool) -> Double {
        if still { return rest }
        if let attract, let since = attract.since {
            let age = since(clock)
            moved = date.addingTimeInterval(-age)
            sampled = target
            return age
        }
        let epsilon: Float = finger ? 0.0001 : 0.055
        if landed {
            // A finger landing is a move even on the same spot (the web's pointerdown forces one).
            landed = false
            moved = date
            sampled = target
        } else if let last = sampled {
            if abs(target.x - last.x) + abs(target.y - last.y) > epsilon {
                moved = date
                sampled = target
            }
        } else {
            sampled = target
        }
        guard let since = moved else { return rest + clock }
        return max(0, date.timeIntervalSince(since))
    }

    /// Local Sky: the scrubber's hour, moved on at `rate` hours a minute until 24. A change to the knob (a pick, a
    /// preset, Reset) starts again from the knob.
    private func drifted(_ knob: Double, rate: Double, at date: Date, still: Bool) -> Double {
        guard var target = hourTarget, hourKnob == knob, let previous = lastFrame, !still, holdSince == nil else {
            hourTarget = knob
            hourKnob = knob
            return knob
        }
        let dt = min(0.05, max(0, date.timeIntervalSince(previous)))
        target = min(24, target + max(0, rate) / 60 * dt)
        hourTarget = target
        return target
    }

    /// Local Sky: the hour the sky draws follows the scrubber on a critically damped spring (stiffness 140), so
    /// time never runs past where the finger let go.
    private func hour(_ target: Double, at date: Date, snap: Bool) -> Double {
        guard !snap, let shown = hourShown, let previous = lastFrame else {
            hourShown = target
            hourVelocity = 0
            return target
        }
        let dt = min(0.05, max(0, date.timeIntervalSince(previous)))
        let s = IsomerSpring.value(stiffness: 140, dampingRatio: 1, from: shown, to: target, velocity: hourVelocity, time: dt)
        hourShown = s.value
        hourVelocity = s.velocity
        return s.value
    }
}

/// The effect full-bleed on its content. A finger drives pointer and tilt effects (and presses Newton's glass);
/// the phone's tilt drives the tilt effects. Content keeps clear of the bars and the panel through the insets.
struct LiveStage: View {
    let model: LiveModel
    @Binding var knobs: KnobValues
    /// Height kept clear at the bottom for the panel's resting detent.
    var bottomReserve: CGFloat
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let _ = model.revision
        // The reader keeps the safe area (so its insets include the status bar and the transparent navigation bar);
        // the stage is laid out at the full screen size and shifted up and left to cover it.
        GeometryReader { geo in
            let safe = geo.safeAreaInsets
            let full = CGSize(width: geo.size.width + safe.leading + safe.trailing,
                              height: geo.size.height + safe.top + safe.bottom)
            let insets = EdgeInsets(top: safe.top + 8, leading: safe.leading,
                                    bottom: safe.bottom + bottomReserve, trailing: safe.trailing)
            TimelineView(.animation(minimumInterval: nil, paused: Showcase.frozen != nil || reduceMotion)) { context in
                DemoScene(frame: scene(at: context.date, insets: insets))
            }
            .frame(width: full.width, height: full.height)
            .contentShape(Rectangle())
            .simultaneousGesture(drag(in: full), including: model.wantsTouch ? .all : .subviews)
            .offset(x: -safe.leading, y: -safe.top)
        }
        .background(Theme.demo.ignoresSafeArea())
        .onAppear { model.appear() }
        .onDisappear { model.disappear() }
    }

    private func scene(at date: Date, insets: EdgeInsets) -> DemoFrame {
        var frame = model.frame(at: date, values: knobs, frozen: Showcase.frozen, still: reduceMotion, insets: insets)
        let model = model
        let reader = KnobReader(effect: model.effect, values: knobs)
        let binding = $knobs
        frame.actions = DemoActions(
            replay: { model.replay(reader) },
            toggleRow: { model.toggleRow($0) },
            setHour: { binding.wrappedValue["hour"] = .number($0) },
            hold: { model.hold($0) })
        return frame
    }

    private func drag(in size: CGSize) -> some Gesture {
        DragGesture(minimumDistance: 0, coordinateSpace: .local)
            .onChanged { value in
                guard size.width > 0, size.height > 0 else { return }
                let p = SIMD2<Float>(Float(value.location.x / size.width), Float(1 - value.location.y / size.height))
                model.touch(p.clamped(lowerBound: SIMD2(repeating: 0), upperBound: SIMD2(repeating: 1)),
                            KnobReader(effect: model.effect, values: knobs), size: size)
            }
            .onEnded { _ in model.lift() }
    }
}
