import SwiftUI
import UIKit

/// docs/design/doctrine.md in code: a dark room with one warm light. Page tokens follow the appearance (dark is the
/// default); demo surfaces stay dark in both, because the page frames the effect and never changes it.
///
/// Type: the doctrine's face is Mona Sans, but the repo ships it only as woff2, which iOS cannot load. Until a .ttf
/// is bundled these are SF at the doctrine's sizes and weights (see README.md, "Fonts").
enum Theme {
    // MARK: Colour tokens (light, dark)

    static let bg = Color.dynamic(0xF3F1EC, 0x070708)
    static let surface = Color.dynamic(0xFFFFFF, 0x121214)
    static let surface2 = Color.dynamic(0xEBE8E2, 0x19191C)
    static let surface3 = Color.dynamic(0xDEDAD3, 0x222226)
    static let text = Color.dynamic(0x141311, 0xF3F1EC)
    static let text2 = Color.dynamic(0x57534E, 0xA6A29B)
    static let text3 = Color.dynamic(0x8B8780, 0x6F6C67)
    /// The light. Live dots, the active pill edge, slider fills, the pass verdict. Nothing else.
    static let accent = Color.dynamic(0xE2561A, 0xFF7A3D)
    static let accentSoft = Color.dynamic(0xE2561A, 0xFF7A3D, opacity: (0.10, 0.13))
    /// A hairline that separates black from black (or paper from paper).
    static let edge = Color.dynamic(0x141311, 0xF3F1EC, opacity: (0.08, 0.05))
    /// A parity score below the pass line. Nothing else.
    static let fail = Color(hex: 0xFF5A52)
    /// Every effect sits on this, in both themes.
    static let demo = Color(hex: 0x0A0A0B)
    /// Text drawn on a demo surface (always dark), whatever the page theme.
    static let onDemo = Color(hex: 0xF3F1EC)

    // MARK: Spacing and radii (4 point base)

    enum Space {
        static let xs: CGFloat = 4
        static let s: CGFloat = 8
        static let m: CGFloat = 12
        static let l: CGFloat = 16
        static let xl: CGFloat = 24
        static let xxl: CGFloat = 32
        static let section: CGFloat = 96
        static let gutter: CGFloat = 20
    }

    enum Radius {
        static let chip: CGFloat = 8
        static let control: CGFloat = 12
        static let card: CGFloat = 20
        static let stage: CGFloat = 26
    }

    // MARK: Motion: springs on anything touched (stiffness / damping ratio, mass 1)

    enum Motion {
        static let press = spring(520, 0.55)
        static let pill = spring(380, 0.82)
        static let toggle = spring(320, 0.62)
        static let hover = Animation.timingCurve(0.2, 0.8, 0.2, 1, duration: 0.18)

        static func spring(_ stiffness: Double, _ dampingRatio: Double) -> Animation {
            .interpolatingSpring(mass: 1, stiffness: stiffness, damping: 2 * dampingRatio * stiffness.squareRoot())
        }
    }

    // MARK: Type (SF standing in for Mona Sans; see the note above)

    enum Fonts {
        /// Display: hero and page titles. Doctrine: weight 560 to 580, tracking -0.04em, line height 0.97.
        static func display(_ size: CGFloat) -> Font { .system(size: size, weight: .semibold) }
        /// Section heads: weight 540, tracking -0.032em.
        static func head(_ size: CGFloat) -> Font { .system(size: size, weight: .semibold) }
        /// Big numbers (scores): weight 300 at a wide cut.
        static func number(_ size: CGFloat) -> Font { .system(size: size, weight: .light).width(.expanded) }
        static let body = Font.system(size: 15, weight: .regular)
        static let bodyStrong = Font.system(size: 15, weight: .semibold)
        static let label = Font.system(size: 13, weight: .semibold)
        static let caption = Font.system(size: 12.5, weight: .medium)
        /// Code and commands only.
        static let code = Font.system(size: 13, weight: .regular, design: .monospaced)
    }

    // MARK: Colour helpers (knob colours travel as "#RRGGBB" strings, the same form as ISOMER_KNOBS)

    /// "#RRGGBB" to red, green, blue in 0...1. Bad input reads as black.
    static func rgb(hex: String) -> SIMD3<Float> {
        let n = UInt32(hex.dropFirst(), radix: 16) ?? 0
        return SIMD3(Float((n >> 16) & 255) / 255, Float((n >> 8) & 255) / 255, Float(n & 255) / 255)
    }

    static func color(hex: String) -> Color {
        let c = rgb(hex: hex)
        return Color(.sRGB, red: Double(c.x), green: Double(c.y), blue: Double(c.z), opacity: 1)
    }

    static func hex(from color: Color) -> String {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        UIColor(color).getRed(&r, green: &g, blue: &b, alpha: &a)
        func byte(_ v: CGFloat) -> Int { Int((min(max(v, 0), 1) * 255).rounded()) }
        return String(format: "#%02X%02X%02X", byte(r), byte(g), byte(b))
    }
}

extension Color {
    init(hex: UInt32, opacity: Double = 1) {
        self.init(.sRGB, red: Double((hex >> 16) & 255) / 255, green: Double((hex >> 8) & 255) / 255,
                  blue: Double(hex & 255) / 255, opacity: opacity)
    }

    /// A token that follows the appearance: `light` on paper, `dark` in the dark room.
    static func dynamic(_ light: UInt32, _ dark: UInt32, opacity: (Double, Double) = (1, 1)) -> Color {
        Color(UIColor { traits in
            let isDark = traits.userInterfaceStyle == .dark
            let hex = isDark ? dark : light
            return UIColor(red: CGFloat((hex >> 16) & 255) / 255, green: CGFloat((hex >> 8) & 255) / 255,
                           blue: CGFloat(hex & 255) / 255, alpha: CGFloat(isDark ? opacity.1 : opacity.0))
        })
    }
}
