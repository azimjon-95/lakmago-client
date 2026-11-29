/*
 * pendingIntent.js — AUTH PAYTIDA SAHIFA RELOAD BŎLIB QOLSA ZAXIRA
 * (fallback) MEXANIZMI.
 *
 * BU ASOSIY AUTH OQIMI EMAS:
 *
 *   Submit → ensureAuth() → AuthGateModal → Auth success →
 *   original submit() davom etadi
 *
 * Odatda AuthGateModal JOYIDA (in-place) oçiladi — CartPage/
 * ReservationPage unmount bŏlmaydi, local state (selectedAddress,
 * paymentMethod va h.k.) tabiiy ravişda saqlanadi. Bu holatda bu
 * fayl UMUMAN işlatilmasligi ham mumkin.
 *
 * Faqat KUTILMAGAN holatlar uçun zaxira: Telegram WebApp fon
 * rejimiga ŏtib qayta yuklansa, yoki browser/WebApp lifecycle
 * sahifani kutilmagan tarzda qayta mount qilsa — şunda
 * "foydalanuvçi NIMA boşlagan edi" degan signalni beradi.
 *
 * QAT'IY QOIDALAR:
 *   - order/bookinğning TŎLIQ ma'lumotini SAQLAMAYDI (cart,
 *     manzil, tŏlov — bularniñ har biri ŎZ JOYIDA — store/cart.js,
 *     server, store/user.js — allaqaçon saqlanadi)
 *   - token/parol/Telegram initData/telefon SAQLAMAYDI
 *   - ŎZI HEÇ QAÇON navigate() yoki window.location
 *     ŏzgartirmaydi — faqat "data layer". Navigatsiya qarorini
 *     ilova/feature qatlami qabul qiladi (sabab: reload paytida
 *     order allaqaçon yaratilgan, tŏlov holati ŏzgargan yoki
 *     savat ŏzgargan bŏlişi mumkin — bu faqat recovery SIGNALI,
 *     "albatta şu yerga yubor" degan buyruq emas).
 *   - order/booking yaratiş uçun AUTORITET EMAS — takroriy
 *     buyurtma/bron yaratiş uçun IŞLATILMAYDI (mavjud backend
 *     idempotency mexanizmiga tayaniladi, bu fayl buña aloqasi yŏq).
 *
 * Uslub pendingPayment.js namunasiga moslaştirilgan (localStorage,
 * TTL, xatoga çidamli parsiñ, tozalaş) — LEKIN bu fayl MUSTAQIL
 * modul, pendingPayment.js ŎZGARTIRILMAGAN.
 */

const PENDING_INTENT_KEY = 'lokmago_pending_intent';
const PENDING_INTENT_TTL = 10 * 60 * 1000; // 10 daqiqa

const VALID_TYPES = new Set(['order', 'booking']);

/*
 * returnPath FAQAT ilova içki yŏli bŏlişi mumkin — aks holda
 * open redirect bŏlardi (masalan https://evil.com saqlanib,
 * keyinçalik recovery paytida şu yerga yŏnaltirilsa).
 *
 * Ruxsat etiladi:   '/cart', '/restaurant/123', '/restaurant/123/bookinğ
 * Rad etiladi:      'https://evil.com', 'http://evil.com', '//evil.com',
 *                   'javascript:...', '/\evil.com' (backslash-trik —
 *                   ba'zi brauzerlar '\' ni '/' kabi talqin qiladi)
 */
function isSafeReturnPath(path) {
  if (typeof path !== 'string') return false;
  const p = path.trim();
  if (!p) return false;
  // Bitta "/" bilan boşlanişi, undan KEYIÑI belgi "/" yoki "\"
  // bŏlmasligi kerak — "//evil.com" va "/\evil.com" ni bloklaydi
  if (!/^\/(?!\/|\\)/.test(p)) return false;
  // Qŏşimça himoya: "schema:" bilan boşlanuvçi har qanday qator
  // (masalan "javascript:...") — yuqoridagi tekshiruv buni allaqachon
  // uşlaydi ("/" bilan boşlanmagani uçun), lekin aniqlik uçun qoldi
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(p)) return false;
  return true;
}

function safeStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Transactional action (order/booking submit) BOŞLANIŞIDAN OLDIN
 * chaqiriladi. `ts` FUNKSIYANIÑ ŎZI qŏşadi — çaqiruvçi buni
 * yubormasligi kerak.
 *
 * @param {{ type: 'order'|'booking', returnPath: string }} intent
 */
export function setPendingIntent(intent) {
  const storage = safeStorage();
  if (!storage) return;
  if (!intent || !VALID_TYPES.has(intent.type)) return;
  if (!isSafeReturnPath(intent.returnPath)) return;

  const payload = {
    type: intent.type,
    returnPath: intent.returnPath.trim(),
    ts: Date.now(),
  };

  try {
    storage.setItem(PENDING_INTENT_KEY, JSON.stringify(payload));
  } catch {
    /* storage tŏliq yoki bloklañan — sessiya davomida yŏqoladi, zarari kam */
  }
}

/**
 * Saqlañan intent'ni ŏqiydi. JSON buzuq, maydonlar notŏğri,
 * turi noma'lum, returnPath xavfli yoki muddati ŏtgan bŏlsa —
 * AVTOMATIK tozalab, null qaytaradi.
 *
 * @returns {{ type: 'order'|'booking', returnPath: string, ts: number } | null}
 */
export function getPendingIntent() {
  const storage = safeStorage();
  if (!storage) return null;

  let raw;
  try {
    raw = storage.getItem(PENDING_INTENT_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    clearPendingIntent();
    return null;
  }

  const valid = data
    && typeof data === 'object'
    && VALID_TYPES.has(data.type)
    && isSafeReturnPath(data.returnPath)
    && typeof data.ts === 'number'
    && Number.isFinite(data.ts);

  if (!valid) {
    clearPendingIntent();
    return null;
  }

  if (Date.now() - data.ts > PENDING_INTENT_TTL) {
    clearPendingIntent();
    return null;
  }

  return { type: data.type, returnPath: data.returnPath, ts: data.ts };
}

/**
 * Saqlañan intent'ni ŏchiradi. Storage xatosi (masalan
 * localStorage bloklañan) ilovani BUZMASLIGI kerak.
 */
export function clearPendingIntent() {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.removeItem(PENDING_INTENT_KEY);
  } catch {
    /* e'tiborsiz */
  }
}

/**
 * Intent'ni BIR MARTA ŏqiydi va DARHOL ŏçiradi — bir xil intent
 * ikki marta "işlatilib" ketmasligi uçun (masalan bir neçta
 * komponent bir vaqtda tekşirsa, faqat biri uni oladi).
 *
 * @returns {{ type: 'order'|'booking', returnPath: string, ts: number } | null}
 */
export function consumePendingIntent() {
  const intent = getPendingIntent();
  if (intent) clearPendingIntent();
  return intent;
}
