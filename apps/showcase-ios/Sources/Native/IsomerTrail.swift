// The pointer trail for generated views (spec field `live.inputs.trail`). Hand-written, shared by every view
// built from a spec with a trail; `isomer add` installs it next to such a view, with IsomerMotion.swift.
//   IsomerTrail          the two arrays the shader reads: positions (x0, y0, x1, y1, ...) and seconds ago, newest first
//   IsomerTrailRecorder  one view's recorder: keeps the pointer's last `samples` positions
// The rules are those of packages/runtime-web/trail.js, line for line, so the web and iOS record the same strokes:
// a sample is kept only when 16 ms have passed and the pointer has moved 2 points since the last one. Unused slots
// hold (-1, -1) and 1e9 seconds. Test mode never reaches the recorder: a view given a fixed t freezes its `trail`.
import SwiftUI

/// What the shader reads, as SwiftUI's `.floatArray` arguments: `xy` interleaved, `age` in seconds.
struct IsomerTrail {
    var xy: [Float]
    var age: [Float]

    /// The age of an unused slot.
    static let padAge: Float = 1e9

    /// A literal trail frozen at effect time `t`. Each sample is (x, y, stamp): 0...1 of the view with y up, and the
    /// second of the effect clock it was recorded at, oldest first. A sample is on screen once `t` has reached its
    /// stamp, and is `t - stamp` seconds old. What test mode draws, so a frame at a fixed `t` needs no pointer.
    static func frozen(_ samples: [SIMD3<Float>], at t: Float, count: Int) -> IsomerTrail {
        var xy = [Float](repeating: -1, count: 2 * count)
        var age = [Float](repeating: padAge, count: count)
        var slot = 0
        for sample in samples.reversed() where sample.z <= t {
            if slot == count { break }
            xy[2 * slot] = sample.x
            xy[2 * slot + 1] = sample.y
            age[slot] = max(0, t - sample.z)
            slot += 1
        }
        return IsomerTrail(xy: xy, age: age)
    }
}

/// The pointer's last `samples` positions for one view. Nothing is published: the view's TimelineView redraws every
/// frame and reads `arrays(at:)` there.
@MainActor
final class IsomerTrailRecorder: ObservableObject {
    /// A sample is recorded only if this many seconds have passed since the last one...
    static let minSeconds = 0.016
    /// ...and the pointer has moved at least this many points.
    static let minPoints = 2.0

    let samples: Int
    /// Newest first. x, y: 0...1 of the view, y up.
    private var recorded: [(x: Double, y: Double, at: Date)] = []

    init(samples: Int) {
        self.samples = samples
    }

    /// The pointer at `location` (points, y down) in a view of `size`, at `date`. Skipped when it is too soon
    /// after the last sample or too close to it.
    func record(_ location: CGPoint, in size: CGSize, at date: Date) {
        guard size.width > 0, size.height > 0 else { return }
        let x = Double(location.x / size.width)
        let y = 1 - Double(location.y / size.height)
        if let last = recorded.first {
            let dx = (x - last.x) * Double(size.width)
            let dy = (y - last.y) * Double(size.height)
            if date.timeIntervalSince(last.at) < Self.minSeconds || dx * dx + dy * dy < Self.minPoints * Self.minPoints { return }
        }
        recorded.insert((x, y, date), at: 0)
        if recorded.count > samples { recorded.removeLast(recorded.count - samples) }
    }

    /// The arrays the shader reads at `date`.
    func arrays(at date: Date) -> IsomerTrail {
        var xy = [Float](repeating: -1, count: 2 * samples)
        var age = [Float](repeating: IsomerTrail.padAge, count: samples)
        for (slot, sample) in recorded.prefix(samples).enumerated() {
            xy[2 * slot] = Float(sample.x)
            xy[2 * slot + 1] = Float(sample.y)
            age[slot] = Float(max(0, date.timeIntervalSince(sample.at)))
        }
        return IsomerTrail(xy: xy, age: age)
    }

    func clear() {
        recorded.removeAll()
    }
}
