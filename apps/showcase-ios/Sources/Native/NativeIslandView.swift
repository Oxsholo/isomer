import SwiftUI
import ActivityKit

@MainActor
final class NativeIslandController: ObservableObject {
    @Published private(set) var startDate: Date?
    @Published private(set) var running = false
    @Published private(set) var starting = false
    @Published private(set) var errorMessage: String?
    private var activity: Activity<NativeIslandAttributes>?
    private var updates: Task<Void, Never>?

    func start(frozenTime: Double? = nil) async {
        guard !starting else { return }
        starting = true
        defer { starting = false }
        errorMessage = nil
        updates?.cancel()
        await updates?.value
        updates = nil
        // A simulator capture can terminate the app without ending its previous activity.
        // Replace only this showpiece's activities, so repeated frozen launches stay reproducible.
        for previous in Activity<NativeIslandAttributes>.activities where previous.attributes.name == "Isomer" {
            await previous.end(nil, dismissalPolicy: .immediate)
        }
        activity = nil
        running = false
        startDate = nil
        guard !Task.isCancelled else { return }
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            errorMessage = "Live Activities are disabled"
            print("native-island request skipped: Live Activities are disabled")
            return
        }
        do {
            let initial = NativeIslandSpring.state(at: frozenTime ?? 0, frozen: frozenTime != nil)
            let created = try Activity<NativeIslandAttributes>.request(
                attributes: NativeIslandAttributes(name: "Isomer"),
                content: ActivityContent(state: initial, staleDate: nil), pushType: nil)
            activity = created
            let origin = Date()
            startDate = origin
            running = true
            print("native-island started id=\(created.id) t=\(initial.elapsed) progress=\(initial.progress) frozen=\(initial.frozen)")
            guard frozenTime == nil else { return }
            updates = Task {
                // Finite foreground demonstration, without pushes or a perpetual widget timer.
                while !Task.isCancelled {
                    do {
                        try await Task.sleep(nanoseconds: UInt64(NativeIslandSpring.updateInterval * 1_000_000_000))
                    } catch { return }
                    guard !Task.isCancelled else { return }
                    let elapsed = min(NativeIslandSpring.duration, max(0, Date().timeIntervalSince(origin)))
                    let state = NativeIslandSpring.state(at: elapsed, frozen: false)
                    await created.update(ActivityContent(state: state, staleDate: nil))
                    print("native-island update t=\(elapsed) progress=\(state.progress)")
                    if elapsed >= NativeIslandSpring.duration { return }
                }
            }
        } catch {
            errorMessage = "Could not start Live Activity"
            print("native-island request failed: \(error)")
        }
    }

    func stop() async {
        guard !starting else { return }
        starting = true
        defer { starting = false }
        updates?.cancel()
        await updates?.value
        updates = nil
        if let activity {
            await activity.end(nil, dismissalPolicy: .immediate)
        }
        activity = nil
        startDate = nil
        running = false
    }
}

@MainActor
struct NativeIslandView: View {
    @StateObject private var controller = NativeIslandController()
    @Environment(\.scenePhase) private var scenePhase
    private var frozen: Bool { TestMode.env["ISOMER_T"] != nil }

    var body: some View {
        ZStack {
            Color.black
            if frozen {
                content(t: TestMode.tDouble)
            } else {
                TimelineView(.animation(paused: controller.startDate == nil)) { context in
                    content(t: controller.startDate.map {
                        min(NativeIslandSpring.duration, max(0, context.date.timeIntervalSince($0)))
                    } ?? 0)
                }
            }
        }
        .ignoresSafeArea()
        .preferredColorScheme(.dark)
        .task(id: scenePhase) {
            if frozen && scenePhase == .active {
                await controller.start(frozenTime: TestMode.tDouble)
            }
        }
    }

    private func content(t: Double) -> some View {
        let progress = NativeIslandSpring.progress(at: t)
        return VStack(spacing: 24) {
            ZStack {
                NativeIslandRing(progress: progress)
                    .frame(width: 160, height: 160)
                Text("\(Int((progress * 100).rounded()))%")
                    .font(.system(size: 32, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(.white)
            }
            Text("Isomer, in the Island")
                .font(.headline)
                .foregroundStyle(.white)
            if !frozen {
                HStack(spacing: 16) {
                    Button("Start") { Task { await controller.start() } }
                        .buttonStyle(.borderedProminent)
                    if controller.running {
                        Button("Stop") { Task { await controller.stop() } }
                            .buttonStyle(.bordered)
                    }
                }
                .tint(.cyan)
                .disabled(controller.starting)
                if let message = controller.errorMessage {
                    Text(message)
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
        }
    }
}
