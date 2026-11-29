# LokmaGo — Play Market va App Store'ga çiqariş

Ilova Capacitor orqali tayyorlañan: `lakmago-client` (React/Vite) kodi
ŏzgarişsiz, uni Android va iOS "native qobiq" içiga ŏraydi. Ya'ni
alohida ilova yozilmadi — mavjud veb-ilovaning ŏzi endi App Store va
Play Market'da çiqadigan ilovaga aylandi.

**Ilova ID:** `uz.lokmago.app`
**Nomi:** LokmaGo

---

## Nega ba'zi qadamlar sizda bŏlişi kerak

Men (Claude) işlayotgan muhitda internetga faqat çeklañan domenlar
oçiq (npm, GitHub va h.k.), Google va Apple serverlariga emas. Şuniñ
uçun `.apk` yoki `.ipa` faylini şu yerda yiğib bera olmayman — bu
qadamni siz ŏz kompyuteriñizda bajarişiñiz kerak. Loyihaniñ ŏzi
esa tŏliq tayyor, sizga faqat quyidagi qadamlarni bajariş qoladi.

---

## ANDROID — Play Market

### Kerakli narsalar
- [Android Studio](https://developer.android.com/studio) (bepul)
- [Google Play Console](https://play.google.com/console) akkaunti —
  bir martalik **$25**

### Qadamlar

1. Repodan oxirgi holatni oliñ:
   ```
   git pull
   ```

2. Boğliqliklarni ŏrnatiñ va veb-qismni yiğiñ:
   ```
   npm install
   npm run build
   npx cap sync android
   ```

3. Android Studiŏda oçiñ:
   ```
   npx cap open android
   ```
   (yoki Android Studiŏdan tŏğridan-tŏğri `android/` papkasini
   oçiñ)

4. Android Studio ŏzi kerakli SDK komponentlarini yuklab oladi
   (birinchi oçilişda biroz vaqt oladi).

5. **Sinov uçun** (Play Market'siz, tŏğridan-tŏğri telefoniñizga):
   - Yuqorida `Run` (▶) tugmasini bosiñ, telefoniñizni USB orqali
     ulañ yoki emulyator tanlang.

6. **Play Market uçun çiqariş:**
   - `Build → Generate Signed Bundle / APK`
   - **Android App Bundle (.aab)** ni tanlañ (Play Market şuni talab
     qiladi, oddiy .apk emas)
   - Yañi kalit (keystore) yaratiñ — **BU FAYLNI YŎQOTMAÑ**, u
     bŏlmasa keyiñi yañilanişlarni çiqara olmaysiz. Xavfsiz joyda
     (parol menejeri, taşqi disk) zaxira nusxa saqlang.
   - Yiğilgan `.aab` faylini Play Console'ga yuklaysiz

7. Play Console'da: ilova nomi, tavsif, skrinşotlar, maxfiylik
   siyosati havolasi (`lokma.uz` da bitta sahifa yetarli) sŏraladi.

### Ilova ikonkasi va splash screen

Hozirça standart Capacitor ikonkasi turibdi. Buni almaştiriş uçun:
```
npm install -D @capacitor/assets
```
`resources/icon.png` (1024×1024) va `resources/splash.png` (2732×2732)
qŏyib, keyin:
```
npx capacitor-assets generate
```

---

## iOS — App Store

### Kerakli narsalar
- **Mac kompyuter** (Xcode faqat macOS'da işlaydi)
- [Apple Developer akkaunti](https://developer.apple.com/programs/) —
  yillik **$99**
- Xcode (Mac App Store'dan bepul)

### Mac yŏq bŏlsa

Ikkita yŏl bor:
1. **Bulutli Mac xizmati** — [Codemagic](https://codemagic.io) yoki
   şuña ŏxşaş xizmatlar Capacitor loyihalarini Mac'siz, bulutda
   yiğib beradi (bepul tarif ham bor). Apple Developer akkaunti
   baribir kerak.
2. Dŏst/hamkasbning Mac'idan bir martalik foydalaniş — sozlaş
   bir neça soat vaqt oladi, keyin qayta kerak bŏlmaydi.

### Qadamlar (Mac'da)

1. Repodan oliñ, ŏrnatiñ, yiğiñ:
   ```
   git pull
   npm install
   npm run build
   npx cap sync ios
   ```

2. Xcode'da oçiñ:
   ```
   npx cap open ios
   ```

3. Xcode'da: loyiha sozlamalarida **Signiñ & Capabilities** bŏlimida
   Apple Developer akkauntiñizni boğlang.

4. `Product → Archive` — bu `.ipa` faylini yaratadi.

5. Arçive oynasidan **Distribute App → App Store Connect** orqali
   yuklaysiz.

6. [App Store Connect](https://appstoreconnect.apple.com) da: ilova
   nomi, tavsif, skrinşotlar (turli ŏlçamdagi iPhone'lar uçun
   kerak bŏladi), maxfiylik siyosati.

---

## Muhim eslatma — Telegram bilan boğliqlik

Ilova hozir ham Telegram Mini App, ham mustaqil ilova sifatida
işlaydi — kodda buni tekşiruvçi qism allaqaçon bor
(`isTelegramEnv()`, `authMode: 'web'`). Mustaqil ilovada oçilganda
kiriş ekrani **brauzer** rejimida işlaydi (Telegram Login Widget) —
buni oldiñi işlarda sozlagan edik.

Ya'ni qŏşimça işlaş şart emas — bitta kod bazasi ikkala muhitda
ham tŏğri ishlaydi.

---

## Keyiñi safar yañilaş

Har safar kod ŏzgargaç, native ilovani yañilaş uçun faqat şu
uçta buyruq kifoya:
```
npm run build
npx cap sync
```
Keyin Android Studio/Xcode'da qayta yiğib, dŏkonlarga yuklaysiz.
`android/` va `ios/` papkalarini qayta yaratiş şart emas.
