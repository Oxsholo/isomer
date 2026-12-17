import SwiftUI

/// Counter Roll: a 3-digit odometer made of shapes only (spec: effects/counterroll/spec.yaml).
/// Each column is a strip of ten rounded rectangles clipped to a 36x48 window; at t=0 every column springs
/// from its digit of `from` to its digit of `to`, the left column first, the others `stagger` seconds apart.
struct CounterRollView: View {
    var t = TestMode.tDouble
    var from = TestMode.d("from", 128)
    var to = TestMode.d("to", 347)
    var stiffness = TestMode.d("stiffness", 120)
    var dampingRatio = TestMode.d("dampingRatio", 0.8)
    var stagger = TestMode.d("stagger", 0.06)

    /// Digit d is drawn in palette[d] (plain sRGB, not a knob; listed in the spec).
    static let palette: [UInt32] = [0xFF5A5F, 0xFF8A3D, 0xFFC23D, 0xA6E05A, 0x3DDC97,
                                    0x2BD9FF, 0x3D8BFF, 0x7C4DFF, 0xC04DFF, 0xFF4FD8]

    static func color(_ n: UInt32) -> Color {
        Color(.sRGB, red: Double((n >> 16) & 255) / 255, green: Double((n >> 8) & 255) / 255,
              blue: Double(n & 255) / 255, opacity: 1)
    }

    /// Spec springs are (stiffness, dampingRatio, mass 1); SwiftUI wants damping = 2 * ratio * sqrt(stiffness * mass).
    static func spring(_ stiffness: Double, _ ratio: Double, mass: Double = 1) -> Spring {
        Spring(mass: mass, stiffness: stiffness, damping: 2 * ratio * (stiffness * mass).squareRoot(), allowOverDamping: true)
    }

    /// Hundreds, tens, units of the value rounded and clamped to 0...999.
    static func digits(_ n: Double) -> [Int] {
        let v = Int(min(999, max(0, n.rounded())))
        return [v / 100 % 10, v / 10 % 10, v % 10]
    }

    /// Continuous digit position of a column (0 = digit 0 fills the window). Spring.value is the change from a.
    func position(_ column: Int) -> Double {
        let a = Double(Self.digits(from)[column]), b = Double(Self.digits(to)[column])
        let local = t - Double(column) * stagger
        if local <= 0 { return a }
        return a + Self.spring(stiffness, dampingRatio).value(target: b - a, initialVelocity: 0, time: local)
    }

    var body: some View {
        ZStack {
            Color.black
            HStack(spacing: 8) {
                ForEach(0..<3, id: \.self) { column in
                    Color.clear
                        .frame(width: 36, height: 48)
                        .overlay(alignment: .top) {
                            VStack(spacing: 0) {
                                ForEach(0..<10, id: \.self) { d in
                                    // .circular, not .continuous: CSS border-radius is a circular arc.
                                    RoundedRectangle(cornerRadius: 8, style: .circular)
                                        .fill(Self.color(Self.palette[d]))
                                        .frame(width: 36, height: 48)
                                }
                            }
                            .offset(y: CGFloat(-position(column) * 48))
                        }
                        .clipShape(RoundedRectangle(cornerRadius: 8, style: .circular))
                }
            }
        }
        .ignoresSafeArea()
        .background(Color.black)
    }
}
