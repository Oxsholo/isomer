import SwiftUI
import WidgetKit
import ActivityKit

struct IsomerIslandActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: NativeIslandAttributes.self) { context in
            HStack(spacing: 20) {
                ring(context.state, size: 64, lineWidth: 5)
                VStack(alignment: .leading, spacing: 6) {
                    Text(context.attributes.name).font(.headline)
                    Text("Spring handoff").font(.caption).foregroundStyle(.secondary)
                }
                Spacer()
                percentage(context.state).font(.title2)
            }
            .foregroundStyle(.white)
            .padding(20)
            .activityBackgroundTint(.black)
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text(context.attributes.name).font(.headline)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    percentage(context.state).font(.headline)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack(spacing: 16) {
                        ring(context.state, size: 64, lineWidth: 5)
                        Text("Spring handoff").font(.subheadline)
                    }
                    .padding(.vertical, 8)
                }
            } compactLeading: {
                Image(systemName: "sparkles").foregroundStyle(.cyan)
            } compactTrailing: {
                ring(context.state, size: 22, lineWidth: 2.5)
            } minimal: {
                ring(context.state, size: 22, lineWidth: 2.5)
            }
            .keylineTint(.cyan)
        }
    }

    private func ring(_ state: NativeIslandAttributes.ContentState,
                      size: CGFloat, lineWidth: CGFloat) -> some View {
        NativeIslandRing(progress: state.progress, lineWidth: lineWidth, animateUpdates: !state.frozen)
            .frame(width: size, height: size)
    }

    private func percentage(_ state: NativeIslandAttributes.ContentState) -> some View {
        Text("\(Int((state.progress * 100).rounded()))%")
            .monospacedDigit()
            .animation(nil, value: state.progress)
    }
}
