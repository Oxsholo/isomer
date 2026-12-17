import SwiftUI
import UIKit

// The page furniture: the mark, the grain, the parity chip, pills and the press spring, as on the site.

/// Dark is the default. Stored so a relaunch keeps the choice; `isomer://...?theme=light` sets it too.
enum Appearance {
    static let key = "isomer.appearance"

    static func scheme(_ stored: String) -> ColorScheme { stored == "light" ? .light : .dark }
}

/// The mark: two circles whose overlap is lit.
struct Wordmark: View {
    var size: CGFloat = 20
    var showName = true

    var body: some View {
        HStack(spacing: size * 0.42) {
            Canvas { context, canvas in
                let line: CGFloat = max(1.25, size * 0.075)
                let d = canvas.height - line
                let a = CGRect(x: line / 2, y: line / 2, width: d, height: d)
                let b = a.offsetBy(dx: d * 0.56, dy: 0)
                var lens = context
                lens.clip(to: Path(ellipseIn: a))
                lens.fill(Path(ellipseIn: b), with: .color(Theme.accent))
                context.stroke(Path(ellipseIn: a), with: .color(Theme.text), lineWidth: line)
                context.stroke(Path(ellipseIn: b), with: .color(Theme.text), lineWidth: line)
            }
            .frame(width: size * 1.56, height: size)
            .shadow(color: Theme.accent.opacity(0.35), radius: size * 0.3)
            if showName {
                Text("isomer")
                    .font(.system(size: size * 0.92, weight: .semibold))
                    .tracking(-0.03 * size)
                    .foregroundStyle(Theme.text)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Isomer")
    }
}

/// Fixed film grain over the page. Never animated: the only thing that moves is the effect.
struct GrainOverlay: View {
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        Rectangle()
            .fill(ImagePaint(image: Self.tile, scale: 0.5))
            .opacity(scheme == .dark ? 0.07 : 0.05)
            .blendMode(.overlay)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
            .ignoresSafeArea()
    }

    /// 128 x 128 grey noise from an integer hash, built once. Integer, so it is the same image every launch.
    static let tile: Image = {
        let n = 128
        var bytes = [UInt8](repeating: 255, count: n * n * 4)
        for y in 0..<n {
            for x in 0..<n {
                var h = UInt32(x) &* 1_664_525 &+ UInt32(y) &* 1_013_904_223
                h ^= h >> 16
                h = h &* 2_246_822_519
                h ^= h >> 13
                h = h &* 3_266_489_917
                h ^= h >> 16
                let v = UInt8(truncatingIfNeeded: h >> 24)
                let i = (y * n + x) * 4
                bytes[i] = v
                bytes[i + 1] = v
                bytes[i + 2] = v
            }
        }
        let provider = CGDataProvider(data: Data(bytes) as CFData)
        let space = CGColorSpaceCreateDeviceRGB()
        let info = CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue)
        guard let provider,
              let cg = CGImage(width: n, height: n, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: n * 4,
                               space: space, bitmapInfo: info, provider: provider, decode: nil,
                               shouldInterpolate: false, intent: .defaultIntent)
        else { return Image(systemName: "circle") }
        return Image(decorative: cg, scale: 1)
    }()
}

/// "Parity 100" with a lit dot when it passes and the fail colour below the line. With no score it shows nothing.
struct ParityChip: View {
    let parity: CatalogParity?
    var onDemo = false

    var body: some View {
        if parity != nil { chip }
    }

    private var chip: some View {
        HStack(spacing: 6) {
            Circle()
                .fill(dot)
                .frame(width: 6, height: 6)
                .shadow(color: dot.opacity(parity == nil ? 0 : 0.8), radius: 3)
            Text(label)
                .font(Theme.Fonts.caption)
                .foregroundStyle(onDemo ? Theme.onDemo : Theme.text)
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 5)
        .background(Capsule().fill(fill))
        .accessibilityElement(children: .combine)
    }

    private var label: String {
        guard let parity else { return "Not scored yet" }
        return "Parity \(CatalogParity.short(parity.min))"
    }

    private var dot: Color {
        guard let parity else { return Theme.text3 }
        return parity.pass ? Theme.accent : Theme.fail
    }

    private var fill: Color {
        guard let parity else { return onDemo ? Color.white.opacity(0.08) : Theme.surface2 }
        return parity.pass ? Theme.accentSoft : Theme.fail.opacity(0.14)
    }
}

/// A small status pill (pills are only for status: tags, the verdict, toggles).
struct StatusPill: View {
    let text: String
    var lit = false

    var body: some View {
        Text(text)
            .font(Theme.Fonts.caption)
            .foregroundStyle(lit ? Theme.text : Theme.text2)
            .padding(.horizontal, 10)
            .padding(.vertical, 5)
            .background(Capsule().fill(lit ? Theme.accentSoft : Theme.surface2))
    }
}

/// Section head: the category and how many effects it holds.
struct SectionHead: View {
    let title: String
    var detail: String?

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(title)
                .font(Theme.Fonts.head(26))
                .tracking(-0.032 * 26)
                .foregroundStyle(Theme.text)
            Spacer()
            if let detail {
                Text(detail)
                    .font(Theme.Fonts.caption)
                    .foregroundStyle(Theme.text3)
            }
        }
    }
}

/// Anything the user touches dips on a spring (press 520 / 0.55) and comes back.
struct PressStyle: ButtonStyle {
    var scale: CGFloat = 0.97

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? scale : 1)
            .animation(Theme.Motion.press, value: configuration.isPressed)
    }
}

/// The page's buttons: primary is warm white on dark (ink on paper), secondary is a quiet surface.
struct PageButton: View {
    enum Role { case primary, secondary }

    let title: String
    var systemImage: String?
    var role: Role = .secondary
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 8) {
                if let systemImage { Image(systemName: systemImage).font(.system(size: 13, weight: .semibold)) }
                Text(title).font(Theme.Fonts.label).tracking(0.2)
            }
            .foregroundStyle(role == .primary ? Theme.bg : Theme.text)
            .padding(.horizontal, 14)
            .frame(height: 40)
            .background(RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous)
                .fill(role == .primary ? Theme.text : Theme.surface2))
        }
        .buttonStyle(PressStyle())
    }
}

/// The half-filled circle that flips the page between the dark room and paper.
struct ThemeToggle: View {
    @AppStorage(Appearance.key) private var appearance = "dark"

    var body: some View {
        Button {
            withAnimation(Theme.Motion.hover) { appearance = appearance == "light" ? "dark" : "light" }
        } label: {
            Image(systemName: "circle.lefthalf.filled")
                .font(.system(size: 17, weight: .regular))
                .foregroundStyle(Theme.text2)
                .frame(width: 40, height: 40)
                .contentShape(Rectangle())
        }
        .buttonStyle(PressStyle(scale: 0.9))
        .accessibilityLabel(appearance == "light" ? "Use dark appearance" : "Use light appearance")
    }
}

/// The small lit dot used for live things (the eyebrow, the hero clock).
struct LiveDot: View {
    var color: Color = Theme.accent

    var body: some View {
        Circle()
            .fill(color)
            .frame(width: 6, height: 6)
            .shadow(color: color.opacity(0.9), radius: 4)
    }
}
