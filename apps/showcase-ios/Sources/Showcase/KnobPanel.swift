import SwiftUI

/// The detail view's sheet. At rest it shows the name, the score and Share clip; pulled up it shows the presets,
/// one control per knob (generated from the catalog, so from effects/<name>/knobs.json and the spec's ranges)
/// and the parity read-out.
struct EffectPanel: View {
    let effect: CatalogEffect
    @Binding var knobs: KnobValues
    let onReplay: (() -> Void)?
    let onReset: () -> Void

    @AppStorage(Appearance.key) private var appearance = "dark"
    @State private var progress: Double?
    @State private var clip: ClipItem?
    @State private var errorText: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                header
                if let errorText {
                    Text(errorText)
                        .font(Theme.Fonts.caption)
                        .foregroundStyle(Theme.fail)
                        .padding(.top, 8)
                }
                Text(effect.summary)
                    .font(Theme.Fonts.body)
                    .foregroundStyle(Theme.text2)
                    .lineSpacing(4)
                    .padding(.top, 22)
                Text("Shown on: \(effect.caption).")
                    .font(Theme.Fonts.caption)
                    .foregroundStyle(Theme.text3)
                    .padding(.top, 8)
                PresetRow(effect: effect, knobs: $knobs)
                    .padding(.top, 24)
                // The site's panel (EffectDoc.tsx): the core knobs open, then each group folded under its header in
                // the fixed group order, with its knob count.
                VStack(spacing: 18) {
                    ForEach(effect.knobs.filter { effect.isCore($0) }) { knob in
                        KnobRow(knob: knob, knobs: $knobs)
                    }
                }
                .padding(.top, 22)
                VStack(spacing: 8) {
                    ForEach(CatalogKnob.groups, id: \.self) { group in
                        let grouped = effect.knobs.filter { !effect.isCore($0) && $0.panelGroup == group }
                        if !grouped.isEmpty {
                            KnobGroupSection(title: group, knobs: grouped, values: $knobs)
                        }
                    }
                }
                .padding(.top, 22)
                HStack(spacing: 10) {
                    PageButton(title: "Reset", systemImage: "arrow.uturn.backward", action: onReset)
                    if let onReplay {
                        PageButton(title: "Replay", systemImage: "arrow.counterclockwise", action: onReplay)
                    }
                }
                .padding(.top, 22)
                if effect.parity != nil {
                    Rectangle().fill(Theme.edge).frame(height: 1).padding(.vertical, 28)
                    ParityPanel(effect: effect)
                }
            }
            .padding(.horizontal, Theme.Space.gutter)
            .padding(.top, 22)
            .padding(.bottom, 40)
        }
        .scrollIndicators(.hidden)
        .tint(Theme.accent)
        .preferredColorScheme(Appearance.scheme(appearance))
        .sheet(item: $clip) { item in
            ShareSheet(url: item.url)
        }
    }

    private var header: some View {
        HStack(alignment: .center, spacing: 10) {
            VStack(alignment: .leading, spacing: 4) {
                Text(effect.title)
                    .font(Theme.Fonts.display(26))
                    .tracking(-0.04 * 26)
                    .foregroundStyle(Theme.text)
                Text(effect.category)
                    .font(Theme.Fonts.caption)
                    .foregroundStyle(Theme.text3)
            }
            Spacer(minLength: 8)
            ParityChip(parity: effect.parity)
            Button(action: share) {
                Group {
                    if let progress {
                        ProgressView(value: progress).tint(Theme.accent).frame(width: 56)
                    } else {
                        Label("Share clip", systemImage: "square.and.arrow.up").labelStyle(.iconOnly)
                    }
                }
                .font(.system(size: 15, weight: .medium))
                .foregroundStyle(Theme.text)
                .frame(minWidth: 40, minHeight: 40)
                .background(Circle().fill(Theme.surface2).opacity(progress == nil ? 1 : 0))
            }
            .buttonStyle(PressStyle(scale: 0.92))
            .disabled(progress != nil)
            .accessibilityLabel("Share a four second clip")
        }
    }

    private func share() {
        guard progress == nil else { return }
        errorText = nil
        progress = 0
        let current = knobs
        Task {
            do {
                let url = try await ClipRecorder.record(effect: effect, knobs: current) { progress = $0 }
                clip = ClipItem(url: url)
            } catch {
                errorText = error.localizedDescription
            }
            progress = nil
        }
    }
}

/// Default plus the presets from the site's notes. The active one has the lit edge.
struct PresetRow: View {
    let effect: CatalogEffect
    @Binding var knobs: KnobValues

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(effect.allPresets) { preset in
                    let values = effect.applying(preset)
                    let active = values == knobs
                    Button {
                        withAnimation(Theme.Motion.pill) { knobs = values }
                    } label: {
                        HStack(spacing: 7) {
                            if let swatch = effect.knobs.first(where: { $0.kind == .color }).flatMap({ values[$0.name]?.hex }) {
                                Circle().fill(Theme.color(hex: swatch)).frame(width: 10, height: 10)
                            }
                            Text(preset.name).font(Theme.Fonts.label)
                        }
                        .foregroundStyle(active ? Theme.text : Theme.text2)
                        .padding(.horizontal, 12)
                        .frame(height: 34)
                        .background(Capsule().fill(active ? Theme.accentSoft : Theme.surface2))
                        .overlay(Capsule().strokeBorder(active ? Theme.accent : .clear, lineWidth: 1))
                    }
                    .buttonStyle(PressStyle(scale: 0.95))
                }
            }
        }
    }
}

/// One folded group of knobs (Colour, Light, Shape, Motion, Texture, Interaction): a header row with + or -, the
/// group's name and its count, closed until tapped, as the site's `details.knob-group`.
struct KnobGroupSection: View {
    let title: String
    let knobs: [CatalogKnob]
    @Binding var values: KnobValues
    @State private var open = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button {
                withAnimation(Theme.Motion.pill) { open.toggle() }
            } label: {
                HStack(spacing: 10) {
                    Image(systemName: open ? "minus" : "plus")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(Theme.text2)
                        .frame(width: 12)
                    Text(title).font(Theme.Fonts.label).foregroundStyle(Theme.text)
                    Spacer(minLength: 8)
                    Text("\(knobs.count)").font(Theme.Fonts.caption).monospacedDigit().foregroundStyle(Theme.text3)
                }
                .padding(.horizontal, 14)
                .frame(minHeight: 44)
                .background(RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous).fill(Theme.surface2))
                .overlay(RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous)
                    .strokeBorder(Theme.edge, lineWidth: 1))
                .contentShape(Rectangle())
            }
            .buttonStyle(PressStyle(scale: 0.985))
            .accessibilityLabel("\(title), \(knobs.count) knobs")
            .accessibilityValue(open ? "Open" : "Closed")
            .accessibilityHint(open ? "Folds the group" : "Shows the group's knobs")
            if open {
                VStack(spacing: 18) {
                    ForEach(knobs) { knob in
                        KnobRow(knob: knob, knobs: $values)
                    }
                }
                .padding(.top, 16)
                .padding(.bottom, 10)
                .transition(.opacity)
            }
        }
    }
}

/// One knob: a slider over the site's range for a float, a colour well for a colour. The label is the site's
/// (the prop name in words: `cellSize` reads "Cell size").
struct KnobRow: View {
    let knob: CatalogKnob
    @Binding var knobs: KnobValues

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text(Self.label(knob.name)).font(Theme.Fonts.label).foregroundStyle(Theme.text)
                Spacer()
                switch knob.kind {
                case .float:
                    Text(Self.format(number, step: knob.step))
                        .font(.system(size: 13, weight: .medium))
                        .monospacedDigit()
                        .foregroundStyle(Theme.text2)
                case .color:
                    Text(hex).font(.system(size: 13, weight: .medium)).foregroundStyle(Theme.text2)
                    ColorPicker("", selection: colorBinding, supportsOpacity: false).labelsHidden()
                }
            }
            if knob.kind == .float {
                Slider(value: numberBinding, in: knob.min...knob.max)
            }
            if !knob.note.isEmpty {
                Text(knob.note).font(Theme.Fonts.caption).foregroundStyle(Theme.text3).lineSpacing(2)
            }
        }
    }

    private var number: Double { knobs[knob.name]?.double ?? knob.number }
    private var hex: String { knobs[knob.name]?.hex ?? knob.hex }

    private var numberBinding: Binding<Double> {
        Binding(get: { number }, set: { value in
            let snapped = knob.step > 0 ? (value / knob.step).rounded() * knob.step : value
            knobs[knob.name] = .number(knob.clamped(snapped))
        })
    }

    private var colorBinding: Binding<Color> {
        Binding(get: { Theme.color(hex: hex) }, set: { knobs[knob.name] = .color(Theme.hex(from: $0)) })
    }

    /// EffectDoc.tsx `label`: split camelCase into words, lower-case them, capitalise the first.
    static func label(_ name: String) -> String {
        var words = ""
        var previous: Character?
        for ch in name {
            if ch.isUppercase, let p = previous, p.isLowercase { words.append(" ") }
            words.append(ch)
            previous = ch
        }
        let lower = words.lowercased()
        return lower.prefix(1).uppercased() + lower.dropFirst()
    }

    static func format(_ v: Double, step: Double) -> String {
        step >= 1 ? String(format: "%.0f", v) : step >= 0.1 ? String(format: "%.1f", v) : String(format: "%.2f", v)
    }
}
