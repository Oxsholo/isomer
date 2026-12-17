// Live inputs for the generated Isomer views (spec field `live`). Hand-written, shared by every view built from
// a spec with `live:`; `isomer add` installs it next to such a view.
//   IsomerMotion  one Core Motion source for the app: device tilt in -1...1 per axis
//   IsomerLive    one view's follow springs, pointer, press and last event; its TimelineView reads it every frame
//   IsomerSpring  the closed-form spring of packages/runtime-web/spring.js, line for line, in Double
// Test mode never reaches these: a view given a fixed t renders its init values and starts nothing.
import SwiftUI
import CoreMotion

/// Device tilt from Core Motion, shared by every view that uses it (one CMMotionManager per app, as Apple
/// advises). x is the right edge tipping away from the viewer, y the top edge tipping away (the same sense as a
/// pointer right of or above the centre on the web). Each is measured from the pose when updates started and
/// divided by 30 degrees, clamped to -1...1. Portrait axes: the interface orientation is not applied.
/// nil before the first sample and on devices without motion hardware (the simulator).
@MainActor
final class IsomerMotion: ObservableObject {
    static let shared = IsomerMotion()

    @Published private(set) var tilt: SIMD2<Float>?
    private let manager = CMMotionManager()
    /// Views using tilt, and whether updates are on: separate, so a failure that stops the updates while views
    /// remain is recovered by the next view that appears, not only after every view has gone.
    private var users = 0
    private var running = false
    private var reference: (roll: Double, pitch: Double)?

    /// Counts the user and starts updates when they are not running (the first user, or after a failure).
    func retain() {
        users += 1
        guard !running, manager.isDeviceMotionAvailable else { return }
        running = true
        manager.deviceMotionUpdateInterval = 1.0 / 60
        manager.startDeviceMotionUpdates(to: .main) { [weak self] motion, error in
            let attitude = motion?.attitude
            let failed = error != nil
            MainActor.assumeIsolated {
                self?.receive(attitude, failed: failed)
            }
        }
    }

    /// The last user stops updates.
    func release() {
        users = max(0, users - 1)
        if users == 0 { halt() }
    }

    /// Stops updates and forgets the pose; the user count stays, so a later retain() starts them again.
    private func halt() {
        running = false
        manager.stopDeviceMotionUpdates()
        reference = nil
        tilt = nil
    }

    private func receive(_ attitude: CMAttitude?, failed: Bool) {
        if failed { halt(); return }
        guard let attitude else { return }
        if reference == nil { reference = (attitude.roll, attitude.pitch) }
        guard let reference else { return }
        // Differences wrap across +-pi before scaling; 30 degrees from the first pose fills -1...1.
        let limit = Double.pi / 6
        let roll = attitude.roll - reference.roll
        let pitch = reference.pitch - attitude.pitch
        let x = min(1, max(-1, atan2(sin(roll), cos(roll)) / limit))
        let y = min(1, max(-1, atan2(sin(pitch), cos(pitch)) / limit))
        tilt = SIMD2(Float(x), Float(y))
    }
}

/// The live state of one generated view: a follow spring per live input, the pointer, the press and the last
/// event. Nothing is published: the view's TimelineView redraws every frame and reads it there.
@MainActor
final class IsomerLive: ObservableObject {
    let stiffness: Double
    let dampingRatio: Double
    /// 0...1 of the view, y up like the shader's uv. nil until a touch or a hover arrives, then the last position.
    private(set) var pointer: SIMD2<Float>?
    private(set) var pressed = false
    /// The last event: when it happened, the state it set and the value the shader starts from. nil before the first.
    private(set) var since: Date?
    private(set) var state: Float?
    private(set) var from: Float?
    private var values: [Double] = []
    private var velocities: [Double] = []
    private var last: Date?
    private var usesTilt = false

    init(stiffness: Double, dampingRatio: Double) {
        self.stiffness = stiffness
        self.dampingRatio = dampingRatio
    }

    /// Device tilt, zero until Core Motion has a sample.
    var tilt: SIMD2<Float> { IsomerMotion.shared.tilt ?? .zero }

    func start(tilt: Bool) {
        if tilt, !usesTilt {
            usesTilt = true
            IsomerMotion.shared.retain()
        }
    }

    func stop() {
        if usesTilt {
            usesTilt = false
            IsomerMotion.shared.release()
        }
        pressed = false
    }

    /// Moves each value toward its target by the time since the last frame: the exact spring solution for a
    /// target held over that step, carrying velocity from step to step. The first frame starts on the targets.
    func follow(_ date: Date, _ targets: [Float]) -> [Float] {
        if let last, values.count == targets.count {
            let dt = max(0, date.timeIntervalSince(last))
            for i in targets.indices {
                let s = IsomerSpring.value(stiffness: stiffness, dampingRatio: dampingRatio,
                                           from: values[i], to: Double(targets[i]), velocity: velocities[i], time: dt)
                values[i] = s.value
                velocities[i] = s.velocity
            }
        } else {
            values = targets.map { Double($0) }
            velocities = targets.map { _ in 0 }
        }
        last = date
        return values.map { Float($0) }
    }

    /// A touch at `location` (points, y down) in a view of `size`. True when it starts a new press.
    func touch(_ location: CGPoint, in size: CGSize) -> Bool {
        hover(location, in: size)
        if pressed { return false }
        pressed = true
        return true
    }

    func hover(_ location: CGPoint, in size: CGSize) {
        guard size.width > 0, size.height > 0 else { return }
        pointer = SIMD2(Float(location.x / size.width), Float(1 - location.y / size.height))
    }

    func lift() { pressed = false }

    func restart(_ date: Date, state: Float?, from: Float?) {
        since = date
        self.state = state
        self.from = from
    }
}

/// The closed-form spring of packages/runtime-web/spring.js, line for line in Double: mass 1, from `from` toward
/// `to` with initial velocity `velocity`, read `time` seconds in. At time <= 0 it is the start. A spring
/// spring.js would refuse (stiffness not above 0, damping ratio below 0) lands on `to` at rest.
enum IsomerSpring {
    static func value(stiffness: Double, dampingRatio: Double, from: Double, to: Double, velocity v0: Double, time t: Double) -> (value: Double, velocity: Double) {
        if !(stiffness > 0) || !(dampingRatio >= 0) { return (to, 0) }
        if t <= 0 { return (from, v0) }
        let x0 = from - to
        let w0 = stiffness.squareRoot()
        let z = dampingRatio
        // slowest decay rate; once exp(-rate * t) underflows to 0 the spring is at rest
        let q = z > 1 ? (z * z - 1).squareRoot() : 0
        let rate = z > 1 ? w0 / (z + q) : z * w0
        if t == .infinity || exp(-rate * t) == 0 { return (to, 0) }
        let x: Double
        let v: Double
        if abs(z - 1) < 1e-9 {
            // critical: x = e^(-w0 t) (x0 + (v0 + w0 x0) t)
            let e = exp(-w0 * t), b = v0 + w0 * x0
            x = e * (x0 + b * t)
            v = e * (v0 - w0 * b * t)
        } else if z < 1 {
            // under: a = zeta w0, wd = w0 sqrt(1 - zeta^2)
            let a = z * w0, wd = w0 * (1 - z * z).squareRoot()
            let e = exp(-a * t), c = cos(wd * t), s = sin(wd * t)
            x = e * (x0 * c + ((v0 + a * x0) / wd) * s)
            v = e * (v0 * c - ((a * v0 + w0 * w0 * x0) / wd) * s)
        } else {
            // over: r = -w0 (zeta -/+ sqrt(zeta^2 - 1)), the slow root without cancellation
            let r1 = -w0 / (z + q), r2 = -w0 * (z + q)
            let c2 = (v0 - r1 * x0) / (r2 - r1), c1 = x0 - c2
            let e1 = exp(r1 * t), e2 = exp(r2 * t)
            x = c1 * e1 + c2 * e2
            v = c1 * r1 * e1 + c2 * r2 * e2
        }
        return (to + x, v)
    }
}
