# ⛔ LokmaGo (client) — O'ZGARMAS QOIDALAR (MAJBURIY O'QISH)

> **Bu fayl Claude Code tomonidan repoga kirganda AVTOMATIK o'qiladi.**
> Bu yerdagi qoidalar — muhokama predmeti EMAS. Ular haqiqiy moliyaviy
> zarar keltirgan xatolardan keyin yozilgan.

---

## 1-QOIDA (ENG MUHIM) — PUL YECHILMAGUNCHA BUYURTMA RESTORANGA BORMAYDI

Bu qoidaning asosiy qismi **backend**da (`lakmago-server/CLAUDE.md`),
lekin frontend ham uni buzishi mumkin.

### Frontend tomonidagi shartlar

**1. Savat to'lov tasdiqlanmaguncha TOZALANMAYDI.**

`src/pages/Cart/CartPage.jsx`, `confirmAndSubmit()`:
- Naqd to'lov → savat darhol tozalanadi (buyurtma restoranga ketdi)
- **Karta to'lovi → savat SAQLANADI**, `orderId` esa
  `src/lib/pendingPayment.js` orqali localStorage'ga yoziladi

Mijoz Click/Payme sahifasidan to'lamasdan qaytsa: savati joyida
qoladi, buyurtma esa `awaiting_payment` holatida turadi va
restoranga ko'rinmaydi.

**2. "Buyurtma qabul qilindi" deb ko'rsatmang.**

Karta to'lovi boshlangani — buyurtma qabul qilingani EMAS. Mijozga
to'lov tasdiqlanmaguncha buyurtma faol deb ko'rsatilmasligi kerak.

**3. `lib/pendingPayment.js` ga tegmang.**

Bu fayl mijoz to'lovdan qaytganda haqiqiy holatni serverdan
tekshirish uchun. U ko'p marta, real xatolardan keyin sozlangan.

### Nima uchun bu qoida yozilgan (real hodisa)

Mijoz karta bilan buyurtma berdi → to'lov sahifasini yopdi → **pul
yechilmadi** → lekin restoranga buyurtma yetib bordi → oshpaz taom
tayyorlab jo'natdi → **restoran zarar ko'rdi.**

---

## 2-QOIDA — Guest-first: ilova ochilishida hech narsa so'ralmaydi

Ism, familiya, telefon, manzil, geolokatsiya, Telegram kanaliga obuna —
**bularning HECH BIRI** ilova ochilganda so'ralmaydi (geolokatsiya uchun pastdagi yagona istisno bor).

`App.jsx` guest foydalanuvchini HECH QACHON bloklamasligi kerak —
na Telegram ichida, na brauzerda. Main Page har doim darhol ochiladi.

**Yagona istisno — tuman avto-aniqlash GPS so'rovi (egasi qarori, 2026-11-16):**
`VITE_DISTRICT_AUTO_DETECT_ENABLED=true` va server `autoDetect.enabled` bo'lsa, tuman rejimi `auto` va ruxsat holati
`prompt` bo'lsa, ilova ochilganda (splash bilan parallel) tizim geolokatsiya oynasi ko'rsatiladi — **24 soatda ko'pi bilan
bir marta** (`useDistrictEngine.js` → `startupAskAllowed`). Bu so'rov ilovani/splash'ni **BLOKLAMAYDI**, rad etilsa qayta
so'ralmaydi va ilova to'liq ishlayveradi. Koordinata faqat tumanni aniqlash uchun; **manzilga yozilmaydi** (6-qoida).
**Ikkinchi istisno — taom takliflari push'i, tizim oynasi (egasi qarori, 2026-11-26; yangilangan 2026-12-24):** faqat iOS/Android
ilovada, ilova ochilgandan ~2.5 s keyin (boshqa oyna ochiq bo'lmasa) iOS/Android'ning O'Z bildirishnoma oynasi BIR MARTA chiqadi
(`PromoPush.jsx` → `shouldAutoAskOs` → `acceptConsent`). Ilova ichidagi oraliq oyna (`PushConsentSheet`) OLIB TASHLANGAN. Ruxsat berilsa
takliflar yoqiladi, rad etilsa hech narsa yuborilmaydi; keyin faqat Profil → «Taom takliflari». Mijoz Profil'da aniq o'chirgan ('0') bo'lsa
so'ralmaydi. **OS ruxsati allaqachon bor va tanlov yo'q** (Android 12 va eski, buyurtma xabariga ruxsat berganlar) — oynasiz obunaga
yoziladi (`adoptGrantedPermission`, egasi qarori 2026-12-24). Ilovani **BLOKLAMAYDI**. Veb va Telegram'da umuman yo'q. ⚠️ Apple 4.5.4: reklama push'i uchun ilova ichida alohida rozilik
matni endi yo'q — App Review e'tiroz bildirsa, oraliq oynani qaytarish kerak (git tarixida: 01df736 dan oldingi `PushConsentSheet`).
Server kuniga ko'pi bilan 2 ta yuboradi, standart yoqiq (lakmago-server services/promoPush.js).

Ism, telefon, manzil, obuna va boshqa hech narsa ochilishda so'ralmaydi — istisno faqat shu ikkitasi.

**Buyurtma holati bildirishnomasi (2026-12-18)** — bu ochilishdagi so'rov EMAS: faqat buyurtma berilgach, kuzatuv sahifasida
(`OrderTrackPage`), iOS/Android ilovada, OS hali so'ramagan bo'lsa, BIR MARTA kartochka «Kuryer yo'lga chiqqanini xabar qilaylikmi?».
OS ruxsati faqat «Ha» bosilganda (`lib/promoPush.js → acceptOrderAlerts`). Lekin ruxsat berilgach keyingi ochilishda taom takliflari ham yoqiladi (2026-12-24, `adoptGrantedPermission`); o'chirish — Profil'da.

Auth va obuna faqat **transactional nuqtada** so'raladi:

| Hook | Modal | Qayerda |
|---|---|---|
| `useRequireAuth()` | `AuthGateModal` | CartPage, ReservationPage |
| `useRequireSubscription()` | `SubscriptionGateModal` | CartPage, ReservationPage |

Tartib MUHIM: `ensureAuth()` → keyin `ensureSubscription()`
(obuna endpointi auth talab qiladi).

---

## 3-QOIDA — Guest manzili auth'dan keyin yo'qolmasligi kerak

Guest holatida qo'shilgan manzil `'addr' + Date.now()` ko'rinishidagi
vaqtinchalik ID oladi (`store/user.js` → `addAddress()`), chunki
`POST /addresses` auth talab qiladi va guest uchun 401 qaytaradi.

**Auth tugagach:** avval `syncGuestAddresses()` (`src/lib/syncGuestAddresses.js`)
tempId manzillarni serverga saqlaydi, **keyingina** `loadAddresses()`
chaqiriladi.

⚠️ `loadAddresses()` manzillar ro'yxatini **to'liq almashtiradi**
(merge qilmaydi). Uni sinxronlashdan OLDIN chaqirish — guest
manzilini yo'q qiladi va `selectedAddress` `undefined` bo'lib,
checkout crash bo'ladi. Bu xato bir marta yuz bergan.

---

## 4-QOIDA — `useEffect([])` ichida store qiymatini closure'dan olmang

`App.jsx` dagi `applyProfile()` bir marta bu xatoga tushgan:
bo'sh dependency array ichidagi funksiya `currentUser`ni mount
paytidagi qiymatga "muzlatib" qo'ygan va keyingi o'zgarishlarni
ko'rmagan.

**To'g'ri usul:** `useUser.getState().user` — Zustand'dan
to'g'ridan-to'g'ri, render siklidan mustaqil o'qish.

---

## 5-QOIDA — i18n: 3 til har doim muvozanatda

`src/i18n/translations.js` — `uz`, `uzc`, `ru` bloklarida kalitlar
soni **bir xil** bo'lishi kerak. Yangi kalit qo'shganda uchchalasiga
ham qo'shing va tekshiring:

```bash
node -e "const {translations}=await import('./src/i18n/translations.js');
console.log(Object.keys(translations.uz).length, Object.keys(translations.uzc).length, Object.keys(translations.ru).length)" --input-type=module
```

Bir marta anchor to'qnashuvi sababli 59 ta ruscha tarjima noto'g'ri
blokka tushib qolgan — shuning uchun kalit qo'shishda blok
chegaralarini hisobga oladigan usul ishlatiladi.

---

## 6-QOIDA — Bir martalik GPS manzil saqlangan manzillarga ARALASHMASIN

«Hozirgi joyimga yetkazish» (`CurrentLocationStep`, `lib/currentFix.js`, `lib/oneTimeAddress.js`) — **faqat shu buyurtma uchun**:

- Manzil faqat xotirada: `store/oneTimeAddress.js` (**`persist` YO'Q**, localStorage'ga yozilmaydi).
- U `user.addresses`, serverdagi manzillar va `defaultAddressId` ga **HECH QACHON** qo'shilmaydi.
  `addAddress` / `setDefaultAddress` / `updateAddress` unga **chaqirilmaydi** (CartPage'da `AddressEditSheet` ham bir martalikka ochilmaydi).
- Buyurtma yaratilgach (`placeOrder` `.then`) **`clearOneTime()`** — keyingi buyurtmada avtomatik tanlanmaydi.
  Buyurtma xato bo'lsa tozalanmaydi (mijoz qayta urina oladi).
- Saqlangan manzil tanlansa yoki yangisi qo'shilsa — bir martalik o'chadi (ikkalasi bir vaqtda faol bo'lmaydi).
- «Hozirgi joyimga yetkazish» GPS'i faqat mijoz tugmani bosganda so'raladi. (Tuman avto-aniqlash so'rovi — 2-qoidadagi yagona istisno; u ham manzilga hech narsa yozmaydi: GPS tumani boshqa bo'lsa faqat `DistrictAddressHint` eslatmasi.)
- Server buyurtmada `address` matni + `addressLat/addressLng` ni saqlangan manzilsiz qabul qiladi (server o'zgarmagan).

Tekshiruv: `npm run test:once` (mantiq + aralashmaslik kafolatlari), `npm run test:once:render` (interfeys render).

---

## Repolar

| Repo | Vazifa |
|---|---|
| `lakmago-client` | **bu repo** — mijoz ilovasi (React + Vite) |
| `lakmago-server` | Backend (Express + MongoDB) |
| `lakmago-admin` | Admin va restoran paneli |
| `lokma-courier` | Kuryer ilovasi |

Frontend Vercel'da (`lokma.uz`, `lokmago.uz`), backend VPS'da (pm2).
Telegram Mini App URL @BotFather'da sozlanadi — u **`lokma.uz`**
bo'lishi kerak (bir marta `lakma.uz` qo'yilib, ilova ishlamay
qolgan).

---

## Git: har doim `azimjon-95` nomidan (egasi qarori, 2026-12-28) — SHART

- Commit muallifi VA committer: `azimjon-95 <azimjon-95@users.noreply.github.com>`. Boshqa nom bilan commit qilinmaydi.
- Push faqat `github.com/azimjon-95/...` repozitoriyasiga, shu akkaunt orqali.
- Commitdan oldin tekshiring: `git config user.name` → `azimjon-95` (bo'lmasa `git config user.name "azimjon-95"` va `git config user.email "azimjon-95@users.noreply.github.com"`).
