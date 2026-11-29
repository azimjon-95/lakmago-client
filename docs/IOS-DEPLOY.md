# iOS avtomatik deploy — TestFlight va App Store

Lokma Go iOS ilovasi (`uz.lokma.go`, jamoa `8A38QL5HR2`) GitHub Actions'da macOS maşinada
yiğiladi, imzolanadi va **TestFlight**'ga yuklanadi. Xohlansa App Store'ga **"Submit for Review"**
ham yuboriladi. Ilovani **çiqariş (Release) har doim qŏlda** qilinadi: Apple tasdiqlagaç,
App Store Connect'da tugma bosiladi.

| Fayl | Vazifasi |
|---|---|
| `.github/workflows/ios-release.yml` | Qaçon işga tuşişi, veb-qism build, `cap sync`, fastlane |
| `ios/App/fastlane/Fastfile` | Imzolaş, build raqami, TestFlight / review |
| `ios/App/Gemfile` | fastlane versiyasi |

---

## 1. Bir martalik sozlaş

### 1.1 App Store Connect API kaliti
1. [App Store Connect](https://appstoreconnect.apple.com) → **Users and Access** → **Integrations** →
   **App Store Connect API** → **Team Keys** → **+**.
2. Nomi: `GitHub CI`. Ruxsat: **Admin**. Bu ruxsat kerak, çunki provisioniñ profile eskirsa yoki
   yŏq bŏlsa, CI uni ŏzi yaratadi.
3. `AuthKey_XXXXXXXXXX.p8` faylini yuklab oling. **Faqat bir marta beriladi**, yŏqolsa yañi kalit
   yaratiladi. **Key ID** va sahifa tepasidagi **Issuer ID**ni yozib oling.

### 1.2 Tarqatiş sertifikati (.p12)
**Mac'da:** Xcode → Settings → Accounts → jamoa → **Manage Certificates** → **+** → **Apple Distribution**.
Keyin Keyçain Access'da sertifikatni (kaliti bilan birga) tanlab **Export → .p12** qiliñ va kuçli parol qŏying.

**Mac bŏlmasa:**
```bash
openssl req -new -newkey rsa:2048 -nodes -keyout dist.key -out dist.csr -subj "/CN=Lokma Go Distribution"
# developer.apple.com → Certificates → + → Apple Distribution → dist.csr ni yuklang → distribution.cer ni oling
openssl x509 -inform der -in distribution.cer -out dist.pem
openssl pkcs12 -export -legacy -inkey dist.key -in dist.pem -out dist.p12   # parol so'raydi
```
Jamoada Apple Distribution sertifikatlari soni cheklangan. Mavjudi bŏlsa, yañisini yaratmasdan
ŏşani eksport qiling.

### 1.3 GitHub: Environment va Secrets
Repo `lakmago-client` → **Settings** → **Environments** → **New environment**: `app-store`.
Bu yerda **Required reviewers**ni yoqiş tavsiya etiladi: har bir yuklaş siz tasdiqlagandan keyiñina boshlanadi.

`app-store` muhitiga **Secrets** qŏşiñ:

| Secret | Qiymati |
|---|---|
| `ASC_KEY_ID` | API kalit Key ID |
| `ASC_ISSUER_ID` | Issuer ID |
| `ASC_KEY_P8_BASE64` | `base64 -i AuthKey_XXXX.p8` natijasi |
| `IOS_DIST_CERT_P12_BASE64` | `base64 -i dist.p12` natijasi |
| `IOS_DIST_CERT_PASSWORD` | .p12 paroli |

macOS'da `base64 -i fayl | pbcopy` natijani nusxalaydi. Linux'da `base64 -w0 fayl` ishlating.

### 1.4 GitHub: Variables (veb-qism sozlamalari)
Veb-qism ilova **içiga** joylanadi, şuniñ uçun server manzili **tŏliq** bŏlişi şart:
`capacitor://localhost` içida `/api` ishlamaydi. Qiymatlarni **Vercel → lakmago-client →
Settings → Environment Variables (Production)** dan aynan kŏchiring.

| Variable | Majburiy |
|---|---|
| `VITE_API_URL` | **ha**, `https://...` (bŏlmasa build boşlanmaydi) |
| `VITE_SOCKET_URL` | ha |
| `VITE_WEBAPP_NAME`, `VITE_SHARE_BASE` | Vercel'dagidek |
| `VITE_DISTRICT_SELECTOR_ENABLED`, `VITE_DISTRICT_AUTO_DETECT_ENABLED` | Vercel'dagidek |
| `VITE_BOT_USERNAME`, `VITE_WEDDING_URL` | ixtiyoriy |
| `IOS_AUTO_ON_MAIN` | ixtiyoriy: `true` bŏlsa main'ga har push TestFlight'ga ketadi (6-bŏlim) |

Bular sir emas, çunki ilova kodiga oçiq joylanadi. Şuniñ uçun Secret emas, **Variable**.

---

## 2. Işlatiş

**Yañi versiya (asosiy yŏl):**
```bash
git checkout main && git pull
git tag ios-v1.1.0 && git push origin ios-v1.1.0
```
Natijada `1.1.0` versiya yiğiladi va TestFlight'ga yuklanadi. Build raqami avtomatik oshiriladi.

**Qŏlda:** GitHub → **Actions** → **iOS release** → **Run workflow**:
- `beta`: faqat TestFlight.
- `release`: TestFlight, keyin processiñ kutiladi, keyin App Store'ga **Submit for Review**.
  App Store Connect'da şu versiyaniñ ma'lumotlari (tavsif, skrinşotlar) oldindan tŏldirilgan bŏlişi kerak.

Natija iş sahifasiniñ **Summary** bŏlimida kŏrinadi: versiya, build raqami va xato bŏlsa sababi.
IPA va dSYM 14 kun **Artifacts**da saqlanadi.

---

## 3. Qoidalar

- **Build raqami** = TestFlight'dagi eñ kattasi (yoki loyihadagi) + 1. Repoga yozilmaydi.
  Takroriy raqam xatosi bŏlmaydi.
- **Versiya**: App Store'da çiqarilgan versiya raqamiga yañi build qŏşib bŏlmaydi (Apple
  "train" yopiladi). Har çiqarişdan keyin keyiñi tegni oşiriñ: `ios-v1.1.1`, `ios-v1.2.0` ...
- **Imzolaş** repoda `Automatic` bŏlib qoladi, Mac'da Xcode bilan işlaş ŏzgarmaydi.
  CI faqat ŏz nusxasida `Manual` + App Store profiliga ŏtkazadi.
- **Şifrlaş deklaratsiyasi**: `Info.plist` → `ITSAppUsesNonExemptEncryption = NO`. Ilova faqat
  standart HTTPS işlatadi, şuniñ uçun TestFlight'da "Missing Compliance" sŏralmaydi. Agar ilovaga
  ŏziga xos şifrlaş qŏşilsa, bu qiymatni qayta kŏrib chiqing.
- `CFBundleVersion` endi `$(CURRENT_PROJECT_VERSION)`. Ilgari `5` qattiq yozilgan edi va loyihadagi
  raqam bilan mos emas edi.
- Veb-ŏzgarishlar (Vercel) iPhone ilovasiga **faqat yañi iOS build bilan** yetadi, çunki veb-qism
  ilova ichida. Muhim tuzatişdan keyin `ios-v...` teg qŏyişni unutmang.

---

## 4. Xavfsizlik

- `.p8`, `.p12`, `.mobileprovision` repoga **heç qaçon** qŏşilmaydi (`ios/.gitignore`).
- Sirlar faqat fastlane qadamiga beriladi. `.p12` vaqtinçalik keyçain'ga ŏrnatiladi va diskdan
  ŏchiriladi. GitHub runner har işdan keyin yŏq qilinadi.
- Kalit sizib çiqsa: App Store Connect → Integrations → kalitni **Revoke**, yañisini yaratiñ,
  Secret'ni almashtiring. Sertifikat sizib çiqsa: developer.apple.com → **Revoke**, yañisini oling.

---

## 5. Xatolar

| Xabar | Sabab / yeçim |
|---|---|
| `VITE_API_URL to'liq https manzil bo'lishi shart` | 1.4-bŏlimdagi Variable qŏşilmagan |
| `App Store Connect API kaliti yo'q` | Secret nomi xato yoki `app-store` muhitiga qŏşilmagan |
| `No signing certificate "iOS Distribution" found` / `Could not find a matching code signing identity` | .p12 paroli xato yoki sertifikat jamoaga tegişli emas |
| `Bundle version must be higher...` | Bŏlmasligi kerak; bŏlsa versiyani oşiriñ (`ios-v...`) |
| `The train version ... is closed` | Bu versiya çiqarilgan, keyiñi teg bilan versiyani oşiriñ |
| `Invalid Provisioning Profile` (Sign in with Apple) | developer.apple.com → Identifiers → `uz.lokma.go` → **Sign In with Apple** yoqilganini tekşiriñ |

---

## 6. Xarajat (macOS daqiqalari)

Yopiq (private) repoda GitHub macOS daqiqasini **10 barobar** hisoblaydi. Bitta build taxminan
15–25 daqiqa davom etadi, bu limitdan 150–250 daqiqa sarflaydi. Şuniñ uçun standart holatda
faqat **teg** yoki **qŏlda** işga tushadi. `IOS_AUTO_ON_MAIN=true` qilinsa, `main`ga har push
(ilova kodi ŏzgarganda) TestFlight'ga ketadi. Bu qulay, lekin limitni tez yeydi.
