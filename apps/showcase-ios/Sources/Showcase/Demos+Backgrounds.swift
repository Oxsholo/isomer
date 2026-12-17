import SwiftUI

// Full-bleed backgrounds with content over them: Ember, Shallows, Komorebi, Rain Pane, Contour.

/// Ember: Dusk, an evening wind-down app's landing (effects/ember/web/demo.js).
/// Its three buttons each do one small thing and undo it, as on the web: Sign in shows a signed-in avatar, Start
/// tonight books tonight's session, How it works opens a short sheet.
struct DuskDemo: View {
    let f: DemoFrame
    private let ink = Color(hex: 0xF5F2EE)
    @State private var signedIn = false
    @State private var booked = false
    @State private var howOpen = false

    var body: some View {
        ZStack(alignment: .top) {
            EffectLayer(f: f)
            VStack(spacing: 0) {
                nav
                hero.padding(.top, 44)
                Spacer(minLength: 0)
            }
            .padding(f.insets)
            .foregroundStyle(ink)
            if howOpen {
                sheet
                    .padding(.horizontal, 20)
                    .padding(.bottom, 22)
                    .padding(f.insets)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                    .foregroundStyle(ink)
            }
        }
    }

    private var nav: some View {
        HStack(spacing: 14) {
            HStack(spacing: 8) {
                Circle()
                    .fill(RadialGradient(stops: [
                        .init(color: Color(hex: 0xFFB08A), location: 0),
                        .init(color: f.accent, location: 0.4),
                        .init(color: Color(hex: 0x3A1405), location: 0.75),
                    ], center: UnitPoint(x: 0.5, y: 1.2), startRadius: 0, endRadius: 12))
                    .frame(width: 14, height: 14)
                    .shadow(color: f.accent.opacity(0.6), radius: 5)
                Text("Dusk").font(cssFont(14, 640)).tracking(-0.28)
            }
            Spacer(minLength: 8)
            Text("Sessions").font(cssFont(11, 500)).opacity(0.62)
            Text("Pricing").font(cssFont(11, 500)).opacity(0.62)
            Button { signedIn.toggle() } label: { signIn }
                .buttonStyle(PressStyle(scale: 0.985))
                .accessibilityLabel(signedIn ? "Signed in as Ana. Sign out" : "Sign in")
        }
        .padding(.horizontal, 20)
        .padding(.top, 6)
    }

    private var hero: some View {
        VStack(spacing: 0) {
            Text("New: evening wind-down for two")
                .font(cssFont(11.5, 520))
                .opacity(0.55)
            Text("Wind down in ten minutes.")
                .font(Theme.Fonts.display(38))
                .tracking(-0.04 * 38)
                .multilineTextAlignment(.center)
                .frame(maxWidth: 330)
                .padding(.top, 14)
            Text("Guided evenings that pick up on your phone exactly where the web left off.")
                .font(cssFont(14))
                .opacity(0.6)
                .multilineTextAlignment(.center)
                .lineSpacing(2)
                .frame(maxWidth: 320)
                .padding(.top, 14)
            HStack(spacing: 8) {
                Button { booked.toggle() } label: { start }
                    .buttonStyle(PressStyle(scale: 0.985))
                DemoButton(title: "How it works", font: cssFont(12.5, 580), foreground: ink,
                           background: Color(hex: 0x0C0C0D, opacity: 0.62), height: 34, radius: 9,
                           stroke: Color.white.opacity(0.12), fullWidth: false, action: { howOpen.toggle() })
            }
            .padding(.top, 22)
        }
        .padding(.horizontal, 20)
    }

    /// Sign in, or once pressed the signed-in avatar: an initial in an accent disc, then the name.
    private var signIn: some View {
        HStack(spacing: 8) {
            if signedIn {
                Text("A")
                    .font(cssFont(11, 640))
                    .foregroundStyle(Color(hex: 0x0A0A0A))
                    .frame(width: 20, height: 20)
                    .background(Circle().fill(RadialGradient(stops: [
                        .init(color: Color(hex: 0xFFD2B8), location: 0),
                        .init(color: f.accent, location: 0.7),
                    ], center: UnitPoint(x: 0.5, y: 1.2), startRadius: 0, endRadius: 24)))
                Text("Ana").font(cssFont(12.5, 500))
            } else {
                Text("Sign in").font(cssFont(12.5, 500))
            }
        }
        .foregroundStyle(ink)
        .padding(.leading, signedIn ? 4 : 12)
        .padding(.trailing, signedIn ? 10 : 12)
        .frame(height: 28)
        .background(RoundedRectangle(cornerRadius: 8, style: .continuous).fill(Color.white.opacity(0.08)))
        .overlay(RoundedRectangle(cornerRadius: 8, style: .continuous).strokeBorder(Color.white.opacity(0.08)))
    }

    /// Start tonight; once booked it reads Tonight at 9:30 on a dark surface with a lit accent dot.
    private var start: some View {
        HStack(spacing: 8) {
            if booked {
                Circle().fill(f.accent).frame(width: 6, height: 6).shadow(color: f.accent, radius: 4)
            }
            Text(booked ? "Tonight at 9:30" : "Start tonight").font(cssFont(12.5, 580)).tracking(0.15)
        }
        .foregroundStyle(booked ? ink : Color(hex: 0x0A0A0A))
        .padding(.horizontal, 14)
        .frame(height: 34)
        .background(RoundedRectangle(cornerRadius: 9, style: .continuous)
            .fill(booked ? Color(hex: 0x0C0C0D, opacity: 0.62) : ink))
        .overlay(RoundedRectangle(cornerRadius: 9, style: .continuous)
            .strokeBorder(booked ? f.accent.opacity(0.7) : .clear, lineWidth: 1))
    }

    /// How it works: a short sheet near the bottom with three steps and a close button.
    private var sheet: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("How it works").font(cssFont(13, 600)).padding(.bottom, 8)
            VStack(alignment: .leading, spacing: 4) {
                ForEach(Array(["Pick ten, twenty or thirty minutes.", "Dim the room and follow the light down.",
                               "Pick it up on your phone at the same moment."].enumerated()), id: \.offset) { i, step in
                    HStack(alignment: .firstTextBaseline, spacing: 0) {
                        Text("\(i + 1).").frame(width: 18, alignment: .leading)
                        Text(step)
                    }
                    .font(cssFont(12.5))
                    .lineSpacing(4)
                    .foregroundStyle(Color(hex: 0xF5F2EE, opacity: 0.72))
                }
            }
        }
        .padding(.top, 16)
        .padding(.horizontal, 18)
        .padding(.bottom, 14)
        .frame(maxWidth: 340, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Color(hex: 0x0C0C0D, opacity: 0.78)))
        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Color.white.opacity(0.1), lineWidth: 1))
        .overlay(alignment: .topTrailing) {
            Button { howOpen = false } label: {
                Text("\u{00D7}")
                    .font(cssFont(16))
                    .foregroundStyle(Color(hex: 0xF5F2EE, opacity: 0.6))
                    .frame(width: 26, height: 26)
                    .contentShape(Rectangle())
            }
            .buttonStyle(PressStyle())
            .accessibilityLabel("Close")
            .padding(8)
        }
        .shadow(color: .black.opacity(0.8), radius: 24, y: 24)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("How Dusk works")
    }
}

/// Shallows: a travel booking confirmation over the pool floor; the card leans a little against the tilt.
struct BookingDemo: View {
    let f: DemoFrame
    private let ink = Color(hex: 0xEEF6F7)
    /// Each button says it is done; a second press undoes it, as on the web.
    @State private var passes = false
    @State private var calendar = false

    var body: some View {
        let tilt = f.lean ? SIMD2(f.k.f("tiltX"), f.k.f("tiltY")) : .zero
        ZStack {
            EffectLayer(f: f)
            card
                .rotation3DEffect(.degrees(Double(tilt.x) * 3.5), axis: (x: 0, y: 1, z: 0), perspective: 0.3)
                .rotation3DEffect(.degrees(Double(tilt.y) * 3.5), axis: (x: -1, y: 0, z: 0), perspective: 0.3)
                .padding(.horizontal, 16)
                .padding(f.insets)
        }
        .foregroundStyle(ink)
    }

    private var card: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                HStack(spacing: 8) {
                    Circle().fill(f.accent).frame(width: 7, height: 7).shadow(color: f.accent, radius: 5)
                    Text("Confirmed").font(cssFont(12.5, 550))
                }
                .foregroundStyle(f.accent)
                .padding(.vertical, 6)
                .padding(.leading, 9)
                .padding(.trailing, 11)
                .background(Capsule().fill(f.accent.opacity(0.10)))
                Spacer()
                Text("Booking K7QM24").font(cssFont(12.5)).opacity(0.5)
            }
            Text("Your trip is booked").font(cssFont(14)).opacity(0.55).padding(.top, 24)
            Text("Lisbon").font(cssFont(34, 640)).tracking(-0.035 * 34).padding(.top, 4)
            Text("Thu 12 Jun \u{2192} Sun 22 Jun \u{00B7} 2 travellers").font(cssFont(15)).opacity(0.72).padding(.top, 8)
            route.padding(.top, 22)
            HStack(alignment: .top, spacing: 12) {
                fact("Seats", "14A, 14B")
                fact("Cabin", "Economy")
                fact("Bags", "2 \u{00D7} 23 kg")
            }
            .padding(.vertical, 18)
            DemoButton(title: passes ? "Passes added to Wallet" : "View boarding passes", font: cssFont(15.5, 600),
                       foreground: Color(hex: 0x031012), background: f.accent, height: 50, radius: 16,
                       action: { passes.toggle() })
                .shadow(color: f.accent.opacity(0.45), radius: 15, y: 10)
            DemoButton(title: calendar ? "Added to calendar" : "Add to calendar", font: cssFont(15.5, 600),
                       foreground: ink.opacity(0.72), background: .clear, height: 46, radius: 16,
                       action: { calendar.toggle() })
                .padding(.top, 4)
        }
        .padding(EdgeInsets(top: 22, leading: 20, bottom: 14, trailing: 20))
        .background(
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .fill(LinearGradient(colors: [Color(hex: 0x0E1619, opacity: 0.5), Color(hex: 0x060B0D, opacity: 0.66)],
                                     startPoint: .top, endPoint: .bottom))
                .shadow(color: .black.opacity(0.75), radius: 40, y: 40)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .strokeBorder(LinearGradient(colors: [Color.white.opacity(0.08), f.accent.opacity(0.05)],
                                             startPoint: .top, endPoint: .bottom), lineWidth: 1)
        )
        .frame(maxWidth: 408)
    }

    private var route: some View {
        VStack(spacing: 4) {
            HStack(spacing: 16) {
                Text("SFO").font(cssFont(30, 600)).tracking(-0.6)
                ZStack {
                    Rectangle()
                        .fill(LinearGradient(colors: [f.accent.opacity(0), f.accent.opacity(0.45), f.accent.opacity(0)],
                                             startPoint: .leading, endPoint: .trailing))
                        .frame(height: 1)
                    Image(systemName: "airplane").font(.system(size: 14)).foregroundStyle(f.accent)
                }
                Text("LIS").font(cssFont(30, 600)).tracking(-0.6)
            }
            HStack {
                Text("10:45 San Francisco")
                Spacer()
                Text("07:20 +1 Lisbon")
            }
            .font(cssFont(13))
            .opacity(0.55)
            Text("TP 238 \u{00B7} Nonstop \u{00B7} 11h 35m").font(cssFont(13)).opacity(0.5).padding(.top, 10)
        }
        .padding(.top, 18)
        .padding(.bottom, 20)
        .overlay(alignment: .top) { Hairline(color: Color.white.opacity(0.06)) }
        .overlay(alignment: .bottom) { Hairline(color: Color.white.opacity(0.06)) }
    }

    private func fact(_ term: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(term).font(cssFont(12)).opacity(0.45)
            Text(value).font(cssFont(15, 550))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// Komorebi: a journal entry printed on the paper, so the leaf shadows fall across the ink (multiply).
struct JournalDemo: View {
    let f: DemoFrame
    private let ink = Color(hex: 0x33291F)

    var body: some View {
        ZStack(alignment: .topLeading) {
            EffectLayer(f: f)
            VStack(alignment: .leading, spacing: 0) {
                Text("Wednesday").font(cssFont(46, 620)).tracking(-0.04 * 46)
                Text("14 October, 7:40 in the morning")
                    .font(cssFont(15))
                    .foregroundStyle(Color(hex: 0x514436))
                    .padding(.top, 12)
                VStack(alignment: .leading, spacing: 16) {
                    Text("Coffee on the back step before anyone else was up. The light came through the plane tree in small coins and settled on the table, and for once I let it.")
                    Text("Three pages written, phone in the other room. The plan for today is short: post the letters, call home, finish the chapter. The rest can wait for the shade.")
                }
                .font(cssFont(16.5))
                .lineSpacing(6)
                .padding(.top, 28)
                HStack(spacing: 8) {
                    ForEach(["Morning", "Gratitude", "Slow days"], id: \.self) { tag in
                        Text(tag)
                            .font(cssFont(13, 520))
                            .foregroundStyle(Color(hex: 0x463A2E))
                            .padding(.horizontal, 13)
                            .padding(.vertical, 7)
                            .overlay(Capsule().strokeBorder(ink.opacity(0.2)))
                    }
                }
                .padding(.top, 26)
            }
            .foregroundStyle(ink)
            .padding(.horizontal, 28)
            .padding(.top, 44)
            .padding(f.insets)
            .blendMode(.multiply)
        }
    }
}

/// Rain Pane: a weather app's current conditions on a rainy evening window.
struct WeatherDemo: View {
    let f: DemoFrame
    private let ink = Color(hex: 0xF3F1EC)
    private var light: Color { f.k.color("light") }

    private let hours: [(String, String, String, String)] = [
        ("Now", "cloud.rain", "11\u{00B0}", "80%"), ("21", "cloud.rain", "11\u{00B0}", "70%"),
        ("22", "cloud.rain", "10\u{00B0}", "45%"), ("23", "cloud", "9\u{00B0}", "20%"),
        ("00", "moon", "8\u{00B0}", ""), ("01", "moon", "8\u{00B0}", ""),
    ]

    var body: some View {
        ZStack(alignment: .top) {
            EffectLayer(f: f)
            // A scrim over the top 58%, so the text never sits on moving light alone.
            GeometryReader { geo in
                LinearGradient(stops: [
                    .init(color: Color(hex: 0x040608, opacity: 0.62), location: 0),
                    .init(color: Color(hex: 0x040608, opacity: 0.32), location: 0.5),
                    .init(color: Color(hex: 0x040608, opacity: 0), location: 1),
                ], startPoint: .top, endPoint: .bottom)
                .frame(height: geo.size.height * 0.58)
            }
            .allowsHitTesting(false)
            VStack(alignment: .leading, spacing: 0) {
                header
                Spacer(minLength: 16)
                card
            }
            .foregroundStyle(ink)
            .padding(.horizontal, 24)
            .padding(.top, 36)
            .padding(.bottom, 12)
            .padding(f.insets)
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 7) {
                Image(systemName: "mappin").font(.system(size: 14, weight: .semibold)).foregroundStyle(light)
                Text("Amsterdam").font(cssFont(17, 560)).tracking(-0.17)
            }
            Text("Tuesday evening, 20:42").font(cssFont(13.5)).opacity(0.56).padding(.top, 3)
            HStack(alignment: .top, spacing: 0) {
                Text("11").font(cssFont(132, 180))
                Text("\u{00B0}").font(cssFont(132, 160)).opacity(0.5)
            }
            .tracking(-0.06 * 132)
            .padding(.leading, -6)
            .padding(.top, 8)
            .frame(height: 118, alignment: .top)
            Text("Light rain").font(cssFont(21, 520)).tracking(-0.3).padding(.top, 14)
            Text("H 13\u{00B0}  L 8\u{00B0}  \u{00B7}  Feels like 9\u{00B0}").font(cssFont(14.5)).opacity(0.6).padding(.top, 4)
        }
    }

    private var card: some View {
        VStack(spacing: 0) {
            HStack(spacing: 9) {
                Circle().fill(light).frame(width: 7, height: 7).shadow(color: light, radius: 5)
                Text("Rain eases after 22:00. Dry by midnight.").font(cssFont(14)).opacity(0.78)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 2)
            .padding(.bottom, 14)
            Hairline()
            HStack(spacing: 0) {
                ForEach(Array(hours.enumerated()), id: \.offset) { i, hour in
                    VStack(spacing: 9) {
                        Text(hour.0).font(cssFont(13, i == 0 ? 600 : 420)).opacity(i == 0 ? 1 : 0.58)
                        Image(systemName: hour.1).font(.system(size: 19)).opacity(0.86).frame(height: 24)
                        Text(hour.2).font(cssFont(17, 520))
                        Text(hour.3).font(cssFont(12, 560)).foregroundStyle(light).frame(minHeight: 15)
                    }
                    .frame(maxWidth: .infinity)
                }
            }
            .padding(.top, 14)
        }
        .padding(EdgeInsets(top: 18, leading: 18, bottom: 16, trailing: 18))
        .background(
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(LinearGradient(colors: [Color(hex: 0x0E1115, opacity: 0.66), Color(hex: 0x080A0D, opacity: 0.76)],
                                     startPoint: .top, endPoint: .bottom))
                .shadow(color: .black.opacity(0.8), radius: 30, y: 30)
        )
        .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(Color.white.opacity(0.05)))
    }
}

// MARK: Contour

/// Contour: Fieldwork, a trail app's header on a survey map that slowly redraws itself (effects/contour/web/demo.js).
/// The page is set in the map's own line colour over its paper, with the paper faded over the top 55% behind the
/// title. Save route toggles the bookmark; Relief turns the hill shading off and on again (the `hillShade` knob, or
/// 0.35 when the knob is 0). No pointer: the map runs on the clock, and with `driftSpeed` at 0 it is the poster, t = 6.
struct ContourDemo: View {
    let f: DemoFrame
    @State private var saved = false
    /// Relief pressed an odd number of times: the shading is the other way from the knob's.
    @State private var flipped = false

    private var ink: Color { f.k.color("line") }
    private var paper: Color { f.k.color("paper") }

    var body: some View {
        let shade = f.k.f("hillShade")
        let shaded = (shade > 0) != flipped
        var map = f
        if f.k.f("driftSpeed") == 0 { map.t = 6 }
        return ZStack(alignment: .top) {
            EffectLayer(f: map, extra: ["hillShade": shaded ? (shade > 0 ? shade : 0.35) : 0])
            // .ct-page::before: the paper, then 94% of it at 42%, then clear, over the top 55%.
            GeometryReader { geo in
                LinearGradient(stops: [
                    .init(color: paper, location: 0),
                    .init(color: paper.opacity(0.94), location: 0.42),
                    .init(color: paper.opacity(0), location: 1),
                ], startPoint: .top, endPoint: .bottom)
                .frame(height: geo.size.height * 0.55)
            }
            .allowsHitTesting(false)
            VStack(alignment: .leading, spacing: 0) {
                bar
                head.padding(.top, 52)
                Spacer(minLength: 64)
                // Under 560 wide the footer stacks: the tools above the note.
                HStack(alignment: .center) {
                    north
                    Spacer(minLength: 16)
                    button(shaded ? "Relief on" : "Relief off", pressed: shaded) {
                        ContourGlyph(kind: .ridge).stroke(style: StrokeStyle(lineWidth: 1.6 * 16 / 24, lineJoin: .round))
                    } action: { flipped.toggle() }
                }
                note.padding(.top, 20)
            }
            .foregroundStyle(ink)
            .padding(.horizontal, 24)
            .padding(.vertical, 12)
            .padding(f.insets)
        }
    }

    private var bar: some View {
        HStack(spacing: 16) {
            HStack(spacing: 8) {
                ContourGlyph(kind: .ridge)
                    .stroke(style: StrokeStyle(lineWidth: 1.6, lineJoin: .round))
                    .frame(width: 24, height: 24)
                Text("Fieldwork").font(cssFont(15, 600))
            }
            Spacer(minLength: 0)
            button(saved ? "Route saved" : "Save route", pressed: saved) {
                ZStack {
                    ContourGlyph(kind: .bookmark).fill(saved ? ink : .clear)
                    ContourGlyph(kind: .bookmark).stroke(style: StrokeStyle(lineWidth: 1.6 * 16 / 24, lineJoin: .round))
                }
            } action: { saved.toggle() }
        }
    }

    private var head: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("On foot \u{00B7} Circular trail")
                .font(cssFont(13, 500))
                .opacity(0.74)
            // 50 points under 560 wide, each half on its own line, at the web's tight 0.98 line height.
            VStack(alignment: .leading, spacing: -10) {
                Text("Ridge loop,")
                Text("14 km")
            }
            .font(cssFont(50, 570))
            .tracking(-0.04 * 50)
            .lineLimit(1)
            .accessibilityElement(children: .combine)
            .padding(.top, 12)
            HStack(spacing: 20) {
                HStack(spacing: 6) {
                    ContourGlyph(kind: .ridge)
                        .stroke(style: StrokeStyle(lineWidth: 1.6 * 16 / 24, lineJoin: .round))
                        .frame(width: 16, height: 16)
                    Text("680 m ascent")
                }
                Text("4 h 30 min")
                Text("Moderate")
            }
            .font(cssFont(15, 500))
            .lineLimit(1)
            .padding(.top, 20)
        }
    }

    private var north: some View {
        VStack(spacing: 4) {
            Text("N").font(cssFont(13, 550))
            ContourGlyph(kind: .north)
                .stroke(style: StrokeStyle(lineWidth: 1.2, lineJoin: .miter))
                .frame(width: 18, height: 26)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("North")
    }

    private var note: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("A day on the ridge")
                .font(cssFont(15, 600))
                .padding(.bottom, 8)
            Text("Follow the western ridge to the saddle, then return through the beech woods.")
                .font(cssFont(15))
                .lineSpacing(6)
                .opacity(0.85)
            HStack(spacing: 8) {
                // The key: a fine line over an index line.
                ZStack(alignment: .topLeading) {
                    Rectangle().frame(width: 28, height: 0.8).offset(y: 1.6)
                    Rectangle().frame(width: 28, height: 1.6).offset(y: 7.2)
                }
                .frame(width: 28, height: 10, alignment: .topLeading)
                Text("Contours every \(String(format: "%g", Double(f.k.f("interval")))) m")
                    .font(cssFont(13))
            }
            .opacity(0.72)
            .padding(.top, 16)
        }
        .padding(.horizontal, 24)
        .padding(.vertical, 20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(paper.opacity(0.95)))
    }

    /// .ct-button: a 16 point icon and the label on 90% paper, with a hairline ring of the ink at 18%.
    private func button<Icon: View>(_ title: String, pressed: Bool, @ViewBuilder icon: () -> Icon,
                                     action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 8) {
                icon().frame(width: 16, height: 16)
                Text(title).font(cssFont(13, 550)).tracking(0.15)
            }
            .foregroundStyle(ink)
            .padding(.horizontal, 12)
            .frame(minHeight: 40)
            .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(paper.opacity(0.9)))
            .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous).strokeBorder(ink.opacity(0.18), lineWidth: 1))
        }
        .buttonStyle(PressStyle(scale: 0.985))
        .accessibilityAddTraits(pressed ? .isSelected : [])
    }
}

/// The page's line icons, from the SVGs in contour's demo.js: the ridge (24 unit box), the bookmark (24) and the
/// north arrow (18 by 26). Stroke them at the SVG's width times the drawn size over the box.
private struct ContourGlyph: Shape {
    enum Kind { case ridge, bookmark, north }
    let kind: Kind

    func path(in rect: CGRect) -> Path {
        func poly(_ points: [(CGFloat, CGFloat)], closed: Bool, into p: inout Path) {
            p.move(to: CGPoint(x: points[0].0, y: points[0].1))
            for q in points.dropFirst() { p.addLine(to: CGPoint(x: q.0, y: q.1)) }
            if closed { p.closeSubpath() }
        }
        var p = Path()
        let box: CGSize
        switch kind {
        case .ridge:
            box = CGSize(width: 24, height: 24)
            poly([(2, 19), (9, 7), (13, 14), (16, 9), (22, 19)], closed: true, into: &p)
            poly([(6, 19), (10, 12), (14, 19)], closed: false, into: &p)
        case .bookmark:
            box = CGSize(width: 24, height: 24)
            poly([(6, 4), (18, 4), (18, 20), (12, 16), (6, 20)], closed: true, into: &p)
        case .north:
            box = CGSize(width: 18, height: 26)
            poly([(9, 1), (16, 24), (9, 19), (2, 24)], closed: true, into: &p)
            poly([(9, 1), (9, 19)], closed: false, into: &p)
        }
        return p.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY)
            .scaledBy(x: rect.width / box.width, y: rect.height / box.height))
    }
}
