import Foundation

/// Closed-form displacement from zero toward target, with velocity in value units/second.
/// Differentiate the value rather than using Spring.velocity (Spring.velocity is off by a constant when over-damped).
struct NativeSpringSegment {
    let target: Double
    let initialVelocity: Double
    let stiffness: Double
    let dampingRatio: Double

    func value(at time: Double) -> Double {
        let t = max(0, time)
        let w = sqrt(stiffness)
        let a = dampingRatio * w
        let y0 = -target
        if dampingRatio < 1 {
            let b = w * sqrt(1 - dampingRatio * dampingRatio)
            let coefficient = (initialVelocity + a * y0) / b
            return target + exp(-a * t) * (y0 * cos(b * t) + coefficient * sin(b * t))
        } else if dampingRatio == 1 {
            let coefficient = initialVelocity + w * y0
            return target + exp(-w * t) * (y0 + coefficient * t)
        } else {
            let root = sqrt(dampingRatio * dampingRatio - 1)
            // Equivalent to -w * (ratio - root), without cancellation at large ratios.
            let r1 = -w / (dampingRatio + root)
            let r2 = -w * (dampingRatio + root)
            let c1 = (initialVelocity - r2 * y0) / (r1 - r2)
            let c2 = y0 - c1
            return target + c1 * exp(r1 * t) + c2 * exp(r2 * t)
        }
    }

    func velocity(at time: Double) -> Double {
        let t = max(0, time)
        let w = sqrt(stiffness)
        let a = dampingRatio * w
        let y0 = -target
        if dampingRatio < 1 {
            let b = w * sqrt(1 - dampingRatio * dampingRatio)
            let coefficient = (initialVelocity + a * y0) / b
            return exp(-a * t) * (initialVelocity * cos(b * t)
                + (-a * coefficient - b * y0) * sin(b * t))
        } else if dampingRatio == 1 {
            let coefficient = initialVelocity + w * y0
            return exp(-w * t) * (initialVelocity - w * coefficient * t)
        } else {
            let root = sqrt(dampingRatio * dampingRatio - 1)
            let r1 = -w / (dampingRatio + root)
            let r2 = -w * (dampingRatio + root)
            let c1 = (initialVelocity - r2 * y0) / (r1 - r2)
            let c2 = y0 - c1
            return c1 * r1 * exp(r1 * t) + c2 * r2 * exp(r2 * t)
        }
    }

    /// Roots of velocity, excluding t=0 (rest is not a turning point).
    func turningTimes(before duration: Double) -> [Double] {
        let w = sqrt(stiffness)
        let y0 = -target
        var candidates: [Double] = []
        if dampingRatio < 1 {
            let a = dampingRatio * w
            let b = w * sqrt(1 - dampingRatio * dampingRatio)
            let coefficient = (initialVelocity + a * y0) / b
            let sineCoefficient = -a * coefficient - b * y0
            guard abs(initialVelocity) + abs(sineCoefficient) > 1e-12 else { return [] }
            let phase = atan2(-initialVelocity, sineCoefficient)
            var n = Int(ceil(-phase / Double.pi))
            while true {
                let t = (phase + Double(n) * Double.pi) / b
                if t >= duration { break }
                if t > 1e-7 { candidates.append(t) }
                n += 1
            }
        } else if dampingRatio == 1 {
            let coefficient = initialVelocity + w * y0
            if abs(w * coefficient) > 1e-12 {
                candidates = [initialVelocity / (w * coefficient)]
            }
        } else {
            let root = sqrt(dampingRatio * dampingRatio - 1)
            let r1 = -w / (dampingRatio + root)
            let r2 = -w * (dampingRatio + root)
            let c1 = (initialVelocity - r2 * y0) / (r1 - r2)
            let c2 = y0 - c1
            if abs(c1 * r1) > 1e-12 {
                let ratio = -c2 * r2 / (c1 * r1)
                if ratio > 0 { candidates = [log(ratio) / (r1 - r2)] }
            }
        }
        return candidates.filter { $0 > 1e-7 && $0 < duration }
    }
}
