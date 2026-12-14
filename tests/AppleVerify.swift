import WebKit
import AppKit

// Compiled into a separate test bundle only. Exercise a real WKWebView.
@MainActor
func verify(_ player: Player) {
    Task { @MainActor in
        let view = player.view!
        func evaluate(_ source: String) async throws -> String {
            let value = try await view.evaluateJavaScript(source)
            return String(describing: value ?? "nil")
        }
        do {
            for _ in 0..<100 {
                try await Task.sleep(nanoseconds: 100_000_000)
                if (try? await evaluate("document.body?.matches('.standalone.testing') && document.querySelector('#game-title').textContent")) == "Comet Courier" {
                    _ = try await evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowUp'}))")
                    for _ in 0..<80 {
                        try await Task.sleep(nanoseconds: 100_000_000)
                        if try await evaluate("document.querySelector('#game-points').textContent") == "Score  1" {
                            print("Standalone Comet Courier collected a star")
                            exit(0)
                        }
                    }
                    print("Standalone game failed to collect a star")
                    exit(1)
                }
                if (try? await evaluate("document.body?.dataset.mode")) == "2" { break }
            }
            let current = try await evaluate("document.body.dataset.mode")
            guard current == "2" else { print("2D failed", current); exit(1) }
            for item in ["2","3","studio"] {
                _ = try await evaluate("document.querySelector('nav button[data-mode=\"\(item)\"]').click()")
                try await Task.sleep(nanoseconds: 850_000_000)
                let mode = try await evaluate("document.body.dataset.mode")
                guard mode == item else { print("Could not enter", item); exit(1) }
                // WKWebView.takeSnapshot can omit accelerated layers. Copy the
                // active canvas in the same animation frame as the renderer.
                let capture = try await view.callAsyncJavaScript("""
                    return await new Promise((resolve, reject) => {
                        const timer = setTimeout(() => reject(Error('No animation frame')), 4000);
                        requestAnimationFrame(() => {
                            clearTimeout(timer);
                            try {
                                const c = document.querySelector('#scene:not([hidden]),#world:not([hidden])');
                                const source = document.body.dataset.mode === 'studio'
                                    ? document.querySelector('#model-view:not([hidden]),#flat-view:not([hidden])') : c;
                                const preview = document.createElement('canvas');
                                preview.width = 640;
                                preview.height = Math.round(640 * source.height / source.width);
                                const ctx = preview.getContext('2d');
                                ctx.drawImage(source, 0, 0, preview.width, preview.height);
                                const data = ctx.getImageData(0, 0, preview.width, preview.height).data;
                                let vivid = 0;
                                for (let i=0; i<data.length; i+=4) {
                                    const hi = Math.max(data[i],data[i+1],data[i+2]);
                                    const lo = Math.min(data[i],data[i+1],data[i+2]);
                                    if (data[i+3] > 220 && hi > 195 && hi-lo > 75) vivid++;
                                }
                                resolve([preview.toDataURL().split(',')[1], vivid]);
                            } catch (e) { reject(e); }
                        });
                    });
                    """, arguments: [:], in: nil, contentWorld: .page)
                guard let result = capture as? [Any], let pixels = result.last as? Int,
                      let base64 = result.first as? String, let png = Data(base64Encoded: base64)
                    else { print("Could not read canvas", item); exit(1) }
                try png.write(to: URL(fileURLWithPath: ".cache/mac-" + item + ".png"))
                guard pixels > 500 else { print("Blank canvas", item, pixels); exit(1) }
                print("Verified WKWebView", item, pixels, "bright colored pixels")
            }
            _ = try await evaluate("document.querySelector('#edit-code').click();document.querySelector('#script-check').click()")
            try await Task.sleep(nanoseconds: 650_000_000)
            let status = try await evaluate("document.querySelector('#script-status').textContent")
            print("Studio",status)
            exit(status.contains("Compiled") ? 0 : 1)
        } catch {
            print(error)
            exit(1)
        }
    }
}
