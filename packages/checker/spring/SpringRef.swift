// Apple's Spring API as the reference for packages/runtime-web/spring.js. Run on the Mac:
//   swift SpringRef.swift <stiffness> <dampingRatio> <from> <to> <v0> <t1,t2,...>
//   swift SpringRef.swift press <downStiffness> <downDamping> <upStiffness> <upDamping> <pressedScale> <pressDuration> <t1,t2,...>
// Prints one line per t: "<t> <value> <velocity>". spring-parity.mjs prints the same from spring.js.
import Foundation
import SwiftUI

@available(macOS 14.0, *)
func spring(_ stiffness: Double, _ ratio: Double) -> Spring {
    Spring(mass: 1, stiffness: stiffness, damping: 2 * ratio * stiffness.squareRoot(), allowOverDamping: true)
}

/// Spring.value/velocity measure change from 0 toward `target`, so shift by `from`.
@available(macOS 14.0, *)
func sample(_ s: Spring, from: Double, to: Double, v0: Double, t: Double) -> (Double, Double) {
    if t <= 0 { return (from, v0) }
    return (from + s.value(target: to - from, initialVelocity: v0, time: t),
            s.velocity(target: to - from, initialVelocity: v0, time: t))
}

func line(_ t: Double, _ r: (Double, Double)) -> String {
    String(format: "%.6f %.15f %.15f", t, r.0, r.1)
}

let a = Array(CommandLine.arguments.dropFirst())
func num(_ i: Int) -> Double {
    guard i < a.count, let v = Double(a[i]) else {
        FileHandle.standardError.write("bad or missing argument \(i + 1)\n".data(using: .utf8)!)
        exit(2)
    }
    return v
}
func times(_ i: Int) -> [Double] {
    guard i < a.count else { FileHandle.standardError.write("missing times\n".data(using: .utf8)!); exit(2) }
    return a[i].split(separator: ",").compactMap { Double($0) }
}

@available(macOS 14.0, *)
func run() {
    if a.first == "press" {
        let down = spring(num(1), num(2)), up = spring(num(3), num(4))
        let pressed = num(5), duration = num(6)
        for t in times(7) {
            if t < duration {
                print(line(t, sample(down, from: 1, to: pressed, v0: 0, t: t)))
            } else {
                let r = sample(down, from: 1, to: pressed, v0: 0, t: duration)
                print(line(t, sample(up, from: r.0, to: 1, v0: r.1, t: t - duration)))
            }
        }
    } else {
        let s = spring(num(0), num(1))
        let from = num(2), to = num(3), v0 = num(4)
        for t in times(5) { print(line(t, sample(s, from: from, to: to, v0: v0, t: t))) }
    }
}

if #available(macOS 14.0, *) { run() } else {
    FileHandle.standardError.write("SwiftUI Spring needs macOS 14 or newer\n".data(using: .utf8)!)
    exit(2)
}
