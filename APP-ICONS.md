# 🎨 Mavsumiy ilova ikonkasi (iOS + Android)

Telefon menyusidagi **Lokma Go** logotipi fasl va bayramga qarab **ŏzi almaşadi** (ilova oçilganda, sana bŏyiça — Toşkent vaqti).

## Kalendar (qaysi ikonka qaçon)

Ustuvorlik yuqoridan pastga (birinchi mos kelgani):

| # | Mavzu | Qaçon | Rasm |
|---|---|---|---|
| 1 | qŏlda (`OVERRIDES`) | belgilañan sanalar | istalgan |
| 2 | `ramadan` | Ramazon oyi + Rŏza hayit (1–4 Şavvol) va Qurbon hayit (9–13 Zulhijja) — hijriy taqvim | yarim oy, masjid, fonus |
| 3 | `newyear` | 15-dekabr … 14-yanvar | Santa qalpoq, qor, gulxan |
| 4 | `spring` | mart – may (Navrŏz şu yerda) | gullagan şoxlar |
| 4 | `summer` | iyun – avgust | quyoş, palma, tarvuz |
| 4 | `autumn` | sentabr – noyabr | kuz barglari, qovoq |
| 5 | `default` | 15-yanvar … fevral oxiri | asosiy logotip |

2026–2027 uçun: Ramazon 18-fev 2026 (Rŏza hayit 20-mart), Qurbon hayit 26–30-may 2026, Ramazon 2027 — 8-fevraldan.

**Hijriy sana** Umm al-Qura bŏyiça hisoblanadi; Ŏzbekistonda Ramazon/hayit 1 kuña farq qilişi mumkin. Aniq sanani qŏyiş uçun
`src/lib/appIconSchedule.js` dagi `OVERRIDES` ga `{ from: '2027-02-09', to: '2027-03-12', theme: 'ramadan' }` qŏşiñ (ilovani qayta çiqariş kerak).

## Qanday işlaydi

```
src/lib/appIconSchedule.js   sana → mavzu (toza mantiq, testlangan)
src/lib/appIcon.js           ilova ochilganda (+4 s) va har safar oldingi planga qaytganda: kerakli mavzu ≠ hozirgisi bo'lsa → plaginni chaqiradi
        │  registerPlugin('AppIcon')  →  getCurrent() / setIcon({ theme })
        ├─ iOS      ios/App/App/AppIconPlugin.swift   UIApplication.setAlternateIconName  (+ MainViewController, SceneDelegate)
        └─ Android  android/.../AppIconPlugin.java    activity-alias'lardan bittasini yoqadi (AndroidManifest.xml)
```

Veb/Telegram Mini App'da heç narsa qilmaydi. Xato ilovani heç qaçon buzmaydi (jimgina ŏtkazib yuboriladi).

## ⚠️ Platforma çeklovlari (bilib qŏyiñ)

- **iOS:** ikonka almaşganda tizim foydalanuvçiga *"Siz 'Lokma Gŏ ikonkasini ŏzgartirdiñiz"* oynasini kŏrsatadi. Apple buni
  oçiq API'da ŏçirişga ruxsat bermaydi. Şuniñ uçun faqat mavzu haqiqatan ŏzgarganda çaqiriladi (yiliga ~7 marta). Faqat ilova oçiq paytda ishlaydi.
- **Android:** ikonka ilova oçiq paytda almaşadi; ba'zi launcher'larda (Xiaomi, Samsuñ) yañilaniş bir neça soniya oladi.
- **App Store / Google Play sahifasidagi ikonka** doim bitta (asosiy) — uni avtomatik almaştirib bŏlmaydi. Mavsumiy ikonka ilova **ŏrnatilgandan va bir marta oçilgandan keyin** telefon menyusida almashadi.
- **Android, birinçi yañilaniş:** işga tuşiriş nuqtasi `MainActivity`dan `IconDefault` alias'iga kŏchdi. Ba'zi launcher'larda ilgari
  qŏyilgan ekrandagi yorliq yŏqolişi mumkin (foydalanuvchi ilovani menyudan qayta qŏyadi). Yañi ŏrnatişlarga ta'sir qilmaydi.

## Ikonkalarni qayta yaratiş

Manba rasmlar: `resources/app-icons/<mavzu>.jpg` (oq fonli logotip). Ŏzgartirgaç:

```bash
python3 scripts/make-seasonal-icons.py      # Pillow + numpy kerak
```

Yaratadi: iOS `AppIcon.appiconset` (asosiy) + `AppIcon-<Mavzu>.appiconset` (1024×1024, şaffofliksiz) va Android `mipmap-*`
(`ic_launcher[_<mavzu>]`, `_round`, `_foreground` + `mipmap-anydpi-v26/*.xml`).

> Eski `scripts/make-app-icons.py` va `resources/lokma-go-logo-source.jpeg` **eskirgan** (eski logotip) — ishlatmang.

## Yañi mavzu qŏşiş (masalan `mehrjon`)

1. `resources/app-icons/mehrjon.jpg` qŏyiñ; `scripts/make-seasonal-icons.py` dagi `THEMES` va `IOS_NAME` ga qŏşib, skriptni işga tushiring.
2. `src/lib/appIconSchedule.js` — `ICON_THEMES` va qoidaga qŏshing.
3. Android: `AppIconPlugin.java` `THEMES`; `AndroidManifest.xml` ga `.IconMehrjon` alias (enabled="false").
4. iOS: `AppIconPlugin.swift` `assetNames`; `project.pbxproj` dagi **ikkala** `ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES` ga `AppIcon-Mehrjon`.
5. `npm run test:icons` — rŏyxatlar bir xil emasligini ŏzi aytadi.

## Tekşiriş

```bash
npm run test:icons     # sana → mavzu (hijriy sanalar bilan) + iOS/Android/JS ro'yxatlari bir xilligi
```

Qurilmada qŏlda: `OVERRIDES` ga buguñi sanani va istalgan mavzuni yoziñ → ilovani işga tuşiriñ (iOS: Xcode orqali, Android: `npx cap run android`) → 4 soniyadan keyin ikonka almashadi.
Çiqarişdan oldin: iOS — Xcode'da Arçive (alternate ikonkalar avtomatik kiradi), Android — `versionCode` ni oshiring.
