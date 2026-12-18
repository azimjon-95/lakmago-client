# Qulf ekranidagi kuryer bloki (Live Activity) — Xcode'da bir martalik sozlash

Kod tayyor. Vidjet kengaytmasi (Widget Extension) target'ini **Xcode o'zi** yaratishi kerak: qo'lda yozilgan target
butun iOS build'ni buzishi mumkin, shuning uchun u yaratilmagan. Bu ish taxminan 5 daqiqa oladi.

## Allaqachon qilingan
- `App/LiveActivityPlugin.swift` — JS ko'prigi (`registerPlugin('LiveActivity')`), App target'ida, `MainViewController`da ro'yxatdan o'tgan.
- `App/LokmaGoActivityAttributes.swift` — umumiy tuzilma, App target'ida.
- `App/courier.wav` — «Kuryer yo'lga chiqdi» ovozi (push `sound: courier.wav`), App resurslarida.
- `Info.plist`: `NSSupportsLiveActivities`, `NSSupportsLiveActivitiesFrequentUpdates` = YES.

## Xcode'da qilinadigan ish
1. `ios/App/App.xcworkspace` (yoki `.xcodeproj`) ni oching.
2. **File → New → Target… → Widget Extension**. Nomi: `LokmaGoLiveActivity`.
   - «Include Live Activity» — belgilang. «Include Configuration App Intent» — belgilamang.
   - «Activate scheme?» — **Cancel**.
3. Xcode yaratgan `LokmaGoLiveActivity` papkasidagi `.swift` fayllarni o'chiring. O'rniga shu papkadagi fayllarni target'ga qo'shing:
   `LokmaGoLiveActivityBundle.swift`, `LokmaGoLiveActivityWidget.swift`, `Info.plist`.
4. `App/LokmaGoActivityAttributes.swift` → File Inspector → **Target Membership**: `App` va `LokmaGoLiveActivity` ikkalasini belgilang.
5. `LokmaGoLiveActivity` target → General → **Minimum Deployments: iOS 16.2**. Signing: asosiy ilova bilan bir xil Team.
   Bundle ID: `uz.lokma.go.LokmaGoLiveActivity`.
6. Build qiling va haqiqiy iPhone'da sinang: buyurtma bering → kuryer «Taomni oldim» bossin → ilova ochiq turganda qulf ekranida blok paydo bo'ladi.

## Server
- `CUSTOMER_APNS_BUNDLE_ID` (standart `uz.lokma.go`). Live Activity push'i topic'i: `uz.lokma.go.push-type.liveactivity`. Mavjud APNs kaliti (.p8) yetadi, yangi sertifikat kerak emas.
- Yangilanish: kuryer yo'lda, ETA o'zgarsa va kamida 45 s o'tgan bo'lsa, yoki har 3 daqiqada. Yetkazilganda yopiladi (`services/orderPush.js`).

## Cheklovlar (Apple)
- Blokni faqat ilova **ochiq** turganda boshlash mumkin. Shu sababli u mijoz «Kuryer yo'lga chiqdi» xabarini ilovada ko'rganda yoki kuzatuv sahifasini ochganda boshlanadi. Ilova yopiq bo'lsa, oddiy ovozli bildirishnoma keladi.
- iOS 16.1 va undan eski versiyalarda blok yo'q, faqat bildirishnoma.
- Mijoz Sozlamalar → Lokma Go → Live Activities'ni o'chirib qo'ysa, blok chiqmaydi.
