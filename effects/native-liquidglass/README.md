# native-liquidglass

iOS 26 Liquid Glass over the compiler-generated `AuroraView(t:)`. A 280 by 190 card uses `.glassEffect(.regular, in: .rect(cornerRadius: 28))` inside `GlassEffectContainer`. Toggle Interactive in the live screen to select `.regular.interactive()`. For a frozen interactive capture, set `ISOMER_KNOBS` to `{"interactive":1}`. Aurora's existing shader knobs also work.

All Liquid Glass APIs are inside `if #available(iOS 26, *)`. iOS 17 through 25 use `.ultraThinMaterial` with the same card geometry. With `ISOMER_T` present, the aurora renders at that frozen time and the toggle is hidden. This freezes the app's clock; the system still owns glass rendering and touch effects. Simulator glass is suitable for UI checks. A physical phone is required for faithful pixels and the final clip.

Web fallback: `glassglow`, an approximate shader treatment rather than platform glass or a pixel-equivalent twin. CSS blur cannot reproduce the system's complete refractive material and touch response. The fixture is iOS-only and claims no glass parity score. Record the aurora moving behind the card, then enable Interactive and press the card on a phone.

Source: `apps/showcase-ios/Sources/Native/NativeLiquidGlassView.swift`. See Apple's [custom Liquid Glass guidance](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views).
