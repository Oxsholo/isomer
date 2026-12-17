# Native showpieces

Four effects in the showcase app use iOS features a browser cannot reproduce. They are not in the catalogue or the
registry, have no web runtime and no parity score, and need a real phone to judge.

**native-hapticspring:** the Press card's springs with Core Haptics transients at the velocity's zero crossings and a
continuous intensity proportional to the absolute velocity. The nearest web effect is `press`, without physical
feedback. In test mode the simulator renders the frozen press frame and prints the full event schedule (relaunch with
`simctl launch --console` to read it).

**native-tiltcard:** Core Motion attitude drives HoloView's highlight through filtered roll and pitch, with the first
pose treated as neutral. The nearest web effect is `holo`, whose DeviceOrientation input needs a permission tap on
iOS Safari. Without motion hardware (the simulator) the knob inputs are kept, and frozen test mode bypasses the
sensors, so its frames can be compared with holo's at the same times and knobs. See
[effects/native-tiltcard/README.md](../effects/native-tiltcard/README.md) for the motion privacy key a phone build needs.

**native-liquidglass:** iOS 26's system glass card over the animated AuroraView, with regular and interactive variants
inside GlassEffectContainer. `glassglow` is a visual approximation on the web; iOS 17 to 25 use ultra-thin material.
Test mode freezes Aurora's time and hides the controls. Apple describes the material in its
[custom glass guidance](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views).

**native-island:** ActivityKit moves the same spring progress ring from the app into a Live Activity on the Lock Screen
and every Dynamic Island presentation. There is no web equivalent. Start publishes a finite sequence of spring
samples, which the widget animates between under the system's scheduling and
[two-second animation limit](https://developer.apple.com/documentation/widgetkit/animating-data-updates-in-widgets-and-live-activities).
Frozen test mode starts an activity holding the same frozen spring value as the in-app ring, with no widget animation
or update loop.

## Fixtures

All four fixture files declare `ios_only: true`, empty knobs and variants, and times `[0, 0.16, 0.3, 1.0]`. The app
routes each by its `native-` name. Tilt declares `web_twin: "holo"`. To capture them, build the app and extension with
Xcode 26.3 and capture each fixture time on an iOS 26 simulator with a Dynamic Island; capture both glass variants,
including `ISOMER_KNOBS='{"interactive":1}'`.
