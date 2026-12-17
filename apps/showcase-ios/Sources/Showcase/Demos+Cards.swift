import SwiftUI

// Cards whose surface is the effect: Oxide and Guilloche. The shader draws the card; the text sits on top.

/// Oxide: a titanium membership pass. A finger turns it (and it leans to match); the phone's tilt turns it too.
struct PassDemo: View {
    let f: DemoFrame
    private let ink = Color(hex: 0xFFF8EE)

    var body: some View {
        let lean = f.lean ? SIMD2(f.k.f("tiltX"), f.k.f("tiltY")) : .zero
        CardStage(f: f, lean: lean, hint: hint) {
            VStack {
                HStack {
                    HStack(spacing: 10) {
                        NorthlineMark().frame(width: 23, height: 23)
                        Text("Northline").font(cssFont(15, 600)).tracking(-0.15)
                    }
                    Spacer()
                    Text("Titanium").font(cssFont(13, 500)).opacity(0.78)
                }
                Spacer()
                HStack(alignment: .bottom, spacing: 16) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Ines Calder").font(cssFont(17, 560)).tracking(-0.25)
                        Text("7720 4815 0093").font(cssFont(13.5, 450)).tracking(0.8).opacity(0.82)
                    }
                    Spacer()
                    VStack(alignment: .trailing, spacing: 1) {
                        Text("Member since").font(cssFont(11.5)).opacity(0.66)
                        Text("2021").font(cssFont(13, 520)).opacity(0.86)
                    }
                }
            }
            .padding(20)
            .foregroundStyle(ink.opacity(0.94))
            .shadow(color: .black.opacity(0.42), radius: 1, y: 1)
        }
    }

    private var hint: String {
        if f.live && !f.lean { return "Turn your phone" }
        return "Drag the card to turn it"
    }
}

/// Guilloche: a limited-edition membership card in black stock. The light rakes across the engraved rosette.
struct MemberCardDemo: View {
    let f: DemoFrame
    private let ink = Color(hex: 0xF3EEE6)

    var body: some View {
        CardStage(f: f, hint: f.live && !f.lean ? "Tilt your phone" : "Drag across the card to move the light") {
            VStack {
                HStack {
                    HStack(spacing: 10) {
                        RosetteMark().frame(width: 22, height: 22).opacity(0.82)
                        Text("Aldermoor").font(cssFont(14.5, 580)).tracking(-0.15)
                    }
                    Spacer()
                    Text("Founding member").font(cssFont(13, 500)).opacity(0.5)
                }
                Spacer()
                HStack(alignment: .bottom) {
                    VStack(alignment: .leading, spacing: 5) {
                        Text("Issued to").font(cssFont(12, 500)).opacity(0.46)
                        Text("Theo Marlowe").font(cssFont(18, 540)).tracking(-0.27)
                    }
                    Spacer()
                    VStack(alignment: .trailing, spacing: 1) {
                        Text("No.").font(cssFont(12)).opacity(0.46)
                        Text("0417 of 1200").font(cssFont(15, 520)).tracking(0.15).opacity(0.86)
                    }
                }
            }
            .padding(22)
            .foregroundStyle(ink.opacity(0.9))
        }
    }
}

/// Northline's mark: a ring cut by a horizon line, with the sun's arc above it (oxide/web/demo.js).
struct NorthlineMark: View {
    var body: some View {
        Canvas { context, size in
            let s = size.width / 26
            var path = Path(ellipseIn: CGRect(x: 2.75 * s, y: 2.75 * s, width: 20.5 * s, height: 20.5 * s))
            path.move(to: CGPoint(x: 2.75 * s, y: 14.6 * s))
            path.addLine(to: CGPoint(x: 23.25 * s, y: 14.6 * s))
            path.move(to: CGPoint(x: 7.4 * s, y: 10.6 * s))
            path.addQuadCurve(to: CGPoint(x: 18.6 * s, y: 10.6 * s), control: CGPoint(x: 13 * s, y: 4.4 * s))
            context.stroke(path, with: .foreground, style: StrokeStyle(lineWidth: 1.6 * s, lineCap: .round))
        }
    }
}

/// Aldermoor's mark: a six-petal rose inside a ring, the guilloche motif at badge size.
struct RosetteMark: View {
    var body: some View {
        Canvas { context, size in
            let c = CGPoint(x: size.width / 2, y: size.height / 2)
            let r = size.width / 2 - 0.65
            var ring = Path(ellipseIn: CGRect(x: c.x - r, y: c.y - r, width: 2 * r, height: 2 * r))
            var rose = Path()
            for i in 0...240 {
                let a = Double(i) / 240 * 2 * .pi
                let rr = Double(r) * 0.72 * (0.55 + 0.45 * cos(3 * a))
                let p = CGPoint(x: c.x + CGFloat(rr * cos(a)), y: c.y + CGFloat(rr * sin(a)))
                if i == 0 { rose.move(to: p) } else { rose.addLine(to: p) }
            }
            rose.closeSubpath()
            ring.addPath(rose)
            context.stroke(ring, with: .foreground, style: StrokeStyle(lineWidth: 1.15, lineJoin: .round))
        }
    }
}
