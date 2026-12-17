import Foundation

/// State carried by a link: `?knobs=<json>&t0=<seconds>` on `isomer://effect/<name>`, `https://<domain>/effects/<name>`
/// or `https://<domain>/open/<name>`. See docs/continuity.md.
struct Handoff: Identifiable {
    let id = UUID()
    let name: String
    /// Already validated against the catalog: known names only, floats clamped to the slider range, colours "#RRGGBB".
    let knobs: KnobValues
    /// Elapsed effect seconds when the link was made. Finite and not negative.
    let t0: Double
}

/// `isomer://effect/<name>` and the universal links `https://<domain>/effects/<name>` and `/open/<name>`.
/// Any link may also carry `theme=light` or `theme=dark`. The URL scheme is declared in Info.plist and the domain
/// in the associated-domains entitlement (both build settings, not handled here).
enum DeepLink {
    static func effectName(from url: URL) -> String? {
        let parts = url.pathComponents.filter { $0 != "/" }
        let name: String?
        if url.scheme == "isomer", url.host == "effect" {
            name = parts.first
        } else if parts.count >= 2, parts[0] == "effects" || parts[0] == "open" {
            name = parts[1]
        } else {
            name = nil
        }
        guard let name, Catalog.effect(named: name) != nil else { return nil }
        return name
    }

    /// `theme=light|dark` from any link, or nil.
    static func theme(from url: URL) -> String? {
        let value = query(url).first { $0.name == "theme" }?.value
        return value == "light" || value == "dark" ? value : nil
    }

    /// The effect plus the knobs and clock start in the query. Missing or bad query parts fall back to defaults and 0.
    static func handoff(from url: URL) -> Handoff? {
        guard let name = effectName(from: url), let effect = Catalog.effect(named: name) else { return nil }
        // queryItems percent-decodes once; the JSON is parsed from that result without a second decode.
        let items = query(url)
        let knobsText = items.first { $0.name == "knobs" }?.value
        let t0Text = items.first { $0.name == "t0" }?.value

        var knobs = effect.defaults
        if let knobsText {
            if let data = knobsText.data(using: .utf8),
               let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                for knob in effect.knobs {
                    guard let raw = object[knob.name] else { continue }
                    switch knob.kind {
                    case .float:
                        if let number = raw as? NSNumber, CFGetTypeID(number) != CFBooleanGetTypeID(),
                           number.doubleValue.isFinite {
                            knobs[knob.name] = .number(knob.clamped(number.doubleValue))
                        }
                    case .color:
                        if let text = raw as? String, isHexColor(text) { knobs[knob.name] = .color(text.uppercased()) }
                    }
                }
            } else {
                print("Isomer: ignoring malformed knobs JSON in \(url.absoluteString)")
            }
        }

        var t0 = 0.0
        if let t0Text, let value = Double(t0Text), value.isFinite, value >= 0 { t0 = value }
        return Handoff(name: name, knobs: knobs, t0: t0)
    }

    private static func query(_ url: URL) -> [URLQueryItem] {
        URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
    }

    private static func isHexColor(_ text: String) -> Bool {
        text.count == 7 && text.hasPrefix("#") && text.dropFirst().allSatisfy { $0.isHexDigit }
    }
}
