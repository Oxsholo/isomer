# native-hapticspring

iOS-only Core Haptics over the existing PressView card. The 280 by 160 geometry, circular radius 28, purple fill, pressed scale 0.92, 0.25-second press, and down/up springs are inherited from PressView. Its existing knobs also work here. Tap anywhere on the live screen to replay that fixed press/release sequence.

`NativeSpringSegment` differentiates the closed-form spring value, including carried release velocity and underdamped, critical, and overdamped cases. Velocity roots schedule transient taps. The continuous player's intensity follows normalized absolute velocity, sampled at 120 Hz with exact release and turning-point samples. Playback lasts at least one second after release, normally eight decay constants, with a ten-second cap after release. Two players share an engine start time: the continuous intensity curve must not mute the transients at zero velocity. A curve's control points use times relative to its chunk's start. The schedule does not depend on display-frame timing.

Hardware support is checked before creating an engine. The simulator has no haptics. With `ISOMER_T` present, the view renders `PressView(t: TestMode.tDouble)` without a clock or haptic playback and prints every transient time and continuous control sample to stdout. Unsupported hardware adds only the small `haptics need a device` caption in test mode. Capture the console with `simctl launch --console` on the Mac. A physical phone is required to verify actual feedback timing and feel.

Web fallback: `press`, with haptics omitted. Browsers cannot reproduce Core Haptics' transient and continuous waveform control. The fixture is iOS-only; it does not claim a haptic parity score. For the clip, show a tap and the card's rebound next to the printed turning-point schedule; show the physical phone so the haptic claim is clear.

Sources live in `apps/showcase-ios/Sources/Native/NativeHapticSpringView.swift` and `NativeSpringSegment.swift`. Core Haptics interpolates [parameter curves](https://developer.apple.com/documentation/corehaptics/chhapticparametercurve) between control points.
