// swift-tools-version: 5.9
// Isomer for SwiftUI: every effect as a public view, shaders included. Generated sources live in
// swift/Sources/Isomer (run `isomer registry` to refresh them from the registry).
import PackageDescription

let package = Package(
    name: "Isomer",
    platforms: [.iOS(.v17)],
    products: [
        .library(name: "Isomer", targets: ["Isomer"]),
    ],
    targets: [
        .target(
            name: "Isomer",
            path: "swift/Sources/Isomer",
            resources: [.process("Resources")]
        ),
    ]
)
