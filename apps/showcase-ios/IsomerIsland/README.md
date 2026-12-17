# Isomer Island widget extension

The extension target is already wired into `../project.yml`. XcodeGen embeds it in IsomerShowcase through a target dependency. The main target's existing settings are unchanged except for `INFOPLIST_KEY_NSSupportsLiveActivities: "YES"`. Both targets have signing disabled for simulator builds.

The extension compiles these four Swift files:

- `IsomerIsland/IsomerIslandBundle.swift`, its only `@main` entry point.
- `IsomerIsland/IsomerIslandActivity.swift`, the Live Activity configuration.
- `Sources/Native/Island/NativeIslandAttributes.swift`, shared with the app.
- `Sources/Native/Island/NativeIslandRing.swift`, shared with the app.

The app compiles everything under Sources, including the two shared files, but none of the extension's own sources. The extension's static `Info.plist` declares `com.apple.widgetkit-extension`, contains the normal bundle keys, and is excluded from its resource sources. Its bundle identifier is `sh.isomer.showcase.island`, under the containing app's identifier.

On the Mac, regenerate with XcodeGen, build the IsomerShowcase scheme against the iOS 26.3 simulator, and confirm `IsomerShowcase.app/PlugIns/IsomerIsland.appex` exists. Confirm the built app Info.plist has boolean `NSSupportsLiveActivities = true`. Install the containing app, launch `ISOMER_EFFECT=native-island` without frozen time, and use Start. Inspect the Lock Screen and compact, minimal, and expanded Island presentations. A second concurrent activity is required to exercise the minimal presentation. Stop removes the current Isomer activity. Simulator UI is supported, but the clip needs a phone.

Frozen captures use `ISOMER_T=0`, `0.16`, `0.3`, and `1` with the native-island effect. Each launch requests a frozen activity automatically, clears prior Isomer activities, and prints either its activity ID and spring value or the real request error. The widget reads the frozen flag from ContentState, not from its process environment. No foreground update task is started in test mode.

All sources target iOS 17 or later. WidgetKit owns animations and rendering outside the app. The shared ring only animates published data changes, with no widget TimelineView or ActivityKit update loop inside the extension.
