import UIKit
import Capacitor
import WebKit
import WidgetKit
import Security
import PushNotificationsPlugin
import SharePlugin

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = TrolleyViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    // The widgets catch up when the app opens and again when the rider leaves it. iOS sends these here, not to
    // AppDelegate, in an app with scenes: the reload there never ran (2026-12-24).
    func sceneDidBecomeActive(_ scene: UIScene) { WidgetCenter.shared.reloadAllTimelines() }
    func sceneWillResignActive(_ scene: UIScene) { WidgetCenter.shared.reloadAllTimelines() }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

// The page tells the app which stop is My Stop, and the app hands it to the widgets (2026-12-24).
// app.js calls tellWidgets(); TrolleyWidget.swift reads it back in MyStop. The two share the app's keychain group.
class TrolleyViewController: CAPBridgeViewController, WKScriptMessageHandler {
    override func capacitorDidLoad() {
        webView?.configuration.userContentController.add(self, name: "myStop")
        // Capacitor finds these by a list in capacitor.config.json, a file the build makes and git does not keep.
        // Version 1.1 shipped without them, so every alert button failed (2026-12-25). The app now brings its own.
        if bridge?.plugin(withName: "PushNotifications") == nil { bridge?.registerPluginInstance(PushNotificationsPlugin()) }
        if bridge?.plugin(withName: "Share") == nil { bridge?.registerPluginInstance(SharePlugin()) }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "myStop", message.frameInfo.isMainFrame, let stop = message.body as? String, stop.count < 40 else { return }
        let slot: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: "my-stop"]
        var found: CFTypeRef?
        let ask = slot.merging([kSecReturnData: true, kSecMatchLimit: kSecMatchLimitOne]) { $1 }
        if SecItemCopyMatching(ask as CFDictionary, &found) == errSecSuccess, let old = found as? Data, old == Data(stop.utf8) { return }
        SecItemDelete(slot as CFDictionary)
        // Readable while the phone is locked, since the lock screen has widgets too.
        let save = slot.merging([kSecValueData: Data(stop.utf8), kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlock]) { $1 }
        let result = SecItemAdd(save as CFDictionary, nil)
        if result != errSecSuccess { NSLog("My Stop was not saved for the widgets: \(result)") }
        WidgetCenter.shared.reloadAllTimelines()
    }
}
