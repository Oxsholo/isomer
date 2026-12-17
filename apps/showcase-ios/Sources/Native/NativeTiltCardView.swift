import SwiftUI
import CoreMotion

final class NativeTiltMotion: ObservableObject {
    @Published private(set) var tiltX = TestMode.f("tiltX", 0.2)
    @Published private(set) var tiltY = TestMode.f("tiltY", -0.1)
    private let manager = CMMotionManager()
    private var hasSample = false
    private var referenceRoll = 0.0
    private var referencePitch = 0.0

    func start() {
        guard TestMode.env["ISOMER_T"] == nil, manager.isDeviceMotionAvailable,
              !manager.isDeviceMotionActive else { return }
        guard let description = Bundle.main.object(forInfoDictionaryKey: "NSMotionUsageDescription") as? String,
              !description.isEmpty else {
            print("native-tiltcard motion skipped: add NSMotionUsageDescription to the app Info.plist")
            return
        }
        manager.deviceMotionUpdateInterval = 1.0 / 60
        manager.startDeviceMotionUpdates(to: .main) { [weak self] motion, error in
            guard let self else { return }
            if let error {
                print("native-tiltcard motion failed: \(error)")
                self.stop()
                return
            }
            guard let motion else { return }
            // The first pose is neutral, so holding a phone upright does not saturate pitch.
            if !self.hasSample {
                self.referenceRoll = motion.attitude.roll
                self.referencePitch = motion.attitude.pitch
                self.hasSample = true
                self.tiltX = 0
                self.tiltY = 0
            }
            // ±45 degrees from neutral fills [-1, 1]. Wrap angle differences across ±pi.
            let limit = Double.pi / 4
            let roll = motion.attitude.roll - self.referenceRoll
            let pitch = motion.attitude.pitch - self.referencePitch
            let x = Float(min(1, max(-1, atan2(sin(roll), cos(roll)) / limit)))
            let y = Float(min(1, max(-1, atan2(sin(pitch), cos(pitch)) / limit)))
            self.tiltX += 0.12 * (x - self.tiltX)
            self.tiltY += 0.12 * (y - self.tiltY)
        }
    }

    func stop() {
        manager.stopDeviceMotionUpdates()
        hasSample = false
        tiltX = TestMode.f("tiltX", 0.2)
        tiltY = TestMode.f("tiltY", -0.1)
    }
}

struct NativeTiltCardView: View {
    @StateObject private var motion = NativeTiltMotion()
    @State private var start = Date()
    @Environment(\.scenePhase) private var scenePhase
    private var frozen: Bool { TestMode.env["ISOMER_T"] != nil }

    var body: some View {
        Group {
            if frozen {
                HoloView(t: TestMode.t)
            } else {
                TimelineView(.animation) { context in
                    HoloView(t: Float(max(0, context.date.timeIntervalSince(start))),
                        tiltX: motion.tiltX, tiltY: motion.tiltY)
                }
            }
        }
        .onAppear { motion.start() }
        .onDisappear { motion.stop() }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { motion.start() } else { motion.stop() }
        }
    }
}
