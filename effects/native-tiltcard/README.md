# native-tiltcard

iOS-only motion input for HoloView's existing shader. Core Motion attitude roll and pitch are measured relative to the first pose, wrapped across ±pi, mapped from ±45 degrees to the shader's -1...1 tilt range, and filtered with gain 0.12 at 60 Hz. Updates stop when the view disappears or the app leaves the active scene. Returning to the screen calibrates a new neutral pose.

With `ISOMER_T` present, sensors never start: this renders `HoloView(t: TestMode.t)` with the same knobs, dimensions, shader, and defaults. If `CMMotionManager.isDeviceMotionAvailable` is false, the live view keeps the test-mode tilt knobs while its shader clock runs. The simulator therefore supports deterministic frames without motion hardware. `hue`, `stripes`, `shine`, `speed`, `tiltX`, and `tiltY` all retain HoloView's defaults.

A phone build needs this app privacy description, which project.yml does not set yet. Without it the motion controller prints a clear message and keeps the knob input.

```yaml
# apps/showcase-ios/project.yml, targets.IsomerShowcase.settings.base
INFOPLIST_KEY_NSMotionUsageDescription: "Tilt the phone to move the Isomer holographic highlight."
```

Apple documents [NSMotionUsageDescription](https://developer.apple.com/documentation/bundleresources/information-property-list/nsmotionusagedescription) for access to motion data.

Web fallback: `holo`. DeviceOrientation needs a permission tap on iOS Safari; show a permission button before requesting its events. The web shader can match the pixels, but it cannot offer the same native sensor-start experience. `fixture.json` declares `web_twin: "holo"`: compare native-tiltcard's iOS frames with holo's web frames at 0, 0.16, 0.3, and 1 seconds using identical knobs. On a phone, hold it in its neutral pose and tilt it sideways and forwards to sweep the highlight.

Source: `apps/showcase-ios/Sources/Native/NativeTiltCardView.swift`.
