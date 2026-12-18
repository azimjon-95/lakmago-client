import Foundation
import Capacitor
#if canImport(ActivityKit)
import ActivityKit
#endif

/*
 Qulf ekrani / Dynamic Island: «🛵 ~7 daqiqada yetib keladi» (Yandex Go uslubi). JS: registerPlugin('LiveActivity') — src/lib/liveActivity.js
   start({ orderId, restaurantName, state }) → { started }    — faqat ilova oldingi planda (Apple qoidasi)
   update({ orderId, state }) / end({ orderId, state })
   hodisalar: 'pushToken' { orderId, token, environment } — serverga (POST /orders/:id/live-activity); 'ended' { orderId }
 Ilova yopiq bo'lsa ham server APNs (apns-push-type: liveactivity) bilan yangilaydi. iOS 16.2+; eskisida { started: false }.
 UI — LokmaGoLiveActivity vidjet kengaytmasi (ios/App/LokmaGoLiveActivity/README.md).
*/
@objc(LiveActivityPlugin)
public class LiveActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LiveActivityPlugin"
    public let jsName = "LiveActivity"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise)
    ]

    #if DEBUG
    private let environment = "development"
    #else
    private let environment = "production"
    #endif

    @objc func start(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        guard #available(iOS 16.2, *) else { call.resolve(["started": false, "reason": "ios_version"]); return }
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { call.resolve(["started": false, "reason": "disabled"]); return }
        guard let orderId = call.getString("orderId"), !orderId.isEmpty else { call.reject("orderId kerak"); return }
        let state = Self.state(call.getObject("state"))
        // Shu buyurtma uchun ochiq blok bo'lsa — yangilaymiz (ikkinchisi ochilmasin)
        if let existing = Activity<LokmaGoActivityAttributes>.activities.first(where: { $0.attributes.orderId == orderId }) {
            Task { await existing.update(ActivityContent(state: state, staleDate: Date().addingTimeInterval(300))) }
            observe(existing)
            call.resolve(["started": true, "existing": true])
            return
        }
        do {
            let attrs = LokmaGoActivityAttributes(orderId: orderId, restaurantName: call.getString("restaurantName") ?? "")
            let activity = try Activity.request(
                attributes: attrs,
                content: ActivityContent(state: state, staleDate: Date().addingTimeInterval(300)),
                pushType: .token
            )
            observe(activity)
            call.resolve(["started": true])
        } catch {
            call.resolve(["started": false, "reason": error.localizedDescription])
        }
        #else
        call.resolve(["started": false, "reason": "unsupported"])
        #endif
    }

    @objc func update(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        guard #available(iOS 16.2, *), let orderId = call.getString("orderId") else { call.resolve(); return }
        let state = Self.state(call.getObject("state"))
        for a in Activity<LokmaGoActivityAttributes>.activities where a.attributes.orderId == orderId {
            Task { await a.update(ActivityContent(state: state, staleDate: Date().addingTimeInterval(300))) }
        }
        #endif
        call.resolve()
    }

    @objc func end(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        guard #available(iOS 16.2, *), let orderId = call.getString("orderId") else { call.resolve(); return }
        let state = Self.state(call.getObject("state"))
        for a in Activity<LokmaGoActivityAttributes>.activities where a.attributes.orderId == orderId {
            Task { await a.end(ActivityContent(state: state, staleDate: nil), dismissalPolicy: .after(Date().addingTimeInterval(15 * 60))) }
        }
        #endif
        call.resolve()
    }

    #if canImport(ActivityKit)
    private var observed = Set<String>()

    @available(iOS 16.2, *)
    private func observe(_ activity: Activity<LokmaGoActivityAttributes>) {
        guard !observed.contains(activity.id) else { return }
        observed.insert(activity.id)
        let orderId = activity.attributes.orderId
        let env = environment
        Task { [weak self] in
            for await data in activity.pushTokenUpdates {
                let token = data.map { String(format: "%02x", $0) }.joined()
                self?.notifyListeners("pushToken", data: ["orderId": orderId, "token": token, "environment": env])
            }
        }
        Task { [weak self] in
            for await st in activity.activityStateUpdates where st == .dismissed || st == .ended {
                self?.notifyListeners("ended", data: ["orderId": orderId])
            }
        }
    }

    @available(iOS 16.1, *)
    static func state(_ o: JSObject?) -> LokmaGoActivityAttributes.ContentState {
        let o = o ?? [:]
        return LokmaGoActivityAttributes.ContentState(
            status: o["status"] as? String ?? "delivering",
            etaMin: (o["etaMin"] as? NSNumber)?.intValue ?? -1,
            courierName: o["courierName"] as? String ?? "",
            progress: min(1, max(0, (o["progress"] as? NSNumber)?.doubleValue ?? 0)),
            label: o["label"] as? String ?? "",
            arrived: o["arrived"] as? Bool ?? false
        )
    }
    #endif
}
