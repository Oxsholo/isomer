import SwiftUI

// The hand-written PressView carried this helper; the generated PressView (packages/compiler) does not.
// The native haptic spring needs the release velocity, so the helper lives here with the native views.
extension PressView {
    /// Release velocity by central difference of `value`, not Spring.velocity, whose
    /// value is off by a constant in the over-damped case. h = 1e-4 s, with t - h clamped to >= 0.
    static func centralVelocity(_ spring: Spring, target: Double, time: Double) -> Double {
        let h = 1e-4
        let t0 = max(time - h, 0), t1 = time + h
        return (spring.value(target: target, initialVelocity: 0, time: t1)
            - spring.value(target: target, initialVelocity: 0, time: t0)) / (t1 - t0)
    }
}
