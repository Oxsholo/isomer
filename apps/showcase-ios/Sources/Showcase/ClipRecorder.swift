import SwiftUI
import AVFoundation
import UIKit

/// Records a 4 second, 30 fps, 720x1280 H.264 clip of an effect on its demo content.
///
/// Frames are rendered one at a time at an exact `t = frame / 30`, so the clip is
/// deterministic and never drops frames, whatever the phone's real frame rate is.
/// Each frame is the card's frame at that moment (inputs at rest or swaying, one-shots
/// replayed), drawn by a hosted view and snapshotted, because Metal shaders do not
/// draw through `ImageRenderer`.
@MainActor
enum ClipRecorder {
    static let fps = 30
    static let seconds = 4
    /// Points; at scale 2 this is 720x1280 pixels (even sizes, as H.264 needs).
    static let size = CGSize(width: 360, height: 640)
    static let scale: CGFloat = 2

    enum ClipError: LocalizedError {
        case noKeyWindow
        case render(frame: Int)
        case pixelBuffer
        case writer(String)

        var errorDescription: String? {
            switch self {
            case .noKeyWindow: return "Could not record a shader clip because there is no key window."
            case .render(let f): return "Could not render frame \(f)."
            case .pixelBuffer: return "Could not allocate a video frame."
            case .writer(let m): return m
            }
        }
    }

    /// Returns the URL of the finished .mp4 in the temporary directory. `progress` is 0...1.
    static func record(effect: CatalogEffect, knobs: KnobValues, progress: @escaping (Double) -> Void) async throws -> URL {
        guard let window = UIApplication.shared.connectedScenes
            .compactMap({ $0 as? UIWindowScene })
            .flatMap({ $0.windows })
            .first(where: { $0.isKeyWindow }) else { throw ClipError.noKeyWindow }
        let host = UIHostingController(rootView: AnyView(Theme.demo))
        host.view.frame = CGRect(origin: .zero, size: size)
        host.view.isUserInteractionEnabled = false
        window.insertSubview(host.view, at: 0)
        defer { host.view.removeFromSuperview() }

        let url = FileManager.default.temporaryDirectory
            .appendingPathComponent("isomer-\(effect.name)-\(Int(Date().timeIntervalSince1970)).mp4")
        try? FileManager.default.removeItem(at: url)

        let pxW = Int(size.width * scale), pxH = Int(size.height * scale)
        let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.h264,
            AVVideoWidthKey: pxW,
            AVVideoHeightKey: pxH,
        ])
        input.expectsMediaDataInRealTime = false
        let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
            kCVPixelBufferPixelFormatTypeKey as String: Int(kCVPixelFormatType_32BGRA),
            kCVPixelBufferWidthKey as String: pxW,
            kCVPixelBufferHeightKey as String: pxH,
        ])
        guard writer.canAdd(input) else { throw ClipError.writer("The video writer rejected its input.") }
        writer.add(input)
        guard writer.startWriting() else {
            throw ClipError.writer(writer.error?.localizedDescription ?? "The video writer did not start.")
        }
        writer.startSession(atSourceTime: .zero)

        let total = fps * seconds
        for i in 0..<total {
            let t = Double(i) / Double(fps)
            let frame = DemoFrame.ambient(effect, clock: t, values: knobs)
            host.rootView = AnyView(DemoScene(frame: frame)
                .frame(width: size.width, height: size.height)
                .background(Theme.demo)
                .ignoresSafeArea()
                .environment(\.displayScale, scale))
            host.view.layoutIfNeeded()
            let format = UIGraphicsImageRendererFormat()
            format.scale = scale
            let renderer = UIGraphicsImageRenderer(size: size, format: format)
            var drawn = false
            let snapshot = renderer.image { _ in
                drawn = host.view.drawHierarchy(in: CGRect(origin: .zero, size: size), afterScreenUpdates: true)
            }
            guard drawn, let image = snapshot.cgImage else { throw ClipError.render(frame: i) }

            while !input.isReadyForMoreMediaData {
                try await Task.sleep(nanoseconds: 4_000_000)
            }
            let buffer = try pixelBuffer(from: image, width: pxW, height: pxH, pool: adaptor.pixelBufferPool)
            guard adaptor.append(buffer, withPresentationTime: CMTime(value: Int64(i), timescale: Int32(fps))) else {
                throw ClipError.writer(writer.error?.localizedDescription ?? "Could not append frame \(i).")
            }
            progress(Double(i + 1) / Double(total))
            await Task.yield()
        }

        input.markAsFinished()
        await writer.finishWriting()
        guard writer.status == .completed else {
            throw ClipError.writer(writer.error?.localizedDescription ?? "The video writer did not finish.")
        }
        return url
    }

    private static func pixelBuffer(from image: CGImage, width: Int, height: Int, pool: CVPixelBufferPool?) throws -> CVPixelBuffer {
        var out: CVPixelBuffer?
        if let pool {
            CVPixelBufferPoolCreatePixelBuffer(nil, pool, &out)
        } else {
            CVPixelBufferCreate(nil, width, height, kCVPixelFormatType_32BGRA, nil, &out)
        }
        guard let buffer = out else { throw ClipError.pixelBuffer }

        CVPixelBufferLockBaseAddress(buffer, [])
        defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
        guard let context = CGContext(
            data: CVPixelBufferGetBaseAddress(buffer),
            width: width, height: height, bitsPerComponent: 8,
            bytesPerRow: CVPixelBufferGetBytesPerRow(buffer),
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
        ) else { throw ClipError.pixelBuffer }
        context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        return buffer
    }
}

struct ClipItem: Identifiable {
    let id = UUID()
    let url: URL
}

/// The system share sheet for a file.
struct ShareSheet: UIViewControllerRepresentable {
    let url: URL

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: [url], applicationActivities: nil)
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}
