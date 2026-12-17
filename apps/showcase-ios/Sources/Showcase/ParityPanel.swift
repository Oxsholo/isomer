import SwiftUI

/// The parity read-out from the effect's parity record: the score with one decimal, the verdict, the three raw
/// numbers in plain words, every scored moment, the deliberate mistakes it caught and the rig. Only a score that
/// packages/checker/lib/proof.mjs allows reaches the app; with none, the panel shows nothing at all.
struct ParityPanel: View {
    let effect: CatalogEffect

    var body: some View {
        if let parity = effect.parity {
            VStack(alignment: .leading, spacing: 18) {
                Text("Parity")
                    .font(Theme.Fonts.head(20))
                    .tracking(-0.032 * 20)
                    .foregroundStyle(Theme.text)
                HStack(alignment: .center) {
                    ScoreText(score: parity.min, size: 64)
                    Spacer()
                    Verdict(pass: parity.pass)
                }
                Text("The lowest score over \(parity.frames.count) moments, iPhone against the browser. The pass line is \(CatalogParity.short(parity.passLine)).")
                    .font(Theme.Fonts.caption)
                    .foregroundStyle(Theme.text2)
                    .lineSpacing(2)
                RawNumbers(parity: parity)
                moments(parity)
                mistakes(parity)
                Text("\(parity.device) against \(parity.web), \(parity.date).")
                    .font(Theme.Fonts.caption)
                    .foregroundStyle(Theme.text3)
            }
        }
    }

    private func moments(_ parity: CatalogParity) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Scored moments").font(Theme.Fonts.label).foregroundStyle(Theme.text)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(parity.frames) { frame in
                        VStack(alignment: .leading, spacing: 2) {
                            Text(String(format: "%.2f s", frame.t))
                                .font(Theme.Fonts.caption)
                                .foregroundStyle(Theme.text3)
                            Text(String(format: "%.1f", frame.headline))
                                .font(.system(size: 17, weight: .medium))
                                .foregroundStyle(frame.headline >= parity.passLine ? Theme.text : Theme.fail)
                        }
                        .padding(.horizontal, 12)
                        .padding(.vertical, 9)
                        .background(RoundedRectangle(cornerRadius: Theme.Radius.chip, style: .continuous).fill(Theme.surface2))
                    }
                }
            }
        }
    }

    private func mistakes(_ parity: CatalogParity) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Deliberate mistakes").font(Theme.Fonts.label).foregroundStyle(Theme.text)
            Text("A check that cannot fail proves nothing. Each of these renders one side with a change made on purpose, and the score has to fall below the line.")
                .font(Theme.Fonts.caption)
                .foregroundStyle(Theme.text2)
                .lineSpacing(2)
            VStack(spacing: 0) {
                ForEach(parity.mistakes) { mistake in
                    HStack {
                        Text(mistake.name).font(Theme.Fonts.body).foregroundStyle(Theme.text)
                        Spacer()
                        Text(String(format: "%.1f", mistake.headline))
                            .font(Theme.Fonts.caption)
                            .foregroundStyle(Theme.text3)
                        StatusPill(text: mistake.caught ? "Caught" : "Missed", lit: mistake.caught)
                            .overlay { if !mistake.caught { Capsule().strokeBorder(Theme.fail) } }
                    }
                    .padding(.vertical, 10)
                    if mistake.id != parity.mistakes.last?.id { Rectangle().fill(Theme.edge).frame(height: 1) }
                }
            }
        }
    }
}

/// "100" large and ".0" small: the score with one decimal.
struct ScoreText: View {
    let score: Double
    var size: CGFloat = 56

    var body: some View {
        let text = String(format: "%.1f", score)
        let dot = text.firstIndex(of: ".") ?? text.endIndex
        HStack(alignment: .firstTextBaseline, spacing: 0) {
            Text(text[..<dot])
                .font(Theme.Fonts.number(size))
                .tracking(-0.05 * size)
                .foregroundStyle(Theme.text)
            Text(text[dot...])
                .font(Theme.Fonts.number(size * 0.5))
                .foregroundStyle(Theme.text3)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Parity score \(text)")
    }
}

/// "Passed" only when the score passes; below the line it says so in the fail colour.
struct Verdict: View {
    let pass: Bool

    var body: some View {
        HStack(spacing: 7) {
            LiveDot(color: pass ? Theme.accent : Theme.fail)
            Text(pass ? "Passed" : "Below the pass line")
                .font(Theme.Fonts.label)
                .foregroundStyle(Theme.text)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 7)
        .background(Capsule().fill(pass ? Theme.accentSoft : Theme.fail.opacity(0.14)))
    }
}

/// Pixels that differ, largest gap, colour shift: the worst over the scored moments.
struct RawNumbers: View {
    let parity: CatalogParity

    var body: some View {
        VStack(spacing: 8) {
            row("Pixels that differ", parity.differText)
            row("Largest gap", parity.gapText)
            row("Colour shift", parity.shiftText)
        }
    }

    private func row(_ term: String, _ value: String) -> some View {
        HStack {
            Text(term).foregroundStyle(Theme.text2)
            Spacer()
            Text(value).foregroundStyle(Theme.text).monospacedDigit()
        }
        .font(.system(size: 14))
    }
}
