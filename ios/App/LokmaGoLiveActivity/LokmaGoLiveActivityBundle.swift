import SwiftUI
import WidgetKit

@main
struct LokmaGoLiveActivityBundle: WidgetBundle {
    var body: some Widget {
        if #available(iOS 16.2, *) {
            LokmaGoLiveActivityWidget()
        }
    }
}
