import UIKit
import Capacitor

/// Capacitor ko'prigi + ilovaning o'z plaginlari (mavsumiy ikonka, Sign in with Apple). SceneDelegate shu klassni ildiz qilib o'rnatadi.
class MainViewController: CAPBridgeViewController {
    private var splashCover: UIView?

    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(AppIconPlugin())
        bridge?.registerPluginInstance(NativeChromePlugin())  // iOS 26 native tab bar va header (JS: lib/nativeChrome.js)
        bridge?.registerPluginInstance(AppleSignInPlugin())   // Sign in with Apple (faqat iOS; JS: registerPlugin('AppleSignIn'))
        bridge?.registerPluginInstance(LiveActivityPlugin())  // qulf ekranida kuryer bloki (JS: registerPlugin('LiveActivity'))
    }

    override open func viewDidLoad() {
        super.viewDidLoad()
        showSplashCover()
    }

    // MARK: - Splash: LaunchScreen → veb, uzilishsiz

    /// iOS LaunchScreen'ni birinchi kadrda olib tashlaydi, WebView esa hali bo'sh (0.3–1.5 s) — kuryer yo'qolib, qayta paydo bo'lardi.
    /// Shu oraliqda WebView ustida LaunchScreen'ning AYNAN o'zi turadi; veb-splash o'z posterini chizgach yumshoq so'nadi.
    private func showSplashCover() {
        guard let cover = UIStoryboard(name: "LaunchScreen", bundle: nil).instantiateInitialViewController()?.view else { return }
        cover.frame = view.bounds
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        cover.isUserInteractionEnabled = false
        view.addSubview(cover)
        splashCover = cover
        pollSplash()
        // Veb umuman javob bermasa ham qoplama qolib ketmaydi
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in self?.hideSplashCover() }
    }

    /// Veb tayyormi: splash posteri yuklangan YOKI splashsiz ochilishda (30 daqiqa ichida qaytish) sahifa chizilgan.
    private static let splashReadyJS = """
    (function(){var e=document.documentElement,b=document.getElementById('boot'),r=document.getElementById('root');
    if(e.classList.contains('boot-on')){var p=b&&b.querySelector('img');return !!(p&&p.complete)}
    return !!(r&&r.children.length)})()
    """

    private func pollSplash() {
        guard splashCover != nil, let webView = webView else { return }
        webView.evaluateJavaScript(MainViewController.splashReadyJS) { [weak self] result, _ in
            let ready = (result as? Bool) ?? false
            DispatchQueue.main.asyncAfter(deadline: .now() + (ready ? 0.08 : 0.05)) {   // 0.08 — WebView kadrni ekranga chiqarib olsin
                if ready { self?.hideSplashCover() } else { self?.pollSplash() }
            }
        }
    }

    private func hideSplashCover() {
        guard let cover = splashCover else { return }
        splashCover = nil
        UIView.animate(withDuration: 0.18, animations: { cover.alpha = 0 }, completion: { _ in cover.removeFromSuperview() })
    }
}
