import SwiftUI

// One-shot moments, each a transparent effect over host content: Wax Seal, Bearing, Euler Coin.

/// Wax Seal: an order confirmation sealed in wax. Confirm (or the replay button) stamps it again. Confirm also
/// reads Confirmed, and a second press puts it back, as on the web.
struct ReceiptDemo: View {
    let f: DemoFrame
    @State private var confirmed = false
    private let ink = Color(hex: 0xF3F1EC)
    private let dim = Color(hex: 0xA6A29B)
    private let faint = Color(hex: 0x6F6C67)

    var body: some View {
        // No spacers: the receipt is offered the whole height, so the stamp grows toward 320 points when it fits.
        receipt
            .padding(.horizontal, 20)
            .padding(.vertical, 12)
            .padding(f.insets)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color(hex: 0x070708))
    }

    private var receipt: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 9) {
                Path { p in
                    p.move(to: CGPoint(x: 5, y: 18))
                    p.addLine(to: CGPoint(x: 5, y: 6))
                    p.addLine(to: CGPoint(x: 19, y: 18))
                    p.addLine(to: CGPoint(x: 19, y: 6))
                }
                .stroke(ink, style: StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round))
                .frame(width: 24, height: 24)
                Text("Northline").font(cssFont(15, 600)).tracking(-0.37)
            }
            Text("It\u{2019}s yours.").font(cssFont(32, 560)).tracking(-0.045 * 32).padding(.top, 24)
            Text("A little more light, on its way to you.").font(cssFont(14)).foregroundStyle(dim).padding(.top, 6)
            HStack {
                Text("Order #NL-1048").font(cssFont(12)).foregroundStyle(dim)
                Spacer()
                HStack(spacing: 5) {
                    Image(systemName: "checkmark").font(.system(size: 9, weight: .bold))
                    Text("Paid").font(cssFont(11, 500))
                }
                .padding(.horizontal, 9)
                .padding(.vertical, 4)
                .background(Capsule().fill(ink.opacity(0.065)))
            }
            .padding(.top, 24)
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 3) {
                    Text("Studio desk lamp").font(cssFont(14, 530)).tracking(-0.2)
                    Text("Brushed aluminium \u{00B7} Qty 1").font(cssFont(12)).foregroundStyle(faint)
                }
                Spacer()
                Text("$248.00").font(cssFont(14, 500))
            }
            .padding(.vertical, 17)
            .overlay(alignment: .top) { Hairline(color: ink.opacity(0.07)) }
            .overlay(alignment: .bottom) { Hairline(color: ink.opacity(0.07)) }
            .padding(.top, 12)
            ZStack(alignment: .bottom) {
                EffectLayer(f: f)
                Text("Sealed with care.").font(cssFont(11)).foregroundStyle(faint).padding(.bottom, 7)
            }
            .frame(minHeight: 190, idealHeight: 320, maxHeight: 320)
            .padding(.horizontal, -12)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("A rosette stamped into deep red wax")
            DemoButton(title: confirmed ? "Confirmed" : "Confirm", trailingImage: confirmed ? nil : "arrow.right",
                       font: cssFont(13, 550), foreground: ink, background: Color(hex: 0x222226), height: 46,
                       action: { confirmed.toggle(); f.actions.replay() })
                .padding(.top, 14)
            Text("Your receipt is saved. We\u{2019}ll take it from here.")
                .font(cssFont(11))
                .foregroundStyle(faint)
                .frame(maxWidth: .infinity)
                .padding(.top, 12)
        }
        .foregroundStyle(ink)
        .padding(24)
        .frame(maxWidth: 456)
        .background(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .fill(Color(hex: 0x121214))
                .shadow(color: .black.opacity(0.8), radius: 40, y: 30)
        )
        .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Color.white.opacity(0.05)))
        .frame(maxWidth: .infinity)
    }
}

/// Bearing: a settings list whose switches are steel balls in milled grooves. Tapping a row rolls its ball.
struct SettingsDemo: View {
    let f: DemoFrame

    private static let rows: [(icon: String, label: String, note: String)] = [
        ("wifi", "Download on Wi-Fi only", "Large files wait for Wi-Fi"),
        ("iphone.radiowaves.left.and.right", "Haptics", "A small tap on every switch"),
        ("moon", "Night shift", "Warmer screen after sunset"),
    ]

    var body: some View {
        VStack(spacing: 22) {
            Spacer(minLength: 0)
            VStack(alignment: .leading, spacing: 0) {
                Text("Settings").font(cssFont(28, 600)).tracking(-0.035 * 28).padding(.leading, 4)
                Text("Downloads and display").font(cssFont(13)).foregroundStyle(Color(hex: 0x6F6C67))
                    .padding(.leading, 4).padding(.top, 18).padding(.bottom, 8)
                VStack(spacing: 0) {
                    ForEach(0..<Self.rows.count, id: \.self) { i in
                        if i > 0 { Hairline().padding(.leading, 48).padding(.trailing, 14) }
                        row(i)
                    }
                }
                .padding(.vertical, 4)
                .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color(hex: 0x121214)))
                .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Color.white.opacity(0.045)))
            }
            .frame(maxWidth: 440)
            Text("Tap a row to switch it").font(cssFont(13)).foregroundStyle(Color(hex: 0x6F6C67))
            Spacer(minLength: 0)
        }
        .foregroundStyle(Color(hex: 0xF3F1EC))
        .padding(.horizontal, 20)
        .padding(f.insets)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(DemoRoom(center: UnitPoint(x: 0.5, y: 0.42)))
        .sensoryFeedback(.selection, trigger: f.live ? f.rows.map(\.on) : [])
    }

    private func row(_ i: Int) -> some View {
        let item = Self.rows[i]
        let state = f.rows[i]
        let width = CGFloat(f.k.f("width"))
        return Button { f.actions.toggleRow(i) } label: {
            HStack(spacing: 12) {
                Image(systemName: item.icon)
                    .font(.system(size: 17))
                    .foregroundStyle(Color(hex: 0xA6A29B))
                    .frame(width: 22, height: 22)
                VStack(alignment: .leading, spacing: 1) {
                    Text(item.label).font(cssFont(15, 520)).tracking(-0.18)
                    Text(item.note).font(cssFont(13)).foregroundStyle(Color(hex: 0xA6A29B))
                }
                Spacer(minLength: 8)
                // The groove plus a 2 point margin; the shader centres the groove and leaves the rest clear.
                EffectLayer(f: DemoFrame(effect: f.effect, t: state.t, k: f.k), extra: ["on": state.on ? 1 : 0])
                    .frame(width: width + 4, height: (width * 0.6).rounded() + 4)
                    .padding(.trailing, -2)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 12)
            .frame(minHeight: 68)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(item.label)
        .accessibilityValue(state.on ? "On" : "Off")
        .accessibilityAddTraits(.isToggle)
    }
}

/// Euler Coin: a reward moment. The coin drops, lands on its rim and settles; the balance counts up as it lands.
struct RewardDemo: View {
    let f: DemoFrame
    private static let from = 1200, gain = 50, goal = 1500

    var body: some View {
        let metal = f.k.color("metalColor")
        let value = Self.value(at: Double(f.t))
        let shown = min(max((Double(f.t) - OneShot.coinLand) / 0.18, 0), 1)
        VStack(spacing: 0) {
            Spacer(minLength: 0)
            EffectLayer(f: f)
                .frame(width: 280, height: 252)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("A gold coin drops and settles flat")
            Text("You earned 50 points").font(cssFont(27, 600)).tracking(-0.032 * 27)
            Text("Added to your Northline balance.").font(cssFont(15)).foregroundStyle(Color(hex: 0xA6A29B)).padding(.top, 8)
            VStack(spacing: 0) {
                HStack(spacing: 12) {
                    Text("Balance").font(cssFont(13.5)).foregroundStyle(Color(hex: 0xA6A29B))
                    Spacer()
                    Text("+50")
                        .font(cssFont(12, 600))
                        .foregroundStyle(metal)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 2)
                        .background(Capsule().fill(metal.opacity(0.13)))
                        .opacity(shown)
                    Text(grouped(value)).font(cssFont(22, 600)).tracking(-0.44).monospacedDigit()
                    Text("pts").font(cssFont(13.5)).foregroundStyle(Color(hex: 0xA6A29B))
                }
                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        Capsule().fill(Color(hex: 0x222226))
                        Capsule().fill(metal).frame(width: geo.size.width * CGFloat(value) / CGFloat(Self.goal))
                    }
                }
                .frame(height: 6)
                .padding(.top, 14)
                .padding(.bottom, 10)
                HStack {
                    Text("Gold tier at 1,500")
                    Spacer()
                    HStack(spacing: 0) {
                        Text(grouped(Self.goal - value)).foregroundStyle(Color(hex: 0xA6A29B)).monospacedDigit()
                        Text(" to go")
                    }
                }
                .font(cssFont(13))
                .foregroundStyle(Color(hex: 0x6F6C67))
            }
            .padding(EdgeInsets(top: 18, leading: 20, bottom: 16, trailing: 20))
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color(hex: 0x121214)))
            .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Color(hex: 0xF3F1EC, opacity: 0.05)))
            .padding(.top, 26)
            DemoButton(title: "Replay", systemImage: "arrow.counterclockwise", font: cssFont(14, 550),
                       foreground: Color(hex: 0xF3F1EC), background: Color(hex: 0x19191C), height: 44,
                       stroke: Color(hex: 0xF3F1EC, opacity: 0.06), fullWidth: false, action: f.actions.replay)
                .padding(.top, 20)
            Spacer(minLength: 0)
        }
        .foregroundStyle(Color(hex: 0xF3F1EC))
        .frame(maxWidth: 380)
        .padding(.horizontal, 20)
        .padding(f.insets)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(DemoRoom(center: UnitPoint(x: 0.5, y: 0.3)))
    }

    /// The points arrive with the coin: counted from the moment it lands, easing out over 1.1 seconds.
    static func value(at t: Double) -> Int {
        let x = min(max((t - OneShot.coinLand) / 1.1, 0), 1)
        let p = 1 - pow(1 - x, 3)
        return Int((Double(from) + Double(gain) * p).rounded())
    }
}
