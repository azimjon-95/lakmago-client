import Foundation
#if canImport(ActivityKit)
import ActivityKit

/*
 QULF EKRANIDAGI JONLI BLOK (Live Activity) — umumiy ma'lumot tuzilmasi.
 DIQQAT: bu fayl IKKI target'da bo'lishi shart — App (LiveActivityPlugin) va LokmaGoLiveActivity (vidjet).
 ContentState kalitlari server (lakmago-server services/orderPush.js → liveContentState) va JS (src/lib/liveActivity.js)
 bilan AYNAN bir xil — server APNs push'i shu nomlar bilan keladi (tests/order-live-push.test.mjs tekshiradi).
*/
@available(iOS 16.1, *)
public struct LokmaGoActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var status: String       // "delivering" | "delivered" | "cancelled"
        public var etaMin: Int          // -1 — noma'lum
        public var courierName: String
        public var progress: Double     // 0...1 — restoran → mijoz yo'lining bosilgan qismi
        public var label: String        // "#12"
        public var arrived: Bool

        public init(status: String, etaMin: Int, courierName: String, progress: Double, label: String, arrived: Bool) {
            self.status = status; self.etaMin = etaMin; self.courierName = courierName
            self.progress = progress; self.label = label; self.arrived = arrived
        }
    }

    public var orderId: String
    public var restaurantName: String

    public init(orderId: String, restaurantName: String) {
        self.orderId = orderId; self.restaurantName = restaurantName
    }
}
#endif
