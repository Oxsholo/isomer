import SwiftUI
import UIKit

/// The app's front door, in the order the doctrine gives phones: the claim, the proof (the hero effect live with its
/// parity score), the explanation, then every catalog effect by category, each live on its real content.
struct ShowcaseHome: View {
    @State private var path: [String] = []
    /// Knobs and clock start from the last opened link; cleared when the user returns home.
    @State private var handoff: Handoff?
    @AppStorage(Appearance.key) private var appearance = "dark"

    private let columns = [GridItem(.adaptive(minimum: 320, maximum: 560), spacing: 20, alignment: .top)]

    var body: some View {
        NavigationStack(path: $path) {
            ScrollViewReader { reader in
                ScrollView {
                    // Lazy, so a card's preview only runs while it is near the screen (EffectPreview pauses off it).
                    LazyVStack(alignment: .leading, spacing: 0) {
                        topBar
                        if let hero = Catalog.effect(named: Catalog.hero) {
                            HomeHero(hero: hero) { withAnimation(Theme.Motion.pill) { reader.scrollTo("catalog", anchor: .top) } }
                        }
                        ForEach(Catalog.categories, id: \.self) { category in
                            section(category)
                                .id(category == Catalog.categories.first ? "catalog" : category)
                        }
                        footer
                    }
                    .padding(.horizontal, Theme.Space.gutter)
                    .frame(maxWidth: 1180)
                    .frame(maxWidth: .infinity)
                }
                .scrollIndicators(.hidden)
            }
            .background(Theme.bg.ignoresSafeArea())
            .overlay { GrainOverlay() }
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: String.self) { name in
                let applied = handoff?.name == name ? handoff : nil
                // A new handoff gets a new id, so a link for the effect already on screen rebuilds its state.
                EffectDetail(name: name, handoff: applied).id(applied?.id)
            }
        }
        .tint(Theme.accent)
        .preferredColorScheme(Appearance.scheme(appearance))
        .onOpenURL(perform: open)
        .onChange(of: path) { _, newPath in
            if newPath.isEmpty { handoff = nil }
        }
    }

    private func open(_ url: URL) {
        if let theme = DeepLink.theme(from: url) { appearance = theme }
        if let link = DeepLink.handoff(from: url) {
            handoff = link
            path = [link.name]
        } else if url.scheme == "isomer", url.host == "home" {
            path = []
        }
    }

    private var topBar: some View {
        HStack {
            Wordmark(size: 20)
            Spacer()
            ThemeToggle()
        }
        .padding(.top, 6)
    }

    private func section(_ category: String) -> some View {
        let effects = Catalog.members(of: category)
        return VStack(alignment: .leading, spacing: 24) {
            SectionHead(title: category, detail: effects.count == 1 ? "1 effect" : "\(effects.count) effects")
            LazyVGrid(columns: columns, alignment: .leading, spacing: 40) {
                ForEach(effects) { effect in
                    NavigationLink(value: effect.name) {
                        EffectCard(effect: effect)
                    }
                    .buttonStyle(PressStyle(scale: 0.985))
                }
            }
        }
        .padding(.top, Theme.Space.section)
    }

    private var footer: some View {
        VStack(alignment: .leading, spacing: 14) {
            Wordmark(size: 16)
            Text("Every score in this app was measured by the checker, frame by frame, on an iPhone 17 Pro simulator against Chromium. The pass line is 95.")
                .font(Theme.Fonts.caption)
                .foregroundStyle(Theme.text3)
                .lineSpacing(3)
        }
        .padding(.top, Theme.Space.section)
        .padding(.bottom, 48)
    }
}

/// The claim, the proof and the explanation.
private struct HomeHero: View {
    let hero: CatalogEffect
    let browse: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 8) {
                LiveDot()
                Text("Free and open source, for SwiftUI and React")
                    .font(Theme.Fonts.caption)
                    .foregroundStyle(Theme.text2)
            }
            .padding(.top, 40)
            VStack(alignment: .leading, spacing: -6) {
                Text("One effect.")
                Text("Scored on both.")
                Text("iPhone and web.").foregroundStyle(Theme.text3)
            }
            .font(Theme.Fonts.display(46))
            .tracking(-0.04 * 46)
            .foregroundStyle(Theme.text)
            .padding(.top, 16)
            NavigationLink(value: hero.name) {
                HeroProof(effect: hero)
            }
            .buttonStyle(PressStyle(scale: 0.99))
            .padding(.top, 32)
            Text("Animated UI effects that ship as a SwiftUI view and a React component from one spec. Both are rendered and scored frame by frame, so what you tune in the browser is what ships in your app.")
                .font(.system(size: 17))
                .foregroundStyle(Theme.text2)
                .lineSpacing(5)
                .padding(.top, 32)
            HStack(spacing: 10) {
                PageButton(title: "Browse effects", systemImage: nil, role: .primary, action: browse)
                CommandBar(command: "npx @isomerui/cli add \(hero.name) --swift ./MyApp")
            }
            .padding(.top, 24)
        }
    }
}

/// The hero effect live on its content, with the parity score read out under it.
private struct HeroProof: View {
    let effect: CatalogEffect

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            EffectPreview(effect: effect)
                .overlay(alignment: .bottomLeading) {
                    HStack(spacing: 6) {
                        LiveDot()
                        Text("Live on this iPhone").font(Theme.Fonts.caption).foregroundStyle(Theme.onDemo)
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(Capsule().fill(Color.black.opacity(0.55)))
                    .padding(12)
                }
            if let parity = effect.parity {
                VStack(alignment: .leading, spacing: 14) {
                    HStack(alignment: .center) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Parity score").font(Theme.Fonts.caption).foregroundStyle(Theme.text2)
                            ScoreText(score: parity.min, size: 56)
                        }
                        Spacer()
                        Verdict(pass: parity.pass)
                    }
                    RawNumbers(parity: parity)
                    Text("Scored at \(parity.frames.count) moments: \(parity.device) against \(parity.web), \(parity.date).")
                        .font(Theme.Fonts.caption)
                        .foregroundStyle(Theme.text3)
                }
                .padding(20)
                .background(RoundedRectangle(cornerRadius: Theme.Radius.card, style: .continuous).fill(Theme.surface))
                .overlay(RoundedRectangle(cornerRadius: Theme.Radius.card, style: .continuous).strokeBorder(Theme.edge))
                .padding(.top, 12)
            }
        }
    }
}

/// A card: a window onto the live demo with a caption under it.
struct EffectCard: View {
    let effect: CatalogEffect

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            EffectPreview(effect: effect)
            VStack(alignment: .leading, spacing: 6) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(effect.title)
                        .font(Theme.Fonts.head(19))
                        .tracking(-0.4)
                        .foregroundStyle(Theme.text)
                    Text(effect.kindTitle)
                        .font(Theme.Fonts.caption)
                        .foregroundStyle(Theme.text3)
                    Spacer(minLength: 8)
                    ParityChip(parity: effect.parity)
                    Image(systemName: "arrow.right")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(Theme.text3)
                }
                Text(effect.caption)
                    .font(Theme.Fonts.body)
                    .foregroundStyle(Theme.text2)
            }
            .padding(.horizontal, 2)
        }
        .contentShape(Rectangle())
    }
}

/// A command with a copy button. Monospace, because it is a command.
struct CommandBar: View {
    let command: String
    @State private var copied = false

    var body: some View {
        Button {
            UIPasteboard.general.string = command
            withAnimation(Theme.Motion.hover) { copied = true }
            Task {
                try? await Task.sleep(nanoseconds: 1_400_000_000)
                withAnimation(Theme.Motion.hover) { copied = false }
            }
        } label: {
            HStack(spacing: 8) {
                Text(command)
                    .font(Theme.Fonts.code)
                    .foregroundStyle(Theme.text2)
                    .lineLimit(1)
                    .truncationMode(.head)
                Image(systemName: copied ? "checkmark" : "doc.on.doc")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(copied ? Theme.accent : Theme.text3)
            }
            .padding(.horizontal, 12)
            .frame(height: 40)
            .background(RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous).fill(Theme.surface))
            .overlay(RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous).strokeBorder(Theme.edge))
        }
        .buttonStyle(PressStyle())
        .accessibilityLabel(copied ? "Copied" : "Copy \(command)")
    }
}
