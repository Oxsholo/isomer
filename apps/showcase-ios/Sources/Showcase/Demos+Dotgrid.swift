import SwiftUI

// Dotgrid: Relay, a developer dashboard over a field of metal dots (effects/dotgrid/web/demo.js). The finger reaches
// px/py through the effect's InputRig (follow spring and moveT, the seconds since the contact last moved; before
// the first touch the shader's own idle glow wanders the field); this view only draws the dashboard over it. A dark accent selects the web's light variant
// (dark metal dots on pale paper), the same luminance test demo.js makes. Laid out with the web's max-width 600
// rules, and its max-height 650 rules whenever the room inside the insets is 650 points or less.

/// demo.js's test: Rec. 709 weights on the sRGB values, no linearisation, below 0.4 is paper.
private func dotgridLuma(_ c: SIMD3<Float>) -> Float {
    0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z
}

/// The screen's top-to-bottom veil of one colour, stops given as (opacity, location).
private func dotgridFade(_ hex: UInt32, _ stops: [(Double, CGFloat)]) -> LinearGradient {
    LinearGradient(stops: stops.map { Gradient.Stop(color: Color(hex: hex, opacity: $0.0), location: $0.1) },
                   startPoint: .top, endPoint: .bottom)
}

/// Relay: the dashboard. Pure in f.t and the knobs, so cards and the detail page draw it the same way.
struct DotgridDemo: View {
    let f: DemoFrame

    private var light: Bool { dotgridLuma(f.k.c("accent")) < 0.4 }
    private var ink: Color { light ? Color(hex: 0x272721) : Color(hex: 0xF3F1EC) }
    /// .dg-top, .dg-intro, dt and small.
    private var muted: Color { light ? Color(hex: 0x67635A) : Color(hex: 0xA6A29B) }
    /// The row's second line and its time.
    private var faint: Color { light ? Color(hex: 0x67635A) : Color(hex: 0x8A8781) }
    private var foot: Color { light ? Color(hex: 0x67635A) : Color(hex: 0x6F6C67) }
    private var rule: Color { light ? Color(hex: 0x272721, opacity: 0.149) : Color(hex: 0xF3F1EC, opacity: 0.086) }

    var body: some View {
        GeometryReader { geo in
            let inner = max(0, geo.size.height - f.insets.top - f.insets.bottom)
            let short = inner <= 650
            let room = max(0, geo.size.width - f.insets.leading - f.insets.trailing)
            ZStack {
                EffectLayer(f: f)
                veil.allowsHitTesting(false)
                dashboard(short: short)
                    .foregroundStyle(ink)
                    .frame(maxWidth: 760, alignment: .leading)
                    .padding(.horizontal, 24)
                    .padding(.vertical, short ? 24 : 32)
                    .frame(width: room, height: inner)
                    .padding(f.insets)
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
    }

    /// linear-gradient(180deg, #07070800, #07070822 30%, #070708dd 76%), or the #eee9df one on paper.
    private var veil: LinearGradient {
        light
            ? dotgridFade(0xEEE9DF, [(0, 0), (0.267, 0.3), (0.933, 0.76), (0.933, 1)])
            : dotgridFade(0x070708, [(0, 0), (0.133, 0.3), (0.867, 0.76), (0.867, 1)])
    }

    private func dashboard(short: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            top.padding(.bottom, short ? 32 : 72)
            greeting
            metrics.padding(.vertical, short ? 24 : 32)
            recent
            Text("All systems operational. A good place to leave things.")
                .font(cssFont(12))
                .foregroundStyle(foot)
                .padding(.top, short ? 12 : 28)
        }
    }

    private var top: some View {
        HStack(alignment: .center) {
            HStack(spacing: 10) {
                DotgridMark()
                    .stroke(ink, style: StrokeStyle(lineWidth: 1.5 * 22 / 24, lineCap: .butt, lineJoin: .miter))
                    .frame(width: 22, height: 22)
                Text("Relay")
                    .font(cssFont(20, 570))
                    .tracking(-0.03 * 20)
            }
            .foregroundStyle(ink)
            Spacer(minLength: 12)
            HStack(spacing: 8) {
                Circle().fill(f.accent).frame(width: 6, height: 6)
                Text("Production").font(cssFont(12))
            }
            .foregroundStyle(muted)
        }
    }

    private var greeting: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Good evening, Ada.")
                .font(cssFont(13))
                .foregroundStyle(muted)
                .padding(.bottom, 10)
            Text("Everything\u{2019}s\nrunning well.")
                .font(Theme.Fonts.display(42))
                .tracking(-0.045 * 42)
                .lineSpacing(0)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 580, alignment: .leading)
                .shadow(color: light ? Color(hex: 0xEEE9DF) : Color(hex: 0x070708), radius: 9, y: 2)
        }
        .multilineTextAlignment(.leading)
    }

    private var metrics: some View {
        HStack(alignment: .top, spacing: 16) {
            metric("Requests today", value: "1.24", unit: "M")
            metric("Latency", value: "42", unit: " ms")
            metric("Uptime", value: "99.99", unit: "%")
        }
    }

    private func metric(_ label: String, value: String, unit: String) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(label)
                .font(cssFont(12))
                .foregroundStyle(muted)
                .lineLimit(1)
                .minimumScaleFactor(0.85)
            (Text(value).font(cssFont(28, 350)).tracking(-0.04 * 28)
                + Text(unit).font(cssFont(13)).foregroundStyle(muted))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var recent: some View {
        VStack(alignment: .leading, spacing: 0) {
            Hairline(color: rule)
            Text("Latest deployments")
                .font(cssFont(15, 520))
                .padding(.top, 24)
                .padding(.bottom, 20)
            row("API gateway", detail: "Production \u{00B7} v2.8.4", time: "4 minutes ago")
            row("Dashboard", detail: "Production \u{00B7} v1.12.0", time: "28 minutes ago")
        }
    }

    /// .dg-row: the live dot and name on the first line, the release under it, the time on the right.
    private func row(_ name: String, detail: String, time: String) -> some View {
        HStack(alignment: .center, spacing: 20) {
            VStack(alignment: .leading, spacing: 13 * 0.6) {
                HStack(spacing: 10) {
                    Circle().fill(f.accent).frame(width: 6, height: 6)
                    Text(name).font(cssFont(13, 450))
                }
                Text(detail)
                    .font(cssFont(13))
                    .foregroundStyle(faint)
            }
            Spacer(minLength: 0)
            Text(time)
                .font(cssFont(12))
                .foregroundStyle(faint)
                .lineLimit(1)
                .fixedSize()
        }
        .padding(.vertical, 12)
    }
}

/// The Relay mark from the demo.js SVG (24 by 24): "M3 17 12 3l9 14M6 13h12M3 21h18", an A over a baseline.
private struct DotgridMark: Shape {
    func path(in rect: CGRect) -> Path {
        let s = min(rect.width, rect.height) / 24
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            CGPoint(x: rect.minX + x * s, y: rect.minY + y * s)
        }
        var path = Path()
        path.move(to: p(3, 17))
        path.addLine(to: p(12, 3))
        path.addLine(to: p(21, 17))
        path.move(to: p(6, 13))
        path.addLine(to: p(18, 13))
        path.move(to: p(3, 21))
        path.addLine(to: p(21, 21))
        return path
    }
}
