// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "TempoKit",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [.library(name: "TempoKit", targets: ["TempoKit"])],
    targets: [
        .target(name: "TempoKit"),
        .testTarget(name: "TempoKitTests", dependencies: ["TempoKit"]),
    ]
)
