import ActivityKit
import SwiftUI

/// Compiled into both the app and the widget extension. Keep this single shared definition.
struct NativeIslandAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var progress: Double
        var elapsed: Double
        var frozen: Bool
    }
    var name: String
}

enum NativeIslandSpring {
    static let stiffness = 220.0
    static let dampingRatio = 0.55
    static let target = 0.85
    static let duration = 1.6
    static let updateInterval = 0.16

    static func progress(at time: Double) -> Double {
        let spring = Spring(mass: 1, stiffness: stiffness,
            damping: 2 * dampingRatio * sqrt(stiffness), allowOverDamping: true)
        return spring.value(target: target, initialVelocity: 0, time: max(0, time))
    }

    static func state(at time: Double, frozen: Bool) -> NativeIslandAttributes.ContentState {
        NativeIslandAttributes.ContentState(progress: progress(at: time),
            elapsed: max(0, time), frozen: frozen)
    }
}
