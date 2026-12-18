import ActivityKit
import SwiftUI
import WidgetKit

/*
 Qulf ekrani va Dynamic Island ko'rinishi (Yandex Go uslubi):
   ┌──────────────────────────────────────────┐
   │ 🟠  ~7 daqiqada yetib keladi       #12   │
   │     Azimjon · TOTLI Tortlari             │
   │ ━━━━━━━━━━━━━━━━━🛵─────────────────🏠    │
   └──────────────────────────────────────────┘
 Ma'lumot: LokmaGoActivityAttributes (App/LokmaGoActivityAttributes.swift — shu target'ga ham qo'shilgan bo'lishi shart).
*/
private let brand = Color(red: 1.0, green: 0.353, blue: 0.0)

@available(iOS 16.2, *)
struct LokmaGoLiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: LokmaGoActivityAttributes.self) { context in
            LockScreenView(attrs: context.attributes, state: context.state)
                .activityBackgroundTint(Color.black.opacity(0.82))
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: "scooter").font(.title2).foregroundColor(brand).padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(context.state.label).font(.caption).foregroundColor(.secondary)
                }
                DynamicIslandExpandedRegion(.center) {
                    Text(Copy.title(context.state)).font(.headline).lineLimit(1)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(Copy.subtitle(context.attributes, context.state)).font(.caption).foregroundColor(.secondary).lineLimit(1)
                        RideBar(progress: context.state.arrived ? 1 : context.state.progress)
                    }
                }
            } compactLeading: {
                Image(systemName: "scooter").foregroundColor(brand)
            } compactTrailing: {
                Text(Copy.compact(context.state)).font(.caption.bold()).foregroundColor(brand)
            } minimal: {
                Image(systemName: "scooter").foregroundColor(brand)
            }
        }
    }
}

@available(iOS 16.2, *)
private struct LockScreenView: View {
    let attrs: LokmaGoActivityAttributes
    let state: LokmaGoActivityAttributes.ContentState
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top, spacing: 10) {
                ZStack {
                    Circle().fill(brand).frame(width: 40, height: 40)
                    Image(systemName: state.arrived ? "mappin.and.ellipse" : "scooter").foregroundColor(.white).font(.system(size: 18, weight: .bold))
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text(Copy.title(state)).font(.system(size: 17, weight: .bold)).foregroundColor(.white).lineLimit(1)
                    Text(Copy.subtitle(attrs, state)).font(.system(size: 13)).foregroundColor(.white.opacity(0.75)).lineLimit(1)
                }
                Spacer()
                if !state.label.isEmpty {
                    Text(state.label).font(.system(size: 13, weight: .semibold)).padding(.horizontal, 8).padding(.vertical, 4)
                        .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.white.opacity(0.7), lineWidth: 1)).foregroundColor(.white)
                }
            }
            RideBar(progress: state.arrived ? 1 : state.progress)
        }
        .padding(16)
    }
}

/// Yo'l chizig'i: to'q sariq bosilgan qism, skuter, oxirida uy
private struct RideBar: View {
    let progress: Double
    var body: some View {
        GeometryReader { g in
            let w = g.size.width - 20
            let x = max(0, min(1, progress)) * w
            ZStack(alignment: .leading) {
                Capsule().fill(Color.white.opacity(0.25)).frame(height: 5).padding(.trailing, 20)
                Capsule().fill(brand).frame(width: max(6, x), height: 5)
                Image(systemName: "scooter").font(.system(size: 13, weight: .bold)).foregroundColor(.white)
                    .padding(5).background(Circle().fill(brand)).offset(x: max(0, x - 12))
                Image(systemName: "house.fill").font(.system(size: 12)).foregroundColor(.white).offset(x: w + 4)
            }
            .frame(height: 26)
        }
        .frame(height: 26)
    }
}

/// Matnlar: telefon tiliga qarab (uz / ru); boshqa tillar — o'zbekcha
private enum Copy {
    static var ru: Bool { Locale.preferredLanguages.first?.hasPrefix("ru") ?? false }
    static func title(_ s: LokmaGoActivityAttributes.ContentState) -> String {
        if s.status == "delivered" { return ru ? "Заказ доставлен" : "Buyurtma yetkazildi" }
        if s.status == "cancelled" { return ru ? "Заказ отменён" : "Buyurtma bekor qilindi" }
        if s.arrived { return ru ? "Курьер на месте" : "Kuryer yetib keldi" }
        if s.etaMin > 0 { return ru ? "\(s.etaMin) мин и приедет" : "~\(s.etaMin) daqiqada yetib keladi" }
        return ru ? "Курьер в пути" : "Kuryer yo‘lda"
    }
    static func subtitle(_ a: LokmaGoActivityAttributes, _ s: LokmaGoActivityAttributes.ContentState) -> String {
        [s.courierName, a.restaurantName].filter { !$0.isEmpty }.joined(separator: " · ")
    }
    static func compact(_ s: LokmaGoActivityAttributes.ContentState) -> String {
        if s.arrived || s.status == "delivered" { return "✓" }
        return s.etaMin > 0 ? (ru ? "\(s.etaMin) мин" : "\(s.etaMin) daq") : "…"
    }
}
