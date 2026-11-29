# Taom takliflari push'i (Lokma Go ilovasi)

Kuniga kŏpi bilan 2 ta bildirişnoma — tuşlik va keçki ovqat paytida — mijozga mos taom bilan.
Bosilganda ilova ŏşa taom sahifasini (`/food/:id`) ochadi.

| Qism | Fayl |
|---|---|
| Rozilik oynasi, kŏprik | `src/components/PromoPush/PromoPush.jsx` |
| Profil tugmasi | `src/components/PromoPush/PushToggle.jsx` |
| Plagin, token, bosilganda ŏtiş | `src/lib/promoPush.js` |
| Server: rejalaştiruvçi, yuboriş | `lakmago-server/src/services/promoPush.js` |
| Server: matnlar bazasi (80 ta, uz + ru; kirill avtomatik) | `lakmago-server/src/lib/promoPushTemplates.js` |
| Server: tanlaş (takrorlanmaslik) | `lakmago-server/src/lib/promoPushPick.js` |
| Admin: yoqiş, vaqt, statistika, namuna, sinov | lakmago-admin → «Mijoz ilovasi» |

## Bir martalik sozlaş

### Android (Firebase)
1. Firebase Console → restoran ilovasi turgan **ŏşa loyiha** → *Add app* → Android, paket: `lokma.uz`.
   (Ŏsha loyiha bŏlsa, serverdagi `FCM_SERVICE_ACCOUNT_BASE64` mijoz ilovasiga ham işlaydi — yañi kalit kerak emas.)
2. `google-services.json` ni yuklab, `android/app/google-services.json` ga qŏyiñ (repŏga commit qilinmaydi).
3. Android Studiŏda yañi versiyani yiğiñ va Google Play'ga chiqaring.

### iOS (Apple)
1. developer.apple.com → Identifiers → `uz.lokma.go` → **Push Notifications** ✓ → Save.
2. Serverdagi APNs kaliti (`APNS_KEY_BASE64`, `APNS_KEY_ID`, `APNS_TEAM_ID`) şu jamoaniki bŏlsa — mijoz ilovasiga ham ishlaydi.
   Mavzu: `CUSTOMER_APNS_BUNDLE_ID` (standart `uz.lokma.go`).
3. GitHub Actions → *iOS release* ni işga tushiring. Push yoqilgaç eski provisioniñ profil yaroqsiz bŏladi,
   fastlane uni ŏzi qayta yaratadi.

### Yoqiş
Admin → «Mijoz ilovasi» → «Taom takliflari»: avval «Sinov push» bilan ŏz telefoniñizga yuborib kŏriñ, keyin yoqing.
Standart holatda **ŏçiq**.

## Kafolatlar
- Bir qurilmaga kuniga kŏpi bilan 2 ta (bazada `(qurilma, kun, slot)` unique).
- Bir matn 14 kun, bir taom 7 kun içida bir qurilmaga takrorlanmaydi; bir mijozniñ ikki telefoniga bir xil kelmaydi.
- Faqat hozir oçiq (va 45 daqiqadan keyin ham oçiq), yetkazadigan restoran; mijozniñ tumani; spirtli içimlik yŏq.
- Har qurilmaga oyna içida ŏz daqiqasi — hammaga bir paytda ketmaydi.
- Keç qolgan xabar yuborilmaydi (oyna yopilgaç yŏq; FCM/APNs muddati 1 soat).
- Rozilik bermagan, profilda ŏçirgan yoki tizimda rad etgan qurilmaga heç narsa ketmaydi.
