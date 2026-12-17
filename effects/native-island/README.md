# native-island

ActivityKit Live Activity with a shared spring progress ring in the showcase app, the Lock Screen, and Dynamic Island's expanded, compact, and minimal presentations. The spring uses stiffness 220, damping ratio 0.55, mass 1, and zero initial velocity toward 0.85. That target leaves room for visible overshoot without clipping the ring at 100 percent. Tap Start to begin or replay, then Stop to end the activity.

In the foreground, the app evaluates the spring directly for its display clock and publishes spring samples to the Live Activity about every 0.16 seconds for 1.6 seconds. The widget linearly animates between those samples, so its sample endpoints mirror the same spring value. ActivityKit is not a frame-by-frame animation transport: the system controls update presentation, caps animations at two seconds, and can suppress them on an Always-On display. This demonstration makes no claim of exact intermediate widget pixels. There is no repeating widget clock, push dependency, or background-execution claim. The completed activity stays until Stop or system dismissal.

With `ISOMER_T` present, the in-app ring is frozen at that time and the app automatically requests one activity with the same frozen content state. Widget animations are disabled for frozen content, and no update loop runs. Repeated launches replace only previous Isomer activities. Request denials and update values are printed to stdout. The simulator supports UI checks on a Dynamic Island device; a physical phone is needed to see the Live Activity itself.

The `IsomerIsland` widget extension, its Info.plist, the app dependency and the main app's `NSSupportsLiveActivities` key are in project.yml. Both targets keep `CODE_SIGNING_ALLOWED: "NO"` for simulator builds; a phone build is signed by the archive script (see docs/continuity.md). See `apps/showcase-ios/IsomerIsland/README.md` for source membership.

Web fallback: `none`. A browser can draw a ring in its own page but cannot place it in the system Dynamic Island or Lock Screen. To see it on a phone: tap Start, switch to the Home Screen while the ring is updating, hold the Island to expand it, then look at the Lock Screen. The first 1.6 seconds are the spring; tap Start again to replay.

Sources: `apps/showcase-ios/Sources/Native/NativeIslandView.swift`, `Sources/Native/Island/`, and `apps/showcase-ios/IsomerIsland/`. Apple's [Live Activity animation guidance](https://developer.apple.com/documentation/widgetkit/animating-data-updates-in-widgets-and-live-activities) describes the system's animation limits.
