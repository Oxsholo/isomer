import SwiftUI

/// Glasscast: a pricing page whose featured plan is a glass card on a lit table. The page measures the card and
/// feeds its rectangle to the shader, which draws the table and the light the card throws.
struct PricingDemo: View {
    let f: DemoFrame
    @State private var yearly = true
    /// The plan's button picks the plan and says so; a second press undoes it, as on the web.
    @State private var picked = false
    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    private var light: Color { f.k.color("lightColor") }

    var body: some View {
        GeometryReader { stage in
            VStack(spacing: 0) {
                nav
                header
                featured(stage: stage.size).padding(.top, 4)
                Spacer(minLength: 0)
            }
            .foregroundStyle(ink)
            .padding(.horizontal, 20)
            .padding(f.insets)
            .frame(width: stage.size.width, height: stage.size.height, alignment: .top)
            .coordinateSpace(.named("pricing"))
            .backgroundPreferenceValue(GlassCardKey.self) { anchor in
                GeometryReader { geo in
                    let r = anchor.map { geo[$0] } ?? .zero
                    EffectLayer(f: f, extra: ["cardX": Float(r.minX), "cardY": Float(r.minY), "cardW": Float(r.width),
                                              "cardH": Float(r.height), "cornerRadius": 24])
                }
            }
        }
    }

    private var nav: some View {
        HStack {
            HStack(spacing: 10) {
                RoundedRectangle(cornerRadius: 6, style: .continuous)
                    .fill(LinearGradient(colors: [Color(hex: 0xFFECD6, opacity: 0.9), Color(hex: 0xFFECD6, opacity: 0.25)],
                                         startPoint: .topLeading, endPoint: .bottomTrailing))
                    .overlay(RoundedRectangle(cornerRadius: 6, style: .continuous).strokeBorder(Color.white.opacity(0.25)))
                    .frame(width: 20, height: 20)
                Text("Northlight").font(cssFont(15.5, 620)).tracking(-0.15)
            }
            Spacer()
            Text("Sign in").font(cssFont(14)).foregroundStyle(dim)
        }
        .frame(height: 56)
    }

    private var header: some View {
        VStack(spacing: 0) {
            Text("Plans that grow with the work")
                .font(cssFont(32, 600))
                .tracking(-0.04 * 32)
                .multilineTextAlignment(.center)
            Text("Start free. Upgrade when your team does, cancel whenever you like.")
                .font(cssFont(14.5))
                .foregroundStyle(dim)
                .multilineTextAlignment(.center)
                .frame(maxWidth: 300)
                .padding(.top, 10)
            HStack(spacing: 0) {
                period("Monthly", yearly: false)
                period("Yearly", yearly: true)
            }
            .padding(4)
            .background(Capsule().fill(Color.white.opacity(0.045)))
            .overlay(Capsule().strokeBorder(Color.white.opacity(0.06)))
            .padding(.top, 18)
        }
        .padding(.top, 8)
        .padding(.bottom, 22)
    }

    private func period(_ title: String, yearly value: Bool) -> some View {
        Button {
            withAnimation(Theme.Motion.pill) { yearly = value }
        } label: {
            HStack(spacing: 6) {
                Text(title).foregroundStyle(yearly == value ? ink : dim)
                if value { Text("save 20%").foregroundStyle(light).font(cssFont(13.5, 560)) }
            }
            .font(cssFont(13.5, 520))
            .padding(.horizontal, 16)
            .padding(.vertical, 7)
            .background { if yearly == value { Capsule().fill(Color.white.opacity(0.09)) } }
        }
        .buttonStyle(.plain)
    }

    private func featured(stage: CGSize) -> some View {
        let lamp = CGPoint(x: CGFloat(f.k.f("px")) * stage.width, y: CGFloat(1 - f.k.f("py")) * stage.height)
        return VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("Pro").font(cssFont(15, 600))
                Spacer()
                Text("Most popular")
                    .font(cssFont(12, 560))
                    .foregroundStyle(light)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(Capsule().fill(light.opacity(0.12)))
            }
            Text("For makers who ship every week.").font(cssFont(14)).foregroundStyle(dim).padding(.top, 6)
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(yearly ? "$19" : "$24").font(cssFont(40, 600)).tracking(-0.045 * 40).contentTransition(.numericText())
                Text("per month").font(cssFont(14)).foregroundStyle(dim)
            }
            .padding(.top, 20)
            Text(yearly ? "Billed yearly at $228" : "Billed monthly")
                .font(cssFont(12.5))
                .foregroundStyle(Color(hex: 0x6F6C67))
                .padding(.top, 4)
            DemoButton(title: picked ? "Trial starts today" : "Start a 14 day trial", systemImage: picked ? "checkmark" : nil,
                       foreground: picked ? ink : Color(hex: 0x141210), background: picked ? .clear : Color(hex: 0xF6EDE1),
                       stroke: picked ? light.opacity(0.55) : .clear, action: { picked.toggle() })
                .shadow(color: light.opacity(picked ? 0 : 0.5), radius: 12, y: 8)
                .padding(.top, 18)
            Hairline(color: Color(hex: 0xFFECD6, opacity: 0.08)).padding(.top, 20)
            VStack(alignment: .leading, spacing: 8) {
                ForEach(["Unlimited projects", "200 GB of storage", "Version history for a year",
                         "Custom domains and analytics", "Priority support"], id: \.self) { item in
                    HStack(spacing: 10) {
                        Image(systemName: "checkmark").font(.system(size: 11, weight: .bold)).foregroundStyle(light)
                        Text(item).font(cssFont(14)).foregroundStyle(Color(hex: 0xE4DFD7))
                    }
                }
            }
            .padding(.top, 18)
        }
        .padding(22)
        .background { GlassFace(lamp: lamp, light: light) }
        .anchorPreference(key: GlassCardKey.self, value: .bounds) { $0 }
    }
}

/// The card's rectangle, read by the effect layer behind the page.
private struct GlassCardKey: PreferenceKey {
    static let defaultValue: Anchor<CGRect>? = nil
    static func reduce(value: inout Anchor<CGRect>?, nextValue: () -> Anchor<CGRect>?) { value = value ?? nextValue() }
}

/// The glass itself: a sheen centred on the lamp and an edge lit on the lamp's side (glasscast/web/demo.js).
private struct GlassFace: View {
    let lamp: CGPoint
    let light: Color

    var body: some View {
        GeometryReader { geo in
            let r = geo.frame(in: .named("pricing"))
            let centre = CGPoint(x: (lamp.x - r.minX) / max(r.width, 1), y: (lamp.y - r.minY) / max(r.height, 1))
            let dx = centre.x - 0.5, dy = centre.y - 0.5
            let n = max((dx * dx + dy * dy).squareRoot(), 0.001)
            let shape = RoundedRectangle(cornerRadius: 24, style: .continuous)
            shape
                .fill(LinearGradient(colors: [Color(hex: 0x28241F, opacity: 0.46), Color(hex: 0x161412, opacity: 0.58)],
                                     startPoint: .top, endPoint: .bottom))
                .overlay(shape.fill(RadialGradient(colors: [Color(hex: 0xFFE6C8, opacity: 0.11), .clear],
                                                   center: UnitPoint(x: centre.x, y: centre.y), startRadius: 0, endRadius: 330)))
                .overlay(shape.strokeBorder(LinearGradient(
                    colors: [Color(hex: 0xFFEEDA, opacity: 0.34), Color(hex: 0xFFECD6, opacity: 0.08), light.opacity(0.16)],
                    startPoint: UnitPoint(x: 0.5 + dx / n * 0.5, y: 0.5 + dy / n * 0.5),
                    endPoint: UnitPoint(x: 0.5 - dx / n * 0.5, y: 0.5 - dy / n * 0.5)), lineWidth: 1))
        }
    }
}
