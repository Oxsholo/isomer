import SwiftUI

/// The same shape is used in-app, on the Lock Screen, and in every Island presentation.
struct NativeIslandRing: View {
    let progress: Double
    var lineWidth: CGFloat = 8
    var animateUpdates = false
    @Environment(\.isLuminanceReduced) private var luminanceReduced

    var body: some View {
        ZStack {
            Circle().stroke(.white.opacity(0.14), lineWidth: lineWidth)
            Circle()
                .trim(from: 0, to: CGFloat(min(1, max(0, progress))))
                .stroke(Color.cyan, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
                .rotationEffect(.degrees(-90))
        }
        .padding(lineWidth / 2)
        // Live Activities animate published samples. They cannot run a frame-by-frame clock.
        .animation(animateUpdates && !luminanceReduced
            ? .linear(duration: NativeIslandSpring.updateInterval) : nil, value: progress)
        .accessibilityLabel("Spring progress")
        .accessibilityValue("\(Int((progress * 100).rounded())) percent")
    }
}
