import { setAuthToken, setRefreshToken } from '@/api';
import { isNativeApp } from '@/lib/clientInfo';
import { openLink } from '@/lib/openLink';
// Telegram Mini App — global tip deklaratsiyasi va auto-auth mantiqi.
// TZ: WebApp ochilganda Telegram.WebApp.ready() chaqiriladi, initData va
// initDataUnsafe.user o'qiladi, backendga yuboriladi (POST /api/auth/telegram).

/*
 * ═══ PASTKI BO'SHLIQ — FAQAT KAMAYISHGA RUXSAT ═══
 *
 * KUZATILGAN XATO: ba'zi Android qurilmalarida (gesture navigatsiya,
 * tugmalar YASHIRIN) ilova ochilganda avval TO'G'RI (kichik yoki
 * yo'q) bo'shliq bilan joylashadi, keyin — bir necha yuz millisoniyadan
 * so'ng, Telegram sysBottom qiymatini QAYTA yuborganda (viewportChanged
 * hodisasi) — bo'shliq NOTO'G'RI KATTALASHIB qoladi. 48px chegara
 * (theme.css) buni to'liq tuzata olmaydi, chunki noto'g'ri qiymat
 * shu chegara ICHIDA ham bo'lishi mumkin.
 *
 * YECHIM: birinchi kelgan (odatda TO'G'RI) qiymatni "eng kichik
 * ko'rilgan" sifatida eslab qolamiz va undan KATTAROQ qiymatlarni
 * E'TIBORSIZ qoldiramiz — bo'shliq vaqt o'tishi bilan faqat
 * KICHRAYISHI yoki O'ZGARMASLIGI mumkin, HECH QACHON kattaymaydi.
 *
 * Ekran aylantirilsa (orientatsiya o'zgarsa) tozalanadi — chunki
 * shunda haqiqiy layout o'zgaradi va yangi o'lchov kerak.
 */
let minSeenBottom = null;
let lastOrientationKey = null;

function ratchetDownBottomInset(value) {
  const orientationKey = window.innerWidth > window.innerHeight ? 'l' : 'p';
  if (orientationKey !== lastOrientationKey) {
    lastOrientationKey = orientationKey;
    minSeenBottom = value;
    return value;
  }
  minSeenBottom = minSeenBottom === null ? value : Math.min(minSeenBottom, value);
  return minSeenBottom;
}
































export function getTelegram() {
  return window.Telegram?.WebApp;
}

/*
 * Telegram'ning NATIVE tepa qismini (status bar orqasidagi hudud)
 * joriy ekran foniga moslash.
 *
 * NIMA UCHUN KERAK: to'liq ekran rejimida (Mode: Fullscreen)
 * Telegram header'i shaffof bo'ladi va rasmiy hujjatga ko'ra
 * Telegram AYNAN SHU rangdan status bar (soat, antenna,
 * batareya) uchun KONTRAST rang tanlaydi:
 *   to'q rang berilsa  -> OQ soat/antenna
 *   och rang berilsa   -> QORA soat/antenna
 *
 * REAL QURILMADA ANIQLANDI: bu nazariya iOS'da ISHLAMADI.
 * setHeaderColor('#FFFFFF') berilganda ham Telegram status bar
 * ikonlarini OQ holicha qoldirdi — oq fon ustida ular butunlay
 * ko'rinmay ketdi (soat ham, antenna ham, batareya ham).
 *
 * Shuning uchun ranglarni Telegram tanlashiga TOPSHIRMAYMIZ.
 * Tepadagi status bar chizig'i HAR DOIM to'q (#002634 — splash
 * bilan bir xil) bo'ladi, oq ikonlar unda aniq ko'rinadi va
 * splashdan asosiy sahifaga o'tish ham silliq chiqadi.
 *
 * @param {string} color - '#RRGGBB'
 */
/*
 * ═══ BO'LIM RANGI (Lokma Go / Lokma Market) ═══
 *
 * Market'da Telegram'ning tepa qismi (status bar orqasi, "Назад"
 * qatori) Market sarlavhasi bilan BIR XIL yashil bo'ladi — to'q
 * fonda Telegram soat/antenna/batareyani OQ chizadi. Lokma Go'ga
 * qaytilganda oq holat avtomatik tiklanadi.
 *
 * `surfaceColor` — joriy bo'lim rangi. Ilova fon rejimidan qaytganda
 * (activated) va ochilish kechikishlarida ham AYNAN shu rang qayta
 * beriladi (aks holda market ichida oq bo'lib qolardi).
 */
/*
 * market: #016029 — Lokma Market sarlavhasining rangi (dizayn maketidan o'lchangan). Sahifadagi `.market-header` fonining AYNAN o'zi
 * (Market.css) — Telegram sarlavhasi va sahifa sarlavhasi orasida chegara ko'rinmaydi. Ikkisini BIRGA o'zgartiring (test:market-redesign tekshiradi).
 */
export const SECTION_SURFACE = { go: '#FFFFFF', market: '#016029' };
/*
 * WebView ORQA FONI — har doim sahifa foni (--canvas, oq), bo'lim rangi EMAS.
 * iOS tez (inersiya) skrolda hali chizilmagan maydonlarni WebView orqa foni bilan to'ldiradi. Avval u Market'da to'q yashil
 * (#016029) edi — do'kon sahifalarida skrol paytida katta yashil bloklar "paydo bo'lib yo'qolardi". Sarlavha (header) rangi
 * esa bo'limga qarab qoladi (Market yashil, To'yxonalar o'z rangi) — status bar va "Назад" qatori o'zgarmaydi.
 */
export const PAGE_BACKGROUND = '#FFFFFF';
let surfaceColor = SECTION_SURFACE.go;

/** Bo'limni qo'llash: <html data-section>, CSS ranglar, Telegram tepa qismi. */
export function applySectionTheme(section) {
  const sec = section === 'market' ? 'market' : 'go';
  try {
    const root = document.documentElement;
    if (sec === 'market') root.setAttribute('data-section', 'market');
    else root.removeAttribute('data-section');
  } catch { /* DOM yo'q */ }
  surfaceColor = SECTION_SURFACE[sec];
  setTelegramSurfaceColor(surfaceColor);
}

/**
 * Faqat Telegram tepa qismi (status bar + "Назад" qatori) rangi — vaqtincha. CSS va surfaceColor O'ZGARMAYDI.
 * Restoran muqovasi (qorong'i rasm) ko'rinib turganda to'q rang beriladi: Telegram shunga kontrast OQ soat/antenna/batareya chizadi
 * (Market'dagi yashil sarlavha bilan bir xil mexanizm). Muqova ketgach / sahifadan chiqqach restoreTelegramHeaderTone().
 */
/*
 * TONE OVERRIDE: vaqtincha rang (muqova/qishki fon ustida to'q) bo'lim rangidan USTUN turadi. Avval setTelegramSurfaceColor
 * (ilova fondan qaytganda `activated`, bo'lim almashganda, ishga tushish tartibi) override'ni oq bilan bosib ketardi —
 * natijada Yangi yil fonida soat/antenna/"Закрыть" qora bo'lib qolardi. Endi har qanday qayta qo'llashda override saqlanadi.
 */
let headerOverride = null;
// Splash turganda (html.boot-on) Telegram ranglarini index.html boshqaradi; yopilishida initSectionTheme() sahifa rangini qo'yadi
const splashOn = () => typeof document !== 'undefined' && Boolean(document.documentElement?.classList?.contains('boot-on'));
const applyHeader = () => { if (splashOn()) return; try { getTelegram()?.setHeaderColor?.(headerOverride || surfaceColor); } catch { /* eski Telegram */ } };
export function setTelegramHeaderTone(color) { headerOverride = color || null; applyHeader(); }
export function restoreTelegramHeaderTone() { headerOverride = null; applyHeader(); }

export function setTelegramSurfaceColor(color) {
  // Veb (Android Chrome/PWA): brauzer tepa qatori ham shu rangda
  try { document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color); } catch { /* DOM yo'q */ }

  const tg = getTelegram();
  if (!tg || splashOn()) return;
  try {
    tg.setHeaderColor?.(headerOverride || color);
    tg.setBackgroundColor?.(PAGE_BACKGROUND);   // orqa fon — sahifa rangi (yuqoridagi izohga qarang)
  } catch { /* eski Telegram versiyalarida bo'lmasligi mumkin */ }

  // CSS tomoni: status bar ostidagi qatlam ham shu rangda bo'lsin
  try {
    document.documentElement.style.setProperty('--tg-surface-top', color);
  } catch { /* SSR/DOM yo'q */ }
}

/**
 * Yengil tebranish.
 *
 * @param {'light'|'soft'|'medium'|'rigid'|'heavy'} [strength]
 *   Standart 'light'. Jonli yangilanish kabi passiv hodisalar
 *   uchun 'soft' — u sezilarli, lekin bezovta qilmaydi.
 *
 * Telegram tashqarisida (oddiy brauzer) jimgina o'tkazib
 * yuboriladi — xato bermaydi.
 */
export function haptic(strength = 'light') {
  const hf = getTelegram()?.HapticFeedback;
  if (hf) { hf.impactOccurred(strength); return; }
  nativeImpact(strength);
}

/*
 * iOS/Android ilovada (Capacitor) ham Telegramdagidek tebranish (2026-12-19): avval haptic() faqat Telegram ichida ishlardi,
 * ilovada va brauzerda jim edi. @capacitor/haptics (Taptic Engine / Android vibratsiya) → boshqa holda navigator.vibrate (Android brauzer).
 * 70 ms ichida ikkinchi chaqiruv tashlanadi (tugma + global tinglovchi qo'sh tebratmasin).
 */
let nativeMod;
let lastNative = 0;
const IMPACT = { light: 'Light', soft: 'Light', medium: 'Medium', rigid: 'Heavy', heavy: 'Heavy' };
function nativeImpact(strength) {
  const now = Date.now();
  if (now - lastNative < 70) return;
  lastNative = now;
  try {
    if (nativeMod === undefined) {
      nativeMod = window.Capacitor?.isNativePlatform?.() ? import('@capacitor/haptics').catch(() => null) : null;
    }
    if (nativeMod) {
      nativeMod.then((m) => { if (m) m.Haptics.impact({ style: m.ImpactStyle[IMPACT[strength] || 'Light'] }).catch(() => {}); });
      return;
    }
    navigator.vibrate?.(strength === 'heavy' || strength === 'rigid' ? 16 : strength === 'medium' ? 12 : 8);
  } catch { /* tebranish qo'llanmaydi — jim */ }
}

/**
 * Ilovadagi HAR BIR tugma/havola bosilganda yengil tebranish (faqat iOS/Android ilovada — Telegram'da va veb'da o'z holicha).
 * Tebranmasligi kerak joy: `data-no-haptic`. O'chirilgan (disabled) elementlar tebratmaydi.
 */
let globalHapticOn = false;
export function installGlobalTapHaptic() {
  if (globalHapticOn || typeof document === 'undefined') return;
  if (!window.Capacitor?.isNativePlatform?.()) return;
  globalHapticOn = true;
  document.documentElement.classList.add('is-native');       // faqat iOS/Android ilova: silliq o'tish/bosish effektlari (styles/theme.css)
  document.addEventListener('click', (e) => {
    const el = e.target?.closest?.('button, a[href], [role="button"], [role="tab"], [role="switch"], [role="menuitem"], summary, label[for]');
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true' || el.closest('[data-no-haptic]')) return;
    nativeImpact('light');
  }, { capture: true, passive: true });
}













const API_BASE = import.meta.env.VITE_API_URL ?? null;

/*
 * Session.deviceId uchun — shu qurilma/brauzerni boshqalardan
 * ajratib turadi (masalan "boshqa qurilmalarda chiqish" funksiyasi
 * kelajakda kerak bo'lsa). Bir marta generatsiya qilinadi va
 * localStorage'da qoladi — sessionStorage emas, chunki tab
 * yopilganda ham SHU QURILMA ekanligi o'zgarmasligi kerak.
 */
function getDeviceId() {
  try {
    let id = localStorage.getItem('lokmago_device_id');
    if (!id) {
      id = crypto.randomUUID ? crypto.randomUUID() : `dev_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      localStorage.setItem('lokmago_device_id', id);
    }
    return id;
  } catch {
    return ''; // localStorage bloklangan — server deviceId'siz ham ishlaydi (ixtiyoriy maydon)
  }
}

// Fon rejimida ishlaydigan auth: Telegram.WebApp.ready() chaqiradi, initData'ni
// backendga yuboradi. Bosh sahifa BU JARAYONNI KUTMAYDI — darhol ochiladi.
// Backend ulanmagan bo'lsa (.env sozlanmagan) — mahalliy simulyatsiya bilan ishlaydi.
export async function authenticateWithTelegram() {
  const tg = getTelegram();
  if (tg) {
    // ===== Mini App ochilish ketma-ketligi =====
    // Har bir chaqiruv feature detection bilan himoyalangan —
    // eski Telegram versiyalarida bu API'lar mavjud emas.
    tg.ready();

    /*
     * expand()/requestFullscreen() FAQAT MOBILDA.
     *
     * Ilgari bu ikkalasi PLATFORMASIDAN QAT'IY NAZAR
     * chaqirilardi — desktop Telegram'da (Windows/macOS
     * dasturi) ilova butun oynani egallab, kichik popup emas,
     * to'liq ekran bo'lib ochilardi. Telefonda bu TO'G'RI
     * xulq (kontent uchun har bir piksel muhim), lekin
     * desktop'da mijoz kompyuterida boshqa ishlar bilan bir
     * qatorda ochib ko'rmoqchi bo'ladi — katta ekranni butunlay
     * band qilish keraksiz.
     *
     * tg.platform orqali aniqlanadi: mobil ('android',
     * 'android_x', 'ios') — kengaytiriladi. Qolgani (desktop:
     * 'tdesktop', 'macos'; veb: 'weba', 'webk'; yoki
     * 'unknown') — Telegram'ning o'z standart (ixcham) oyna
     * o'lchami saqlanadi, hech narsa chaqirilmaydi.
     */
    const isMobilePlatform = ['android', 'android_x', 'ios'].includes(tg.platform);

    if (isMobilePlatform) {
      /*
       * DIQQAT — BU BLOK ATAYLAB SODDA VA SINXRON.
       *
       * Bu aynan 38ae3fd commitidagi, ISHLAGANI TASDIQLANGAN
       * ketma-ketlik: ready() -> expand() -> requestFullscreen(),
       * hammasi bitta tickda, hech qanday kechikishsiz.
       *
       * Keyinchalik bu joyga bir necha "yaxshilash" kiritilgan edi:
       * requestAnimationFrame kechikishi, setTimeout, expand() ni
       * olib tashlash, takroriy urinishlar, index.html ga ko'chirish.
       * HECH BIRI YORDAM BERMADI va har biri ishlagan koddan
       * uzoqlashtirdi.
       *
       * Shuning uchun: KECHIKISH QO'SHMANG, expand() ni OLIB
       * TASHLAMANG, tartibni O'ZGARTIRMANG. Agar kelajakda bu yerni
       * o'zgartirish kerak bo'lsa — avval real qurilmada tekshiring.
       */
      if (typeof tg.expand === 'function') {
        try { tg.expand(); } catch { /* qo'llab-quvvatlanmaydi */ }
      }

      // To'liq ekran rejimi (Bot API 8.0+)
      if (typeof tg.requestFullscreen === 'function') {
        try { tg.requestFullscreen(); } catch { /* qo'llab-quvvatlanmaydi */ }
      }
    }

    // Pastga swipe bilan yopilishni bloklaymiz (Bot API 7.7+).
    // Ilovadan chiqish faqat Telegram'ning Close tugmasi orqali.
    if (typeof tg.disableVerticalSwipes === 'function') {
      try { tg.disableVerticalSwipes(); } catch { /* qo'llab-quvvatlanmaydi */ }
    }

    /*
     * Yorug' mavzu — Telegram header va fon ranglari.
     * MUHIM: bu Telegram'ning O'Z native UI elementlarini
     * (status bar orqasidagi hudud, header) boshqaradi — CSS
     * o'zgaruvchilaridan MUSTAQIL.
     *
     * TO'LIQ EKRANDA bu ayniqsa muhim: rasmiy hujjat aytadi —
     * fullscreen'da header shaffof bo'ladi, va Telegram AYNAN SHU
     * rangdan status bar (soat, antenna, batareya) va boshqaruv
     * tugmalari uchun KONTRAST rang tanlaydi. Oq bergani uchun
     * Telegram qora soat/antenna chizadi — bizga kerakli natija.
     */
    const applyColors = () => {
      // Tepa chizig'i OQ, status bar ikonlari TO'Q bo'lishi kerak.
      // Telegram kontrastni header rangidan hisoblaydi.
      // Joriy bo'lim rangi (Lokma Go — oq, Market — yashil)
      setTelegramSurfaceColor(surfaceColor);
      try {
        tg.setBottomBarColor?.('#FFFFFF');
      } catch {
        // eski Telegram versiyalarida bo'lmasligi mumkin
      }
    };
    applyColors();

    /*
     * RANGNI QAYTA BERISH — nima uchun kerak.
     *
     * BotFather'da Mode: Fullscreen yoqilgani uchun ilova
     * to'liq ekranda OCHILADI — ya'ni `fullscreenChanged`
     * hodisasi UMUMAN kelmaydi (rejim allaqachon o'rnatilgan).
     * Demak applyColors() faqat bir marta, React mount
     * bo'lganda ishlaydi.
     *
     * Ehtimol shu sabab ilgari ishlamagan: Telegram ochilish
     * paytida status bar uslubini O'ZI belgilaydi va bizning
     * chaqiruvimiz undan OLDIN kelib, keyin ustidan yozib
     * yuborilgan. Shuning uchun rangni bir necha marta,
     * ochilish tugagach ham qayta beramiz.
     */
    setTimeout(applyColors, 300);
    setTimeout(applyColors, 1200);
    if (typeof tg.onEvent === 'function') {
      // Ilova fon rejimidan qaytganda ham status bar tiklanishi kerak
      try { tg.onEvent('activated', applyColors); } catch { /* eski versiya */ }
    }
    // Viewport balandligини CSS o'zgaruvchisига yozamiz — har xil telefonда
    // (notch, klaviatura, kengaytirish) layout to'g'ri moslashadi.
    const syncViewport = () => {
      const root = document.documentElement;
      /*
       * ═══ BALANDLIK HAQIQIY EKRANDAN OSHIB KETMASIN ═══
       *
       * Ba'zi Android qurilmalarda (ayniqsa 3 tugmali navigatsiya
       * rejimida) Telegram tg.viewportStableHeight HAQIQIY ko'rinadigan
       * balandlikdan KATTAROQ qiymat qaytarishi mumkin — go'yo tizim
       * navigatsiya paneli ostidagi joy ham ilova uchun bo'sh ekan.
       * Natijada .app-shell HAQIQIY ekrandan balandroq bo'lib,
       * pastda keraksiz bo'sh joy paydo bo'lardi (Bosh/Qidiruv/...
       * tab-panelidan pastda oq chiziq).
       *
       * window.innerHeight — brauzer O'ZI ko'rsatayotgan HAQIQIY
       * balandlik, har doim ishonchli. Ikkalasining KICHIGINI
       * olamiz: Telegram to'g'ri bersa o'zgarmaydi, ortiqcha bersa
       * — haqiqiy ekran bilan cheklanadi.
       */
      const tgH = tg.viewportStableHeight || tg.viewportHeight;
      const h = tgH ? Math.min(tgH, window.innerHeight) : 0;
      if (h) root.style.setProperty('--tg-viewport-height', `${h}px`);

      // To'liq ekranda Telegram tugmalari (Закрыть, ⌄, ⋯) kontent ustiga
      // tushadi. Telegram ular egallagan balandlikni contentSafeAreaInset
      // da beradi (Bot API 8.0+).
      let top = tg.contentSafeAreaInset?.top ?? 0;

      // Eski versiyalarda bu maydon yo'q — to'liq ekranda bo'lsak
      // tugmalar balandligini taxminan qo'shamiz (~56px).
      if (!top && tg.isFullscreen) top = 56;

      root.style.setProperty('--tg-content-top', `${top}px`);

      /*
       * ═══ TIZIM BO'SHLIG'I (status bar / notch) ═══
       *
       * MUAMMO: Android'da orqaga va yurakcha tugmalari Telegram'ning
       * o'z tugmalari ostiga kirib ketardi. iOS'da esa hammasi
       * joyida edi.
       *
       * SABAB: CSS'da `env(safe-area-inset-top)` ishlatilardi. iOS
       * WebView bu qiymatni to'g'ri beradi, Android WebView esa
       * ko'pincha 0 qaytaradi — status bar ostida bo'lsa ham.
       * Natijada Android'da yuqori bo'shliq umuman qo'shilmasdi.
       *
       * YECHIM: Telegram O'ZI beradigan qiymatni ishlatamiz
       * (tg.safeAreaInset). U platformadan qat'i nazar to'g'ri.
       * CSS'da esa ikkalasining KATTAROG'I olinadi — qaysi biri
       * ishlasa o'sha ishlaydi.
       */
      const sysTop = tg.safeAreaInset?.top ?? 0;
      root.style.setProperty('--tg-safe-top', `${sysTop}px`);

      /*
       * ═══ PASTKI TIZIM BO'SHLIG'I (Android navigatsiya paneli) ═══
       *
       * XUDDI SHU MUAMMO, pastki chetda: Samsung (One UI) kabi
       * qurilmalarda tizim navigatsiya paneli (gesture chizig'i
       * yoki 3 tugma) `env(safe-area-inset-bottom)` orqali
       * TO'G'RI kelmaydi — iPhone va ba'zi Android'larda ishlagan
       * bo'lsa ham, Samsung'da 0 qaytishi mumkin va "Savatga"
       * kabi pastki tugmalar tizim tugmalari bilan qoplanib qoladi.
       *
       * Yechim xuddi yuqoridagi bilan bir xil: Telegram O'ZI
       * beradigan qiymat (tg.safeAreaInset.bottom) ishlatiladi,
       * CSS'da esa ikkalasining kattarog'i olinadi
       * (--tg-bottom-offset, theme.css).
       *
       * `ratchetDownBottomInset` — yuqoridagi izoh (fayl boshida):
       * Telegram bu qiymatni bir necha marta, HAR XIL (ba'zan
       * noto'g'ri kattaroq) qiymat bilan yuborishi mumkin — shu
       * funksiya faqat eng kichigini saqlaydi.
       */
      const sysBottom = ratchetDownBottomInset(tg.safeAreaInset?.bottom ?? 0);
      root.style.setProperty('--tg-safe-bottom', `${sysBottom}px`);
    };
    syncViewport();
    if (typeof tg.onEvent === 'function') {
      tg.onEvent('viewportChanged', syncViewport);
      // To'liq ekranga o'tganda balandlik va yuqori bo'shliq o'zgaradi.
      // Ranglar ham QAYTA berilishi kerak — rejim almashganda Telegram
      // status bar kontrastini qaytadan hisoblaydi.
      tg.onEvent('fullscreenChanged', () => { syncViewport(); applyColors(); });
      tg.onEvent('safeAreaChanged', syncViewport);
      tg.onEvent('contentSafeAreaChanged', syncViewport);
    }
  }

  const initData = tg?.initData || '';
  const tgUser = tg?.initDataUnsafe?.user;

  if (!API_BASE) {
    await new Promise((r) => setTimeout(r, 400));
    if (!tgUser) throw new Error('Telegram user topilmadi (brauzerda ochilgan)');
    return {
      telegramId: String(tgUser.id),
      firstName: tgUser.first_name || '',
      lastName: tgUser.last_name || '',
      username: tgUser.username || '',
      languageCode: tgUser.language_code || 'uz',
      isPremium: Boolean(tgUser.is_premium),
      photoUrl: tgUser.photo_url || null
    };
  }

  const res = await fetch(`${API_BASE}/auth/telegram`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      initData,
      startParam: tg?.initDataUnsafe?.start_param || '',
      platform: 'telegram',
      deviceId: getDeviceId(),
    })
  });
  if (!res.ok) throw new Error(`Auth xatosi: ${res.status}`);
  const data = await res.json();
  /*
   * Tokenlarni API klientiga beramiz — himoyalangan so'rovlar
   * ishlashi uchun. accessToken (qisqa muddatli) + refreshToken
   * (uzoq muddatli, muddati tugaganda apiFetch o'zi avtomatik
   * yangilaydi) — Auth fundamenti. Eski `token` (uzoq muddatli,
   * 30 kun) ham qaytariladi va SAQLANADI — agar biror sabab bilan
   * accessToken/refreshToken kelmasa (masalan eski server versiyasi
   * bilan ishlab turgan holatda), ilova baribir ishlayveradi.
   */
  if (data.accessToken) setAuthToken(data.accessToken);
  else if (data.token) setAuthToken(data.token);
  if (data.refreshToken) setRefreshToken(data.refreshToken);
  return {
    telegramId: data.user.telegramId,
    firstName: data.user.firstName,
    lastName: data.user.lastName,
    username: data.user.username,
    languageCode: data.user.languageCode,
    isPremium: data.user.isPremium,
    photoUrl: data.user.photoUrl,
    phone: data.user.phone,
    addresses: data.user.addresses
  };
}

// ===== ULASHISH (SHARE) =====
// Bot username va webapp nomi — .env dan (ulashish havolasi uchun).
// Masalan: VITE_BOT_USERNAME=LokmaGoBot, VITE_WEBAPP_NAME=app
// Bot username va Mini App nomи — tozalanadi (@ , bo'shliq, / olib tashlanadi)
const cleanName = (v, fallback = '') =>
  String(v ?? fallback).trim().replace(/^@/, '').replace(/^\/+|\/+$/g, '');

const BOT_USERNAME = cleanName(import.meta.env.VITE_BOT_USERNAME, 'LokmaGoBot');
const WEBAPP_NAME = cleanName(import.meta.env.VITE_WEBAPP_NAME, '');
// Taomга olib boruvchi Telegram Mini App havolasi.
// WEBAPP_NAME bo'lsa: t.me/Bot/nom?startapp=dish_<id>
// bo'lmasa:         t.me/Bot?startapp=dish_<id>  (ikkalasi ham webapp'ni ochadi)
/** Ilovani ochish uchun asosiy Telegram havolasi (landing sahifadagi tugma) */
export function botOpenLink() {
  return WEBAPP_NAME ? `https://t.me/${BOT_USERNAME}/${WEBAPP_NAME}` : `https://t.me/${BOT_USERNAME}`;
}
function buildMiniAppLink(dishId) {
  const base = WEBAPP_NAME
    ? `https://t.me/${BOT_USERNAME}/${WEBAPP_NAME}`
    : `https://t.me/${BOT_USERNAME}`;
  return `${base}?startapp=food_${dishId}`;
}

/**
 * Taom ulashish havolasi — to'g'ridan Mini App.
 * Bosilganda Telegram ilovani ochib taom sahifasiga o'tkazadi.
 */
export function buildDishShareLink(dishId) {
  return buildMiniAppLink(dishId);
}

// Taomni Telegram do'stlarга ulashish.
// Telegram do'stlar ro'yxatини ochadi, taom havolasi + tavsif yuboriladi.
// Havola bosilganда webapp o'sha taom bilan ochiladi.
/** Havolani nusxalash — do'stга o'zi yuborish uchun. */
export async function copyDishLink(dish) {
  haptic();
  const link = buildDishShareLink(dish.id || dish._id);
  try {
    await navigator.clipboard.writeText(link);
    return true;
  } catch {
    return false;
  }
}

/** Restoran sahifasiga olib boruvchi Mini App havolasi (startapp=rest_<id> — parseStartParam qabul qiladi). */
export function buildRestaurantShareLink(restaurantId) {
  const base = WEBAPP_NAME ? `https://t.me/${BOT_USERNAME}/${WEBAPP_NAME}` : `https://t.me/${BOT_USERNAME}`;
  return `${base}?startapp=rest_${restaurantId}`;
}

/** Restoranni ulashish: Telegram'da — do'stlar ro'yxati; boshqa joyda — tizim ulashish oynasi, bo'lmasa t.me/share. */
export function shareRestaurant(restaurant) {
  haptic();
  const id = restaurant?.id || restaurant?._id;
  if (!id) return;
  const link = buildRestaurantShareLink(id);
  const text = `🍽 ${restaurant.name || ''}`.trim();
  const tg = getTelegram();
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;
  try {
    if (isNativeApp()) { openLink(shareUrl); return; } // ilova ichida window.open bloklanadi — tizim orqali (Telegram ilovasi)
    if (tg?.openTelegramLink) { tg.openTelegramLink(shareUrl); return; }
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({ title: restaurant.name, text, url: link }).catch(() => {});
      return;
    }
  } catch { /* zaxira quyida */ }
  openLink(shareUrl);
}

export function shareDish(dish) {
  haptic();
  const dishId = dish.id || dish._id;
  const link = buildDishShareLink(dishId);
  const tg = getTelegram();

  // ENG YAXSHI YO'L: inline rejim.
  // Telegram do'stlar ro'yxatini ochadi, tanlangach bot RASM +
  // formatlangan matn + "Buyurtma berish" tugmasini yuboradi.
  //
  // t.me/share/url orqali bunday xabar yuborib bo'lmaydi —
  // u faqat oddiy matn va havola qo'ya oladi.
  // Telegram 6.7+ da mavjud. Eski versiyalarda yo'q.
  if (typeof tg?.switchInlineQuery === 'function') {
    try {
      // Bo'sh joy MUHIM: usiz Telegram so'rovni yubormaydi,
      // foydalanuvchi qo'lda Enter bosishi kerak bo'ladi.
      tg.switchInlineQuery(`food_${dishId} `, ['users', 'groups', 'channels']);
      return;
    } catch (e) {
      console.warn('[share] inline ishlamadi:', e?.message);
    }
  }

  // ZAXIRA: oddiy ulashish (rasm bo'lmaydi)
  const price = dish.price ? `${dish.price.toLocaleString('ru-RU')} so'm` : '';
  const lines = [
    `🍽 ${dish.name}`,
    price && `💰 ${price}`,
    dish.restaurantName && `📍 ${dish.restaurantName}`,
    dish.description && `\n${dish.description}`,
    '\n👉 Buyurtma berish:',
  ].filter(Boolean);

  const shareUrl =
    `https://t.me/share/url?url=${encodeURIComponent(link)}`
    + `&text=${encodeURIComponent(lines.join('\n'))}`;

  if (!isNativeApp() && tg?.openTelegramLink) tg.openTelegramLink(shareUrl);
  else openLink(shareUrl);
}


// Ilova ochilганда startapp parametrини o'qish (ulashilган taomга yo'naltirish).
// Qaytaradi: { type: 'dish', id } yoki null
export function getStartParam() {
  // 1) Telegram SDK'дан (asosiy manba)
  const tg = getTelegram();
  let raw = tg?.initDataUnsafe?.start_param;

  // 2) Ehtiyot: URL hash/query'дан ham qidiramiz (SDK kечиkса yoki bo'sh bo'lsa)
  if (!raw && typeof window !== 'undefined') {
    try {
      const hash = window.location.hash || '';
      const search = window.location.search || '';
      const params = new URLSearchParams(hash.replace(/^#/, '') + '&' + search.replace(/^\?/, ''));
      raw = params.get('tgWebAppStartParam') || params.get('startapp') || params.get('start_param') || '';
    } catch { /* ignore */ }
  }

  if (!raw) return null;

  // Payme sinovchi belgisi (features.js): startapp=paymetest yoqadi, paymeoff o'chiradi
  if (raw === 'paymetest' || raw === 'paymeoff') return { type: 'payme_tester', on: raw === 'paymetest' };
  // Bo'lim havolalari (aniq ro'yxat — boshqa qiymat qabul qilinmaydi)
  const SECTIONS = { weddings: '/weddings', toyxonalar: '/weddings', market: '/market' };
  if (Object.prototype.hasOwnProperty.call(SECTIONS, String(raw))) return { type: 'section', to: SECTIONS[raw] };
  // To'yxona havolasi: startapp=wedding_<slug> → to'yxonalar ichida shu to'yxona sahifasi
  const wv = /^wedding_([a-z0-9-]{1,80})$/i.exec(String(raw));
  if (wv) return { type: 'section', to: `/weddings/venue/${wv[1].toLowerCase()}` };
  /*
   * RESTORAN havolasi: startapp=rest_<ObjectId> → to'g'ridan-to'g'ri shu restoran sahifasi.
   * Restoran guruhi/kanalidagi pin tugmasi shunday havola beradi (server: services/telegramGroup.js restaurantStartParam).
   * Faqat aniq 24 belgili ID qabul qilinadi; restoran mavjudligini sahifaning o'zi tekshiradi.
   */
  const rv = /^rest_([a-f\d]{24})$/i.exec(String(raw));
  if (rv) return { type: 'section', to: `/restaurant/${rv[1].toLowerCase()}` };

  // XAVFSIZLIK: parametr faqat kutilgan naqshga mos bo'lsa qabul
  // qilinadi. Zararli qiymat (skript, yo'l, uzun matn) rad etiladi.
  // MongoDB ObjectId — aynan 24 ta o'n oltilik belgi.
  const OBJECT_ID = /^[a-f\d]{24}$/i;

  // food_<id> — asosiy format (TZ bo'yicha)
  // dish_<id> — eski havolalar uchun moslik
  const m = String(raw).match(/^(food|dish)_([A-Za-z\d]{1,64})$/);
  if (!m) return null;

  const id = m[2];
  if (!OBJECT_ID.test(id)) return null;

  return { type: 'dish', id };
}

// Haqiqий Telegram Mini App muhitидami tekshirish.
// Brauzerда oddiy ochilса — Telegram obyekti bo'lmaydi yoki initData bo'sh bo'ladi.
export function isTelegramEnv() {
  const tg = window.Telegram?.WebApp;
  if (!tg) return false;
  // initData bor va platform 'unknown' emas — haqiqий Telegram ичида
  const hasInitData = Boolean(tg.initData && tg.initData.length > 0);
  const realPlatform = tg.platform && tg.platform !== 'unknown';
  return hasInitData || realPlatform;
}

/*
 * Telegram o'zining «Назад» tugmasini ko'rsata oladimi (useTelegramBack). true bo'lsa sahifadagi orqaga tugmasi
 * chizilmaydi — aks holda ikkita bo'ladi. iOS/Android ilova, brauzer va eski Telegram (<6.1) da false.
 */
export function hasTelegramBack() {
  const tg = window.Telegram?.WebApp;
  return isTelegramEnv() && Boolean(tg.BackButton) && Boolean(tg.isVersionAtLeast?.('6.1'));
}
