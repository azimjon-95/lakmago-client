# ⛔ LokmaGo (client) — ŎZGARMAS QOIDALAR (MAJBURIY ŎQIŞ)

> **Bu fayl Claude Code tomonidan repoga kirganda AVTOMATIK ŏqiladi.**
> Bu yerdagi qoidalar — muhokama predmeti EMAS. Ular haqiqiy moliyaviy
> zarar keltirgan xatolardan keyin yozilgan.

---

## 1-QOIDA (ENG MUHIM) — PUL YEÇILMAGUNÇA BUYURTMA RESTORAÑA BORMAYDI

Bu qoidaniñ asosiy qismi **backend**da (`lakmago-server/CLAUDE.md`),
lekin frontend ham uni buzişi mumkin.

### Frontend tomonidagi şartlar

**1. Savat tŏlov tasdiqlanmagunça TOZALANMAYDI.**

`src/pages/Cart/CartPage.jsx`, `confirmAndSubmit()`:
- Naqd tŏlov → savat darhol tozalanadi (buyurtma restoraña ketdi)
- **Karta tŏlovi → savat SAQLANADI**, `orderId` esa
  `src/lib/pendingPayment.js` orqali localStorage'ga yoziladi

Mijoz Click/Payme sahifasidan tŏlamasdan qaytsa: savati joyida
qoladi, buyurtma esa `awaiting_payment` holatida turadi va
restoraña kŏrinmaydi.

**2. "Buyurtma qabul qilindi" deb kŏrsatmang.**

Karta tŏlovi boşlañani — buyurtma qabul qiliñani EMAS. Mijozga
tŏlov tasdiqlanmagunça buyurtma faol deb kŏrsatilmasligi kerak.

**3. `lib/pendingPayment.js` ga tegmang.**

Bu fayl mijoz tŏlovdan qaytganda haqiqiy holatni serverdan
tekşiriş uchun. U kŏp marta, real xatolardan keyin sozlangan.

### Nima uçun bu qoida yozilgan (real hodisa)

Mijoz karta bilan buyurtma berdi → tŏlov sahifasini yopdi → **pul
yeçilmadi** → lekin restoraña buyurtma yetib bordi → oşpaz taom
tayyorlab jŏnatdi → **restoran zarar kŏrdi.**

---

## 2-QOIDA — Guest-first: ilova oçilişida heç narsa sŏralmaydi

Ism, familiya, telefon, manzil, geolokatsiya, Telegram kanaliga obuna —
**bularniñ HEÇ BIRI** ilova oçilganda sŏralmaydi (geolokatsiya uçun pastdagi yagona istisno bor).

`App.jsx` guest foydalanuvçini HEÇ QAÇON bloklamasligi kerak —
na Telegram içida, na brauzerda. Main Page har doim darhol ochiladi.

**Yagona istisno — tuman avto-aniqlash GPS sŏrovi (egasi qarori, 2026-11-16):**
`VITE_DISTRICT_AUTO_DETECT_ENABLED=true` va server `autoDetect.enabled` bŏlsa, tuman rejimi `auto` va ruxsat holati
`prompt` bŏlsa, ilova oçilganda (splash bilan parallel) tizim geolokatsiya oynasi kŏrsatiladi — **24 soatda kŏpi bilan
bir marta** (`useDistrictEngine.js` → `startupAskAllowed`). Bu sŏrov ilovani/splash'ni **BLOKLAMAYDI**, rad etilsa qayta
sŏralmaydi va ilova tŏliq ishlayveradi. Koordinata faqat tumanni aniqlaş uçun; **manzilga yozilmaydi** (6-qoida).
**Ikkinçi istisno — taom takliflari push'iga rozilik (egasi qarori, 2026-11-26):** faqat iOS/Android ilovada, ilova
oçilgandan ~7 s keyin (boshqa oyna oçiq bŏlmasa) **BIR MARTA** `PushConsentSheet` (components/PromoPush). OS ruxsati
faqat mijoz «Ha» bossagina sŏraladi; «Hozir emas» — boşqa sŏralmaydi (Profil → «Taom takliflari»dan yoqiladi).
Ilovani **BLOKLAMAYDI**. Veb va Telegram'da umuman yŏq. Server kuniga kŏpi bilan 2 ta yuboradi (lakmago-server services/promoPush.js).

Ism, telefon, manzil, obuna va boşqa heç narsa oçilişda sŏralmaydi — istisno faqat şu ikkitasi.

Auth va obuna faqat **transactional nuqtada** sŏraladi:

| Hook | Modal | Qayerda |
|---|---|---|
| `useRequireAuth()` | `AuthGateModal` | CartPage, ReservationPage |
| `useRequireSubscription()` | `SubscriptionGateModal` | CartPage, ReservationPage |

Tartib MUHIM: `ensureAuth()` → keyin `ensureSubscription()`
(obuna endpointi auth talab qiladi).

---

## 3-QOIDA — Guest manzili auth'dan keyin yŏqolmasligi kerak

Guest holatida qŏşilgan manzil `'addr' + Date.now()` kŏrinişidagi
vaqtinçalik ID oladi (`store/user.js` → `addAddress()`), çunki
`POST /addresses` auth talab qiladi va guest uçun 401 qaytaradi.

**Auth tugagaç:** avval `syncGuestAddresses()` (`src/lib/syncGuestAddresses.js`)
tempId manzillarni serverga saqlaydi, **keyiñina** `loadAddresses()`
chaqiriladi.

⚠️ `loadAddresses()` manzillar rŏyxatini **tŏliq almaştiradi**
(merge qilmaydi). Uni sinxronlaşdan OLDIN çaqiriş — guest
manzilini yŏq qiladi va `selectedAddress` `undefined` bŏlib,
checkout crash bŏladi. Bu xato bir marta yuz bergan.

---

## 4-QOIDA — `useEffect([])` içida store qiymatini closure'dan olmañ

`App.jsx` dagi `applyProfile()` bir marta bu xatoga tuşgan:
bŏş dependency array içidagi funksiya `currentUser`ni mount
paytidagi qiymatga "muzlatib" qŏygan va keyiñi ŏzgarişlarni
kŏrmagan.

**Tŏğri usul:** `useUser.getState().user` — Zustand'dan
tŏğridan-tŏğri, render siklidan mustaqil ŏqish.

---

## 5-QOIDA — i18n: 3 til har doim muvozanatda

`src/i18n/translations.js` — `uz`, `uzc`, `ru` bloklarida kalitlar
soni **bir xil** bŏlişi kerak. Yañi kalit qŏşganda uççalasiga
ham qŏşiñ va tekşiriñ:

```bash
node -e "const {translations}=await import('./src/i18n/translations.js');
console.log(Object.keys(translations.uz).length, Object.keys(translations.uzc).length, Object.keys(translations.ru).length)" --input-type=module
```

Bir marta ançor tŏqnaşuvi sababli 59 ta rusça tarjima notŏğri
blokka tuşib qolgan — şuniñ uçun kalit qŏşişda blok
çegaralarini hisobga oladigan usul ishlatiladi.

---

## 6-QOIDA — Bir martalik GPS manzil saqlañan manzillarga ARALAŞMASIN

«Hozirgi joyimga yetkaziş» (`CurrentLocationStep`, `lib/currentFix.js`, `lib/oneTimeAddress.js`) — **faqat şu buyurtma uçun**:

- Manzil faqat xotirada: `store/oneTimeAddress.js` (**`persist` YŎQ**, localStorage'ga yozilmaydi).
- U `user.addresses`, serverdagi manzillar va `defaultAddressId` ga **HEÇ QAÇON** qŏshilmaydi.
  `addAddress` / `setDefaultAddress` / `updateAddress` uña **çaqirilmaydi** (CartPage'da `AddressEditSheet` ham bir martalikka oçilmaydi).
- Buyurtma yaratilgaç (`placeOrder` `.then`) **`clearOneTime()`** — keyiñi buyurtmada avtomatik tanlanmaydi.
  Buyurtma xato bŏlsa tozalanmaydi (mijoz qayta urina oladi).
- Saqlañan manzil tanlansa yoki yañisi qŏşilsa — bir martalik ŏçadi (ikkalasi bir vaqtda faol bŏlmaydi).
- «Hozirgi joyimga yetkaziş» GPS'i faqat mijoz tugmani bosganda sŏraladi. (Tuman avto-aniqlash sŏrovi — 2-qoidadagi yagona istisno; u ham manzilga heç narsa yozmaydi: GPS tumani boşqa bŏlsa faqat `DistrictAddressHint` eslatmasi.)
- Server buyurtmada `address` matni + `addressLat/addressLng` ni saqlañan manzilsiz qabul qiladi (server ŏzgarmagan).

Tekşiruv: `npm run test:once` (mantiq + aralaşmaslik kafolatlari), `npm run test:once:render` (interfeys render).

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
bŏlişi kerak (bir marta `lakma.uz` qŏyilib, ilova işlamay
qolgan).
