import SwiftUI

struct NativeLiquidGlassView: View {
    @State private var start = Date()
    @State private var interactive = TestMode.f("interactive", 0) > 0.5
    private var frozen: Bool { TestMode.env["ISOMER_T"] != nil }

    var body: some View {
        Group {
            if frozen {
                scene(t: TestMode.t)
            } else {
                TimelineView(.animation) { context in
                    scene(t: Float(max(0, context.date.timeIntervalSince(start))))
                }
            }
        }
        .background(.black)
        .preferredColorScheme(.dark)
    }

    private func scene(t: Float) -> some View {
        ZStack {
            AuroraView(t: t)
            VStack(spacing: 24) {
                if #available(iOS 26, *) {
                    GlassEffectContainer {
                        if interactive {
                            cardContent
                                .glassEffect(.regular.interactive(), in: .rect(cornerRadius: 28))
                        } else {
                            cardContent
                                .glassEffect(.regular, in: .rect(cornerRadius: 28))
                        }
                    }
                } else {
                    cardContent
                        .background(.ultraThinMaterial,
                            in: RoundedRectangle(cornerRadius: 28, style: .circular))
                }
                if !frozen {
                    Toggle("Interactive", isOn: $interactive)
                        .tint(.cyan)
                        .frame(width: 240)
                }
            }
        }
        .ignoresSafeArea()
    }

    private var cardContent: some View {
        VStack(alignment: .leading, spacing: 12) {
            Image(systemName: "sparkles")
                .font(.system(size: 28, weight: .medium))
            Text("Liquid Glass")
                .font(.system(size: 24, weight: .semibold))
            Text(interactive ? "Touch the glass" : "Aurora, through glass")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
        .foregroundStyle(.white)
        .padding(28)
        .frame(width: 280, height: 190, alignment: .leading)
        .contentShape(RoundedRectangle(cornerRadius: 28, style: .circular))
    }
}
