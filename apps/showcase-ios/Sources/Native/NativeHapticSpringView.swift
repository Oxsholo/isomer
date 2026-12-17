import SwiftUI
import CoreHaptics

struct NativeHapticSchedule {
    struct Sample {
        let time: Double
        let intensity: Float
    }
    let duration: Double
    let turns: [Double]
    let samples: [Sample]

    init() {
        let press = PressView(t: 0)
        let downSpring = PressView.spring(press.downStiffness, press.downDamping)
        let releaseScale = 1 + downSpring.value(target: press.pressedScale - 1,
            initialVelocity: 0, time: press.pressDuration)
        let releaseVelocity = PressView.centralVelocity(downSpring,
            target: press.pressedScale - 1, time: press.pressDuration)
        let down = NativeSpringSegment(target: press.pressedScale - 1, initialVelocity: 0,
            stiffness: press.downStiffness, dampingRatio: press.downDamping)
        let up = NativeSpringSegment(target: 1 - releaseScale, initialVelocity: releaseVelocity,
            stiffness: press.upStiffness, dampingRatio: press.upDamping)
        // Eight decay constants, at least one second; cap haptic playback at ten seconds after release.
        let w = sqrt(press.upStiffness)
        let decayRate = press.upDamping > 1
            ? w / (press.upDamping + sqrt(press.upDamping * press.upDamping - 1))
            : press.upDamping * w
        let upDuration = min(10, max(1, 8 / max(0.001, decayRate)))
        let totalDuration = press.pressDuration + upDuration
        let turningTimes = down.turningTimes(before: press.pressDuration)
            + up.turningTimes(before: upDuration).map { press.pressDuration + $0 }

        // Include the release and exact turning points, so the continuous intensity reaches zero there.
        let count = Int(ceil(totalDuration * 120))
        var times = (0...count).map { min(totalDuration, Double($0) / 120) }
        times.append(press.pressDuration)
        times.append(contentsOf: turningTimes)
        times = Array(Set(times)).sorted()
        let velocities = times.map { t in
            abs(t < press.pressDuration ? down.velocity(at: t) : up.velocity(at: t - press.pressDuration))
        }
        let peak = max(velocities.max() ?? 0, 1e-8)
        duration = totalDuration
        turns = turningTimes
        samples = zip(times, velocities).map { time, velocity in
            Sample(time: time, intensity: Float(min(1, velocity / peak)))
        }
    }

    func log() {
        print("native-hapticspring supportsHaptics=\(CHHapticEngine.capabilitiesForHardware().supportsHaptics) frozenT=\(TestMode.tDouble)")
        print("native-hapticspring continuous duration=\(duration) intensity=abs(velocity)/peak samples=\(samples.count)")
        for turn in turns {
            print("native-hapticspring transient t=\(turn) velocity=0 intensity=0.45")
        }
        for sample in samples {
            print("native-hapticspring curve t=\(sample.time) intensity=\(sample.intensity)")
        }
    }
}

final class NativeHapticPlayer: ObservableObject {
    let supportsHaptics = CHHapticEngine.capabilitiesForHardware().supportsHaptics
    private var engine: CHHapticEngine?
    private var continuousPlayer: CHHapticPatternPlayer?
    private var transientPlayer: CHHapticPatternPlayer?

    /// Both players and the visual clock start together. Separate players prevent the zero-velocity
    /// intensity curve from silencing transients at those same turning points.
    func play(_ schedule: NativeHapticSchedule) -> Date {
        guard supportsHaptics else { return Date() }
        do {
            if engine == nil {
                let created = try CHHapticEngine()
                created.playsHapticsOnly = true
                created.isAutoShutdownEnabled = true
                created.resetHandler = { [weak self] in
                    DispatchQueue.main.async { self?.discardEngine() }
                }
                created.stoppedHandler = { reason in
                    print("native-hapticspring engine stopped: \(reason.rawValue)")
                }
                engine = created
            }
            guard let engine else { return Date() }
            try engine.start()
            try continuousPlayer?.stop(atTime: CHHapticTimeImmediate)
            try transientPlayer?.stop(atTime: CHHapticTimeImmediate)
            let event = CHHapticEvent(eventType: .hapticContinuous, parameters: [
                CHHapticEventParameter(parameterID: .hapticIntensity, value: 1),
                CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.35)
            ], relativeTime: 0, duration: schedule.duration)
            var curves: [CHHapticParameterCurve] = []
            // Short, overlapping chunks keep the control-point count small and the curve continuous.
            var index = 0
            while index < schedule.samples.count - 1 {
                let end = min(index + 15, schedule.samples.count - 1)
                let start = schedule.samples[index].time
                let points = schedule.samples[index...end].map { sample in
                    CHHapticParameterCurve.ControlPoint(relativeTime: sample.time - start,
                        value: sample.intensity)
                }
                curves.append(CHHapticParameterCurve(parameterID: .hapticIntensityControl,
                    controlPoints: points, relativeTime: start))
                index = end
            }
            let continuousPattern = try CHHapticPattern(events: [event], parameterCurves: curves)
            continuousPlayer = try engine.makePlayer(with: continuousPattern)
            if !schedule.turns.isEmpty {
                let events = schedule.turns.map { time in
                    CHHapticEvent(eventType: .hapticTransient, parameters: [
                        CHHapticEventParameter(parameterID: .hapticIntensity, value: 0.45),
                        CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.7)
                    ], relativeTime: time)
                }
                transientPlayer = try engine.makePlayer(with: CHHapticPattern(events: events, parameters: []))
            } else {
                transientPlayer = nil
            }
            let delay = 1.0 / 60
            let startTime = engine.currentTime + delay
            let visualStart = Date(timeIntervalSinceNow: delay)
            try continuousPlayer?.start(atTime: startTime)
            try transientPlayer?.start(atTime: startTime)
            return visualStart
        } catch {
            print("native-hapticspring playback failed: \(error)")
            stop()
            return Date()
        }
    }

    private func discardEngine() {
        continuousPlayer = nil
        transientPlayer = nil
        engine = nil
    }

    func stop() {
        try? continuousPlayer?.stop(atTime: CHHapticTimeImmediate)
        try? transientPlayer?.stop(atTime: CHHapticTimeImmediate)
        engine?.stop(completionHandler: nil)
        discardEngine()
    }
}

struct NativeHapticSpringView: View {
    @StateObject private var haptics = NativeHapticPlayer()
    @State private var start: Date?
    @State private var duration: Double = 0
    @State private var elapsed: Double = 0
    private var frozen: Bool { TestMode.env["ISOMER_T"] != nil }

    var body: some View {
        Group {
            if frozen {
                PressView(t: TestMode.tDouble)
                    .overlay(alignment: .bottom) {
                        if !haptics.supportsHaptics {
                            Text("haptics need a device")
                                .font(.caption2)
                                .foregroundStyle(.white.opacity(0.5))
                                .padding(.bottom, 32)
                        }
                    }
                    .onAppear { NativeHapticSchedule().log() }
            } else {
                TimelineView(.animation(paused: start == nil || elapsed >= duration)) { context in
                    PressView(t: start.map { max(0, context.date.timeIntervalSince($0)) } ?? 2)
                        .onChange(of: context.date) { _, date in
                            elapsed = start.map { max(0, date.timeIntervalSince($0)) } ?? 0
                        }
                }
                .contentShape(Rectangle())
                .onTapGesture {
                    let schedule = NativeHapticSchedule()
                    duration = schedule.duration
                    elapsed = 0
                    start = haptics.play(schedule)
                }
                .accessibilityLabel("Haptic spring card")
                .accessibilityHint("Tap to replay the spring and its haptics")
            }
        }
        .onDisappear { haptics.stop() }
    }
}
