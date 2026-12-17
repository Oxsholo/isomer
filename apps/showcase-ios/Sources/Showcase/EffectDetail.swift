import SwiftUI

/// One effect full-bleed on its real content, live: a finger, the phone's tilt or a press drives it. The sheet holds
/// the presets, the knobs and the parity read-out; one-shot effects get a replay button in the bar.
struct EffectDetail: View {
    let name: String
    let handoff: Handoff?

    /// With a `handoff` (from a link) the knobs start at its values and the clock at its `t0`, so the effect continues
    /// at the phase the site had. Without one: defaults and t = 0.
    init(name: String, handoff: Handoff? = nil) {
        self.name = name
        self.handoff = handoff
    }

    var body: some View {
        if let effect = Catalog.effect(named: name) {
            EffectScreen(effect: effect, handoff: handoff)
        } else {
            Text("Unknown effect: \(name)")
                .font(Theme.Fonts.body)
                .foregroundStyle(Theme.text2)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Theme.bg.ignoresSafeArea())
        }
    }
}

private struct EffectScreen: View {
    let effect: CatalogEffect
    @State private var knobs: KnobValues
    @State private var model: LiveModel
    @State private var showPanel = false

    /// The panel's resting height; the content above keeps clear of it.
    private static let peek: CGFloat = 84

    init(effect: CatalogEffect, handoff: Handoff?) {
        self.effect = effect
        _knobs = State(initialValue: handoff?.knobs ?? effect.defaults)
        _model = State(initialValue: LiveModel(effect: effect, t0: handoff?.t0 ?? 0))
    }

    private var oneShot: Bool { OneShot.names.contains(effect.name) }

    /// Komorebi, Halftone and the pale presets of others draw a light page, so the bar switches to dark controls.
    private var paper: Bool { DemoScene.paper(effect.name, KnobReader(effect: effect, values: knobs)) }

    var body: some View {
        LiveStage(model: model, knobs: $knobs, bottomReserve: Self.peek + 12)
            .navigationTitle(effect.title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(.hidden, for: .navigationBar)
            // Demo surfaces are dark in both themes, so the bar's controls are light, except over Komorebi's paper.
            .toolbarColorScheme(paper ? .light : .dark, for: .navigationBar)
            // The status bar follows the page's scheme, not the app theme: light text over the dark demos, dark over
            // paper. The panel sheet keeps the app theme (it sets its own).
            .preferredColorScheme(paper ? .light : .dark)
            .toolbar {
                if oneShot {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button(action: replay) {
                            Image(systemName: "arrow.counterclockwise")
                        }
                        .accessibilityLabel("Replay")
                    }
                }
            }
            .tint(paper ? Color(hex: 0x33291F) : Theme.onDemo)
            .task {
                // Let the push finish before the sheet rises.
                try? await Task.sleep(nanoseconds: 350_000_000)
                showPanel = true
            }
            .onDisappear { showPanel = false }
            .sheet(isPresented: $showPanel) {
                EffectPanel(effect: effect, knobs: $knobs, onReplay: oneShot ? { replay() } : nil, onReset: reset)
                    .presentationDetents([.height(Self.peek), .medium, .large])
                    .presentationBackgroundInteraction(.enabled(upThrough: .medium))
                    .presentationBackground(Theme.surface)
                    .presentationCornerRadius(Theme.Radius.stage)
                    .presentationDragIndicator(.visible)
                    .interactiveDismissDisabled()
            }
    }

    private func replay() {
        model.replay(KnobReader(effect: effect, values: knobs))
    }

    private func reset() {
        withAnimation(Theme.Motion.pill) { knobs = effect.defaults }
        model.reset()
    }
}
