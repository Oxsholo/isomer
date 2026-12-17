import SwiftUI

// Whole app screens over an effect: Local Sky, Strata, Newton. Glasscast is in Demos+Pricing.swift.

/// Local Sky: an alarm clock at the hour the sky shows. The scrubber sets the hour; the sky follows on a spring.
/// With drift at 0 (the default) the clock never changes the sky: no drift and no twinkle, as on the web.
struct AlarmDemo: View {
    let f: DemoFrame
    private let ink = Color(hex: 0xF3F1EC)

    var body: some View {
        ZStack(alignment: .top) {
            EffectLayer(f: DemoFrame(effect: f.effect, t: f.k.f("drift") > 0 ? f.t : 0, k: f.k))
            VStack(spacing: 0) {
                Text("Wednesday, 14 October").font(cssFont(14, 540)).opacity(0.88)
                Text(Self.clock(f.hour))
                    .font(cssFont(92, 250))
                    .tracking(-0.04 * 92)
                    .monospacedDigit()
                    .padding(.top, 6)
                HStack(spacing: 8) {
                    Image(systemName: "bell").font(.system(size: 13, weight: .medium))
                    Text("Alarm 06:30").font(cssFont(14, 540))
                    Text("\u{00B7} \(Self.until(f.hour))").font(cssFont(14)).opacity(0.78)
                }
                .padding(.vertical, 7)
                .padding(.leading, 12)
                .padding(.trailing, 14)
                .background(Capsule().fill(Color.black.opacity(0.18)))
                .overlay(Capsule().strokeBorder(Color.white.opacity(0.12)))
                .padding(.top, 18)
                Spacer(minLength: 20)
                bottom
            }
            .foregroundStyle(ink)
            .padding(.horizontal, 24)
            .padding(.top, 40)
            .padding(.bottom, 16)
            .padding(f.insets)
        }
    }

    private var bottom: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Last night").font(cssFont(12.5, 520)).opacity(0.66)
            HStack(alignment: .top) {
                stat("Sleep score") { Text("86") }
                stat("Asleep") {
                    Text("7")
                    Text(" h ").font(cssFont(14, 450)).opacity(0.7)
                    Text("42")
                    Text(" m").font(cssFont(14, 450)).opacity(0.7)
                }
                stat("Bedtime") { Text("23:14") }
            }
            .padding(.top, 12)
            VStack(spacing: 8) {
                HStack {
                    Text("Scrub the hour")
                    Spacer()
                    Text(Self.clock(target)).monospacedDigit()
                }
                .font(cssFont(12.5, 520))
                .opacity(0.8)
                if let setHour = f.actions.setHour {
                    Slider(value: Binding(get: { target }, set: setHour), in: 0...24)
                        .tint(ink.opacity(0.9))
                } else {
                    ProgressView(value: target, total: 24).tint(ink.opacity(0.9)).padding(.vertical, 10)
                }
                HStack {
                    ForEach(["00", "06", "12", "18", "24"], id: \.self) { tick in
                        Text(tick)
                        if tick != "24" { Spacer() }
                    }
                }
                .font(cssFont(11, 500))
                .opacity(0.55)
            }
            .padding(.top, 26)
        }
    }

    /// The hour the scrubber asks for (the knob, moved on by drift); the sky draws `f.hour`, which follows it.
    private var target: Double { f.hourTarget }

    private func stat<Value: View>(_ term: String, @ViewBuilder _ value: () -> Value) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(alignment: .firstTextBaseline, spacing: 0) { value() }
                .font(cssFont(26, 400))
                .tracking(-0.78)
                .monospacedDigit()
            Text(term).font(cssFont(12.5, 480)).opacity(0.74)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// 18.6 is 18:36. Minutes are floored, so the clock never shows a minute the sky has not reached.
    static func clock(_ hour: Double) -> String {
        let m = Int((wrap(hour, 24) * 60 + 1e-6).rounded(.down))
        return String(format: "%02d:%02d", (m / 60) % 24, m % 60)
    }

    static func until(_ hour: Double) -> String {
        let m = Int((wrap(6.5 - hour, 24) * 60).rounded())
        return m == 0 ? "now" : "in \(m / 60) h \(String(format: "%02d", m % 60)) min"
    }
}

/// Strata: the empty Trips screen of a hiking app, over a stack of cut paper.
struct TripsDemo: View {
    let f: DemoFrame
    @State private var past = false
    /// Plan your first trip says it is done; a second press undoes it, as on the web.
    @State private var planning = false
    private let paper = Color(hex: 0xFBF9F4)

    var body: some View {
        let ink = f.k.color("ink")
        ZStack(alignment: .top) {
            EffectLayer(f: f)
            VStack(spacing: 0) {
                HStack {
                    HStack(spacing: 10) {
                        Image(systemName: "mountain.2.fill").font(.system(size: 17)).foregroundStyle(ink)
                        Text("Switchback").font(cssFont(15.5, 620)).tracking(-0.15)
                    }
                    Spacer()
                    Text("AM")
                        .font(cssFont(12, 600))
                        .frame(width: 32, height: 32)
                        .background(Circle().fill(Color.white.opacity(0.08)))
                }
                .frame(height: 60)
                HStack {
                    Text("Trips").font(cssFont(34, 640)).tracking(-0.035 * 34)
                    Spacer()
                    segmented
                }
                .padding(.top, 8)
                Spacer(minLength: 24)
                VStack(spacing: 0) {
                    Text("No trips yet").font(cssFont(34, 640)).tracking(-0.038 * 34)
                    Text("Save a trail or sketch a route, and your trips, permits and packing lists will wait for you here.")
                        .font(cssFont(15.5))
                        .opacity(0.64)
                        .multilineTextAlignment(.center)
                        .lineSpacing(3)
                        .padding(.top, 12)
                    DemoButton(title: planning ? "Drafting your first trip" : "Plan your first trip", font: cssFont(15, 600),
                               foreground: Color(hex: 0x141311), background: paper, height: 48, radius: 12, fullWidth: false,
                               action: { planning.toggle() })
                        .padding(.top, 26)
                }
                .padding(.bottom, 40)
            }
            .foregroundStyle(Color(hex: 0xF3F1EC))
            .padding(.horizontal, 20)
            .padding(f.insets)
        }
    }

    private var segmented: some View {
        HStack(spacing: 0) {
            ForEach([false, true], id: \.self) { isPast in
                Button {
                    withAnimation(Theme.Motion.pill) { past = isPast }
                } label: {
                    Text(isPast ? "Past" : "Upcoming")
                        .font(cssFont(13.5, 520))
                        .foregroundStyle(past == isPast ? Color(hex: 0xF3F1EC) : Color(hex: 0xA6A29B))
                        .padding(.horizontal, 14)
                        .padding(.vertical, 6)
                        .background {
                            if past == isPast {
                                RoundedRectangle(cornerRadius: 9, style: .continuous).fill(Color.white.opacity(0.09))
                            }
                        }
                }
                .buttonStyle(.plain)
            }
        }
        .padding(3)
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.white.opacity(0.045)))
        .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(Color.white.opacity(0.06)))
    }
}

/// Newton: a dark-glass lock screen. Press and hold anywhere and the rings bloom under the finger; 1.4 s unlocks.
struct LockDemo: View {
    let f: DemoFrame

    var body: some View {
        ZStack(alignment: .top) {
            EffectLayer(f: f)
            VStack(spacing: 0) {
                VStack(spacing: 4) {
                    Text(date).font(cssFont(16, 500)).opacity(0.7)
                    Text(time).font(cssFont(88, 300)).tracking(-0.045 * 88).monospacedDigit().opacity(0.94)
                }
                .padding(.top, 40)
                Spacer(minLength: 24)
                VStack(spacing: 14) {
                    LockButton(state: f.lock)
                    Text(label)
                        .font(cssFont(14, 450))
                        .opacity(f.lock == .armed || f.lock == .open ? 0.86 : 0.5)
                        .animation(Theme.Motion.hover, value: f.lock)
                }
                .padding(.bottom, 28)
            }
            .foregroundStyle(Color(hex: 0xF3F1EC))
            .frame(maxWidth: .infinity)
            .padding(f.insets)
            .allowsHitTesting(false)
        }
        .sensoryFeedback(.impact(weight: .light), trigger: f.live && f.lock == .armed) { _, armed in armed }
    }

    private var label: String {
        switch f.lock {
        case .idle: return "Press and hold to unlock"
        case .pressing: return "Keep holding"
        case .armed: return "Release to unlock"
        case .open: return "Unlocked"
        }
    }

    /// Live: the real clock. Cards and frozen frames: 9:41 on the demo's own date.
    private var real: Bool { f.live && Showcase.frozen == nil }
    private var time: String { real ? f.now.formatted(.dateTime.hour(.defaultDigits(amPM: .omitted)).minute()) : "9:41" }
    private var date: String { real ? f.now.formatted(.dateTime.weekday(.wide).month(.wide).day()) : "Tuesday, October 14" }
}

private struct LockButton: View {
    let state: LockState

    private var progress: Double {
        switch state {
        case .idle: return 0
        case .pressing(let p): return min(max(p, 0), 1)
        case .armed, .open: return 1
        }
    }

    var body: some View {
        ZStack {
            Circle().fill(Color.white.opacity(0.045))
            Circle().strokeBorder(Color.white.opacity(0.06), lineWidth: 1)
            Circle()
                .trim(from: 0, to: progress)
                .stroke(Color.white.opacity(0.86), style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .padding(3)
                .animation(state == .idle ? .timingCurve(0.2, 0.8, 0.2, 1, duration: 0.42) : nil, value: progress)
            Image(systemName: state == .open ? "lock.open.fill" : "lock.fill")
                .font(.system(size: 18, weight: .medium))
                .opacity(0.9)
        }
        .frame(width: 64, height: 64)
        .accessibilityLabel("Hold to unlock")
    }
}
