// The same local, self-contained player runs in both Apple shells.
import WebKit
#if os(macOS)
import AppKit
#else
import UIKit
#endif

@MainActor
final class Player: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private(set) var view: WKWebView!
    #if os(iOS)
    weak var presenter: UIViewController?
    #endif

    override init() {
        super.init()
        let configuration = WKWebViewConfiguration()
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.userContentController.add(self, name: "save")
        #if os(iOS)
        configuration.allowsInlineMediaPlayback = true
        #endif
        view = WKWebView(frame: .zero, configuration: configuration)
        view.navigationDelegate = self
        view.uiDelegate = self
        view.allowsBackForwardNavigationGestures = false
        #if os(iOS)
        view.isOpaque = false
        view.backgroundColor = .black
        view.scrollView.bounces = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        #endif
    }

    func load() {
        guard let url = Bundle.main.url(forResource: "index", withExtension: "html") else {
            fatalError("Missing bundled player")
        }
        let destination = CommandLine.arguments.contains("--3d") ? "3d" : (CommandLine.arguments.contains("--studio") ? "studio" : "")
        var parts = URLComponents(url: url, resolvingAgainstBaseURL: false)
        if !destination.isEmpty { parts?.fragment = destination }
        view.loadFileURL(parts?.url ?? url, allowingReadAccessTo: url)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let request = navigationAction.request.url
        let local = request?.isFileURL == true && request?.path == Bundle.main.url(forResource: "index", withExtension: "html")?.path
        decisionHandler(local ? .allow : .cancel)
    }

    #if os(macOS)
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = false
        panel.begin { response in completionHandler(response == .OK ? panel.urls : nil) }
    }
    #endif

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.name == "save",
              let file = message.body as? [String: String], let name = file["name"],
              !name.isEmpty, name == (name as NSString).lastPathComponent, name != ".", name != "..",
              let encoded = file["data"], let data = Data(base64Encoded: encoded) else { return }
        #if os(macOS)
        let panel = NSSavePanel()
        panel.nameFieldStringValue = name
        panel.begin { response in
            guard response == .OK, let url = panel.url else { return }
            do { try data.write(to: url, options: .atomic) }
            catch { NSApp.presentError(error) }
        }
        #else
        guard let presenter else { return }
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        let url = folder.appendingPathComponent(name)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try data.write(to: url, options: .atomic)
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = view
            sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            sheet.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: folder) }
            presenter.present(sheet, animated: true)
        } catch {
            let alert = UIAlertController(title: "Export failed", message: error.localizedDescription, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default))
            presenter.present(alert, animated: true)
        }
        #endif
    }
}

#if os(macOS)
@main
@MainActor
final class App: NSObject, NSApplicationDelegate {
    var window: NSWindow!
    var player: Player!
    static func main() {
        let app = NSApplication.shared
        let delegate = App()
        app.delegate = delegate
        withExtendedLifetime(delegate) { app.run() }
    }
    func applicationDidFinishLaunching(_ notification: Notification) {
        #if VERIFY
        NSApp.setActivationPolicy(.accessory)
        #else
        NSApp.setActivationPolicy(.regular)
        #endif
        let menu = NSMenu()
        let application = NSMenu()
        let appName = Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String ?? "Slick"
        application.addItem(withTitle: "Quit " + appName, action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let applicationItem = NSMenuItem()
        applicationItem.submenu = application
        menu.addItem(applicationItem)
        let edit = NSMenu(title: "Edit")
        for (name, action, key) in [("Undo", "undo:", "z"), ("Redo", "redo:", "Z"), ("Cut", "cut:", "x"),
            ("Copy", "copy:", "c"), ("Paste", "paste:", "v"), ("Select All", "selectAll:", "a")] {
            edit.addItem(withTitle: name, action: Selector(action), keyEquivalent: key)
        }
        let editItem = NSMenuItem()
        editItem.submenu = edit
        menu.addItem(editItem)
        NSApp.mainMenu = menu
        player = Player()
        let area = NSScreen.main?.visibleFrame.size ?? NSSize(width: 1280, height: 860)
        let size = NSSize(width: min(1240, area.width - 32), height: min(780, area.height - 72))
        window = NSWindow(contentRect: NSRect(origin: .zero, size: size),
            styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = appName
        window.minSize = NSSize(width: 480, height: 340)
        window.contentView = player.view
        window.center()
        #if VERIFY
        // An occluded WKWebView suspends animation frames. Keep a sliver
        // visible during the test without activating the app or taking focus.
        window.ignoresMouseEvents = true
        if let frame = NSScreen.main?.visibleFrame {
            window.setFrameOrigin(NSPoint(x: frame.maxX - 4, y: frame.minY))
        }
        window.orderFrontRegardless()
        #else
        window.makeKeyAndOrderFront(nil)
        #endif
        player.load()
        #if VERIFY
        verify(player)
        #endif
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}
#else
final class GameViewController: UIViewController {
    private let player = Player()
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override func loadView() { view = player.view }
    override func viewDidLoad() {
        super.viewDidLoad()
        player.presenter = self
        player.load()
    }
}

@main
final class App: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: connectingSceneSession.role)
        configuration.delegateClass = Scene.self
        return configuration
    }
}
final class Scene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = GameViewController()
        self.window = window
        window.makeKeyAndVisible()
    }
}
#endif
