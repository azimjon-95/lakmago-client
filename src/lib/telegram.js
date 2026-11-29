import { setAuthToken, setRefreshToken } from '@/api';
// Telegram Mini App — global tip deklaratsiyasi va auto-auth mantiqi.
// TZ: WebApp oçilganda Telegram.WebApp.ready() çaqiriladi, initData va
// initDataUnsafe.user ŏqiladi, backendga yuboriladi (POST /api/auth/telegram).

/*
 * ═══ PASTKI BŎŞLIQ — FAQAT KAMAYIŞGA RUXSAT ═══
 *
 * KUZATILGAN XATO: ba'zi Android qurilmalarida (gesture navigatsiya,
 * tugmalar YAŞIRIN) ilova oçilganda avval TŎĞRI (kichik yoki
 * yŏq) bŏşliq bilan joylaşadi, keyin — bir neça yuz millisoniyadan
 * sŏng, Telegram sysBottom qiymatini QAYTA yuborganda (viewportChanged
 * hodisasi) — bŏşliq NOTŎĞRI KATTALAŞIB qoladi. 48px çegara
 * (theme.css) buni tŏliq tuzata olmaydi, çunki notŏğri qiymat
 * şu çegara IÇIDA ham bŏlişi mumkin.
 *
 * YEÇIM: birinçi kelgan (odatda TŎĞRI) qiymatni "eñ kiçik
 * kŏrilgan" sifatida eslab qolamiz va undan KATTAROQ qiymatlarni
 * E'TIBORSIZ qoldiramiz — bŏşliq vaqt ŏtişi bilan faqat
 * KIÇRAYIŞI yoki ŎZGARMASLIGI mumkin, HEÇ QAÇON kattaymaydi.
 *
 * Ekran aylantirilsa (orientatsiya ŏzgarsa) tozalanadi — çunki
 * şunda haqiqiy layout ŏzgaradi va yañi ŏlçov kerak.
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
 * Telegram'niñ NATIVE tepa qismini (status bar orqasidagi hudud)
 * joriy ekran foniga moslash.
 *
 * NIMA UÇUN KERAK: tŏliq ekran rejimida (Mode: Fullscreen)
 * Telegram header'i şaffof bŏladi va rasmiy hujjatga kŏra
 * Telegram AYNAN ŞU rañdan status bar (soat, antenna,
 * batareya) uçun KONTRAST rañ tanlaydi:
 *   tŏq rañ berilsa  -> OQ soat/antenna
 *   oç rañ berilsa   -> QORA soat/antenna
 *
 * REAL QURILMADA ANIQLANDI: bu nazariya iOS'da ISHLAMADI.
 * setHeaderColor('#FFFFFF') berilganda ham Telegram status bar
 * ikonlarini OQ holiça qoldirdi — oq fon ustida ular butunlay
 * kŏrinmay ketdi (soat ham, antenna ham, batareya ham).
 *
 * Şuniñ uçun rañlarni Telegram tanlaşiga TOPSHIRMAYMIZ.
 * Tepadagi status bar çiziği HAR DOIM tŏq (#002634 — splash
 * bilan bir xil) bŏladi, oq ikonlar unda aniq kŏrinadi va
 * splaşdan asosiy sahifaga ŏtiş ham silliq chiqadi.
 *
 * @param {string} color - '#RRGGBB'
 */
/*
 * ═══ BŎLIM RAÑI (Lokma Go / Lokma Market) ═══
 *
 * Market'da Telegram'niñ tepa qismi (status bar orqasi, "Назад"
 * qatori) Market sarlavhasi bilan BIR XIL yaşil bŏladi — tŏq
 * fonda Telegram soat/antenna/batareyani OQ chizadi. Lokma Gŏga
 * qaytilganda oq holat avtomatik tiklanadi.
 *
 * `surfaceColor` — joriy bŏlim rangi. Ilova fon rejimidan qaytganda
 * (activated) va oçiliş keçikişlarida ham AYNAN şu rañ qayta
 * beriladi (aks holda market içida oq bŏlib qolardi).
 */
/*
 * market: #016029 — Lokma Market sarlavhasiniñ rañi (dizayn maketidan ŏlçañan). Sahifadagi `.market-header` foniniñ AYNAN ŏzi
 * (Market.css) — Telegram sarlavhasi va sahifa sarlavhasi orasida çegara kŏrinmaydi. Ikkisini BIRGA ŏzgartiriñ (test:market-redesign tekşiradi).
 */
export const SECTION_SURFACE = { go: '#FFFFFF', market: '#016029' };
/*
 * WebView ORQA FONI — har doim sahifa foni (--canvas, oq), bŏlim rañi EMAS.
 * iOS tez (inersiya) skrolda hali çizilmagan maydonlarni WebView orqa foni bilan tŏldiradi. Avval u Market'da tŏq yaşil
 * (#016029) edi — dŏkon sahifalarida skrol paytida katta yaşil bloklar "paydo bŏlib yŏqolardi". Sarlavha (header) rañi
 * esa bŏlimga qarab qoladi (Market yaşil, Tŏyxonalar ŏz rañi) — status bar va "Назад" qatori ŏzgarmaydi.
 */
export const PAGE_BACKGROUND = '#FFFFFF';
let surfaceColor = SECTION_SURFACE.go;

/** Bŏlimni qŏllaş: <html data-section>, CSS rañlar, Telegram tepa qismi. */
export function applySectionTheme(section) {
  const sec = section === 'market' ? 'market' : 'go';
  try {
    const root = document.documentElement;
    if (sec === 'market') root.setAttribute('data-section', 'market');
    else root.removeAttribute('data-section');
  } catch { /* DOM yŏq */ }
  surfaceColor = SECTION_SURFACE[sec];
  setTelegramSurfaceColor(surfaceColor);
}

export function setTelegramSurfaceColor(color) {
  // Veb (Android Chrome/PWA): brauzer tepa qatori ham şu rañda
  try { document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color); } catch { /* DOM yŏq */ }

  const tg = getTelegram();
  if (!tg) return;
  try {
    tg.setHeaderColor?.(color);
    tg.setBackgroundColor?.(PAGE_BACKGROUND);   // orqa fon — sahifa rañi (yuqoridagi izohga qarañ)
  } catch { /* eski Telegram versiyalarida bŏlmasligi mumkin */ }

  // CSS tomoni: status bar ostidagi qatlam ham şu rañda bŏlsin
  try {
    document.documentElement.style.setProperty('--tg-surface-top', color);
  } catch { /* SSR/DOM yŏq */ }
}

/**
 * Yeñil tebranish.
 *
 * @param {'light'|'soft'|'medium'|'rigid'|'heavy'} [streñth]
 *   Standart 'light'. Jonli yañilaniş kabi passiv hodisalar
 *   uçun 'soft' — u sezilarli, lekin bezovta qilmaydi.
 *
 * Telegram taşqarisida (oddiy brauzer) jimgina ŏtkazib
 * yuboriladi — xato bermaydi.
 */
export function haptic(strength = 'light') {
  getTelegram()?.HapticFeedback?.impactOccurred(strength);
}













const API_BASE = import.meta.env.VITE_API_URL ?? null;

/*
 * Session.deviceId uçun — şu qurilma/brauzerni boşqalardan
 * ajratib turadi (masalan "boşqa qurilmalarda çiqiş" funksiyasi
 * kelajakda kerak bŏlsa). Bir marta generatsiya qilinadi va
 * localStorage'da qoladi — sessionStorage emas, çunki tab
 * yopilganda ham ŞU QURILMA ekanligi ŏzgarmasligi kerak.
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
    return ''; // localStorage bloklañan — server deviceId'siz ham işlaydi (ixtiyoriy maydon)
  }
}

// Fon rejimida ishlaydigan auth: Telegram.WebApp.ready() chaqiradi, initData'ni
// backendga yuboradi. Boş sahifa BU JARAYONNI KUTMAYDI — darhol ochiladi.
// Backend ulanmagan bŏlsa (.env sozlanmagan) — mahalliy simulyatsiya bilan ishlaydi.
export async function authenticateWithTelegram() {
  const tg = getTelegram();
  if (tg) {
    // ===== Mini App ochilish ketma-ketligi =====
    // Har bir çaqiruv feature detection bilan himoyalañan —
    // eski Telegram versiyalarida bu API'lar mavjud emas.
    tg.ready();

    /*
     * expand()/requestFullscreen() FAQAT MOBILDA.
     *
     * Ilgari bu ikkalasi PLATFORMASIDAN QAT'IY NAZAR
     * çaqirilardi — desktop Telegram'da (Windows/macOS
     * dasturi) ilova butun oynani egallab, kiçik popup emas,
     * tŏliq ekran bŏlib ochilardi. Telefonda bu TŎĞRI
     * xulq (kontent uçun har bir piksel muhim), lekin
     * desktop'da mijoz kompyuterida boşqa işlar bilan bir
     * qatorda oçib kŏrmoqçi bŏladi — katta ekranni butunlay
     * band qiliş keraksiz.
     *
     * tg.platform orqali aniqlanadi: mobil ('android',
     * 'android_x', 'ios') — kengaytiriladi. Qolgani (desktop:
     * 'tdesktop', 'macos'; veb: 'weba', 'webk'; yoki
     * 'unknown') — Telegram'niñ ŏz standart (ixcham) oyna
     * ŏlçami saqlanadi, heç narsa chaqirilmaydi.
     */
    const isMobilePlatform = ['android', 'android_x', 'ios'].includes(tg.platform);

    if (isMobilePlatform) {
      /*
       * DIQQAT — BU BLOK ATAYLAB SODDA VA SINXRON.
       *
       * Bu aynan 38ae3fd commitidagi, IŞLAGANI TASDIQLAÑAN
       * ketma-ketlik: ready() -> expand() -> requestFullscreen(),
       * hammasi bitta tickda, heç qanday kechikishsiz.
       *
       * Keyinçalik bu joyga bir neça "yaxşilaş" kiritilgan edi:
       * requestAnimationFrame keçikişi, setTimeout, expand() ni
       * olib taşlaş, takroriy urinişlar, index.html ga kŏchirish.
       * HEÇ BIRI YORDAM BERMADI va har biri işlagan koddan
       * uzoqlashtirdi.
       *
       * Şuniñ uçun: KEÇIKIŞ QŎŞMAÑ, expand() ni OLIB
       * TAŞLAMAÑ, tartibni ŎZGARTIRMANG. Agar kelajakda bu yerni
       * ŏzgartiriş kerak bŏlsa — avval real qurilmada tekshiring.
       */
      if (typeof tg.expand === 'function') {
        try { tg.expand(); } catch { /* qŏllab-quvvatlanmaydi */ }
      }

      // Tŏliq ekran rejimi (Bot API 8.0+)
      if (typeof tg.requestFullscreen === 'function') {
        try { tg.requestFullscreen(); } catch { /* qŏllab-quvvatlanmaydi */ }
      }
    }

    // Pastga swipe bilan yopilişni bloklaymiz (Bot API 7.7+).
    // Ilovadan chiqish faqat Telegram'ning Close tugmasi orqali.
    if (typeof tg.disableVerticalSwipes === 'function') {
      try { tg.disableVerticalSwipes(); } catch { /* qŏllab-quvvatlanmaydi */ }
    }

    /*
     * Yoruğ mavzu — Telegram header va fon ranglari.
     * MUHIM: bu Telegram'niñ ŎZ native UI elementlarini
     * (status bar orqasidagi hudud, header) boşqaradi — CSS
     * ŏzgaruvçilaridan MUSTAQIL.
     *
     * TŎLIQ EKRANDA bu ayniqsa muhim: rasmiy hujjat aytadi —
     * fullscreen'da header şaffof bŏladi, va Telegram AYNAN ŞU
     * rañdan status bar (soat, antenna, batareya) va boşqaruv
     * tugmalari uçun KONTRAST rañ tanlaydi. Oq bergani uçun
     * Telegram qora soat/antenna çizadi — bizga kerakli natija.
     */
    const applyColors = () => {
      // Tepa çiziği OQ, status bar ikonlari TŎQ bŏlişi kerak.
      // Telegram kontrastni header rangidan hisoblaydi.
      // Joriy bŏlim rañi (Lokma Go — oq, Market — yaşil)
      setTelegramSurfaceColor(surfaceColor);
      try {
        tg.setBottomBarColor?.('#FFFFFF');
      } catch {
        // eski Telegram versiyalarida bŏlmasligi mumkin
      }
    };
    applyColors();

    /*
     * RAÑNI QAYTA BERIŞ — nima uçun kerak.
     *
     * BotFather'da Mode: Fullscreen yoqilgani uçun ilova
     * tŏliq ekranda OÇILADI — ya'ni `fullscreenChanged`
     * hodisasi UMUMAN kelmaydi (rejim allaqaçon ŏrnatilgan).
     * Demak applyColors() faqat bir marta, React mount
     * bŏlganda ishlaydi.
     *
     * Ehtimol şu sabab ilgari işlamagan: Telegram oçiliş
     * paytida status bar uslubini ŎZI belgilaydi va bizniñ
     * çaqiruvimiz undan OLDIN kelib, keyin ustidan yozib
     * yuborilgan. Şuniñ uçun rañni bir neça marta,
     * oçiliş tugagaç ham qayta beramiz.
     */
    setTimeout(applyColors, 300);
    setTimeout(applyColors, 1200);
    if (typeof tg.onEvent === 'function') {
      // Ilova fon rejimidan qaytganda ham status bar tiklanişi kerak
      try { tg.onEvent('activated', applyColors); } catch { /* eski versiya */ }
    }
    // Viewport balandligини CSS ŏzgaruvçisига yozamiz — har xil telefonда
    // (notch, klaviatura, keñaytiriş) layout tŏğri moslashadi.
    const syncViewport = () => {
      const root = document.documentElement;
      /*
       * ═══ BALANDLIK HAQIQIY EKRANDAN OŞIB KETMASIN ═══
       *
       * Ba'zi Android qurilmalarda (ayniqsa 3 tugmali navigatsiya
       * rejimida) Telegram tg.viewportStableHeight HAQIQIY kŏrinadigan
       * balandlikdan KATTAROQ qiymat qaytarişi mumkin — gŏyo tizim
       * navigatsiya paneli ostidagi joy ham ilova uçun bŏş ekan.
       * Natijada .app-shell HAQIQIY ekrandan balandroq bŏlib,
       * pastda keraksiz bŏş joy paydo bŏlardi (Bosh/Qidiruv/...
       * tab-panelidan pastda oq çiziq).
       *
       * window.innerHeight — brauzer ŎZI kŏrsatayotgan HAQIQIY
       * balandlik, har doim ishonchli. Ikkalasiniñ KIÇIGINI
       * olamiz: Telegram tŏğri bersa ŏzgarmaydi, ortiqça bersa
       * — haqiqiy ekran bilan cheklanadi.
       */
      const tgH = tg.viewportStableHeight || tg.viewportHeight;
      const h = tgH ? Math.min(tgH, window.innerHeight) : 0;
      if (h) root.style.setProperty('--tg-viewport-height', `${h}px`);

      // Tŏliq ekranda Telegram tugmalari (Закрыть, ⌄, ⋯) kontent ustiga
      // tushadi. Telegram ular egallagan balandlikni contentSafeAreaInset
      // da beradi (Bot API 8.0+).
      let top = tg.contentSafeAreaInset?.top ?? 0;

      // Eski versiyalarda bu maydon yŏq — tŏliq ekranda bŏlsak
      // tugmalar balandligini taxminan qŏşamiz (~56px).
      if (!top && tg.isFullscreen) top = 56;

      root.style.setProperty('--tg-content-top', `${top}px`);

      /*
       * ═══ TIZIM BŎŞLIĞI (status bar / notch) ═══
       *
       * MUAMMO: Android'da orqaga va yurakça tugmalari Telegram'niñ
       * ŏz tugmalari ostiga kirib ketardi. iOS'da esa hammasi
       * joyida edi.
       *
       * SABAB: CSS'da `env(safe-area-inset-top)` ishlatilardi. iOS
       * WebView bu qiymatni tŏğri beradi, Android WebView esa
       * kŏpinça 0 qaytaradi — status bar ostida bŏlsa ham.
       * Natijada Android'da yuqori bŏşliq umuman qŏshilmasdi.
       *
       * YEÇIM: Telegram ŎZI beradigan qiymatni işlatamiz
       * (tg.safeAreaInset). U platformadan qat'i nazar tŏğri.
       * CSS'da esa ikkalasiniñ KATTAROĞI olinadi — qaysi biri
       * işlasa ŏşa ishlaydi.
       */
      const sysTop = tg.safeAreaInset?.top ?? 0;
      root.style.setProperty('--tg-safe-top', `${sysTop}px`);

      /*
       * ═══ PASTKI TIZIM BŎŞLIĞI (Android navigatsiya paneli) ═══
       *
       * XUDDI ŞU MUAMMO, pastki çetda: Samsuñ (One UI) kabi
       * qurilmalarda tizim navigatsiya paneli (gesture çiziği
       * yoki 3 tugma) `env(safe-area-inset-bottom)` orqali
       * TŎĞRI kelmaydi — iPhone va ba'zi Android'larda işlagan
       * bŏlsa ham, Samsunğda 0 qaytişi mumkin va "Savatga"
       * kabi pastki tugmalar tizim tugmalari bilan qoplanib qoladi.
       *
       * Yeçim xuddi yuqoridagi bilan bir xil: Telegram ŎZI
       * beradigan qiymat (tg.safeAreaInset.bottom) işlatiladi,
       * CSS'da esa ikkalasiniñ kattaroği olinadi
       * (--tg-bottom-offset, theme.css).
       *
       * `ratchetDownBottomInset` — yuqoridagi izoh (fayl boşida):
       * Telegram bu qiymatni bir neça marta, HAR XIL (ba'zan
       * notŏğri kattaroq) qiymat bilan yuborişi mumkin — şu
       * funksiya faqat eñ kiçigini saqlaydi.
       */
      const sysBottom = ratchetDownBottomInset(tg.safeAreaInset?.bottom ?? 0);
      root.style.setProperty('--tg-safe-bottom', `${sysBottom}px`);
    };
    syncViewport();
    if (typeof tg.onEvent === 'function') {
      tg.onEvent('viewportChanged', syncViewport);
      // Tŏliq ekraña ŏtganda balandlik va yuqori bŏşliq ŏzgaradi.
      // Rañlar ham QAYTA berilişi kerak — rejim almaşganda Telegram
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
    if (!tgUser) throw new Error('Telegram user topilmadi (brauzerda oçilgan)');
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
   * Tokenlarni API klientiga beramiz — himoyalañan sŏrovlar
   * işlaşi uchun. accessToken (qisqa muddatli) + refreshToken
   * (uzoq muddatli, muddati tugaganda apiFetch ŏzi avtomatik
   * yañilaydi) — Auth fundamenti. Eski `token` (uzoq muddatli,
   * 30 kun) ham qaytariladi va SAQLANADI — agar biror sabab bilan
   * accessToken/refreshToken kelmasa (masalan eski server versiyasi
   * bilan işlab turgan holatda), ilova baribir ishlayveradi.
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
// Bot username va webapp nomi — .env dan (ulashish havolasi uçun).
// Masalan: VITE_BOT_USERNAME=LokmaGoBot, VITE_WEBAPP_NAME=app
// Bot username va Mini App nomи — tozalanadi (@ , bŏşliq, / olib taşlanadi)
const cleanName = (v, fallback = '') =>
  String(v ?? fallback).trim().replace(/^@/, '').replace(/^\/+|\/+$/g, '');

const BOT_USERNAME = cleanName(import.meta.env.VITE_BOT_USERNAME, 'LokmaGoBot');
const WEBAPP_NAME = cleanName(import.meta.env.VITE_WEBAPP_NAME, '');
// Taomга olib boruvchi Telegram Mini App havolasi.
// WEBAPP_NAME bŏlsa: t.me/Bot/nom?startapp=dish_<id>
// bŏlmasa:         t.me/Bot?startapp=dish_<id>  (ikkalasi ham webapp'ni oçadi)
function buildMiniAppLink(dishId) {
  const base = WEBAPP_NAME
    ? `https://t.me/${BOT_USERNAME}/${WEBAPP_NAME}`
    : `https://t.me/${BOT_USERNAME}`;
  return `${base}?startapp=food_${dishId}`;
}

/**
 * Taom ulaşiş havolasi — tŏğridan Mini App.
 * Bosilganda Telegram ilovani oçib taom sahifasiga ŏtkazadi.
 */
export function buildDishShareLink(dishId) {
  return buildMiniAppLink(dishId);
}

// Taomni Telegram dŏstlarга ulashish.
// Telegram dŏstlar rŏyxatини oçadi, taom havolasi + tavsif yuboriladi.
// Havola bosilganда webapp ŏşa taom bilan ochiladi.
/** Havolani nusxalaş — dŏstга ŏzi yuboriş uchun. */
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

export function shareDish(dish) {
  haptic();
  const dishId = dish.id || dish._id;
  const link = buildDishShareLink(dishId);
  const tg = getTelegram();

  // EÑ YAXŞI YŎL: inline rejim.
  // Telegram dŏstlar rŏyxatini oçadi, tanlañaç bot RASM +
  // formatlañan matn + "Buyurtma beriş" tugmasini yuboradi.
  //
  // t.me/share/url orqali bunday xabar yuborib bŏlmaydi —
  // u faqat oddiy matn va havola qŏya oladi.
  // Telegram 6.7+ da mavjud. Eski versiyalarda yŏq.
  if (typeof tg?.switchInlineQuery === 'function') {
    try {
      // Bŏş joy MUHIM: usiz Telegram sŏrovni yubormaydi,
      // foydalanuvçi qŏlda Enter bosişi kerak bŏladi.
      tg.switchInlineQuery(`food_${dishId} `, ['users', 'groups', 'channels']);
      return;
    } catch (e) {
      console.warn('[share] inline ishlamadi:', e?.message);
    }
  }

  // ZAXIRA: oddiy ulaşiş (rasm bŏlmaydi)
  const price = dish.price ? `${dish.price.toLocaleString('ru-RU')} sŏm` : '';
  const lines = [
    `🍽 ${dish.name}`,
    price && `💰 ${price}`,
    dish.restaurantName && `📍 ${dish.restaurantName}`,
    dish.description && `\n${dish.description}`,
    '\n👉 Buyurtma beriş:',
  ].filter(Boolean);

  const shareUrl =
    `https://t.me/share/url?url=${encodeURIComponent(link)}`
    + `&text=${encodeURIComponent(lines.join('\n'))}`;

  if (tg?.openTelegramLink) tg.openTelegramLink(shareUrl);
  else window.open(shareUrl, '_blank');
}


// Ilova oçilганда startapp parametrини ŏqiş (ulashilган taomга yŏnaltiriş).
// Qaytaradi: { type: 'dish', id } yoki null
export function getStartParam() {
  // 1) Telegram SDK'дан (asosiy manba)
  const tg = getTelegram();
  let raw = tg?.initDataUnsafe?.start_param;

  // 2) Ehtiyot: URL hash/query'дан ham qidiramiz (SDK kечиkса yoki bŏş bŏlsa)
  if (!raw && typeof window !== 'undefined') {
    try {
      const hash = window.location.hash || '';
      const search = window.location.search || '';
      const params = new URLSearchParams(hash.replace(/^#/, '') + '&' + search.replace(/^\?/, ''));
      raw = params.get('tgWebAppStartParam') || params.get('startapp') || params.get('start_param') || '';
    } catch { /* ignore */ }
  }

  if (!raw) return null;

  // Bŏlim havolalari (aniq rŏyxat — boşqa qiymat qabul qilinmaydi)
  const SECTIONS = { weddings: '/weddings', toyxonalar: '/weddings', market: '/market' };
  if (Object.prototype.hasOwnProperty.call(SECTIONS, String(raw))) return { type: 'section', to: SECTIONS[raw] };
  // Tŏyxona havolasi: startapp=wedding_<slug> → tŏyxonalar içida şu tŏyxona sahifasi
  const wv = /^wedding_([a-z0-9-]{1,80})$/i.exec(String(raw));
  if (wv) return { type: 'section', to: `/weddings/venue/${wv[1].toLowerCase()}` };
  /*
   * RESTORAN havolasi: startapp=rest_<ObjectId> → tŏğridan-tŏğri şu restoran sahifasi.
   * Restoran guruhi/kanalidagi pin tugmasi şunday havola beradi (server: services/telegramGroup.js restaurantStartParam).
   * Faqat aniq 24 belgili ID qabul qilinadi; restoran mavjudligini sahifaniñ ŏzi tekshiradi.
   */
  const rv = /^rest_([a-f\d]{24})$/i.exec(String(raw));
  if (rv) return { type: 'section', to: `/restaurant/${rv[1].toLowerCase()}` };

  // XAVFSIZLIK: parametr faqat kutilgan naqşga mos bŏlsa qabul
  // qilinadi. Zararli qiymat (skript, yŏl, uzun matn) rad etiladi.
  // MongoDB ObjectId — aynan 24 ta ŏn oltilik belgi.
  const OBJECT_ID = /^[a-f\d]{24}$/i;

  // food_<id> — asosiy format (TZ bŏyiça)
  // dish_<id> — eski havolalar uçun moslik
  const m = String(raw).match(/^(food|dish)_([A-Za-z\d]{1,64})$/);
  if (!m) return null;

  const id = m[2];
  if (!OBJECT_ID.test(id)) return null;

  return { type: 'dish', id };
}

// Haqiqий Telegram Mini App muhitидami tekshirish.
// Brauzerда oddiy oçilса — Telegram obyekti bŏlmaydi yoki initData bŏş bŏladi.
export function isTelegramEnv() {
  const tg = window.Telegram?.WebApp;
  if (!tg) return false;
  // initData bor va platform 'unknown' emas — haqiqий Telegram ичида
  const hasInitData = Boolean(tg.initData && tg.initData.length > 0);
  const realPlatform = tg.platform && tg.platform !== 'unknown';
  return hasInitData || realPlatform;
}
