import SwiftUI

// The public catalog's shape. The data is Sources/Generated/Catalog.swift, written by scripts/gen-catalog.mjs from
// catalog.json, effects/<name>/knobs.json, specs/<name>.yaml and the effect's parity record; rerun the script
// after any of those change. Knob values travel as KnobValues: numbers, or colours as "#RRGGBB".

enum Catalog {
    static func effect(named name: String) -> CatalogEffect? {
        effects.first { $0.name == name }
    }

    static func members(of category: String) -> [CatalogEffect] {
        effects.filter { $0.category == category }
    }
}

enum KnobValue: Equatable {
    case number(Double)
    case color(String)

    /// The float, or nil for a colour. (Not named `number`: that is the case.)
    var double: Double? {
        if case .number(let v) = self { return v }
        return nil
    }

    var hex: String? {
        if case .color(let v) = self { return v }
        return nil
    }
}

typealias KnobValues = [String: KnobValue]

/// A knob the user tunes: a float with the site's slider range, or a colour.
struct CatalogKnob: Identifiable {
    enum Kind { case float, color }

    let name: String
    let kind: Kind
    /// Float default (0 for colours).
    let number: Double
    /// Colour default "#RRGGBB" (empty for floats).
    let hex: String
    let min: Double
    let max: Double
    let step: Double
    /// One line from apps/site/src/lib/effect-notes.json; may be empty.
    let note: String
    var group: String? = nil
    var core: Bool? = nil

    static let groups = ["Colour", "Light", "Shape", "Motion", "Texture", "Interaction"]
    var panelGroup: String {
        if let group { return group }
        if kind == .color { return "Colour" }
        let key = name.lowercased()
        if ["speed", "drift", "rate", "weight", "damping"].contains(where: { key.contains($0) }) { return "Motion" }
        if ["grain", "noise", "wear"].contains(where: { key.contains($0) }) { return "Texture" }
        if ["follow", "tilt", "depth", "reach"].contains(where: { key.contains($0) }) { return "Interaction" }
        if ["light", "sheen", "glow", "gloss", "intensity", "exposure"].contains(where: { key.contains($0) }) { return "Light" }
        return "Shape"
    }
    var id: String { name }
    var defaultValue: KnobValue { kind == .color ? .color(hex) : .number(number) }

    func clamped(_ v: Double) -> Double { Swift.min(Swift.max(v, min), max) }
}

/// A live input (pointer, tilt, press, a switch) with its resting value. The demo drives it; it is not a knob.
struct CatalogInput {
    let name: String
    let value: Double
}

struct CatalogPreset: Identifiable {
    let name: String
    let knobs: KnobValues
    var id: String { name }
}

/// the effect's parity record: the score, the base frames that were scored and the deliberate mistakes it caught.
struct CatalogParity {
    struct Frame: Identifiable {
        let t: Double
        let headline: Double
        /// Share of pixels that differ, 0...1.
        let pixelRatio: Double
        /// Largest channel gap, out of 255.
        let chanMax: Double
        /// Largest regional colour shift (dE2000).
        let regionDE: Double
        var id: Double { t }
    }

    struct Mistake: Identifiable {
        let name: String
        let caught: Bool
        let headline: Double
        var id: String { name }
    }

    let min: Double
    let mean: Double
    let pass: Bool
    let passLine: Double
    let date: String
    let device: String
    let web: String
    let frames: [Frame]
    let mistakes: [Mistake]

    /// The three raw numbers, worst over the base frames (apps/site/src/lib/catalog.ts rawNumbers).
    var differText: String { String(format: "%.2f%%", (frames.map(\.pixelRatio).max() ?? 0) * 100) }
    var gapText: String { "\(Int((frames.map(\.chanMax).max() ?? 0).rounded())) of 255" }
    var shiftText: String { String(format: "%.2f", frames.map(\.regionDE).max() ?? 0) }
    var caught: Int { mistakes.filter(\.caught).count }

    /// "100" or "99.4": the chip form. The panel shows one decimal always.
    static func short(_ v: Double) -> String {
        v == v.rounded() ? String(Int(v)) : String(format: "%.1f", v)
    }
}

struct CatalogEffect: Identifiable, Hashable {
    let name: String
    let title: String
    let category: String
    /// background, surface or micro (from the spec).
    let kind: String
    /// What the demo shows, from catalog.json ("A travel booking confirmation").
    let caption: String
    /// The spec's description.
    let summary: String
    /// The poster moment: reduced motion shows this frame and stops.
    let posterT: Double
    let knobs: [CatalogKnob]
    let inputs: [CatalogInput]
    let presets: [CatalogPreset]
    let parity: CatalogParity?

    var id: String { name }
    static func == (a: CatalogEffect, b: CatalogEffect) -> Bool { a.name == b.name }
    func hash(into hasher: inout Hasher) { hasher.combine(name) }

    var kindTitle: String { kind.prefix(1).uppercased() + kind.dropFirst() }

    func isCore(_ knob: CatalogKnob) -> Bool {
        if knobs.contains(where: { $0.core != nil }) { return knob.core == true }
        return knobs.prefix(4).contains(where: { $0.name == knob.name })
    }

    var defaults: KnobValues {
        var out: KnobValues = [:]
        for k in knobs { out[k.name] = k.defaultValue }
        return out
    }

    func knob(_ name: String) -> CatalogKnob? { knobs.first { $0.name == name } }

    /// Default plus the preset's values; a preset never carries unknown names past this point.
    func applying(_ preset: CatalogPreset) -> KnobValues {
        var out = defaults
        for (key, value) in preset.knobs where knob(key) != nil { out[key] = value }
        return out
    }

    /// Presets shown in the panel: Default first, then the notes' presets.
    var allPresets: [CatalogPreset] {
        [CatalogPreset(name: "Default", knobs: [:])] + presets
    }
}

/// Reads one frame's values: live inputs first, then the user's knobs, then the catalog defaults.
/// `f` is a float and `c` a colour as the SIMD3<Float> the generated views take.
struct KnobReader {
    let effect: CatalogEffect
    var values: KnobValues
    var inputs: [String: Float] = [:]
    /// A trail effect's pointer samples this frame (TrailRig); empty for everything else.
    var trail: [SIMD3<Float>] = []
    /// Scene views (Swing) only: true hands the view its own clock (`t: nil`), so it carries its springs across
    /// `kick` changes. The detail page sets it; cards and the frozen clock leave it false and pass `t`.
    var sceneClock = false

    func f(_ name: String) -> Float {
        if let v = inputs[name] { return v }
        if let v = values[name]?.double { return Float(v) }
        if let k = effect.knob(name) { return Float(k.number) }
        if let i = effect.inputs.first(where: { $0.name == name }) { return Float(i.value) }
        return 0
    }

    /// `f` as a Double, for the scene views' Double parameters.
    func d(_ name: String) -> Double { Double(f(name)) }

    func hex(_ name: String) -> String {
        values[name]?.hex ?? effect.knob(name)?.hex ?? "#000000"
    }

    func c(_ name: String) -> SIMD3<Float> { Theme.rgb(hex: hex(name)) }

    /// A colour knob as a SwiftUI colour, for content tinted by the effect (the booking pill, the wax outline).
    func color(_ name: String) -> Color { Theme.color(hex: hex(name)) }

    func with(_ extra: [String: Float]) -> KnobReader {
        var copy = self
        copy.inputs.merge(extra) { _, new in new }
        return copy
    }
}
