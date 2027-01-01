import UIKit
import Capacitor

/*
 iOS 26 Liquid Glass: pastki menyu — UITabBar, bosh sahifa headeri — UIGlassEffect. JS: registerPlugin('NativeChrome')
 (src/lib/nativeChrome.js). update({ tabs, header }) — nil bo'lsa o'sha qism yashirinadi; bosilganda "tap" { target } hodisasi.
 O'lchamlar CSS px = point (WebView ekranni to'liq egallaydi).
*/
@objc(NativeChromePlugin)
public class NativeChromePlugin: CAPPlugin, CAPBridgedPlugin, UITabBarDelegate {
    public let identifier = "NativeChromePlugin"
    public let jsName = "NativeChrome"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isSupported", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)
    ]

    private var menuBar: UITabBar?
    private var tabIds: [String] = []
    private var header: UIVisualEffectView?
    private var buttons: [String: UIButton] = [:]

    private static let symbols = ["fnav-home": "house", "fnav-search": "magnifyingglass", "fnav-bag": "bag", "fnav-user": "person.crop.circle"]
    private static let brand = UIColor(red: 1, green: 92 / 255, blue: 0, alpha: 1)

    @objc func isSupported(_ call: CAPPluginCall) {
        var supported = false
        #if compiler(>=6.2)
        if #available(iOS 26.0, *) { supported = true }
        #endif
        call.resolve(["supported": supported])
    }

    @objc func update(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            #if compiler(>=6.2)
            if #available(iOS 26.0, *), let self = self, let root = self.bridge?.viewController?.view {
                self.updateTabs(call.getObject("tabs"), in: root)
                self.updateHeader(call.getObject("header"), in: root)
                call.resolve()
                return
            }
            #endif
            call.unavailable("iOS 26 kerak")
        }
    }

    // MARK: - Pastki menyu

    private func updateTabs(_ data: JSObject?, in root: UIView) {
        guard let data = data, let items = data["items"] as? [JSObject] else { menuBar?.isHidden = true; return }
        let bar = menuBar ?? makeTabBar(in: root)
        let ids = items.map { $0["id"] as? String ?? "" }
        if ids != tabIds {
            tabIds = ids
            bar.items = ids.enumerated().map { index, id in
                UITabBarItem(title: "", image: UIImage(systemName: NativeChromePlugin.symbols[id] ?? "circle"), tag: index)
            }
        }
        for (index, item) in items.enumerated() where index < (bar.items?.count ?? 0) {
            bar.items?[index].title = item["title"] as? String
            let badge = item["badge"] as? String ?? ""
            bar.items?[index].badgeValue = badge.isEmpty ? nil : badge
        }
        let selected = data["selected"] as? Int ?? -1
        bar.selectedItem = (selected >= 0 && selected < (bar.items?.count ?? 0)) ? bar.items?[selected] : nil
        bar.isHidden = false
        root.bringSubviewToFront(bar)
    }

    private func makeTabBar(in root: UIView) -> UITabBar {
        let bar = UITabBar()
        bar.delegate = self
        bar.tintColor = NativeChromePlugin.brand
        bar.translatesAutoresizingMaskIntoConstraints = false
        root.addSubview(bar)
        NSLayoutConstraint.activate([
            bar.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            bar.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            bar.bottomAnchor.constraint(equalTo: root.bottomAnchor)
        ])
        menuBar = bar
        return bar
    }

    public func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        guard item.tag < tabIds.count else { return }
        notifyListeners("tap", data: ["target": tabIds[item.tag]])
    }

    // MARK: - Header

    #if compiler(>=6.2)
    @available(iOS 26.0, *)
    private func updateHeader(_ data: JSObject?, in root: UIView) {
        guard let data = data, let frame = rect(data["frame"]) else { header?.isHidden = true; return }
        let view = header ?? makeHeader(in: root)
        view.frame = frame

        if let address = data["address"] as? JSObject, let button = buttons["address"] {
            var config = UIButton.Configuration.plain()
            config.title = address["value"] as? String
            config.subtitle = address["label"] as? String
            config.image = UIImage(systemName: "mappin.and.ellipse")
            config.imagePadding = 6
            config.baseForegroundColor = .label
            config.titleLineBreakMode = .byTruncatingTail
            config.contentInsets = .zero
            button.configuration = config
            button.contentHorizontalAlignment = .leading
            place(button, address["frame"], in: frame)
        }
        updatePill("district", data["district"], symbol: "mappin", showTitle: true, in: frame)
        updatePill("lang", data["lang"], symbol: "globe", showTitle: false, in: frame)
        view.isHidden = false
        root.bringSubviewToFront(view)
    }

    @available(iOS 26.0, *)
    private func updatePill(_ key: String, _ value: JSValue?, symbol: String, showTitle: Bool, in parent: CGRect) {
        guard let button = buttons[key] else { return }
        guard let data = value as? JSObject else { button.isHidden = true; return }
        var config = UIButton.Configuration.glass()
        config.image = UIImage(systemName: symbol)
        config.title = showTitle ? data["title"] as? String : nil
        config.imagePadding = 4
        config.cornerStyle = .capsule
        config.titleLineBreakMode = .byTruncatingTail
        config.contentInsets = NSDirectionalEdgeInsets(top: 0, leading: 8, bottom: 0, trailing: 8)
        button.configuration = config
        button.accessibilityLabel = data["title"] as? String
        button.isHidden = false
        place(button, data["frame"], in: parent)
    }

    @available(iOS 26.0, *)
    private func makeHeader(in root: UIView) -> UIVisualEffectView {
        let glass = UIGlassEffect()
        glass.tintColor = UIColor(red: 1, green: 233 / 255, blue: 218 / 255, alpha: 0.45)
        let view = UIVisualEffectView(effect: glass)
        view.layer.cornerRadius = 28
        view.layer.maskedCorners = [.layerMinXMaxYCorner, .layerMaxXMaxYCorner]
        view.clipsToBounds = true
        view.overrideUserInterfaceStyle = .light
        for key in ["address", "district", "lang"] {
            let button = UIButton(type: .system)
            button.tintColor = NativeChromePlugin.brand
            button.addAction(UIAction { [weak self] _ in self?.notifyListeners("tap", data: ["target": key]) }, for: .touchUpInside)
            view.contentView.addSubview(button)
            buttons[key] = button
        }
        root.addSubview(view)
        header = view
        return view
    }
    #endif

    private func rect(_ value: JSValue?) -> CGRect? {
        guard let r = value as? JSObject else { return nil }
        func number(_ key: String) -> CGFloat { CGFloat((r[key] as? NSNumber)?.doubleValue ?? 0) }
        return CGRect(x: number("x"), y: number("y"), width: number("w"), height: number("h"))
    }

    private func place(_ button: UIButton, _ value: JSValue?, in parent: CGRect) {
        if let frame = rect(value) { button.frame = frame.offsetBy(dx: -parent.minX, dy: -parent.minY) }
    }
}
